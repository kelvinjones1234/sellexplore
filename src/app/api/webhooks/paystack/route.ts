// src/app/api/webhooks/paystack/route.ts
//
// Single source of truth for Paystack split order payment, refund, and dispute
// lifecycle events. Verifies Paystack-Signature / x-paystack-signature on raw
// body bytes, deduplicates atomically via PaymentWebhookEvent, and verifies
// transactions via GET /transaction/verify/{reference} before granting value.

import { after, NextRequest, NextResponse } from "next/server";
import { getPaystackConfig } from "@/src/lib/payments/config";
import { handlePaystackWebhookDelivery } from "@/src/lib/payments/paystack/orders.service";
import { verifyPaystackWebhookSignature } from "@/src/lib/payments/paystack/webhook-verify";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const rawBody = await req.text();

  let cfg: ReturnType<typeof getPaystackConfig>;
  try {
    cfg = getPaystackConfig();
  } catch (error) {
    console.error("Paystack webhook configuration error:", error);
    return NextResponse.json(
      { error: "Paystack configuration is missing" },
      { status: 500 },
    );
  }

  const sigRes = verifyPaystackWebhookSignature(rawBody, req.headers, {
    webhookSecret: cfg.webhookSecret,
    secretKey: cfg.secretKey,
  });

  if (!sigRes.valid) {
    return NextResponse.json(
      { error: "Invalid webhook signature", reason: sigRes.reason },
      { status: 401 },
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON webhook payload" },
      { status: 400 },
    );
  }

  if (
    !parsed ||
    typeof parsed !== "object" ||
    Array.isArray(parsed) ||
    typeof (parsed as Record<string, unknown>).event !== "string" ||
    !(parsed as Record<string, unknown>).data ||
    typeof (parsed as Record<string, unknown>).data !== "object"
  ) {
    return NextResponse.json(
      { error: "Invalid Paystack webhook event envelope" },
      { status: 400 },
    );
  }

  try {
    const outcome = await handlePaystackWebhookDelivery(parsed, {
      scheduleAfter: (task) => {
        after(task);
      },
    });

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
    console.error("Paystack webhook processing error:", error);
    return NextResponse.json(
      { error: "Webhook processing failed" },
      { status: 500 },
    );
  }
}
