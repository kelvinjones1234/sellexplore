"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  CheckCircle2Icon,
  CheckIcon,
  CopyIcon,
  MessageCircleIcon,
  XIcon,
} from "@/src/components/icons";
import { formatExactNaira } from "@/src/lib/analytics/format";
import type { NextBestAction } from "@/src/lib/analytics/insights";
import type { AnalyticsRecoveryPayload } from "@/src/lib/analytics/shared";

const SUBSCRIPTION_HREF = "/dashboard/subscription";
const DISMISSED_STORAGE_KEY = "sellexplore:analytics:dismissed-actions";
const INITIAL_RECOVERY_VISIBLE = 3;
const dismissedListeners = new Set<() => void>();

function subscribeDismissed(callback: () => void): () => void {
  dismissedListeners.add(callback);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === DISMISSED_STORAGE_KEY) callback();
  };
  window.addEventListener("storage", handleStorage);
  return () => {
    dismissedListeners.delete(callback);
    window.removeEventListener("storage", handleStorage);
  };
}

function getDismissedSnapshot(): string {
  try {
    return window.sessionStorage.getItem(DISMISSED_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

function getDismissedServerSnapshot(): string {
  return "";
}

function parseDismissedIds(raw: string): Set<string> {
  if (!raw) return new Set();
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((v): v is string => typeof v === "string"));
  } catch {
    return new Set();
  }
}

function persistDismissedId(id: string): void {
  try {
    const current = parseDismissedIds(
      window.sessionStorage.getItem(DISMISSED_STORAGE_KEY) ?? "",
    );
    current.add(id);
    window.sessionStorage.setItem(
      DISMISSED_STORAGE_KEY,
      JSON.stringify([...current]),
    );
  } catch {
    /* sessionStorage unavailable */
  }
  for (const listener of dismissedListeners) {
    listener();
  }
}

function formatElapsed(minutes: number): string {
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  const remMinutes = minutes % 60;
  if (hours < 24) {
    return remMinutes > 0 ? `${hours}h ${remMinutes}m ago` : `${hours}h ago`;
  }
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

const SEVERITY_STYLE: Record<
  NextBestAction["severity"],
  { dot: string; accent: string; text: string; label: string }
> = {
  urgent: {
    dot: "bg-[var(--dash-danger)]",
    accent: "border-l-[3px] border-l-[#c83232]",
    text: "text-[var(--dash-danger)]",
    label: "Urgent",
  },
  warning: {
    dot: "bg-[var(--dash-warning)]",
    accent: "border-l-[3px] border-l-[#a16207]",
    text: "text-[var(--dash-warning)]",
    label: "Opportunity",
  },
  positive: {
    dot: "bg-[var(--dash-success)]",
    accent: "border-l-[3px] border-l-[#16794f]",
    text: "text-[var(--dash-success)]",
    label: "Working",
  },
};

const ACTION_SECONDARY_LINK =
  "min-h-[44px] sm:min-h-[38px] px-3.5 rounded-full border border-[#d6d4d2] bg-[var(--dash-surface)] text-[12px] font-medium text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 inline-flex items-center justify-center gap-1.5 self-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]";

export function NextActionStrip({
  actions,
  storeUrl,
}: {
  actions: NextBestAction[];
  storeUrl: string;
}) {
  const dismissedRaw = useSyncExternalStore(
    subscribeDismissed,
    getDismissedSnapshot,
    getDismissedServerSnapshot,
  );
  const dismissedIds = useMemo(
    () => parseDismissedIds(dismissedRaw),
    [dismissedRaw],
  );
  const [copiedActionId, setCopiedActionId] = useState<string | null>(null);

  const visibleActions = useMemo(
    () => actions.slice(0, 3).filter((action) => !dismissedIds.has(action.id)),
    [actions, dismissedIds],
  );

  if (visibleActions.length === 0) return null;

  const copyStoreLink = async (actionId: string) => {
    try {
      await navigator.clipboard.writeText(storeUrl);
      setCopiedActionId(actionId);
      window.setTimeout(() => {
        setCopiedActionId((current) =>
          current === actionId ? null : current,
        );
      }, 2000);
    } catch {
      /* clipboard unavailable */
    }
  };

  const isMulti = visibleActions.length > 1;
  const desktopCols =
    visibleActions.length === 1
      ? "grid-cols-1"
      : visibleActions.length === 2
        ? "md:grid md:grid-cols-2"
        : "md:grid md:grid-cols-3";

  const containerClass = isMulti
    ? `flex gap-2.5 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-3 px-3 pb-0.5 ${desktopCols} md:gap-3 md:mx-0 md:px-0 md:overflow-visible`
    : "grid grid-cols-1 gap-2.5";

  return (
    <section aria-label="Recommended actions" className="space-y-2 min-w-0">
      <div className="flex items-center justify-between gap-3 px-0.5 min-w-0">
        <h2 className="dash-overline text-[var(--dash-ink-secondary)]">
          Recommended actions
        </h2>
        <span className="dash-caption tabular-nums shrink-0">
          {isMulti ? (
            <>
              <span className="md:hidden">Swipe · </span>
              {visibleActions.length} of 3
            </>
          ) : (
            "1 action"
          )}
        </span>
      </div>

      <div className={containerClass}>
        {visibleActions.map((action) => {
          const style = SEVERITY_STYLE[action.severity];
          const isCopied = copiedActionId === action.id;

          let ctaControl = null;
          if (action.kind === "RECOVER_PENDING_CHECKOUTS") {
            ctaControl = (
              <a
                href="#recovery-card"
                className="dash-btn-primary shadow-none min-h-[44px] sm:min-h-[38px] px-3.5 inline-flex items-center justify-center gap-1.5 self-start"
              >
                <span>Review unpaid orders</span>
                <ArrowRightIcon className="w-3.5 h-3.5 shrink-0" />
              </a>
            );
          } else if (action.kind === "LOW_STOCK" && action.productId) {
            ctaControl = (
              <Link
                href={`/dashboard/product/${action.productId}`}
                className={ACTION_SECONDARY_LINK}
              >
                <span>Restock product</span>
                <ArrowUpRightIcon className="w-3.5 h-3.5 shrink-0" />
              </Link>
            );
          } else if (
            (action.kind === "HIGH_CLICKS_LOW_ORDERS" ||
              action.kind === "HIGH_VIEWS_LOW_CLICKS") &&
            action.productId
          ) {
            ctaControl = (
              <Link
                href={`/dashboard/product/${action.productId}`}
                className={ACTION_SECONDARY_LINK}
              >
                <span>Edit product</span>
                <ArrowUpRightIcon className="w-3.5 h-3.5 shrink-0" />
              </Link>
            );
          } else if (
            action.kind === "HIGH_CLICKS_LOW_ORDERS" ||
            action.kind === "HIGH_VIEWS_LOW_CLICKS"
          ) {
            ctaControl = (
              <a href="#product-performance" className={ACTION_SECONDARY_LINK}>
                <span>Review products</span>
                <ArrowRightIcon className="w-3.5 h-3.5 shrink-0" />
              </a>
            );
          } else if (action.kind === "TOP_CONVERTING_CHANNEL") {
            ctaControl = (
              <button
                type="button"
                onClick={() => copyStoreLink(action.id)}
                className={ACTION_SECONDARY_LINK}
              >
                {isCopied ? (
                  <CheckIcon className="w-3.5 h-3.5 shrink-0 text-[var(--dash-success)]" />
                ) : (
                  <CopyIcon className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{isCopied ? "Store link copied" : "Copy store link"}</span>
              </button>
            );
          }

          return (
            <article
              key={action.id}
              className={`${
                isMulti
                  ? "w-[84vw] max-w-[320px] shrink-0 snap-start md:w-auto md:max-w-none"
                  : ""
              } rounded-[14px] border border-[#ebebeb] ${style.accent} bg-[var(--dash-surface)] p-3.5 flex flex-col justify-between gap-3 min-w-0`}
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      aria-hidden="true"
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${style.dot}`}
                    />
                    <span className={`text-[11px] font-medium ${style.text} shrink-0`}>
                      {style.label}
                    </span>
                    {action.metricLabel && (
                      <span className="truncate rounded-full border border-[#ebebeb] bg-[var(--dash-surface-subtle)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--dash-ink-secondary)] tabular-nums">
                        {action.metricLabel}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => persistDismissedId(action.id)}
                    aria-label={`Dismiss ${action.title}`}
                    title="Dismiss"
                    className="w-11 h-11 sm:w-9 sm:h-9 -mr-1.5 -my-1.5 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
                  >
                    <XIcon className="w-3.5 h-3.5 shrink-0" />
                  </button>
                </div>

                <h3 className="text-[13.5px] font-semibold leading-[1.3] text-[var(--dash-ink)] break-words">
                  {action.title}
                </h3>
                <p className="text-[12.5px] leading-[1.45] text-[var(--dash-ink-tertiary)]">
                  {action.description}
                </p>
              </div>

              {ctaControl}
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function RecoveryCard({ data }: { data: AnalyticsRecoveryPayload }) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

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

  const hasMoreOrders = data.orders.length > INITIAL_RECOVERY_VISIBLE;
  const visibleOrders =
    showAll || !hasMoreOrders
      ? data.orders
      : data.orders.slice(0, INITIAL_RECOVERY_VISIBLE);

  return (
    <section
      id="recovery-card"
      aria-label="Unpaid checkout recovery"
      className="scroll-mt-20 dash-card shadow-none border border-[#ebebeb] bg-[var(--dash-surface)] p-4 md:p-5 space-y-4 min-w-0"
    >
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 min-w-0">
        <div className="min-w-0 space-y-1">
          <h2 className="dash-section-title">Unpaid checkout recovery</h2>
          <p className="dash-body-sm">
            Online checkouts unpaid for over 20 minutes in the last 7 days
            (excludes pay on delivery).
          </p>
        </div>

        {data.count > 0 && (
          <div className="rounded-[12px] border border-[#ebebeb] bg-[var(--dash-surface-subtle)] px-3.5 py-2.5 shrink-0 min-w-0">
            <p className="dash-caption">Recoverable revenue</p>
            <p className="text-[18px] sm:text-[20px] font-semibold text-[var(--dash-ink)] tabular-nums leading-tight">
              {formatExactNaira(data.totalUnpaidAmount)}
            </p>
            <p className="dash-caption tabular-nums mt-0.5">
              {data.count} {data.count === 1 ? "unpaid order" : "unpaid orders"}
            </p>
          </div>
        )}
      </div>

      {data.orders.length === 0 ? (
        <div className="rounded-[12px] border border-[#ebebeb] bg-[var(--dash-surface-subtle)] p-4 flex items-start gap-3 min-w-0">
          <span className="w-10 h-10 rounded-[10px] border border-[#b8dccb] bg-[var(--dash-surface)] text-[var(--dash-success)] inline-flex items-center justify-center shrink-0">
            <CheckCircle2Icon className="w-4 h-4 shrink-0" />
          </span>
          <div className="min-w-0 space-y-0.5">
            <p className="dash-item-title">
              No unpaid online orders to recover
            </p>
            <p className="dash-body-sm">
              All recent online checkouts are paid or cleared. Unpaid online
              orders older than 20 minutes appear here automatically.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-3 min-w-0">
          <ul className="divide-y divide-[#ebebeb] min-w-0">
            {visibleOrders.map((order) => {
              const isCopied = copiedId === order.orderId;
              const itemSummary = order.primaryItemName
                ? order.itemCount > 1
                  ? `${order.primaryItemName} +${order.itemCount - 1}`
                  : order.primaryItemName
                : `${order.itemCount} ${order.itemCount === 1 ? "item" : "items"}`;

              return (
                <li
                  key={order.orderId}
                  className="py-3.5 first:pt-0 last:pb-0 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 min-w-0"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <p className="dash-item-title truncate">
                          {order.customerName}
                        </p>
                        <span
                          className={`shrink-0 rounded-full border bg-[var(--dash-surface)] px-2 py-0.5 text-[11px] font-medium ${
                            order.paymentStatus === "failed"
                              ? "border-[#eabcbc] text-[var(--dash-danger)]"
                              : "border-[#e6d3a7] text-[var(--dash-warning)]"
                          }`}
                        >
                          {order.paymentStatus === "failed"
                            ? "Failed"
                            : "Pending"}
                        </span>
                      </div>
                      <p className="text-[14px] font-semibold text-[var(--dash-ink)] tabular-nums shrink-0">
                        {formatExactNaira(order.total)}
                      </p>
                    </div>

                    <p className="dash-caption tabular-nums flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
                      <span>#{order.reference}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate max-w-[180px] sm:max-w-[280px]">
                        {itemSummary}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatElapsed(order.minutesUnpaid)}</span>
                    </p>
                  </div>

                  <div className="flex flex-col min-[420px]:flex-row items-stretch min-[420px]:items-center gap-2 shrink-0">
                    <a
                      href={order.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="dash-btn-primary shadow-none min-h-[44px] px-4 inline-flex items-center justify-center gap-1.5 min-w-0"
                    >
                      <MessageCircleIcon className="w-4 h-4 shrink-0" />
                      <span className="truncate">Follow Up on WhatsApp</span>
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        copyPaymentLink(order.orderId, order.paymentUrl)
                      }
                      className="dash-btn-secondary border border-[#d6d4d2] min-h-[44px] px-3.5 inline-flex items-center justify-center gap-1.5 shrink-0"
                    >
                      {isCopied ? (
                        <CheckIcon className="w-3.5 h-3.5 shrink-0 text-[var(--dash-success)]" />
                      ) : (
                        <CopyIcon className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>{isCopied ? "Copied" : "Copy link"}</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>

          {hasMoreOrders && (
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              aria-expanded={showAll}
              className="w-full min-h-[44px] sm:min-h-[40px] rounded-full border border-[#d6d4d2] bg-[var(--dash-surface-subtle)] text-[12px] font-medium text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.98] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
            >
              {showAll
                ? "Show fewer orders"
                : `Show all ${data.orders.length} unpaid orders`}
            </button>
          )}
        </div>
      )}

      {data.truncatedForFreeTier && (
        <div className="rounded-[10px] border border-[#ebebeb] bg-[var(--dash-surface-subtle)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 min-w-0">
          <p className="dash-body-sm tabular-nums">
            Showing {data.orders.length} of {data.count} unpaid orders on Free.
          </p>
          <Link
            href={SUBSCRIPTION_HREF}
            className="min-h-[44px] sm:min-h-[40px] inline-flex items-center gap-1 text-[12px] font-medium text-[var(--dash-brand)] hover:text-[var(--dash-brand-hover)]"
          >
            <span>Upgrade to Grow</span>
            <ArrowUpRightIcon className="w-3.5 h-3.5 shrink-0" />
          </Link>
        </div>
      )}
    </section>
  );
}
