import { NextRequest, NextResponse } from "next/server";
import { getAuthUserId } from "@/src/lib/auth";
import { resendVerificationEmail } from "@/src/lib/email/verification";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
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
    result = await resendVerificationEmail({ email: rawEmail });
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
    result = await resendVerificationEmail({ userId });
  }

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.rateLimited ? 429 : 400 },
    );
  }

  return NextResponse.json({ ok: true, message: result.message }, { status: 200 });
}
