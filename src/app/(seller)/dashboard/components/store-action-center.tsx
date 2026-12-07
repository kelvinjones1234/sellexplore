"use client";

import React from "react";
import Link from "next/link";
import {
  CheckCircle2Icon,
  ChevronRightIcon,
  CreditCardIcon,
} from "@/src/components/icons";
import type { SellerAttentionData } from "@/src/lib/seller/dashboard-overview";

interface StoreActionCenterProps {
  data: SellerAttentionData;
}

function getBachsBadge(data: SellerAttentionData): {
  label: string;
  classes: string;
  summary: string;
} {
  const status = data.bachsOnboardingStatus.toLowerCase();
  if (
    status === "active" &&
    data.bachsChargesEnabled &&
    data.bachsPayoutsEnabled
  ) {
    return {
      label: "Active",
      classes:
        "bg-[var(--dash-success-soft)] text-[var(--dash-success)] border-[var(--dash-success-border)]",
      summary: "Online checkout and bank payouts enabled",
    };
  }
  if (status === "restricted") {
    return {
      label: "Restricted",
      classes:
        "bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border-[var(--dash-danger-border)]",
      summary: "Action required to restore payouts",
    };
  }
  if (status === "pending") {
    return {
      label: "Pending",
      classes:
        "bg-[var(--dash-warning-soft)] text-[var(--dash-warning)] border-transparent",
      summary: "Verification in progress — check payout status",
    };
  }
  return {
    label: "Not connected",
    classes:
      "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)]",
    summary: "Connect your bank account to accept card & transfer payments",
  };
}

/**
 * Operational action queue for the seller dashboard.
 */
export default function StoreActionCenter({ data }: StoreActionCenterProps) {
  const bachs = getBachsBadge(data);

  const queueItems: Array<{
    key: string;
    title: string;
    description: string;
    href: string;
    tone: "danger" | "brand" | "neutral";
  }> = [];

  if (data.pendingOrders > 0) {
    queueItems.push({
      key: "pending-orders",
      title: `${data.pendingOrders} pending ${data.pendingOrders === 1 ? "order" : "orders"}`,
      description: "Awaiting confirmation or payment follow-up",
      href: "/dashboard/order?status=pending",
      tone: "brand",
    });
  }

  if (data.processingOrders > 0) {
    queueItems.push({
      key: "processing-orders",
      title: `${data.processingOrders} ${data.processingOrders === 1 ? "order" : "orders"} in progress`,
      description: "Ready to pack and mark as fulfilled",
      href: "/dashboard/order?status=processing",
      tone: "brand",
    });
  }

  if (data.failedPayouts > 0) {
    queueItems.push({
      key: "failed-payouts",
      title: `${data.failedPayouts} failed ${data.failedPayouts === 1 ? "payout" : "payouts"}`,
      description: "Check destination bank details and retry",
      href: "/dashboard/payment",
      tone: "danger",
    });
  }

  if (data.adminUnlistedProducts > 0) {
    queueItems.push({
      key: "admin-unlisted",
      title: `${data.adminUnlistedProducts} unlisted by moderation`,
      description: "Review affected products in your catalog",
      href: "/dashboard/product",
      tone: "danger",
    });
  }

  if (data.outOfStockProducts > 0) {
    queueItems.push({
      key: "out-of-stock",
      title: `${data.outOfStockProducts} out-of-stock ${data.outOfStockProducts === 1 ? "product" : "products"}`,
      description: "Restock inventory so shoppers can check out",
      href: "/dashboard/product",
      tone: "danger",
    });
  }

  if (data.lowStockProducts > 0) {
    queueItems.push({
      key: "low-stock",
      title: `${data.lowStockProducts} low-stock ${data.lowStockProducts === 1 ? "item" : "items"}`,
      description: "5 or fewer units left in inventory",
      href: "/dashboard/product",
      tone: "neutral",
    });
  }

  if (data.maintenanceMode) {
    queueItems.push({
      key: "maintenance-mode",
      title: "Storefront in maintenance mode",
      description: "Your public store is hidden from customers",
      href: "/dashboard/store-settings",
      tone: "neutral",
    });
  }

  if (data.activeDeliveryAreas === 0) {
    queueItems.push({
      key: "delivery-areas",
      title: "No active delivery zones",
      description: "Add shipping locations and fees for checkout",
      href: "/dashboard/store-settings/delivery-areas",
      tone: "neutral",
    });
  }

  return (
    <div className="dash-card shadow-none p-4 sm:p-5 flex flex-col h-full space-y-3.5">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2">
          <h2 className="dash-section-title">Action Center</h2>
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-medium tabular-nums border ${
              data.totalActionableCount > 0
                ? "bg-[var(--dash-brand)] text-white border-transparent"
                : "bg-[var(--dash-success)] text-white border-transparent"
            }`}
          >
            {data.totalActionableCount > 0
              ? `${data.totalActionableCount} to review`
              : "All caught up"}
          </span>
        </div>
        <p className="dash-body-sm mt-0.5">
          Orders to fulfill, stock alerts, and store readiness.
        </p>
      </div>

      {/* Bachs Connect Payouts Strip */}
      <Link
        href="/dashboard/payment"
        className="p-3 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] flex items-center justify-between gap-3 hover:bg-[var(--dash-surface-inset)] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-[8px] bg-[var(--dash-surface)] border border-[var(--dash-border)] flex items-center justify-center text-[var(--dash-ink-secondary)] shrink-0">
            <CreditCardIcon className="w-4 h-4" strokeWidth={1.6} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <p className="text-[12.5px] font-medium text-[var(--dash-ink)] truncate">
                Bachs Payouts
              </p>
              <span
                className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium border ${bachs.classes}`}
              >
                {bachs.label}
              </span>
            </div>
            <p className="text-[11.5px] text-[var(--dash-ink-tertiary)] truncate mt-0.5">
              {bachs.summary}
            </p>
          </div>
        </div>

        <ChevronRightIcon
          className="w-4 h-4 text-[var(--dash-ink-tertiary)] shrink-0"
          strokeWidth={1.75}
        />
      </Link>

      {/* Action Queue */}
      {queueItems.length === 0 ? (
        <div className="flex-1 rounded-[12px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] p-5 flex flex-col items-center justify-center text-center">
          <CheckCircle2Icon
            className="w-6 h-6 text-[var(--dash-success)] mb-2"
            strokeWidth={1.75}
          />
          <p className="dash-item-title">Everything is on track</p>
          <p className="dash-body-sm mt-1">
            No pending orders, stock alerts, or configuration gaps need
            attention.
          </p>
        </div>
      ) : (
        <div className="rounded-[10px] border border-[var(--dash-border)] bg-[var(--dash-surface)] divide-y divide-[var(--dash-border)] overflow-hidden max-h-[260px] overflow-y-auto">
          {queueItems.map((item) => {
            const dotColor =
              item.tone === "danger"
                ? "bg-[var(--dash-danger)]"
                : item.tone === "brand"
                  ? "bg-[var(--dash-brand)]"
                  : "bg-[var(--dash-ink-muted)]";

            return (
              <Link
                key={item.key}
                href={item.href}
                className="px-3 py-2.5 flex items-center justify-between gap-2.5 hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--dash-brand)]"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <span
                    aria-hidden="true"
                    className={`w-2 h-2 rounded-full shrink-0 mt-1.5 ${dotColor}`}
                  />
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-medium text-[var(--dash-ink)] truncate tabular-nums">
                      {item.title}
                    </p>
                    <p className="text-[11.5px] text-[var(--dash-ink-tertiary)] truncate mt-0.5">
                      {item.description}
                    </p>
                  </div>
                </div>

                <ChevronRightIcon
                  className="w-4 h-4 text-[var(--dash-ink-tertiary)] shrink-0"
                  strokeWidth={1.75}
                />
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
