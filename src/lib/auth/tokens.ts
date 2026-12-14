// Server-only token management engine (Node.js runtime).
// Handles constant-time comparisons, purpose-derived HMAC keys, scoped URL
// tokens, versioned expiring tokens with optional single-use replay guards,
// password rotation tokens, webhook signature verification, and token cleanup.

import { createHash, createHmac, randomBytes, timingSafeEqual } from "crypto";
import {
  CLOCK_SKEW_TOLERANCE_MS,
  getAuthSecret,
  getAuthVerificationSecrets,
  PASSWORD_ROTATION_TOKEN_TTL_MS,
} from "./config";

const SCOPE_REGEX = /^[a-z0-9_-]+$/i;
const MAX_CONSUMED_JTIS = 10_000;

interface ExpiringTokenPayload {
  v: 1;
  scp: string;
  sub: string;
  iat: number;
  exp: number;
  jti?: string;
}

const globalTokenState = globalThis as typeof globalThis & {
  __riffcommerceConsumedJtis?: Map<string, number>;
};

const consumedJtis: Map<string, number> =
  globalTokenState.__riffcommerceConsumedJtis ??
  (globalTokenState.__riffcommerceConsumedJtis = new Map<string, number>());

function assertValidScope(scope: string): void {
  if (!SCOPE_REGEX.test(scope)) {
    throw new Error(`Invalid token scope "${scope}".`);
  }
}

function pruneConsumedJtis(now: number): void {
  for (const [jti, exp] of consumedJtis) {
    if (exp <= now) {
      consumedJtis.delete(jti);
    }
  }
  if (consumedJtis.size >= MAX_CONSUMED_JTIS) {
    const excess = consumedJtis.size - MAX_CONSUMED_JTIS + 1;
    let removed = 0;
    for (const jti of consumedJtis.keys()) {
      consumedJtis.delete(jti);
      removed += 1;
      if (removed >= excess) break;
    }
  }
}

/**
 * Constant-time secret/token comparison via fixed-length SHA-256 digests so
 * neither content nor secret length leaks through timing side channels.
 */
export function safeCompareSecret(
  expected: string | undefined | null,
  provided: string | undefined | null,
): boolean {
  if (
    !expected ||
    !provided ||
    typeof expected !== "string" ||
    typeof provided !== "string"
  ) {
    return false;
  }

  const expectedDigest = createHash("sha256").update(expected, "utf8").digest();
  const providedDigest = createHash("sha256").update(provided, "utf8").digest();
  return timingSafeEqual(expectedDigest, providedDigest);
}

/** Derive an isolated purpose-bound 32-byte key from a master secret. */
export function deriveTokenKey(purpose: string, masterSecret: string): Buffer {
  return createHmac("sha256", masterSecret)
    .update(`riffcommerce:kdf:v1:${purpose}`)
    .digest();
}

/** Verify a webhook or payload HMAC hex signature in constant time. */
export function verifyHmacSignature(options: {
  payload: string | Buffer;
  signature: string | null | undefined;
  secret: string | null | undefined;
  algorithm?: "sha256" | "sha512";
  prefix?: string;
}): boolean {
  const { payload, signature, secret, algorithm = "sha256", prefix } = options;
  if (!secret || !signature || typeof signature !== "string") {
    return false;
  }

  let candidate = signature;
  if (prefix) {
    if (!candidate.startsWith(prefix)) {
      return false;
    }
    candidate = candidate.slice(prefix.length);
  }

  const expected = createHmac(algorithm, secret).update(payload).digest("hex");
  return safeCompareSecret(expected, candidate);
}

/** Generate a cryptographically random URL-safe opaque token. */
export function generateOpaqueToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

/** Deterministic SHA-256 hex digest for storing opaque tokens safely at rest. */
export function hashOpaqueToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function legacyScopedToken(
  scope: string,
  subject: string,
  secret: string,
): string {
  return createHmac("sha256", secret)
    .update(`${scope}:${subject}`)
    .digest("base64url");
}

/** Sign a deterministic, scope-bound HMAC token (e.g. `invoice:<id>`). */
export function signScopedToken(
  scope: string,
  subject: string,
  secret?: string,
): string {
  assertValidScope(scope);
  const key = deriveTokenKey(`scoped:${scope}`, secret ?? getAuthSecret());
  return createHmac("sha256", key)
    .update(`${scope}:${subject}`)
    .digest("base64url");
}

/** Verify a deterministic scope-bound HMAC token across active/rotating secrets and legacy keys. */
export function verifyScopedToken(
  scope: string,
  subject: string,
  token: string,
  secretOrSecrets?: string | string[],
): boolean {
  if (!token || typeof token !== "string" || !SCOPE_REGEX.test(scope)) {
    return false;
  }

  const candidates = Array.isArray(secretOrSecrets)
    ? secretOrSecrets
    : secretOrSecrets
      ? [secretOrSecrets]
      : getAuthVerificationSecrets();

  let matched = false;
  for (const secret of candidates) {
    if (!secret) continue;
    if (
      safeCompareSecret(signScopedToken(scope, subject, secret), token) ||
      safeCompareSecret(legacyScopedToken(scope, subject, secret), token)
    ) {
      matched = true;
    }
  }
  return matched;
}

/** Sign a structured, versioned expiring HMAC token (`v1.<payloadB64>.<sig>`). */
export function signExpiringToken(
  scope: string,
  subject: string,
  ttlMs: number,
  options?: { secret?: string; singleUse?: boolean },
): string {
  assertValidScope(scope);
  const now = Date.now();
  const payload: ExpiringTokenPayload = {
    v: 1,
    scp: scope,
    sub: subject,
    iat: now,
    exp: now + ttlMs,
    ...(options?.singleUse ? { jti: generateOpaqueToken(12) } : {}),
  };

  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );
  const signingInput = `v1.${payloadB64}`;
  const key = deriveTokenKey(
    `expiring:${scope}`,
    options?.secret ?? getAuthSecret(),
  );
  const sig = createHmac("sha256", key)
    .update(signingInput)
    .digest("base64url");

  return `${signingInput}.${sig}`;
}

/** Verify a versioned expiring HMAC token (`v1.<payloadB64>.<sig>`). */
export function verifyExpiringToken(
  scope: string,
  subject: string,
  token: string,
  options?: { secrets?: string | string[]; singleUse?: boolean },
): boolean {
  if (!token || typeof token !== "string" || !SCOPE_REGEX.test(scope)) {
    return false;
  }

  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "v1" || !parts[1] || !parts[2]) {
    return false;
  }

  const [, payloadB64, sig] = parts;
  const signingInput = `v1.${payloadB64}`;
  const candidateSecrets = options?.secrets
    ? Array.isArray(options.secrets)
      ? options.secrets
      : [options.secrets]
    : getAuthVerificationSecrets();

  let sigValid = false;
  for (const secret of candidateSecrets) {
    if (!secret) continue;
    const key = deriveTokenKey(`expiring:${scope}`, secret);
    const expectedSig = createHmac("sha256", key)
      .update(signingInput)
      .digest("base64url");
    if (safeCompareSecret(expectedSig, sig)) {
      sigValid = true;
    }
  }
  if (!sigValid) {
    return false;
  }

  let payload: Partial<ExpiringTokenPayload>;
  try {
    const raw = Buffer.from(payloadB64, "base64url").toString("utf8");
    payload = JSON.parse(raw) as Partial<ExpiringTokenPayload>;
  } catch {
    return false;
  }

  const now = Date.now();
  if (
    payload.v !== 1 ||
    payload.scp !== scope ||
    payload.sub !== subject ||
    typeof payload.iat !== "number" ||
    !Number.isFinite(payload.iat) ||
    payload.iat > now + CLOCK_SKEW_TOLERANCE_MS ||
    typeof payload.exp !== "number" ||
    !Number.isFinite(payload.exp) ||
    payload.exp <= now
  ) {
    return false;
  }

  if (options?.singleUse) {
    if (typeof payload.jti !== "string" || payload.jti.length === 0) {
      return false;
    }
    pruneConsumedJtis(now);
    if (consumedJtis.has(payload.jti)) {
      return false;
    }
    consumedJtis.set(payload.jti, payload.exp);
  }

  return true;
}

/**
 * Single-use short-lived proof issued on voluntary password change to rotate
 * the active JWT without logging out the user who initiated the change.
 */
export function signPasswordRotationToken(
  userId: string,
  oldPwdFp: string,
  newPwdFp: string,
): string {
  return signExpiringToken(
    "pwd-rotate",
    `${userId}|${oldPwdFp}|${newPwdFp}`,
    PASSWORD_ROTATION_TOKEN_TTL_MS,
    { singleUse: true },
  );
}

export function verifyPasswordRotationToken(
  token: string,
  userId: string,
  oldPwdFp: string,
  expectedPwdFp: string,
): boolean {
  return verifyExpiringToken(
    "pwd-rotate",
    `${userId}|${oldPwdFp}|${expectedPwdFp}`,
    token,
    { singleUse: true },
  );
}

/** Remove expired or already-used password reset tokens from Postgres. */
export async function purgeExpiredPasswordResetTokens(): Promise<number> {
  const { prisma } = await import("@/src/lib/prisma");
  const result = await prisma.passwordResetToken.deleteMany({
    where: {
      OR: [{ expiresAt: { lt: new Date() } }, { usedAt: { not: null } }],
    },
  });
  return result.count;
}
