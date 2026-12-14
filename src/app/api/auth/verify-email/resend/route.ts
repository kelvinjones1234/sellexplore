import { NextRequest, NextResponse } from "next/server";
import { getAuthUserId } from "@/src/lib/auth";
import { RATE_LIMITS } from "@/src/lib/auth/config";
import { resendEmailVerificationLink } from "@/src/lib/auth/email-verification";
import { checkRateLimit, getClientIp } from "@/src/lib/auth/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const ipRate = checkRateLimit(
    "auth:verify-resend:ip",
    ip,
    RATE_LIMITS.verifyResendIp.max,
    RATE_LIMITS.verifyResendIp.windowMs,
  );
  if (!ipRate.allowed) {
    return NextResponse.json(
      {
        error:
          "Too many verification requests. Please wait a few minutes and try again.",
      },
      {
        status: 429,
        headers: { "Retry-After": String(ipRate.retryAfterSeconds) },
      },
    );
  }

  let rawEmail: string | undefined;
  try {
    const body = (await req.json()) as unknown;
    if (
      typeof body === "object" &&
      body !== null &&
      !Array.isArray(body) &&
      typeof (body as { email?: unknown }).email === "string"
    ) {
      const candidate = (body as { email: string }).email.trim();
      if (candidate) {
        rawEmail = candidate;
      }
    }
  } catch {
    // Allow empty body when called by an authenticated session.
  }

  let result;
  if (rawEmail) {
    result = await resendEmailVerificationLink({ email: rawEmail });
  } else {
    let userId: string;
    try {
      userId = await getAuthUserId();
    } catch {
      return NextResponse.json(
        { error: "Email address is required." },
        { status: 400 },
      );
    }
    result = await resendEmailVerificationLink({ userId });
  }

  if (!result.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: result.error,
        retryAfterSeconds: result.retryAfterSeconds,
      },
      {
        status: result.rateLimited ? 429 : 400,
        headers:
          result.rateLimited && result.retryAfterSeconds
            ? { "Retry-After": String(result.retryAfterSeconds) }
            : undefined,
      },
    );
  }

  return NextResponse.json(
    {
      ok: true,
      alreadyVerified: Boolean(result.alreadyVerified),
      cooldownSeconds: result.cooldownSeconds,
      message: result.message,
    },
    { status: 200 },
  );
}
