"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  ArrowUpRightIcon,
  CheckIcon,
  CopyIcon,
  MessageCircleIcon,
  RefreshCwIcon,
} from "@/src/components/icons";
import type { NextBestAction } from "@/src/lib/analytics/insights";
import {
  ANALYTICS_TIMEZONE,
  toAnalyticsDayKey,
} from "@/src/lib/analytics/range";
import {
  formatExactCurrencyNGN,
  type AnalyticsRecoveryPayload,
} from "@/src/lib/analytics/shared";

const LAGOS_TIME_FORMAT = new Intl.DateTimeFormat("en-NG", {
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: ANALYTICS_TIMEZONE,
});

const LAGOS_DAY_TIME_FORMAT = new Intl.DateTimeFormat("en-NG", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: ANALYTICS_TIMEZONE,
});

function formatLagosTimestamp(iso: string, referenceIso: string): string {
  const date = new Date(iso);
  const ref = new Date(referenceIso);
  if (Number.isNaN(date.getTime())) return "";
  if (
    !Number.isNaN(ref.getTime()) &&
    toAnalyticsDayKey(date) === toAnalyticsDayKey(ref)
  ) {
    return `${LAGOS_TIME_FORMAT.format(date)} WAT`;
  }
  return `${LAGOS_DAY_TIME_FORMAT.format(date)} WAT`;
}

function formatUnpaidAge(minutes: number): string {
  if (minutes < 60) return `${minutes}m unpaid`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h unpaid`;
  const days = Math.floor(hours / 24);
  return `${days}d unpaid`;
}

export function TrackingHealthHeader({
  storeUrl,
  lastEventAt,
  generatedAt,
  hasTraffic,
}: {
  storeUrl: string;
  lastEventAt: string | null;
  generatedAt: string;
  hasTraffic: boolean;
}) {
  const router = useRouter();
  const [isRefreshing, startTransition] = useTransition();
  const [copiedStore, setCopiedStore] = useState(false);

  const isActive = lastEventAt !== null || hasTraffic;
  const lastEventLabel = lastEventAt
    ? formatLagosTimestamp(lastEventAt, generatedAt)
    : null;
  const updatedLabel = formatLagosTimestamp(generatedAt, generatedAt);

  const handleCopyStoreLink = async () => {
    try {
      await navigator.clipboard.writeText(storeUrl);
      setCopiedStore(true);
      window.setTimeout(() => setCopiedStore(false), 1800);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <section
      aria-label="Tracking status"
      className="dash-card shadow-none p-3.5 sm:px-4 sm:py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
    >
      <div className="flex items-start sm:items-center gap-2.5 min-w-0">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
            <span className="dash-item-title">
              {isActive ? "Tracking active" : "Waiting for first visit"}
            </span>
            {lastEventLabel && (
              <span className="dash-caption tabular-nums">
                Last event {lastEventLabel}
              </span>
            )}
          </div>
          <p className="dash-caption tabular-nums truncate">
            {isActive
              ? `Updated ${updatedLabel}`
              : "Share your storefront link so visits and orders appear here."}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => startTransition(() => router.refresh())}
          disabled={isRefreshing}
          aria-busy={isRefreshing}
          aria-label="Refresh analytics"
          className="dash-btn-secondary min-h-[44px] sm:min-h-[36px] px-3.5 inline-flex items-center justify-center gap-1.5 min-w-0 disabled:opacity-60"
        >
          <RefreshCwIcon
            className={`w-3.5 h-3.5 shrink-0 ${isRefreshing ? "animate-spin" : ""}`}
          />
          <span className="truncate">
            {isRefreshing ? "Refreshing" : "Refresh"}
          </span>
        </button>
      </div>
    </section>
  );
}

const SEVERITY_DOT: Record<NextBestAction["severity"], string> = {
  urgent: "bg-[var(--dash-danger)]",
  warning: "bg-[var(--dash-warning)]",
  positive: "bg-[var(--dash-success)]",
};

const SEVERITY_LABEL: Record<NextBestAction["severity"], string> = {
  urgent: "Priority",
  warning: "Opportunity",
  positive: "Working",
};

export function NextActionStrip({ actions }: { actions: NextBestAction[] }) {
  if (actions.length === 0) return null;

  const gridCols =
    actions.length === 1
      ? "grid-cols-1"
      : actions.length === 2
        ? "grid-cols-1 md:grid-cols-2"
        : "grid-cols-1 md:grid-cols-3";

  return (
    <section
      aria-label="Next best actions"
      className="dash-card shadow-none p-4 md:p-5 space-y-3"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="dash-section-title">Next best actions</h2>
        <span className="dash-caption tabular-nums">{actions.length} of 3</span>
      </div>
      <div className={`grid ${gridCols} gap-2.5`}>
        {actions.map((action) => (
          <article
            key={action.id}
            className="rounded-[var(--dash-radius-inner)] border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] p-3 flex flex-col justify-between gap-2 min-w-0"
          >
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center justify-between gap-2 min-w-0">
                <span className="dash-caption inline-flex items-center gap-1.5 min-w-0">
                  <span
                    aria-hidden="true"
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${SEVERITY_DOT[action.severity]}`}
                  />
                  <span className="truncate">
                    {SEVERITY_LABEL[action.severity]}
                  </span>
                </span>
                {action.metricLabel && (
                  <span className="dash-caption tabular-nums shrink-0 rounded-full border border-[var(--dash-border)] bg-[var(--dash-surface)] px-2 py-0.5 text-[var(--dash-ink-secondary)]">
                    {action.metricLabel}
                  </span>
                )}
              </div>
              <h3 className="dash-item-title">{action.title}</h3>
              <p className="dash-body-sm">{action.description}</p>
            </div>

            {action.productId && (
              <Link
                href={`/dashboard/product/${action.productId}`}
                className="inline-flex items-center gap-1 min-h-[44px] text-[12px] font-medium text-[var(--dash-brand)] hover:text-[var(--dash-brand-hover)] active:scale-[0.96] transition-[transform,color] duration-150 self-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] rounded-[8px]"
              >
                <span>Open product</span>
                <ArrowUpRightIcon className="w-3.5 h-3.5" />
              </Link>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

export function RecoveryCard({ data }: { data: AnalyticsRecoveryPayload }) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyPaymentLink = async (orderId: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(orderId);
      window.setTimeout(() => {
        setCopiedId((current) => (current === orderId ? null : current));
      }, 1800);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <section
      aria-label="Unpaid checkout recovery"
      className="dash-card shadow-none p-4 md:p-5 space-y-4"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <h2 className="dash-section-title">Recover unpaid orders</h2>
          <p className="dash-body-sm">
            Online checkouts unpaid for over 20 minutes in the last 7 days.
          </p>
        </div>
        {data.count > 0 && (
          <p className="dash-item-title tabular-nums shrink-0">
            {data.count} {data.count === 1 ? "order" : "orders"} ·{" "}
            {formatExactCurrencyNGN(data.totalUnpaidAmount)}
          </p>
        )}
      </div>

      {data.orders.length === 0 ? (
        <p className="dash-body-sm">
          No unpaid online checkouts waiting for follow-up right now.
        </p>
      ) : (
        <ul className="divide-y divide-[var(--dash-border)]">
          {data.orders.map((order) => {
            const isCopied = copiedId === order.orderId;
            const itemSummary = order.primaryItemName
              ? order.itemCount > 1
                ? `${order.primaryItemName} +${order.itemCount - 1}`
                : order.primaryItemName
              : `${order.itemCount} ${order.itemCount === 1 ? "item" : "items"}`;

            return (
              <li
                key={order.orderId}
                className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 min-w-0"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <p className="dash-item-title truncate">
                        {order.customerName}
                      </p>
                      <span
                        className={`dash-caption shrink-0 rounded-full border px-2 py-0.5 bg-[var(--dash-surface-subtle)] ${
                          order.paymentStatus === "failed"
                            ? "border-[var(--dash-danger-border)] text-[var(--dash-danger)]"
                            : "border-[var(--dash-border-strong)] text-[var(--dash-warning)]"
                        }`}
                      >
                        {order.paymentStatus === "failed"
                          ? "Failed"
                          : "Pending"}
                      </span>
                    </div>
                    <p className="dash-item-title font-semibold tabular-nums shrink-0 sm:hidden">
                      {formatExactCurrencyNGN(order.total)}
                    </p>
                  </div>
                  <p className="dash-caption tabular-nums flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                    <span className="hidden sm:inline font-medium text-[var(--dash-ink-secondary)]">
                      {formatExactCurrencyNGN(order.total)} ·
                    </span>
                    <span>#{order.reference}</span>
                    <span>·</span>
                    <span className="truncate max-w-[180px] sm:max-w-none">
                      {itemSummary}
                    </span>
                    <span>·</span>
                    <span>{formatUnpaidAge(order.minutesUnpaid)}</span>
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
                  <a
                    href={order.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="dash-btn-primary shadow-none min-h-[44px] sm:min-h-[38px] px-3.5 inline-flex items-center justify-center gap-1.5 min-w-0"
                  >
                    <MessageCircleIcon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">WhatsApp</span>
                  </a>
                  <button
                    type="button"
                    onClick={() =>
                      copyPaymentLink(order.orderId, order.paymentUrl)
                    }
                    className="dash-btn-secondary min-h-[44px] sm:min-h-[38px] px-3.5 inline-flex items-center justify-center gap-1.5 min-w-0"
                  >
                    {isCopied ? (
                      <CheckIcon className="w-3.5 h-3.5 shrink-0 text-[var(--dash-success)]" />
                    ) : (
                      <CopyIcon className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span className="truncate">
                      {isCopied ? "Copied" : "Copy link"}
                    </span>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
