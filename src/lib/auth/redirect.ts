// Client-safe callback URL sanitizer to prevent open-redirect and auth loops.

const BLOCKED_AUTH_PREFIXES = [
  "/signin",
  "/signup",
  "/onboarding",
  "/password-recovery",
];

const CONTROL_CHAR_REGEX = /[\u0000-\u001f\u007f]/;

export function sanitizeCallbackUrl(
  rawUrl: string | null | undefined,
  fallback = "/dashboard",
): string {
  if (!rawUrl || typeof rawUrl !== "string") {
    return fallback;
  }

  const trimmed = rawUrl.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    CONTROL_CHAR_REGEX.test(trimmed)
  ) {
    return fallback;
  }

  if (trimmed === "/api" || trimmed.startsWith("/api/")) {
    return fallback;
  }

  if (
    BLOCKED_AUTH_PREFIXES.some(
      (prefix) =>
        trimmed === prefix ||
        trimmed.startsWith(`${prefix}/`) ||
        trimmed.startsWith(`${prefix}?`),
    )
  ) {
    return fallback;
  }

  return trimmed;
}
