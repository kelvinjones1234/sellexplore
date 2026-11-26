// src/app/api/webhooks/whatsapp/route.ts
import { NextRequest, NextResponse } from "next/server";
import { safeCompareSecret, verifyHmacSignature } from "@/src/lib/auth/tokens";

export async function GET(request: NextRequest) {
  const mode = request.nextUrl.searchParams.get("hub.mode");
  const token = request.nextUrl.searchParams.get("hub.verify_token");
  const challenge = request.nextUrl.searchParams.get("hub.challenge");

  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN;

  if (mode === "subscribe" && safeCompareSecret(verifyToken, token)) {
    // Meta requires the raw challenge string returned with an HTTP 200 status.
    return new NextResponse(challenge, { status: 200 });
  }

  return new NextResponse("Forbidden", { status: 403 });
}

// The WhatsApp app secret from the Meta dashboard ("App Secret" on the app's
// basic settings page). Used to verify the X-Hub-Signature-256 header on
// every inbound POST so forged messages are rejected.
function isSignatureValid(request: NextRequest, rawBody: Buffer): boolean {
  return verifyHmacSignature({
    payload: rawBody,
    signature: request.headers.get("x-hub-signature-256"),
    secret: process.env.WHATSAPP_APP_SECRET,
    algorithm: "sha256",
    prefix: "sha256=",
  });
}

export async function POST(request: NextRequest) {
  // Verify Meta's signature before trusting any inbound payload.
  const rawBody = Buffer.from(await request.arrayBuffer());
  if (!isSignatureValid(request, rawBody)) {
    return NextResponse.json({ success: false }, { status: 403 });
  }

  // Incoming messages and delivery receipts will land here eventually.
  const body = JSON.parse(rawBody.toString("utf8"));
  console.log("Incoming WhatsApp Webhook Payload:", body);
  return NextResponse.json({ success: true }, { status: 200 });
}
