"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  adminRefundPaystackOrderAction,
  adminRetryFailedWebhookAction,
  adminSyncSubaccountStatusAction,
  getAdminHybridPaymentsOverview,
} from "@/src/actions/admin-payments.actions";
import {
  AlertTriangleIcon,
  ArrowUpRightIcon,
  BadgeCheckIcon,
  BanknoteIcon,
  CheckCircle2Icon,
  ClockIcon,
  CreditCardIcon,
  EyeIcon,
  LandmarkIcon,
  Loader2Icon,
  MessageCircleIcon,
  RefreshCwIcon,
  ShieldCheckIcon,
} from "@/src/components/icons";
import { useToast } from "@/src/context/toast-context";
import type { UserRole } from "@/src/lib/auth/roles";
import type { AdminHybridPaymentsOverviewDTO } from "@/src/lib/payments/admin-payments.service";
import AdminPageHeader from "../../components/admin-page-header";
import {
  buildFounderWhatsAppLink,
  formatDisputeDeadline,
  formatLagosDateShort,
  formatLagosDateTime,
  formatNgn,
  getAttemptStatusBadge,
  getSubscriptionStatusBadge,
  getWebhookStatusBadge,
} from "./payments-format";
import StarterCapBanner from "./starter-cap-banner";

type HubTabKey = "subaccounts" | "subscriptions" | "disputes" | "webhooks";
type WebhookProviderFilter = "ALL" | "BACHS" | "PAYSTACK";

interface AdminPaymentsHubClientProps {
  initialOverview: AdminHybridPaymentsOverviewDTO | null;
  initialError: string | null;
  actorRole: UserRole;
}

export default function AdminPaymentsHubClient({
  initialOverview,
  initialError,
  actorRole,
}: AdminPaymentsHubClientProps) {
  const { showToast } = useToast();
  const isSuperAdmin = actorRole === "SUPER_ADMIN";

  const [overview, setOverview] =
    useState<AdminHybridPaymentsOverviewDTO | null>(initialOverview);
  const [loadError, setLoadError] = useState<string | null>(initialError);
  const [refreshing, setRefreshing] = useState(false);

  const [activeTab, setActiveTab] = useState<HubTabKey>(() => {
    if (initialOverview && initialOverview.disputes.openCount > 0) {
      return "disputes";
    }
    return "subaccounts";
  });
  const [webhookFilter, setWebhookFilter] =
    useState<WebhookProviderFilter>("ALL");

  const [syncingStoreId, setSyncingStoreId] = useState<string | null>(null);
  const [retryingEventId, setRetryingEventId] = useState<string | null>(null);

  const [inspectedOrderId, setInspectedOrderId] = useState<string | null>(null);
  const [refundOrderId, setRefundOrderId] = useState<string | null>(null);
  const [refundReason, setRefundReason] = useState("");
  const [refundSubmitting, setRefundSubmitting] = useState(false);

  const refreshOverview = async (silent = false) => {
    setRefreshing(true);
    setLoadError(null);
    try {
      const res = await getAdminHybridPaymentsOverview();
      if (!res.success) {
        setLoadError(res.error);
        if (!silent) {
          showToast("Refresh failed", res.error, "error");
        }
        return;
      }
      setOverview(res.overview);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Could not refresh hybrid payments overview.";
      setLoadError(msg);
      if (!silent) {
        showToast("Refresh failed", msg, "error");
      }
    } finally {
      setRefreshing(false);
    }
  };

  const handleSyncSubaccount = async (storeId: string, storeName: string) => {
    setSyncingStoreId(storeId);
    try {
      const res = await adminSyncSubaccountStatusAction(storeId);
      if (!res.success) {
        showToast("Subaccount sync failed", res.error, "error");
        return;
      }
      showToast(
        res.subaccount.isVerified ? "Subaccount verified" : "Status synced",
        res.subaccount.isVerified
          ? `${storeName} is now verified for Paystack T+1 payouts.`
          : `${storeName} is still pending verification on Paystack Dashboard.`,
        res.subaccount.isVerified ? "success" : "info",
      );
      await refreshOverview(true);
    } catch (err) {
      showToast(
        "Subaccount sync failed",
        err instanceof Error
          ? err.message
          : "Could not sync Paystack subaccount.",
        "error",
      );
    } finally {
      setSyncingStoreId(null);
    }
  };

  const handleConfirmRefund = async (orderId: string) => {
    const cleanReason = refundReason.trim();
    if (cleanReason.length < 3) {
      showToast(
        "Refund reason required",
        "Enter at least 3 characters explaining the Paystack refund.",
        "error",
      );
      return;
    }

    setRefundSubmitting(true);
    try {
      const res = await adminRefundPaystackOrderAction(orderId, cleanReason);
      if (!res.success) {
        showToast("Refund failed", res.error, "error");
        return;
      }
      showToast(
        "Paystack refund initiated",
        `Refund ${res.refund.refundId} (${res.refund.refundStatus}) submitted for ${formatNgn(res.refund.amount)}.`,
        "success",
      );
      setRefundOrderId(null);
      setRefundReason("");
      await refreshOverview(true);
    } catch (err) {
      showToast(
        "Refund failed",
        err instanceof Error
          ? err.message
          : "Could not process Paystack refund.",
        "error",
      );
    } finally {
      setRefundSubmitting(false);
    }
  };

  const handleRetryWebhook = async (eventId: string, eventType: string) => {
    setRetryingEventId(eventId);
    try {
      const res = await adminRetryFailedWebhookAction(eventId);
      if (!res.success) {
        showToast("Webhook retry failed", res.error, "error");
        return;
      }
      if (res.result.status === "failed") {
        showToast(
          "Webhook retry failed",
          res.result.reason ?? `${eventType} failed again on replay.`,
          "error",
        );
      } else {
        showToast(
          "Webhook replayed",
          `${eventType} (${res.result.provider}) marked ${res.result.status}.`,
          "success",
        );
      }
      await refreshOverview(true);
    } catch (err) {
      showToast(
        "Webhook retry failed",
        err instanceof Error ? err.message : "Could not retry webhook event.",
        "error",
      );
    } finally {
      setRetryingEventId(null);
    }
  };

  const unifiedWebhooks = useMemo(() => {
    if (!overview) return [];
    const base =
      overview.recentWebhooks.length > 0
        ? overview.recentWebhooks
        : overview.failedWebhooks.items.map((w) => ({
            ...w,
            status: "FAILED" as const,
            processedAt: null,
          }));
    if (webhookFilter === "ALL") return base;
    return base.filter((evt) => evt.provider === webhookFilter);
  }, [overview, webhookFilter]);

  const webhookCounts = useMemo(() => {
    if (!overview) return { all: 0, bachs: 0, paystack: 0 };
    const base =
      overview.recentWebhooks.length > 0
        ? overview.recentWebhooks
        : overview.failedWebhooks.items;
    let bachs = 0;
    let paystack = 0;
    for (const evt of base) {
      if (evt.provider === "BACHS") bachs++;
      else paystack++;
    }
    return { all: base.length, bachs, paystack };
  }, [overview]);

  if (!overview) {
    return (
      <div className="space-y-4 pb-[calc(2rem+env(safe-area-inset-bottom))] min-w-0">
        <AdminPageHeader
          title="Hybrid Payments"
          subtitle="Paystack vendor split operations & Bachs SaaS billing"
        />
        <div
          role="alert"
          className="rounded-[16px] bg-[#fdeeee] border border-[#f3c2be] p-5 space-y-3"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangleIcon
              className="w-5 h-5 text-[#c83232] shrink-0 mt-0.5"
              strokeWidth={1.75}
            />
            <div className="min-w-0">
              <p className="text-[14px] font-semibold text-[#b42318]">
                Could not load Hybrid Payments Hub
              </p>
              <p className="text-[13px] text-[#332f2d] mt-1">
                {loadError || "An unexpected error occurred."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void refreshOverview()}
            disabled={refreshing}
            className="min-h-[44px] px-5 rounded-full bg-[#BC5633] hover:bg-[#A34828] text-[#ffffff] text-[13px] font-medium inline-flex items-center gap-2 active:scale-[0.96] transition-[background-color,transform] duration-150 disabled:opacity-60 cursor-pointer"
          >
            {refreshing ? (
              <Loader2Icon
                className="w-4 h-4 animate-spin shrink-0"
                strokeWidth={1.75}
              />
            ) : (
              <RefreshCwIcon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            )}
            <span>{refreshing ? "Retrying..." : "Retry"}</span>
          </button>
        </div>
      </div>
    );
  }

  const disputesAndWebhooksTotal =
    overview.disputes.openCount + overview.failedWebhooks.count;

  const tabs: Array<{
    key: HubTabKey;
    label: string;
    badge: number;
    urgent?: boolean;
  }> = [
    {
      key: "subaccounts",
      label: "Subaccounts",
      badge:
        overview.subaccounts.unverified > 0
          ? overview.subaccounts.unverified
          : overview.subaccounts.total,
      urgent: overview.subaccounts.unverified > 0,
    },
    {
      key: "subscriptions",
      label: "Bachs Subscriptions",
      badge:
        overview.subscriptions.pastDue > 0
          ? overview.subscriptions.pastDue
          : overview.subscriptions.total,
      urgent: overview.subscriptions.pastDue > 0,
    },
    {
      key: "disputes",
      label: "Disputes & Refunds",
      badge: overview.disputes.openCount,
      urgent: overview.disputes.openCount > 0,
    },
    {
      key: "webhooks",
      label: "Webhook Health",
      badge:
        overview.failedWebhooks.count > 0
          ? overview.failedWebhooks.count
          : webhookCounts.all,
      urgent: overview.failedWebhooks.count > 0,
    },
  ];

  const renderInspectPanel = (details: {
    orderId: string;
    orderReference: string | null;
    storeId: string;
    storeName: string;
    reference: string;
    paystackTransactionId?: string | null;
    reason?: string | null;
    flaggedAt?: string | null;
    responseDeadlineAt?: string | null;
    grossAmount: number;
    statusLabel: string;
  }) => (
    <div className="rounded-[12px] bg-[#f8f9fa] border border-[#ebebeb] p-3.5 space-y-2.5 text-[12px] min-w-0">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="font-semibold text-[#0f0e0d]">
          Order Payment Inspection
        </span>
        <Link
          href={`/admin/stores/${details.storeId}`}
          className="inline-flex items-center gap-1 text-[#BC5633] hover:text-[#A34828] font-medium"
        >
          <span>Open store profile</span>
          <ArrowUpRightIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
        </Link>
      </div>
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div className="min-w-0">
          <dt className="text-[11px] text-[#6e6a68]">Order Reference / ID</dt>
          <dd className="font-mono text-[#0f0e0d] tabular-nums break-all">
            {details.orderReference ? `#${details.orderReference} · ` : ""}
            {details.orderId}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[11px] text-[#6e6a68]">Paystack Reference</dt>
          <dd className="font-mono text-[#0f0e0d] tabular-nums break-all">
            {details.reference}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[11px] text-[#6e6a68]">Amount &amp; Status</dt>
          <dd className="font-medium text-[#0f0e0d] tabular-nums">
            {formatNgn(details.grossAmount)} · {details.statusLabel}
          </dd>
        </div>
        {details.paystackTransactionId && (
          <div className="min-w-0">
            <dt className="text-[11px] text-[#6e6a68]">Paystack Tx ID</dt>
            <dd className="font-mono text-[#0f0e0d] tabular-nums">
              {details.paystackTransactionId}
            </dd>
          </div>
        )}
        {details.flaggedAt && (
          <div className="min-w-0">
            <dt className="text-[11px] text-[#6e6a68]">Flagged At (Lagos)</dt>
            <dd className="text-[#332f2d] tabular-nums">
              {formatLagosDateTime(details.flaggedAt)}
            </dd>
          </div>
        )}
        {details.responseDeadlineAt && (
          <div className="min-w-0">
            <dt className="text-[11px] text-[#6e6a68]">
              16-Hour Response Deadline
            </dt>
            <dd className="text-[#b42318] font-medium tabular-nums">
              {formatLagosDateTime(details.responseDeadlineAt)}
            </dd>
          </div>
        )}
        {details.reason && (
          <div className="sm:col-span-2 min-w-0">
            <dt className="text-[11px] text-[#6e6a68]">Dispute Reason</dt>
            <dd className="text-[#332f2d] break-words">{details.reason}</dd>
          </div>
        )}
      </dl>
    </div>
  );

  const renderRefundForm = (
    orderId: string,
    storeName: string,
    grossAmount: number,
  ) => (
    <div className="rounded-[12px] bg-[#fdf6e7] border border-[#ebd5a7] p-3.5 space-y-2.5 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[12.5px] font-semibold text-[#0f0e0d]">
          Issue Paystack Refund · {storeName} ({formatNgn(grossAmount)})
        </p>
        <button
          type="button"
          onClick={() => {
            setRefundOrderId(null);
            setRefundReason("");
          }}
          className="text-[12px] font-medium text-[#6e6a68] hover:text-[#0f0e0d] px-2 py-1 cursor-pointer"
        >
          Cancel
        </button>
      </div>
      <label className="block">
        <span className="block text-[11.5px] font-medium text-[#332f2d] mb-1">
          Refund reason (audit-logged &amp; sent to Paystack)
        </span>
        <input
          type="text"
          value={refundReason}
          onChange={(e) => setRefundReason(e.target.value)}
          placeholder="e.g. Verified dispute — item out of stock"
          maxLength={500}
          className="w-full min-h-[44px] px-3 rounded-[10px] bg-[#ffffff] border border-[#d9d9d9] text-[16px] sm:text-[13px] text-[#0f0e0d] placeholder:text-[#9a9694] focus:outline-none focus:ring-2 focus:ring-[#BC5633]"
        />
      </label>
      <button
        type="button"
        disabled={refundSubmitting || refundReason.trim().length < 3}
        onClick={() => void handleConfirmRefund(orderId)}
        className="w-full sm:w-auto min-h-[44px] px-4 rounded-full bg-[#c83232] hover:bg-[#a82424] text-[#ffffff] text-[13px] font-medium inline-flex items-center justify-center gap-2 active:scale-[0.96] transition-[background-color,transform] duration-150 disabled:opacity-50 cursor-pointer"
      >
        {refundSubmitting ? (
          <Loader2Icon
            className="w-4 h-4 animate-spin shrink-0"
            strokeWidth={1.75}
          />
        ) : (
          <BanknoteIcon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
        )}
        <span>
          {refundSubmitting ? "Submitting refund..." : "Confirm Paystack Refund"}
        </span>
      </button>
    </div>
  );

  return (
    <div className="space-y-4 md:space-y-5 pb-[calc(2rem+env(safe-area-inset-bottom))] min-w-0">
      <AdminPageHeader
        title="Hybrid Payments"
        subtitle="Paystack vendor splits & Bachs SaaS subscriptions"
        actions={
          <button
            type="button"
            onClick={() => void refreshOverview()}
            disabled={refreshing}
            className="min-h-[44px] px-4 rounded-full bg-[#ffffff] hover:bg-[#f2f4f5] border border-[#d9d9d9] text-[#0f0e0d] text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 shrink-0 active:scale-[0.96] transition-[background-color,transform] duration-150 disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BC5633]"
          >
            {refreshing ? (
              <Loader2Icon
                className="w-4 h-4 animate-spin shrink-0"
                strokeWidth={1.75}
              />
            ) : (
              <RefreshCwIcon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            )}
            <span>{refreshing ? "Refreshing..." : "Refresh"}</span>
          </button>
        }
      />

      {/* Top Priority: Paystack Starter ₦8M Cap Monitor */}
      {overview.starterCap.capNgn > 0 && (
        <StarterCapBanner starterCap={overview.starterCap} />
      )}

      {/* Top KPI Grid: 360px 2-col, desktop 4-col */}
      <section
        aria-label="Hybrid payments key metrics"
        className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 min-w-0"
      >
        <div className="rounded-[16px] bg-[#ffffff] border border-[#ebebeb] p-3.5 sm:p-4 min-w-0">
          <p className="text-[11.5px] sm:text-xs text-[#6e6a68] truncate">
            Paystack Vendor GMV
          </p>
          <p className="mt-1.5 text-[18px] sm:text-[22px] font-semibold tracking-[-0.03em] text-[#0f0e0d] tabular-nums truncate">
            {formatNgn(overview.starterCap.processedNgn)}
          </p>
          <p className="mt-1 text-[11px] text-[#6e6a68] tabular-nums truncate">
            {overview.starterCap.capNgn > 0
              ? `${overview.starterCap.progress.usedPct.toFixed(1)}% of Starter cap`
              : "Paid online orders"}
          </p>
        </div>

        <div className="rounded-[16px] bg-[#ffffff] border border-[#ebebeb] p-3.5 sm:p-4 min-w-0">
          <p className="text-[11.5px] sm:text-xs text-[#6e6a68] truncate">
            Active Bachs Subs
          </p>
          <p className="mt-1.5 text-[18px] sm:text-[22px] font-semibold tracking-[-0.03em] text-[#0f0e0d] tabular-nums truncate">
            {overview.subscriptions.active}
          </p>
          <p className="mt-1 text-[11px] text-[#6e6a68] tabular-nums truncate">
            {overview.subscriptions.growActive} GROW ·{" "}
            {overview.subscriptions.proActive} PRO
            {overview.subscriptions.pastDue > 0 ? (
              <span className="text-[#b42318] font-medium">
                {" "}
                · {overview.subscriptions.pastDue} past due
              </span>
            ) : (
              " · 0 past due"
            )}
          </p>
        </div>

        <div className="rounded-[16px] bg-[#ffffff] border border-[#ebebeb] p-3.5 sm:p-4 min-w-0">
          <p className="text-[11.5px] sm:text-xs text-[#6e6a68] truncate">
            Unverified Subaccounts
          </p>
          <p
            className={`mt-1.5 text-[18px] sm:text-[22px] font-semibold tracking-[-0.03em] tabular-nums truncate ${
              overview.subaccounts.unverified > 0
                ? "text-[#854d0e]"
                : "text-[#116341]"
            }`}
          >
            {overview.subaccounts.unverified}
          </p>
          <p className="mt-1 text-[11px] text-[#6e6a68] tabular-nums truncate">
            {overview.subaccounts.verified} verified of{" "}
            {overview.subaccounts.total}
          </p>
        </div>

        <div className="rounded-[16px] bg-[#ffffff] border border-[#ebebeb] p-3.5 sm:p-4 min-w-0">
          <p className="text-[11.5px] sm:text-xs text-[#6e6a68] truncate">
            Disputes &amp; Failed Hooks
          </p>
          <p
            className={`mt-1.5 text-[18px] sm:text-[22px] font-semibold tracking-[-0.03em] tabular-nums truncate ${
              disputesAndWebhooksTotal > 0
                ? "text-[#b42318]"
                : "text-[#0f0e0d]"
            }`}
          >
            {disputesAndWebhooksTotal}
          </p>
          <p className="mt-1 text-[11px] text-[#6e6a68] tabular-nums truncate">
            {overview.disputes.openCount} disputes ·{" "}
            {overview.failedWebhooks.count} failed
          </p>
        </div>
      </section>

      {/* 4 Segmented Operational Tabs */}
      <div
        role="tablist"
        aria-label="Payments operational queues"
        className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 -mx-3 px-3 sm:mx-0 sm:px-0"
      >
        {tabs.map((tab) => {
          const isSelected = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveTab(tab.key)}
              className={`min-h-[44px] px-4 rounded-full text-[13px] font-medium inline-flex items-center gap-2 shrink-0 active:scale-[0.96] transition-[background-color,color,transform] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BC5633] ${
                isSelected
                  ? "bg-[#BC5633] text-[#ffffff]"
                  : "bg-[#ffffff] text-[#332f2d] border border-[#ebebeb] hover:bg-[#f8f9fa]"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] tabular-nums ${
                  isSelected
                    ? "bg-[#A34828] text-[#ffffff]"
                    : tab.urgent
                      ? "bg-[#fdeeee] text-[#b42318] border border-[#f3c2be]"
                      : "bg-[#f2f4f5] text-[#6e6a68]"
                }`}
              >
                {tab.badge}
              </span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: SUBACCOUNTS (VERIFICATION QUEUE) */}
      {activeTab === "subaccounts" && (
        <section
          role="tabpanel"
          aria-label="Paystack subaccounts verification queue"
          className="space-y-3 min-w-0"
        >
          {overview.subaccounts.unverified > 0 && (
            <div className="rounded-[16px] bg-[#fdf6e7] border border-[#ebd5a7] p-4 flex items-start gap-2.5 min-w-0">
              <AlertTriangleIcon
                className="w-5 h-5 text-[#854d0e] shrink-0 mt-0.5"
                strokeWidth={1.75}
              />
              <div className="min-w-0 text-[12.5px] leading-[1.45] text-[#332f2d]">
                <p className="font-semibold text-[#854d0e] tabular-nums">
                  {overview.subaccounts.unverified}{" "}
                  {overview.subaccounts.unverified === 1
                    ? "vendor subaccount awaits"
                    : "vendor subaccounts await"}{" "}
                  verification
                </p>
                <p className="mt-0.5">
                  Open Paystack Dashboard → Subaccounts, click{" "}
                  <span className="font-semibold text-[#0f0e0d]">
                    Verify Subaccounts
                  </span>{" "}
                  once for each new vendor, then tap{" "}
                  <span className="font-semibold text-[#0f0e0d]">
                    Sync Status
                  </span>{" "}
                  below.
                </p>
              </div>
            </div>
          )}

          {overview.subaccounts.items.length === 0 ? (
            <div className="rounded-[16px] bg-[#ffffff] border border-[#ebebeb] p-8 text-center space-y-2">
              <div className="w-11 h-11 rounded-full bg-[#f8f9fa] border border-[#ebebeb] text-[#6e6a68] flex items-center justify-center mx-auto">
                <LandmarkIcon className="w-5 h-5" strokeWidth={1.75} />
              </div>
              <p className="text-[14px] font-semibold text-[#0f0e0d]">
                No Paystack vendor subaccounts yet
              </p>
              <p className="text-[12.5px] text-[#6e6a68] max-w-sm mx-auto">
                When sellers connect their Nigerian bank account in Bank &amp;
                Payouts, their subaccount will appear here for 1-time
                verification sync.
              </p>
            </div>
          ) : (
            <>
              {/* Mobile Cards (< md) */}
              <div className="md:hidden space-y-2.5">
                {overview.subaccounts.items.map((item) => {
                  const isSyncing = syncingStoreId === item.storeId;
                  const waHref = buildFounderWhatsAppLink(
                    item.whatsappPhone,
                    `Hi ${item.ownerName || item.storeName}, we're checking your SellExplore Paystack payout bank setup (${item.bankName} · ${item.accountNumber}).`,
                  );

                  return (
                    <article
                      key={item.id}
                      className="rounded-[16px] bg-[#ffffff] border border-[#ebebeb] p-4 space-y-3 min-w-0"
                    >
                      <div className="flex items-start justify-between gap-2 min-w-0">
                        <div className="min-w-0">
                          <Link
                            href={`/admin/stores/${item.storeId}`}
                            className="text-[14px] font-semibold tracking-[-0.01em] text-[#0f0e0d] hover:text-[#BC5633] truncate block"
                          >
                            {item.storeName}
                          </Link>
                          <p className="text-[11.5px] text-[#6e6a68] font-mono tabular-nums truncate">
                            /{item.storeSlug} · {item.subaccountCode}
                          </p>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${
                            item.isVerified
                              ? "bg-[#ecf7f1] text-[#116341] border border-[#b7dfc9]"
                              : "bg-[#fdf6e7] text-[#854d0e] border border-[#ebd5a7]"
                          }`}
                        >
                          {item.isVerified ? (
                            <BadgeCheckIcon
                              className="w-3.5 h-3.5"
                              strokeWidth={1.75}
                            />
                          ) : (
                            <ClockIcon
                              className="w-3.5 h-3.5"
                              strokeWidth={1.75}
                            />
                          )}
                          <span>
                            {item.isVerified ? "Verified" : "Pending Verify"}
                          </span>
                        </span>
                      </div>

                      <div className="rounded-[12px] bg-[#f8f9fa] border border-[#ebebeb] p-3 space-y-1 text-[12px] min-w-0">
                        <p className="font-medium text-[#0f0e0d] truncate">
                          {item.accountName}
                        </p>
                        <p className="text-[#332f2d] tabular-nums truncate">
                          {item.bankName} ·{" "}
                          <span className="font-mono">
                            {item.accountNumber}
                          </span>
                        </p>
                        <p className="text-[11px] text-[#6e6a68] tabular-nums">
                          Last synced: {formatLagosDateTime(item.lastSyncedAt)}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 min-w-0">
                        <button
                          type="button"
                          disabled={isSyncing}
                          onClick={() =>
                            void handleSyncSubaccount(
                              item.storeId,
                              item.storeName,
                            )
                          }
                          className="flex-1 min-h-[44px] px-3.5 rounded-full bg-[#BC5633] hover:bg-[#A34828] text-[#ffffff] text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 active:scale-[0.96] transition-[background-color,transform] duration-150 disabled:opacity-60 cursor-pointer"
                        >
                          {isSyncing ? (
                            <Loader2Icon
                              className="w-4 h-4 animate-spin shrink-0"
                              strokeWidth={1.75}
                            />
                          ) : (
                            <RefreshCwIcon
                              className="w-4 h-4 shrink-0"
                              strokeWidth={1.75}
                            />
                          )}
                          <span>
                            {isSyncing ? "Syncing..." : "Sync Status"}
                          </span>
                        </button>

                        {waHref ? (
                          <a
                            href={waHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[44px] px-3.5 rounded-full bg-[#ecf7f1] hover:bg-[#dff1e7] border border-[#b7dfc9] text-[#116341] text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 shrink-0 active:scale-[0.96] transition-[background-color,transform] duration-150"
                          >
                            <MessageCircleIcon
                              className="w-4 h-4 shrink-0"
                              strokeWidth={1.75}
                            />
                            <span>WhatsApp</span>
                          </a>
                        ) : (
                          <span className="min-h-[44px] px-3.5 rounded-full bg-[#f2f4f5] border border-[#ebebeb] text-[#9a9694] text-[12px] inline-flex items-center justify-center shrink-0">
                            No phone
                          </span>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Desktop Table (>= md) */}
              <div className="hidden md:block rounded-[16px] bg-[#ffffff] border border-[#ebebeb] overflow-x-auto">
                <table className="w-full text-left text-[13px] border-collapse">
                  <thead>
                    <tr className="bg-[#f8f9fa] border-b border-[#ebebeb] text-[11.5px] text-[#6e6a68]">
                      <th className="py-3 px-4 font-medium">Store</th>
                      <th className="py-3 px-3 font-medium">Bank &amp; NUBAN</th>
                      <th className="py-3 px-3 font-medium">Subaccount</th>
                      <th className="py-3 px-3 font-medium">Status</th>
                      <th className="py-3 px-3 font-medium">Last Synced</th>
                      <th className="py-3 px-4 font-medium text-right">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ebebeb]">
                    {overview.subaccounts.items.map((item) => {
                      const isSyncing = syncingStoreId === item.storeId;
                      const waHref = buildFounderWhatsAppLink(
                        item.whatsappPhone,
                        `Hi ${item.ownerName || item.storeName}, we're checking your SellExplore Paystack payout bank setup (${item.bankName} · ${item.accountNumber}).`,
                      );

                      return (
                        <tr key={item.id} className="hover:bg-[#f8f9fa]">
                          <td className="py-3.5 px-4 min-w-0">
                            <Link
                              href={`/admin/stores/${item.storeId}`}
                              className="font-semibold text-[#0f0e0d] hover:text-[#BC5633] block truncate max-w-[200px]"
                            >
                              {item.storeName}
                            </Link>
                            <span className="text-[11.5px] text-[#6e6a68] truncate block">
                              /{item.storeSlug}
                            </span>
                          </td>
                          <td className="py-3.5 px-3">
                            <p className="font-medium text-[#0f0e0d]">
                              {item.accountName}
                            </p>
                            <p className="text-[12px] text-[#6e6a68] tabular-nums">
                              {item.bankName} ·{" "}
                              <span className="font-mono">
                                {item.accountNumber}
                              </span>
                            </p>
                          </td>
                          <td className="py-3.5 px-3 font-mono text-[12px] text-[#332f2d] tabular-nums">
                            {item.subaccountCode}
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11.5px] font-medium ${
                                item.isVerified
                                  ? "bg-[#ecf7f1] text-[#116341] border border-[#b7dfc9]"
                                  : "bg-[#fdf6e7] text-[#854d0e] border border-[#ebd5a7]"
                              }`}
                            >
                              {item.isVerified ? "Verified" : "Pending Verify"}
                            </span>
                          </td>
                          <td className="py-3.5 px-3 text-[12px] text-[#6e6a68] tabular-nums whitespace-nowrap">
                            {formatLagosDateTime(item.lastSyncedAt)}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                disabled={isSyncing}
                                onClick={() =>
                                  void handleSyncSubaccount(
                                    item.storeId,
                                    item.storeName,
                                  )
                                }
                                className="min-h-[40px] px-3.5 rounded-full bg-[#BC5633] hover:bg-[#A34828] text-[#ffffff] text-[12px] font-medium inline-flex items-center gap-1.5 active:scale-[0.96] transition-[background-color,transform] duration-150 disabled:opacity-60 cursor-pointer"
                              >
                                {isSyncing ? (
                                  <Loader2Icon
                                    className="w-3.5 h-3.5 animate-spin shrink-0"
                                    strokeWidth={1.75}
                                  />
                                ) : (
                                  <RefreshCwIcon
                                    className="w-3.5 h-3.5 shrink-0"
                                    strokeWidth={1.75}
                                  />
                                )}
                                <span>
                                  {isSyncing ? "Syncing..." : "Sync Status"}
                                </span>
                              </button>

                              {waHref && (
                                <a
                                  href={waHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="min-h-[40px] px-3 rounded-full bg-[#ecf7f1] hover:bg-[#dff1e7] border border-[#b7dfc9] text-[#116341] text-[12px] font-medium inline-flex items-center gap-1.5 active:scale-[0.96] transition-[background-color,transform] duration-150"
                                >
                                  <MessageCircleIcon
                                    className="w-3.5 h-3.5 shrink-0"
                                    strokeWidth={1.75}
                                  />
                                  <span>WhatsApp</span>
                                </a>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      )}

      {/* TAB 2: BACHS SUBSCRIPTIONS */}
      {activeTab === "subscriptions" && (
        <section
          role="tabpanel"
          aria-label="Bachs SaaS subscriptions"
          className="space-y-3 min-w-0"
        >
          {overview.subscriptions.items.length === 0 ? (
            <div className="rounded-[16px] bg-[#ffffff] border border-[#ebebeb] p-8 text-center space-y-2">
              <div className="w-11 h-11 rounded-full bg-[#f8f9fa] border border-[#ebebeb] text-[#6e6a68] flex items-center justify-center mx-auto">
                <CreditCardIcon className="w-5 h-5" strokeWidth={1.75} />
              </div>
              <p className="text-[14px] font-semibold text-[#0f0e0d]">
                No Bachs SaaS subscriptions recorded yet
              </p>
              <p className="text-[12.5px] text-[#6e6a68] max-w-sm mx-auto">
                Store upgrades to GROW or PRO via Bachs Checkout will appear
                here automatically once webhooks arrive.
              </p>
            </div>
          ) : (
            <>
              {/* Mobile Cards (< md) */}
              <div className="md:hidden space-y-2.5">
                {overview.subscriptions.items.map((sub) => {
                  const badge = getSubscriptionStatusBadge(
                    sub.status,
                    sub.cancelAtPeriodEnd,
                  );
                  const followUpMsg =
                    sub.status === "PAST_DUE"
                      ? `Hi ${sub.ownerName || sub.storeName}, your SellExplore ${sub.planTier} subscription payment is past due. Please update your card in Dashboard → Subscription so your store keeps all ${sub.planTier} features.`
                      : `Hi ${sub.ownerName || sub.storeName}, checking in on your SellExplore ${sub.planTier} subscription.`;
                  const waHref = buildFounderWhatsAppLink(
                    sub.whatsappPhone,
                    followUpMsg,
                  );

                  return (
                    <article
                      key={sub.id}
                      className="rounded-[16px] bg-[#ffffff] border border-[#ebebeb] p-4 space-y-3 min-w-0"
                    >
                      <div className="flex items-start justify-between gap-2 min-w-0">
                        <div className="min-w-0">
                          <Link
                            href={`/admin/stores/${sub.storeId}`}
                            className="text-[14px] font-semibold tracking-[-0.01em] text-[#0f0e0d] hover:text-[#BC5633] truncate block"
                          >
                            {sub.storeName}
                          </Link>
                          <p className="text-[11.5px] text-[#6e6a68] truncate">
                            /{sub.storeSlug}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#f2f4f5] text-[#0f0e0d] border border-[#d9d9d9]">
                            {sub.planTier}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${badge.classes}`}
                          >
                            {badge.label}
                          </span>
                        </div>
                      </div>

                      <div className="rounded-[12px] bg-[#f8f9fa] border border-[#ebebeb] p-3 grid grid-cols-2 gap-2 text-[12px] tabular-nums">
                        <div className="min-w-0">
                          <span className="block text-[11px] text-[#6e6a68]">
                            Renewal / Period End
                          </span>
                          <span className="font-medium text-[#0f0e0d] truncate block">
                            {formatLagosDateShort(sub.currentPeriodEnd)}
                          </span>
                        </div>
                        <div className="min-w-0 text-right">
                          <span className="block text-[11px] text-[#6e6a68]">
                            Bachs Sub ID
                          </span>
                          <span className="font-mono text-[11px] text-[#332f2d] truncate block">
                            {sub.bachsSubscriptionId || "—"}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {waHref ? (
                          <a
                            href={waHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 min-h-[44px] px-4 rounded-full bg-[#ecf7f1] hover:bg-[#dff1e7] border border-[#b7dfc9] text-[#116341] text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 active:scale-[0.96] transition-[background-color,transform] duration-150"
                          >
                            <MessageCircleIcon
                              className="w-4 h-4 shrink-0"
                              strokeWidth={1.75}
                            />
                            <span>
                              {sub.status === "PAST_DUE"
                                ? "WhatsApp Recovery"
                                : "WhatsApp Owner"}
                            </span>
                          </a>
                        ) : (
                          <span className="flex-1 min-h-[44px] px-4 rounded-full bg-[#f2f4f5] border border-[#ebebeb] text-[#9a9694] text-[12px] inline-flex items-center justify-center">
                            No WhatsApp phone on file
                          </span>
                        )}

                        <Link
                          href={`/admin/stores/${sub.storeId}`}
                          className="min-h-[44px] px-3.5 rounded-full bg-[#ffffff] hover:bg-[#f2f4f5] border border-[#d9d9d9] text-[#0f0e0d] text-[12.5px] font-medium inline-flex items-center justify-center shrink-0"
                        >
                          Store
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Desktop Table (>= md) */}
              <div className="hidden md:block rounded-[16px] bg-[#ffffff] border border-[#ebebeb] overflow-x-auto">
                <table className="w-full text-left text-[13px] border-collapse">
                  <thead>
                    <tr className="bg-[#f8f9fa] border-b border-[#ebebeb] text-[11.5px] text-[#6e6a68]">
                      <th className="py-3 px-4 font-medium">Store</th>
                      <th className="py-3 px-3 font-medium">Plan Tier</th>
                      <th className="py-3 px-3 font-medium">Status</th>
                      <th className="py-3 px-3 font-medium">
                        Renewal / Period End
                      </th>
                      <th className="py-3 px-3 font-medium">Bachs Sub ID</th>
                      <th className="py-3 px-4 font-medium text-right">
                        Follow-up
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ebebeb]">
                    {overview.subscriptions.items.map((sub) => {
                      const badge = getSubscriptionStatusBadge(
                        sub.status,
                        sub.cancelAtPeriodEnd,
                      );
                      const followUpMsg =
                        sub.status === "PAST_DUE"
                          ? `Hi ${sub.ownerName || sub.storeName}, your SellExplore ${sub.planTier} subscription payment is past due. Please update your card in Dashboard → Subscription so your store keeps all ${sub.planTier} features.`
                          : `Hi ${sub.ownerName || sub.storeName}, checking in on your SellExplore ${sub.planTier} subscription.`;
                      const waHref = buildFounderWhatsAppLink(
                        sub.whatsappPhone,
                        followUpMsg,
                      );

                      return (
                        <tr key={sub.id} className="hover:bg-[#f8f9fa]">
                          <td className="py-3.5 px-4">
                            <Link
                              href={`/admin/stores/${sub.storeId}`}
                              className="font-semibold text-[#0f0e0d] hover:text-[#BC5633] block truncate max-w-[210px]"
                            >
                              {sub.storeName}
                            </Link>
                            <span className="text-[11.5px] text-[#6e6a68] block truncate">
                              /{sub.storeSlug}
                            </span>
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <span className="px-2.5 py-0.5 rounded-full text-[11.5px] font-medium bg-[#f2f4f5] text-[#0f0e0d] border border-[#d9d9d9]">
                              {sub.planTier}
                            </span>
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11.5px] font-medium ${badge.classes}`}
                            >
                              {badge.label}
                            </span>
                          </td>
                          <td className="py-3.5 px-3 text-[12px] text-[#332f2d] tabular-nums whitespace-nowrap">
                            {formatLagosDateShort(sub.currentPeriodEnd)}
                          </td>
                          <td className="py-3.5 px-3 font-mono text-[11.5px] text-[#6e6a68] tabular-nums">
                            {sub.bachsSubscriptionId || "—"}
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            {waHref ? (
                              <a
                                href={waHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="min-h-[40px] px-3.5 rounded-full bg-[#ecf7f1] hover:bg-[#dff1e7] border border-[#b7dfc9] text-[#116341] text-[12px] font-medium inline-flex items-center gap-1.5 active:scale-[0.96] transition-[background-color,transform] duration-150"
                              >
                                <MessageCircleIcon
                                  className="w-3.5 h-3.5 shrink-0"
                                  strokeWidth={1.75}
                                />
                                <span>
                                  {sub.status === "PAST_DUE"
                                    ? "WhatsApp Recovery"
                                    : "WhatsApp"}
                                </span>
                              </a>
                            ) : (
                              <span className="text-[12px] text-[#9a9694]">
                                No phone
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      )}

      {/* TAB 3: DISPUTES & REFUNDS */}
      {activeTab === "disputes" && (
        <section
          role="tabpanel"
          aria-label="Paystack disputes and refunds"
          className="space-y-4 min-w-0"
        >
          {/* Pinned Active Paystack Disputes */}
          <div className="space-y-2.5 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[15px] font-semibold tracking-[-0.02em] text-[#0f0e0d]">
                Active Paystack Disputes ({overview.disputes.openCount})
              </h2>
              <span className="text-[11.5px] text-[#6e6a68]">
                Respond in Paystack within 16h
              </span>
            </div>

            {overview.disputes.items.length === 0 ? (
              <div className="rounded-[16px] bg-[#ffffff] border border-[#ebebeb] p-6 text-center space-y-1.5">
                <div className="w-10 h-10 rounded-full bg-[#ecf7f1] border border-[#b7dfc9] text-[#116341] flex items-center justify-center mx-auto">
                  <ShieldCheckIcon className="w-5 h-5" strokeWidth={1.75} />
                </div>
                <p className="text-[14px] font-semibold text-[#0f0e0d]">
                  Zero open Paystack disputes
                </p>
                <p className="text-[12.5px] text-[#6e6a68]">
                  Any chargeback or dispute webhook (`charge.dispute.create`)
                  will pin here with its 16-hour response window.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {overview.disputes.items.map((dispute) => {
                  const deadline = formatDisputeDeadline(
                    dispute.responseDeadlineAt,
                    overview.generatedAt,
                  );
                  const isInspecting = inspectedOrderId === dispute.orderId;
                  const isRefunding = refundOrderId === dispute.orderId;

                  return (
                    <article
                      key={dispute.attemptId}
                      className="rounded-[16px] bg-[#ffffff] border border-[#f3c2be] border-l-4 border-l-[#c83232] p-4 space-y-3 min-w-0"
                    >
                      <div className="flex items-start justify-between gap-2 flex-wrap min-w-0">
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#fdeeee] text-[#b42318] border border-[#f3c2be]">
                              <ClockIcon
                                className="w-3.5 h-3.5"
                                strokeWidth={1.75}
                              />
                              <span>16-Hour Response Window</span>
                            </span>
                            <span className="text-[11.5px] font-semibold text-[#b42318] tabular-nums">
                              {deadline.countdown}
                            </span>
                          </div>

                          <p className="text-[14px] font-semibold text-[#0f0e0d] tabular-nums">
                            Order{" "}
                            {dispute.orderReference
                              ? `#${dispute.orderReference}`
                              : dispute.orderId}{" "}
                            · {formatNgn(dispute.grossAmount)}
                          </p>
                          <p className="text-[12px] text-[#6e6a68] truncate">
                            Store:{" "}
                            <Link
                              href={`/admin/stores/${dispute.storeId}`}
                              className="font-medium text-[#0f0e0d] hover:text-[#BC5633]"
                            >
                              {dispute.storeName}
                            </Link>
                          </p>
                        </div>

                        <div className="text-left sm:text-right text-[11.5px] text-[#6e6a68] tabular-nums">
                          <p>Deadline: {deadline.lagosTime}</p>
                          <p className="font-mono mt-0.5">
                            {dispute.reference}
                          </p>
                        </div>
                      </div>

                      {dispute.reason && (
                        <p className="text-[12.5px] text-[#332f2d] bg-[#f8f9fa] border border-[#ebebeb] rounded-[10px] px-3 py-2">
                          Reason: {dispute.reason}
                        </p>
                      )}

                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() =>
                            setInspectedOrderId(
                              isInspecting ? null : dispute.orderId,
                            )
                          }
                          className="min-h-[44px] px-4 rounded-full bg-[#ffffff] hover:bg-[#f2f4f5] border border-[#d9d9d9] text-[#0f0e0d] text-[12.5px] font-medium inline-flex items-center gap-1.5 active:scale-[0.96] transition-[background-color,transform] duration-150 cursor-pointer"
                        >
                          <EyeIcon
                            className="w-4 h-4 shrink-0"
                            strokeWidth={1.75}
                          />
                          <span>
                            {isInspecting ? "Hide Details" : "Inspect Order"}
                          </span>
                        </button>

                        {isSuperAdmin ? (
                          <button
                            type="button"
                            onClick={() => {
                              setRefundOrderId(
                                isRefunding ? null : dispute.orderId,
                              );
                              setRefundReason(
                                dispute.reason || "Dispute settlement refund",
                              );
                            }}
                            className="min-h-[44px] px-4 rounded-full bg-[#c83232] hover:bg-[#a82424] text-[#ffffff] text-[12.5px] font-medium inline-flex items-center gap-1.5 active:scale-[0.96] transition-[background-color,transform] duration-150 cursor-pointer"
                          >
                            <BanknoteIcon
                              className="w-4 h-4 shrink-0"
                              strokeWidth={1.75}
                            />
                            <span>Issue Refund</span>
                          </button>
                        ) : (
                          <span className="min-h-[44px] px-3.5 rounded-full bg-[#f2f4f5] border border-[#ebebeb] text-[#6e6a68] text-[12px] inline-flex items-center">
                            Refunds: Super Admin only
                          </span>
                        )}
                      </div>

                      {isInspecting &&
                        renderInspectPanel({
                          orderId: dispute.orderId,
                          orderReference: dispute.orderReference,
                          storeId: dispute.storeId,
                          storeName: dispute.storeName,
                          reference: dispute.reference,
                          paystackTransactionId: dispute.paystackTransactionId,
                          reason: dispute.reason,
                          flaggedAt: dispute.flaggedAt,
                          responseDeadlineAt: dispute.responseDeadlineAt,
                          grossAmount: dispute.grossAmount,
                          statusLabel: "DISPUTED",
                        })}

                      {isRefunding &&
                        isSuperAdmin &&
                        renderRefundForm(
                          dispute.orderId,
                          dispute.storeName,
                          dispute.grossAmount,
                        )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {/* Recent Paystack Order Payment Attempts */}
          <div className="space-y-2.5 min-w-0">
            <h2 className="text-[15px] font-semibold tracking-[-0.02em] text-[#0f0e0d]">
              Recent Paystack Orders &amp; Refunds
            </h2>

            {overview.recentAttempts.length === 0 ? (
              <div className="rounded-[16px] bg-[#ffffff] border border-[#ebebeb] p-6 text-center text-[13px] text-[#6e6a68]">
                No Paystack order payment attempts recorded yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {overview.recentAttempts.map((att) => {
                  const badge = getAttemptStatusBadge(att.status);
                  const canRefund =
                    isSuperAdmin &&
                    (att.status === "SUCCEEDED" || att.status === "DISPUTED") &&
                    att.orderPaymentStatus !== "refunded";
                  const isInspecting = inspectedOrderId === att.orderId;
                  const isRefunding = refundOrderId === att.orderId;

                  return (
                    <article
                      key={att.id}
                      className="rounded-[16px] bg-[#ffffff] border border-[#ebebeb] p-4 space-y-3 min-w-0"
                    >
                      <div className="flex items-start justify-between gap-2 flex-wrap min-w-0">
                        <div className="min-w-0">
                          <p className="text-[13.5px] font-semibold text-[#0f0e0d] tabular-nums">
                            {att.orderReference
                              ? `#${att.orderReference}`
                              : att.orderId}{" "}
                            · {formatNgn(att.grossAmount)}
                          </p>
                          <p className="text-[12px] text-[#6e6a68] truncate">
                            <Link
                              href={`/admin/stores/${att.storeId}`}
                              className="hover:text-[#BC5633]"
                            >
                              {att.storeName}
                            </Link>{" "}
                            ·{" "}
                            <span className="tabular-nums">
                              {formatLagosDateTime(att.paidAt || att.createdAt)}
                            </span>
                            {att.channel ? ` · ${att.channel}` : ""}
                          </p>
                        </div>

                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${badge.classes}`}
                        >
                          {badge.label}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 flex-wrap pt-2 border-t border-[#ebebeb]">
                        <p className="text-[11.5px] text-[#6e6a68] tabular-nums">
                          Vendor net:{" "}
                          <span className="font-semibold text-[#116341]">
                            {att.vendorNetAmount !== null
                              ? formatNgn(att.vendorNetAmount)
                              : "—"}
                          </span>{" "}
                          · Platform fee:{" "}
                          <span className="text-[#332f2d]">
                            {formatNgn(att.platformFeeAmount)}
                          </span>
                        </p>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setInspectedOrderId(
                                isInspecting ? null : att.orderId,
                              )
                            }
                            className="min-h-[40px] px-3.5 rounded-full bg-[#ffffff] hover:bg-[#f2f4f5] border border-[#d9d9d9] text-[#0f0e0d] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <EyeIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                            <span>{isInspecting ? "Hide" : "Inspect"}</span>
                          </button>

                          {canRefund && (
                            <button
                              type="button"
                              onClick={() => {
                                setRefundOrderId(
                                  isRefunding ? null : att.orderId,
                                );
                                setRefundReason("");
                              }}
                              className="min-h-[40px] px-3.5 rounded-full bg-[#fdeeee] hover:bg-[#fadada] border border-[#f3c2be] text-[#b42318] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <BanknoteIcon
                                className="w-3.5 h-3.5"
                                strokeWidth={1.75}
                              />
                              <span>Refund</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {isInspecting &&
                        renderInspectPanel({
                          orderId: att.orderId,
                          orderReference: att.orderReference,
                          storeId: att.storeId,
                          storeName: att.storeName,
                          reference: att.reference,
                          grossAmount: att.grossAmount,
                          statusLabel: att.status,
                        })}

                      {isRefunding &&
                        canRefund &&
                        renderRefundForm(
                          att.orderId,
                          att.storeName,
                          att.grossAmount,
                        )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* TAB 4: WEBHOOK HEALTH */}
      {activeTab === "webhooks" && (
        <section
          role="tabpanel"
          aria-label="Unified payment webhook log"
          className="space-y-3 min-w-0"
        >
          {/* Provider Filter Bar */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              {(
                [
                  { key: "ALL", label: "All", count: webhookCounts.all },
                  { key: "BACHS", label: "Bachs", count: webhookCounts.bachs },
                  {
                    key: "PAYSTACK",
                    label: "Paystack",
                    count: webhookCounts.paystack,
                  },
                ] as const
              ).map((pill) => {
                const selected = webhookFilter === pill.key;
                return (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => setWebhookFilter(pill.key)}
                    className={`min-h-[40px] px-3.5 rounded-full text-[12.5px] font-medium inline-flex items-center gap-1.5 active:scale-[0.96] transition-[background-color,color,transform] duration-150 cursor-pointer ${
                      selected
                        ? "bg-[#0f0e0d] text-[#ffffff]"
                        : "bg-[#ffffff] text-[#332f2d] border border-[#ebebeb] hover:bg-[#f8f9fa]"
                    }`}
                  >
                    <span>{pill.label}</span>
                    <span className="tabular-nums text-[11px] opacity-80">
                      {pill.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <span className="text-[12px] text-[#6e6a68] tabular-nums">
              {overview.failedWebhooks.count} failed{" "}
              {overview.failedWebhooks.count === 1 ? "event" : "events"}
            </span>
          </div>

          {unifiedWebhooks.length === 0 ? (
            <div className="rounded-[16px] bg-[#ffffff] border border-[#ebebeb] p-8 text-center space-y-2">
              <div className="w-11 h-11 rounded-full bg-[#ecf7f1] border border-[#b7dfc9] text-[#116341] flex items-center justify-center mx-auto">
                <CheckCircle2Icon className="w-5 h-5" strokeWidth={1.75} />
              </div>
              <p className="text-[14px] font-semibold text-[#0f0e0d]">
                No webhook deliveries matching this filter
              </p>
              <p className="text-[12.5px] text-[#6e6a68] max-w-sm mx-auto">
                Signed deliveries to /api/webhooks/bachs and
                /api/webhooks/paystack appear here with atomic deduplication
                status.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {unifiedWebhooks.map((evt) => {
                const badge = getWebhookStatusBadge(evt.status);
                const isRetrying = retryingEventId === evt.id;

                return (
                  <article
                    key={evt.id}
                    className="rounded-[16px] bg-[#ffffff] border border-[#ebebeb] p-4 space-y-2.5 min-w-0"
                  >
                    <div className="flex items-start justify-between gap-2 flex-wrap min-w-0">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium border ${
                              evt.provider === "PAYSTACK"
                                ? "bg-[#eef4fb] text-[#1d4ed8] border-[#bfd5f2]"
                                : "bg-[#f2f4f5] text-[#0f0e0d] border-[#d9d9d9]"
                            }`}
                          >
                            {evt.provider === "PAYSTACK" ? "Paystack" : "Bachs"}
                          </span>
                          <span className="font-mono text-[12.5px] font-semibold text-[#0f0e0d] break-all">
                            {evt.eventType}
                          </span>
                        </div>
                        <p className="text-[11.5px] text-[#6e6a68] tabular-nums">
                          {formatLagosDateTime(evt.createdAt)} ·{" "}
                          <span className="font-mono break-all">
                            {evt.dedupeKey}
                          </span>
                        </p>
                      </div>

                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${badge.classes}`}
                      >
                        {badge.label}
                      </span>
                    </div>

                    {evt.errorMessage && (
                      <p className="rounded-[10px] bg-[#fdeeee] border border-[#f3c2be] px-3 py-2 text-[12px] text-[#b42318] break-words">
                        {evt.errorMessage}
                      </p>
                    )}

                    {evt.status === "FAILED" && (
                      <div className="pt-1 flex items-center justify-end">
                        {isSuperAdmin ? (
                          <button
                            type="button"
                            disabled={isRetrying}
                            onClick={() =>
                              void handleRetryWebhook(evt.id, evt.eventType)
                            }
                            className="min-h-[44px] px-4 rounded-full bg-[#BC5633] hover:bg-[#A34828] text-[#ffffff] text-[12.5px] font-medium inline-flex items-center gap-1.5 active:scale-[0.96] transition-[background-color,transform] duration-150 disabled:opacity-60 cursor-pointer"
                          >
                            {isRetrying ? (
                              <Loader2Icon
                                className="w-4 h-4 animate-spin shrink-0"
                                strokeWidth={1.75}
                              />
                            ) : (
                              <RefreshCwIcon
                                className="w-4 h-4 shrink-0"
                                strokeWidth={1.75}
                              />
                            )}
                            <span>{isRetrying ? "Retrying..." : "Retry"}</span>
                          </button>
                        ) : (
                          <span className="text-[12px] text-[#6e6a68]">
                            Retry requires Super Admin
                          </span>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
