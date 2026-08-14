// src/app/api/webhooks/whatsapp/route.ts
import { NextRequest, NextResponse } from "next/server";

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

export async function POST(request: NextRequest) {
  // Incoming messages and delivery receipts will land here eventually.
  const body = await request.json();
  console.log("Incoming WhatsApp Webhook Payload:", body);
  return NextResponse.json({ success: true }, { status: 200 });
}