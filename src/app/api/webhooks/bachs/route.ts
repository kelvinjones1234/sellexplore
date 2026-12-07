// src/app/api/webhooks/bachs/route.ts
//
// Single source of truth for Bachs SaaS Subscription & Invoice lifecycle events.
// Verifies X-Bachs-Signature-V2 on raw body bytes and deduplicates atomically via
// PaymentWebhookEvent (`dedupeKey = "bachs:" + event.id`).

import { NextRequest, NextResponse } from "next/server";
import { getBachsWebhookSecret } from "@/src/lib/payments/config";
import { constructBachsWebhookEvent } from "@/src/lib/payments/bachs/webhook-verify";
import { handleBachsWebhookDelivery } from "@/src/lib/payments/bachs/subscriptions.service";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const rawBody = await req.text();

  let secret: string;
  try {
    secret = getBachsWebhookSecret();
  } catch (error) {
    console.error("Bachs webhook secret configuration error:", error);
    return NextResponse.json(
      { error: "Webhook secret is not configured" },
      { status: 500 },
    );
  }

  const constructed = constructBachsWebhookEvent(rawBody, req.headers, secret);
  if (!constructed.valid) {
    const isPayloadError =
      constructed.reason === "invalid_json" ||
      constructed.reason === "invalid_event_envelope";
    return NextResponse.json(
      {
        error: isPayloadError
          ? "Invalid webhook payload"
          : "Invalid webhook signature",
        reason: constructed.reason,
      },
      { status: isPayloadError ? 400 : 401 },
    );
  }

  try {
    const outcome = await handleBachsWebhookDelivery(constructed.event);
    if (outcome.status === "failed") {
      return NextResponse.json(
        { error: outcome.reason ?? "Webhook processing failed" },
        { status: 500 },
      );
    }

    return NextResponse.json({
      received: true,
      status: outcome.status,
      duplicate: outcome.status === "duplicate",
    });
  } catch (error) {
    console.error("Bachs SaaS webhook processing error:", error);
    return NextResponse.json(
      { error: "Webhook processing failed" },
      { status: 500 },
    );
  }
}
