// src/lib/payments/paystack/settlements.query.ts
//
// Read-only Paystack T+1 settlement & online sales summary query for sellers.
// Uses exact integer kobo arithmetic from `./split-math`.

import { prisma } from "@/src/lib/prisma";
import type { OrderPaymentAttemptStatusValue } from "./orders.service";
import { fromKobo, toKobo } from "./split-math";

export interface VendorSettlementRowDTO {
  id: string;
  orderId: string;
  orderReference: string;
  paymentReference: string;
  grossAmount: string;
  platformFeeAmount: string;
  gatewayFeeAmount: string | null;
  totalFeeAmount: string;
  vendorNetAmount: string;
  currency: string;
  channel: string | null;
  status: OrderPaymentAttemptStatusValue;
  paidAt: string | null;
  createdAt: string;
}

export interface VendorSettlementSummaryDTO {
  totalOnlineSalesAmount: string;
  paidOrdersCount: number;
  estimatedNetSettledAmount: string;
  pendingOrDisputedCount: number;
  pendingCount: number;
  disputedCount: number;
  refundedCount: number;
  pendingOrDisputedAmount: string;
  recentSettlements: VendorSettlementRowDTO[];
}

function safeToKobo(
  value: string | number | { toString(): string } | null | undefined,
): number {
  if (value === null || value === undefined) return 0;
  try {
    return toKobo(value);
  } catch {
    return 0;
  }
}

export async function getVendorSettlementSummary(
  storeId: string,
): Promise<VendorSettlementSummaryDTO> {
  const attempts = await prisma.orderPaymentAttempt.findMany({
    where: { storeId },
    orderBy: { createdAt: "desc" },
    take: 200,
    select: {
      id: true,
      orderId: true,
      reference: true,
      grossAmount: true,
      platformFeeAmount: true,
      gatewayFeeAmount: true,
      vendorNetAmount: true,
      feeBearer: true,
      currency: true,
      status: true,
      channel: true,
      paidAt: true,
      createdAt: true,
      order: {
        select: {
          reference: true,
        },
      },
    },
  });

  let totalOnlineSalesKobo = 0;
  let paidOrdersCount = 0;
  let estimatedNetSettledKobo = 0;
  let pendingOrDisputedCount = 0;
  let pendingCount = 0;
  let disputedCount = 0;
  let refundedCount = 0;
  let pendingOrDisputedKobo = 0;

  for (const attempt of attempts) {
    const grossKobo = safeToKobo(attempt.grossAmount);
    const platformFeeKobo = safeToKobo(attempt.platformFeeAmount);
    const gatewayFeeKobo = safeToKobo(attempt.gatewayFeeAmount);

    if (attempt.status === "SUCCEEDED") {
      totalOnlineSalesKobo += grossKobo;
      paidOrdersCount += 1;

      const netKobo =
        attempt.vendorNetAmount !== null
          ? safeToKobo(attempt.vendorNetAmount)
          : Math.max(0, grossKobo - platformFeeKobo - gatewayFeeKobo);
      estimatedNetSettledKobo += netKobo;
    } else if (
      attempt.status === "PENDING" ||
      attempt.status === "REFUND_PENDING" ||
      attempt.status === "DISPUTED"
    ) {
      pendingOrDisputedCount += 1;
      pendingOrDisputedKobo += grossKobo;
      if (attempt.status === "DISPUTED") {
        disputedCount += 1;
      } else {
        pendingCount += 1;
      }
    } else if (attempt.status === "REFUNDED") {
      refundedCount += 1;
    }
  }

  const relevantAttempts = attempts.filter((a) =>
    ["SUCCEEDED", "REFUND_PENDING", "REFUNDED", "DISPUTED", "PENDING"].includes(
      a.status,
    ),
  );
  const displayAttempts = (
    relevantAttempts.length > 0 ? relevantAttempts : attempts
  ).slice(0, 25);

  const recentSettlements: VendorSettlementRowDTO[] = displayAttempts.map(
    (attempt) => {
      const grossKobo = safeToKobo(attempt.grossAmount);
      const platformFeeKobo = safeToKobo(attempt.platformFeeAmount);
      const gatewayFeeKobo =
        attempt.gatewayFeeAmount !== null
          ? safeToKobo(attempt.gatewayFeeAmount)
          : null;
      const totalFeeKobo = platformFeeKobo + (gatewayFeeKobo ?? 0);
      const vendorNetKobo =
        attempt.vendorNetAmount !== null
          ? safeToKobo(attempt.vendorNetAmount)
          : Math.max(0, grossKobo - totalFeeKobo);

      return {
        id: attempt.id,
        orderId: attempt.orderId,
        orderReference:
          attempt.order.reference || attempt.orderId.slice(0, 8),
        paymentReference: attempt.reference,
        grossAmount: fromKobo(grossKobo),
        platformFeeAmount: fromKobo(platformFeeKobo),
        gatewayFeeAmount:
          gatewayFeeKobo !== null ? fromKobo(gatewayFeeKobo) : null,
        totalFeeAmount: fromKobo(totalFeeKobo),
        vendorNetAmount: fromKobo(vendorNetKobo),
        currency: attempt.currency || "NGN",
        channel: attempt.channel,
        status: attempt.status as OrderPaymentAttemptStatusValue,
        paidAt: attempt.paidAt ? attempt.paidAt.toISOString() : null,
        createdAt: attempt.createdAt.toISOString(),
      };
    },
  );

  return {
    totalOnlineSalesAmount: fromKobo(totalOnlineSalesKobo),
    paidOrdersCount,
    estimatedNetSettledAmount: fromKobo(estimatedNetSettledKobo),
    pendingOrDisputedCount,
    pendingCount,
    disputedCount,
    refundedCount,
    pendingOrDisputedAmount: fromKobo(pendingOrDisputedKobo),
    recentSettlements,
  };
}
