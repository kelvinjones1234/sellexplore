// src/app/api/webhooks/paystack/route.ts
//
// Single source of truth for Paystack split order payment, refund, and dispute
// lifecycle events. Verifies Paystack-Signature / x-paystack-signature on raw
// body bytes, deduplicates atomically via PaymentWebhookEvent, and verifies
// transactions via GET /transaction/verify/{reference} before granting value.

import { after, NextRequest, NextResponse } from "next/server";
import { getAppBaseUrl } from "@/src/lib/auth/config";
import { sendModerationAlertEmail } from "@/src/lib/email/notifications";
import { getPlatformSettings } from "@/src/lib/platform-settings";
import { prisma } from "@/src/lib/prisma";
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

    if (outcome.status === "processed" && outcome.disputeMeta) {
      const dispute = outcome.disputeMeta;

      after(async () => {
        try {
          const [store, disputedCount, platformSettings] = await Promise.all([
            prisma.store.findUnique({
              where: { id: dispute.storeId },
              select: {
                id: true,
                store_name: true,
                contactEmail: true,
                owner: { select: { name: true, email: true } },
              },
            }),
            prisma.orderPaymentAttempt.count({
              where: { storeId: dispute.storeId, status: "DISPUTED" },
            }),
            getPlatformSettings(),
          ]);

          if (!store) return;

          const reportCount = Math.max(1, disputedCount);
          const ownerEmail =
            store.owner.email?.trim() || store.contactEmail?.trim();

          if (ownerEmail) {
            const ownerRes = await sendModerationAlertEmail({
              to: ownerEmail,
              toName: store.owner.name,
              recipientName: store.owner.name,
              storeName: store.store_name,
              reportCount,
              adminOrStoreUrl: `${getAppBaseUrl()}/dashboard/orders`,
              metadata: {
                storeId: dispute.storeId,
                orderId: dispute.orderId,
                disputeId: dispute.disputeId,
                priority: dispute.priority,
                audience: "vendor",
              },
            });
            if (!ownerRes.ok) {
              console.error(
                "[webhooks/paystack] vendor dispute alert email failed:",
                ownerRes.error,
              );
            }
          }

          const opsEmail = platformSettings.reportNotificationEmail?.trim();
          if (opsEmail && opsEmail.toLowerCase() !== ownerEmail?.toLowerCase()) {
            const opsRes = await sendModerationAlertEmail({
              to: opsEmail,
              toName: "Riff Moderation Team",
              recipientName: "Riff Moderation Team",
              storeName: store.store_name,
              reportCount,
              adminOrStoreUrl: `${getAppBaseUrl()}/admin/stores/${dispute.storeId}`,
              metadata: {
                storeId: dispute.storeId,
                orderId: dispute.orderId,
                disputeId: dispute.disputeId,
                priority: dispute.priority,
                audience: "admin",
              },
            });
            if (!opsRes.ok) {
              console.error(
                "[webhooks/paystack] admin dispute alert email failed:",
                opsRes.error,
              );
            }
          }
        } catch (emailErr: unknown) {
          console.error(
            "[webhooks/paystack] dispute alert email error:",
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
    console.error("Paystack webhook processing error:", error);
    return NextResponse.json(
      { error: "Webhook processing failed" },
      { status: 500 },
    );
  }
}
