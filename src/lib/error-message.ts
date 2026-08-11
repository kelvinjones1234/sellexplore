// src/lib/error-message.ts
//
// Turns an unknown thrown value into a client-safe message. Intentional,
// user-facing errors (new Error("Coupon code is invalid.")) pass through,
// while low-level internals — Prisma/DB messages, provider stack noise — are
// replaced with a generic fallback so nothing leaks to the browser.

const INTERNAL_MARKERS = [
  /prisma/i,
  /PrismaClient/i,
  /database/i,
  /relation /i,
  /node_modules/i,
  /cannot read propert/i,
  /undefined is not/i,
];

function looksInternal(error: Error): boolean {
  const name = error.name || "";
  if (name.includes("Prisma")) return true;

  const code = (error as { code?: unknown }).code;
  if (typeof code === "string" && /^P\d{3,4}$/.test(code)) return true;

  const message = error.message || "";
  if (INTERNAL_MARKERS.some((re) => re.test(message))) return true;

  const stack = error.stack || "";
  if (stack.includes("node_modules")) return true;

  return false;
}

export function errorMessage(
  error: unknown,
  fallback = "Something went wrong.",
): string {
  if (error instanceof Error && error.message && !looksInternal(error)) {
    return error.message;
  }
  return fallback;
}
