// Centralized authentication & token lifecycle configuration.
// Server & Edge runtime safe. Client components should import from ./constants.

import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  TOKEN_REVALIDATE_MS,
} from "./constants";

export { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, TOKEN_REVALIDATE_MS };

export const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60; // 7 days
export const SESSION_UPDATE_AGE_SECONDS = 24 * 60 * 60; // 24 hours
export const AUTH_SNAPSHOT_CACHE_TTL_MS = 15 * 1000; // 15 seconds
export const CLOCK_SKEW_TOLERANCE_MS = 5 * 1000; // 5 seconds
export const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000; // 1 hour
export const PASSWORD_ROTATION_TOKEN_TTL_MS = 60 * 1000; // 1 minute

export const BCRYPT_COST = 12;

export const SESSION_COOKIE_NAMES = [
  "__Secure-next-auth.session-token",
  "next-auth.session-token",
] as const;

export const RATE_LIMITS = {
  credentialsIp: { max: 10, windowMs: 60_000 },
  credentialsEmail: { max: 5, windowMs: 15 * 60_000 },
  registerIp: { max: 10, windowMs: 60_000 },
  verifyTokenIp: { max: 20, windowMs: 15 * 60_000 },
  verifyResendIp: { max: 15, windowMs: 60 * 60_000 },
  recoveryEmail: { max: 3, windowMs: 15 * 60_000 },
  recoveryIp: { max: 10, windowMs: 15 * 60_000 },
  resetIp: { max: 10, windowMs: 15 * 60_000 },
} as const;

const DEV_AUTH_SECRET = "riffcommerce-dev-auth-secret-do-not-use-in-prod";
const DEV_INVOICE_SECRET = "riffcommerce-invoice-access-v1";

function pushUniqueSecret(list: string[], candidate: string | undefined): void {
  const trimmed = candidate?.trim();
  if (trimmed && !list.includes(trimmed)) {
    list.push(trimmed);
  }
}

export function getAuthSecret(): string {
  const secret = process.env.NEXTAUTH_SECRET;
  if (secret && secret.trim().length > 0) {
    return secret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "NEXTAUTH_SECRET must be configured in production.",
    );
  }
  return DEV_AUTH_SECRET;
}

export function getAuthVerificationSecrets(): string[] {
  const secrets = [getAuthSecret()];
  pushUniqueSecret(secrets, process.env.NEXTAUTH_SECRET_PREVIOUS);
  return secrets;
}

export function getInvoiceSecret(): string {
  const secret =
    process.env.INVOICE_ACCESS_SECRET || process.env.NEXTAUTH_SECRET;
  if (secret && secret.trim().length > 0) {
    return secret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "INVOICE_ACCESS_SECRET or NEXTAUTH_SECRET must be configured in production.",
    );
  }
  return DEV_INVOICE_SECRET;
}

export function getInvoiceVerificationSecrets(): string[] {
  const primary = getInvoiceSecret();
  const secrets = [primary];
  pushUniqueSecret(secrets, process.env.INVOICE_ACCESS_SECRET_PREVIOUS);
  if (!process.env.INVOICE_ACCESS_SECRET?.trim()) {
    pushUniqueSecret(secrets, process.env.NEXTAUTH_SECRET_PREVIOUS);
  }
  return secrets;
}

export function getAppBaseUrl(): string {
  const configured =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXTAUTH_URL ||
    (process.env.NODE_ENV === "development"
      ? "http://localhost:3000"
      : "https://riff.shop");

  return configured.replace(/\/+$/, "");
}
