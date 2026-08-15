// src/app/api/webhooks/whatsapp/route.ts
import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "crypto";

export async function GET(request: NextRequest) {
  const mode = request.nextUrl.searchParams.get("hub.mode");
  const token = request.nextUrl.searchParams.get("hub.verify_token");
  const challenge = request.nextUrl.searchParams.get("hub.challenge");

  // Secret string stored in .env (WHATSAAPP_VERIFY_TOKEN).
  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN;

  if (mode === "subscribe" && token === verifyToken) {
    // Meta requires the raw challenge string returned with an HTTP 200 status.
    return new NextResponse(challenge, { status: 200 });
  }

  return new NextResponse("Forbidden", { status: 403 });
}

// The WhatsApp app secret from the Meta dashboard ("App Secret" on the app's
// basic settings page). Used to verify the X-Hub-Signature-256 header on
// every inbound POST so forged messages are rejected.
function isSignatureValid(request: NextRequest, rawBody: Buffer): boolean {
  const appSecret = process.env.WHATSAPP_APP_SECRET;
  const signature = request.headers.get("x-hub-signature-256");
  if (!appSecret || !signature) return false;

  const expected = createHmac("sha256", appSecret)
    .update(rawBody)
    .digest("hex");
  const received = signature.replace(/^sha256=/, "");

  const expectedBuf = Buffer.from(expected);
  const receivedBuf = Buffer.from(received);
  if (expectedBuf.length !== receivedBuf.length) return false;

  return timingSafeEqual(expectedBuf, receivedBuf);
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