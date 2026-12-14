import { NextRequest, NextResponse } from "next/server";
import { getAppBaseUrl } from "@/src/lib/auth/config";
import { consumeEmailVerificationToken } from "@/src/lib/email/verification";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") ?? "";
  const result = await consumeEmailVerificationToken(token);
  const acceptsHtml = req.headers.get("accept")?.includes("text/html") ?? false;

  if (acceptsHtml) {
    const targetUrl = result.ok
      ? `${getAppBaseUrl()}/dashboard?emailVerified=1`
      : `${getAppBaseUrl()}/login?emailVerifyError=invalid`;
    return NextResponse.redirect(targetUrl);
  }

  if (!result.ok) {
    return NextResponse.json(
      { verified: false, error: result.error },
      { status: 400 },
    );
  }

  return NextResponse.json({ verified: true }, { status: 200 });
}

export async function POST(req: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json(
      { verified: false, error: "Invalid JSON request body." },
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
      { verified: false, error: "Verification token is required." },
      { status: 400 },
    );
  }

  const token = (rawBody as { token: string }).token;
  const result = await consumeEmailVerificationToken(token);

  if (!result.ok) {
    return NextResponse.json(
      { verified: false, error: result.error },
      { status: 400 },
    );
  }

  return NextResponse.json({ verified: true }, { status: 200 });
}
