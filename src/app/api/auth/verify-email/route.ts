import { NextRequest, NextResponse } from "next/server";
import { getAppBaseUrl, RATE_LIMITS } from "@/src/lib/auth/config";
import { verifyEmailVerificationToken } from "@/src/lib/auth/email-verification";
import { checkRateLimit, getClientIp } from "@/src/lib/auth/rate-limit";

export const dynamic = "force-dynamic";

/**
 * NEVER consume verification tokens on GET (protects against email link scanners
 * and browser prefetchers). Redirects browser hits to `/verify-email` so the
 * interactive page submits a POST / Server Action.
 */
export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token")?.trim() ?? "";
  const acceptsHtml = req.headers.get("accept")?.includes("text/html") ?? false;

  if (acceptsHtml) {
    const baseUrl = getAppBaseUrl();
    const targetUrl = token
      ? `${baseUrl}/verify-email?token=${encodeURIComponent(token)}`
      : `${baseUrl}/verify-email`;
    return NextResponse.redirect(targetUrl);
  }

  return NextResponse.json(
    { ok: false, error: "Use POST to verify email tokens." },
    { status: 405, headers: { Allow: "POST" } },
  );
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const ipRate = checkRateLimit(
    "auth:verify-token:ip",
    ip,
    RATE_LIMITS.verifyTokenIp.max,
    RATE_LIMITS.verifyTokenIp.windowMs,
  );
  if (!ipRate.allowed) {
    return NextResponse.json(
      { ok: false, reason: "INVALID", error: "Too many verification attempts." },
      {
        status: 429,
        headers: { "Retry-After": String(ipRate.retryAfterSeconds) },
      },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, reason: "INVALID", error: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  if (
    typeof rawBody !== "object" ||
    rawBody === null ||
    Array.isArray(rawBody) ||
    typeof (rawBody as { token?: unknown }).token !== "string"
  ) {
    return NextResponse.json(
      { ok: false, reason: "INVALID", error: "Verification token is required." },
      { status: 400 },
    );
  }

  const token = (rawBody as { token: string }).token;
  const result = await verifyEmailVerificationToken(token);

  if (!result.ok) {
    return NextResponse.json(
      {
        ok: false,
        verified: false,
        reason: result.reason,
        email: result.email,
      },
      { status: 400 },
    );
  }

  return NextResponse.json(
    {
      ok: true,
      verified: true,
      redirectTo: result.redirectTo,
      alreadyVerified: Boolean(result.alreadyVerified),
    },
    { status: 200 },
  );
}
