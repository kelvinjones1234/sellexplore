// src/app/api/webhooks/bachs/route.ts
//
// Single source of truth for Bachs SaaS Subscription & Invoice lifecycle events.
// Verifies X-Bachs-Signature-V2 on raw body bytes and deduplicates atomically via
// PaymentWebhookEvent (`dedupeKey = "bachs:" + event.id`).

import { after, NextRequest, NextResponse } from "next/server";
import { getAppBaseUrl } from "@/src/lib/auth/config";
import { sendPlanExpiryEmail } from "@/src/lib/email/notifications";
import { prisma } from "@/src/lib/prisma";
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

    if (
      outcome.status === "processed" &&
      outcome.storeId &&
      (outcome.subscriptionStatus === "PAST_DUE" ||
        outcome.subscriptionStatus === "UNPAID" ||
        outcome.subscriptionStatus === "CANCELED")
    ) {
      const storeId = outcome.storeId;
      const subscriptionStatus = outcome.subscriptionStatus;
      const planTier = outcome.planTier;
      const eventId = outcome.eventId;
      const eventType = outcome.eventType;

      after(async () => {
        try {
          const store = await prisma.store.findUnique({
            where: { id: storeId },
            select: {
              id: true,
              store_name: true,
              contactEmail: true,
              plan: true,
              planExpiresAt: true,
              owner: { select: { name: true, email: true } },
            },
          });
          if (!store) return;

          const recipientEmail =
            store.owner.email?.trim() || store.contactEmail?.trim();
          if (!recipientEmail) return;

          const daysRemaining =
            subscriptionStatus === "PAST_DUE" && store.planExpiresAt
              ? Math.max(
                  0,
                  Math.ceil(
                    (store.planExpiresAt.getTime() - Date.now()) / 86_400_000,
                  ),
                )
              : 0;

          const emailResult = await sendPlanExpiryEmail({
            to: recipientEmail,
            toName: store.owner.name,
            vendorName: store.owner.name,
            planName: planTier ?? store.plan,
            daysRemaining,
            billingUrl: `${getAppBaseUrl()}/dashboard/subscription`,
            metadata: {
              storeId: store.id,
              eventId,
              eventType,
              subscriptionStatus,
            },
          });
          if (!emailResult.ok) {
            console.error(
              "[webhooks/bachs] plan alert email failed:",
              emailResult.error,
            );
          }
        } catch (emailErr: unknown) {
          console.error(
            "[webhooks/bachs] plan alert email error:",
            emailErr instanceof Error ? emailErr.message : "unknown",
          );
        }
      });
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
