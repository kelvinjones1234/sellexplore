import { peekRateLimit } from "./rate-limit";
import { isValidEmail, normalizeEmail } from "./validation";

export const PASSWORD_RESET_EXPIRY_MINUTES = 30;
export const PASSWORD_RESET_EXPIRY_MS =
  PASSWORD_RESET_EXPIRY_MINUTES * 60 * 1000;

export const PASSWORD_RESET_RESEND_COOLDOWN_SECONDS = 60;
export const PASSWORD_RESET_RESEND_COOLDOWN_MS =
  PASSWORD_RESET_RESEND_COOLDOWN_SECONDS * 1000;

export const PENDING_PASSWORD_RESET_COOKIE = "riff_pending_reset";
export const PENDING_PASSWORD_RESET_COOKIE_MAX_AGE = 60 * 30;

export const GENERIC_RECOVERY_MESSAGE =
  "If an account exists for that email, a reset link has been sent.";

export interface PendingPasswordResetCookiePayload {
  email: string;
  cooldownUntil: number;
}

/**
 * Formats a countdown duration in seconds for resend controls (`60s` or `1m 30s`).
 */
export function formatCountdown(seconds: number): string {
  const clamped = Number.isFinite(seconds)
    ? Math.max(0, Math.ceil(seconds))
    : 0;
  if (clamped <= 60) {
    return `${clamped}s`;
  }
  const minutes = Math.floor(clamped / 60);
  const remainder = clamped % 60;
  return remainder === 0 ? `${minutes}m` : `${minutes}m ${remainder}s`;
}

/**
 * Serializes the pending password-reset cookie payload with a bounded cooldown deadline.
 */
export function serializePendingPasswordResetCookie(
  email: string,
  cooldownSeconds: number,
  nowMs = Date.now(),
): string {
  const normalized = normalizeEmail(email);
  const clampedSeconds = Number.isFinite(cooldownSeconds)
    ? Math.min(
        PASSWORD_RESET_RESEND_COOLDOWN_SECONDS,
        Math.max(0, Math.round(cooldownSeconds)),
      )
    : 0;

  return JSON.stringify({
    email: normalized,
    cooldownUntil: nowMs + clampedSeconds * 1000,
  } satisfies PendingPasswordResetCookiePayload);
}

/**
 * Parses and validates the pending password-reset cookie payload.
 */
export function parsePendingPasswordResetCookie(
  raw: string | undefined,
): PendingPasswordResetCookiePayload | null {
  if (!raw || typeof raw !== "string") {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }

    const candidate = parsed as Partial<PendingPasswordResetCookiePayload>;
    if (typeof candidate.email !== "string") {
      return null;
    }
    const normalized = normalizeEmail(candidate.email);
    if (!isValidEmail(normalized)) {
      return null;
    }

    if (
      typeof candidate.cooldownUntil !== "number" ||
      !Number.isFinite(candidate.cooldownUntil)
    ) {
      return null;
    }

    return {
      email: normalized,
      cooldownUntil: candidate.cooldownUntil,
    };
  } catch {
    return null;
  }
}

/**
 * Computes the initial resend cooldown without querying user records, avoiding
 * unauthenticated account-enumeration signals.
 */
export function getInitialPasswordResetCooldownSeconds(
  email: string,
  cookieRaw?: string,
  nowMs = Date.now(),
): number {
  const normalized = normalizeEmail(email);
  if (!isValidEmail(normalized)) {
    return 0;
  }

  const mem = peekRateLimit(
    "auth:recovery:cooldown",
    normalized,
    1,
    PASSWORD_RESET_RESEND_COOLDOWN_MS,
  );
  const memSeconds = mem.allowed
    ? 0
    : Math.min(PASSWORD_RESET_RESEND_COOLDOWN_SECONDS, mem.retryAfterSeconds);

  const parsedCookie = parsePendingPasswordResetCookie(cookieRaw);
  let cookieSeconds = 0;
  if (
    parsedCookie &&
    parsedCookie.email === normalized &&
    parsedCookie.cooldownUntil > nowMs
  ) {
    cookieSeconds = Math.min(
      PASSWORD_RESET_RESEND_COOLDOWN_SECONDS,
      Math.ceil((parsedCookie.cooldownUntil - nowMs) / 1000),
    );
  }

  return Math.max(memSeconds, cookieSeconds);
}
