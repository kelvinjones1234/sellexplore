import bcrypt from "bcryptjs";
import { createHmac } from "crypto";
import { BCRYPT_COST, getAuthSecret } from "./config";
import { deriveTokenKey, safeCompareSecret } from "./tokens";

export { validatePassword } from "./validation";

// Valid cost-12 hash used so failed logins for unknown emails still pay bcrypt cost.
const DUMMY_BCRYPT_HASH =
  "$2b$12$78nGlhf1HetaOiXzxds0qurpr0QJrsL5kRdGzituDKeyQ/o17na5O";

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}

export async function verifyPassword(
  password: string,
  hash: string | null | undefined,
): Promise<boolean> {
  const candidate = typeof password === "string" ? password : "";
  const targetHash = hash && hash.length > 0 ? hash : DUMMY_BCRYPT_HASH;
  const matches = await bcrypt.compare(candidate, targetHash);
  return Boolean(hash) && matches;
}

/** Standardized bcrypt helpers for non-password secrets (e.g. wallet PINs). */
export const hashSecret = hashPassword;
export const verifySecret = verifyPassword;

/** Non-reversible fingerprint of a user's password hash for JWT revocation checks. */
export function passwordFingerprint(passwordHash: string): string {
  const key = deriveTokenKey("pwd-fp", getAuthSecret());
  return createHmac("sha256", key)
    .update(`pwd-fp:${passwordHash}`)
    .digest("base64url")
    .slice(0, 16);
}

/** Legacy password fingerprint format supported for seamless cookie rotation. */
export function legacyPasswordFingerprint(passwordHash: string): string {
  return createHmac("sha256", getAuthSecret())
    .update(`pwd-fp:${passwordHash}`)
    .digest("base64url")
    .slice(0, 16);
}

export function matchesPasswordFingerprint(
  tokenFp: string,
  passwordHash: string,
): boolean {
  return (
    safeCompareSecret(passwordFingerprint(passwordHash), tokenFp) ||
    safeCompareSecret(legacyPasswordFingerprint(passwordHash), tokenFp)
  );
}
