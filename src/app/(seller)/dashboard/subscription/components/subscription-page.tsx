"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangleIcon,
  CheckIcon,
  CreditCardIcon,
  ExternalLinkIcon,
  Loader2Icon,
  RefreshCwIcon,
  XIcon,
} from "@/src/components/icons";
import DashboardPageHeader from "@/src/app/(seller)/components/dashboard-page-header";
import { useToast } from "@/src/context/toast-context";
import {
  createBillingPortalSessionAction,
  createSubscriptionCheckoutAction,
  getStoreBillingStatusAction,
} from "@/src/actions/billing.actions";
import type { StoreBillingSummary } from "@/src/lib/payments/bachs/subscriptions.service";
import {
  BILLING_INTERVALS,
  BILLING_INTERVAL_META,
  FREE_PLAN_SUMMARY,
  PAID_PLANS,
  PAID_PLAN_CATALOG,
  PLAN_FEATURE_COMPARISON,
  formatBillingIntervalLabel,
  type BillingInterval,
  type PaidPlanTier,
} from "@/src/lib/payments/plans";

interface SubscriptionPageProps {
  initialBilling: StoreBillingSummary;
  checkoutReturn: "success" | "cancelled" | null;
  configuredProducts: Record<PaidPlanTier, Record<BillingInterval, boolean>>;
}

function formatLagosDate(iso: string | null): string {
  if (!iso) return "No renewal scheduled";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "No renewal scheduled";
  return new Intl.DateTimeFormat("en-NG", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(d);
}

function getStatusBadgeInfo(billing: StoreBillingSummary): {
  label: string;
  classes: string;
} {
  if (
    billing.subscriptionStatus === "PAST_DUE" ||
    billing.planStatus === "PAST_DUE"
  ) {
    return {
      label: "Past Due",
      classes: "bg-[#c83232] text-white",
    };
  }
  if (billing.subscriptionStatus === "UNPAID") {
    return {
      label: "Unpaid",
      classes: "bg-[#c83232] text-white",
    };
  }
  if (billing.cancelAtPeriodEnd && billing.planTier !== "FREE") {
    return {
      label: "Canceling",
      classes: "bg-[#b45309] text-white",
    };
  }
  if (
    billing.subscriptionStatus === "CANCELED" ||
    billing.planStatus === "CANCELED"
  ) {
    return {
      label: "Canceled",
      classes: "bg-[#332f2d] text-white",
    };
  }
  if (billing.planStatus === "MANUAL_OVERRIDE") {
    return {
      label: "Manual Override",
      classes: "bg-[#0f0e0d] text-white",
    };
  }
  if (billing.subscriptionStatus === "TRIALING") {
    return {
      label: "Trialing",
      classes: "bg-[#16794f] text-white",
    };
  }
  return {
    label: "Active",
    classes: "bg-[#16794f] text-white",
  };
}

export default function SubscriptionPage({
  initialBilling,
  checkoutReturn,
  configuredProducts,
}: SubscriptionPageProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [billing, setBilling] = useState<StoreBillingSummary>(initialBilling);
  const [returnNotice, setReturnNotice] = useState<
    "success" | "cancelled" | null
  >(checkoutReturn);
  const [selectedInterval, setSelectedInterval] = useState<BillingInterval>(
    initialBilling.billingInterval ?? "quarterly",
  );
  const [checkoutBusyPlan, setCheckoutBusyPlan] =
    useState<PaidPlanTier | null>(null);
  const [portalBusy, setPortalBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [pollCount, setPollCount] = useState(0);

  const refreshBillingStatus = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await getStoreBillingStatusAction();
      if (res.success) {
        setBilling(res.billing);
        return res.billing;
      }
      return null;
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (returnNotice !== "success") return;
    if (pollCount >= 10) return;
    if (
      billing.planTier !== "FREE" &&
      !billing.paymentActionRequired &&
      billing.subscriptionStatus === "ACTIVE"
    ) {
      return;
    }

    const timer = window.setTimeout(async () => {
      await refreshBillingStatus();
      setPollCount((c) => c + 1);
    }, 2500);

    return () => window.clearTimeout(timer);
  }, [
    returnNotice,
    pollCount,
    billing.planTier,
    billing.paymentActionRequired,
    billing.subscriptionStatus,
    refreshBillingStatus,
  ]);

  const dismissReturnNotice = () => {
    setReturnNotice(null);
    router.replace("/dashboard/subscription");
  };

  const handleOpenPortal = async () => {
    setPortalBusy(true);
    try {
      const res = await createBillingPortalSessionAction();
      if (!res.success) {
        showToast("Billing portal unavailable", res.error, "error");
        return;
      }
      window.location.assign(res.portalUrl);
    } catch (err) {
      showToast(
        "Billing portal unavailable",
        err instanceof Error ? err.message : "Could not open billing portal.",
        "error",
      );
    } finally {
      setPortalBusy(false);
    }
  };

  const handleStartUpgrade = async (planId: PaidPlanTier) => {
    setCheckoutBusyPlan(planId);
    try {
      const res = await createSubscriptionCheckoutAction({
        planKey: planId,
        interval: selectedInterval,
        returnPath: "/dashboard/subscription",
      });

      if (!res.success) {
        showToast("Could not start upgrade", res.error, "error");
        setCheckoutBusyPlan(null);
        return;
      }

      window.location.assign(res.checkoutUrl);
    } catch (err) {
      showToast(
        "Could not start upgrade",
        err instanceof Error ? err.message : "Please try again.",
        "error",
      );
      setCheckoutBusyPlan(null);
    }
  };

  const statusBadge = getStatusBadgeInfo(billing);
  const isPastDueAlert =
    billing.subscriptionStatus === "PAST_DUE" ||
    billing.planStatus === "PAST_DUE" ||
    billing.paymentActionRequired;
  const formattedRenewal = formatLagosDate(billing.currentPeriodEnd);
  const activePlanSummary =
    billing.planTier === "FREE"
      ? FREE_PLAN_SUMMARY
      : PAID_PLAN_CATALOG[billing.planTier];
  const focalPlanId: PaidPlanTier | null =
    billing.planTier === "FREE"
      ? "GROW"
      : billing.planTier === "GROW"
        ? "PRO"
        : null;
  const intervalMeta = BILLING_INTERVAL_META[selectedInterval];

  return (
    <div className="max-w-[1200px] mx-auto px-3 sm:px-6 py-4 md:py-7 pb-[calc(2rem+env(safe-area-inset-bottom))] space-y-5 md:space-y-6 min-w-0">
      <DashboardPageHeader
        title="Subscription"
        subtitle="Manage your store plan, billing cycle, and invoices."
      />

      {/* Past Due Alert */}
      {isPastDueAlert && (
        <section
          role="alert"
          className="rounded-[20px] bg-[#ffffff] border border-[#ebebeb] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 min-w-0"
        >
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-[#c83232] text-white flex items-center justify-center shrink-0">
              <AlertTriangleIcon className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <h2 className="text-[14.5px] font-semibold tracking-[-0.02em] text-[#0f0e0d]">
                Payment past due — action required
              </h2>
              <p className="text-[13px] text-[#6e6a68] mt-0.5 tabular-nums leading-[1.45]">
                {billing.graceAccess
                  ? `Your ${billing.planTier} features remain active during your grace period, but renewal failed.`
                  : "Your latest subscription renewal could not be completed."}{" "}
                {billing.currentPeriodEnd
                  ? `Period end: ${formattedRenewal} (WAT).`
                  : ""}{" "}
                Update your payment method to avoid automatic downgrade to Free.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleOpenPortal}
            disabled={portalBusy || !billing.hasBillingPortal}
            className="w-full sm:w-auto min-h-[44px] sm:min-h-[40px] px-5 rounded-full bg-[#c83232] hover:bg-[#a62626] text-white text-[13px] font-medium inline-flex items-center justify-center gap-2 shrink-0 active:scale-[0.96] transition-[background-color,transform] duration-150 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c83232] focus-visible:ring-offset-2"
          >
            {portalBusy ? (
              <Loader2Icon
                className="w-4 h-4 animate-spin shrink-0"
                strokeWidth={1.75}
              />
            ) : (
              <CreditCardIcon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            )}
            <span>
              {portalBusy ? "Opening Portal..." : "Update Payment Method"}
            </span>
          </button>
        </section>
      )}

      {/* Checkout Return Banners */}
      {returnNotice === "success" && (
        <section
          role="status"
          className="rounded-[20px] bg-[#ffffff] border border-[#ebebeb] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0"
        >
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-full bg-[#16794f] text-white flex items-center justify-center shrink-0">
              <CheckIcon className="w-4 h-4" strokeWidth={2} />
            </div>
            <div className="min-w-0">
              <p className="text-[14px] font-semibold text-[#0f0e0d]">
                Checkout completed — syncing your subscription
              </p>
              <p className="text-[12.5px] text-[#6e6a68] mt-0.5">
                Your plan updates automatically as soon as payment is confirmed.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={refreshBillingStatus}
              disabled={refreshing}
              className="dash-btn-secondary h-9 px-3.5 inline-flex items-center justify-center gap-1.5"
            >
              <RefreshCwIcon
                className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
                strokeWidth={1.75}
              />
              <span>{refreshing ? "Syncing..." : "Refresh"}</span>
            </button>
            <button
              type="button"
              onClick={dismissReturnNotice}
              aria-label="Dismiss notice"
              className="w-9 h-9 rounded-full bg-[#f2f4f5] hover:bg-[#e5e7eb] text-[#332f2d] inline-flex items-center justify-center transition-colors"
            >
              <XIcon className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
        </section>
      )}

      {returnNotice === "cancelled" && (
        <section
          role="status"
          className="rounded-[20px] bg-[#ffffff] border border-[#ebebeb] p-4 flex items-center justify-between gap-3 min-w-0"
        >
          <p className="text-[13.5px] text-[#332f2d] min-w-0">
            Subscription checkout was cancelled. No changes were made to your
            current plan.
          </p>
          <button
            type="button"
            onClick={dismissReturnNotice}
            aria-label="Dismiss notice"
            className="w-9 h-9 rounded-full bg-[#f2f4f5] hover:bg-[#e5e7eb] text-[#332f2d] inline-flex items-center justify-center shrink-0 transition-colors"
          >
            <XIcon className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </section>
      )}

      {/* Active Plan Overview */}
      <section
        aria-label="Current plan overview"
        className="rounded-[20px] bg-[#ffffff] border border-[#ebebeb] overflow-hidden min-w-0"
      >
        <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0 space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="dash-overline">Current Plan</span>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium ${statusBadge.classes}`}
              >
                {statusBadge.label}
              </span>
              {billing.billingInterval && billing.planTier !== "FREE" && (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#0f0e0d] text-white tabular-nums">
                  {formatBillingIntervalLabel(billing.billingInterval)}
                </span>
              )}
            </div>

            <h2 className="text-[22px] sm:text-[26px] font-semibold tracking-[-0.03em] leading-[1.15] text-[#0f0e0d]">
              {activePlanSummary.name} Plan
            </h2>

            <p className="text-[13px] text-[#6e6a68] max-w-xl">
              {activePlanSummary.description}
            </p>
          </div>

          {billing.hasBillingPortal && (
            <button
              type="button"
              onClick={handleOpenPortal}
              disabled={portalBusy}
              className="dash-btn-secondary min-h-[44px] sm:min-h-[38px] px-4 inline-flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-50"
            >
              {portalBusy ? (
                <Loader2Icon
                  className="w-3.5 h-3.5 animate-spin shrink-0"
                  strokeWidth={1.75}
                />
              ) : (
                <ExternalLinkIcon
                  className="w-3.5 h-3.5 shrink-0"
                  strokeWidth={1.75}
                />
              )}
              <span>
                {portalBusy ? "Opening Portal..." : "Manage Billing & Invoices"}
              </span>
            </button>
          )}
        </div>

        <dl className="px-4 sm:px-5 py-3.5 bg-[#f8f9fa] border-t border-[#ebebeb] grid grid-cols-1 sm:grid-cols-3 gap-3 text-[12.5px]">
          <div className="min-w-0">
            <dt className="text-[#6e6a68]">Next renewal (WAT)</dt>
            <dd className="font-medium text-[#0f0e0d] tabular-nums mt-0.5">
              {billing.planTier === "FREE"
                ? "No recurring charge"
                : billing.cancelAtPeriodEnd
                  ? `Ends ${formattedRenewal}`
                  : formattedRenewal}
            </dd>
          </div>

          <div className="min-w-0">
            <dt className="text-[#6e6a68]">Billing portal</dt>
            <dd className="font-medium text-[#0f0e0d] mt-0.5 truncate">
              {billing.hasBillingPortal
                ? "Bachs Subscription Portal"
                : "Activates on Grow or Pro"}
            </dd>
          </div>

          <div className="min-w-0">
            <dt className="text-[#6e6a68]">Storefront payouts</dt>
            <dd className="mt-0.5">
              <Link
                href="/dashboard/payments"
                className="font-medium text-[#BC5633] hover:text-[#A34828] hover:underline"
              >
                Paystack Direct Split (T+1)
              </Link>
            </dd>
          </div>
        </dl>
      </section>

      {/* Plans & Billing Cycle */}
      <section aria-label="Available plans" className="space-y-4 min-w-0">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="dash-section-title">Upgrade your store</h2>
            <p className="dash-body-sm mt-0.5">
              Save up to 25% with longer billing cycles. Switch or cancel
              anytime.
            </p>
          </div>

          <div
            role="group"
            aria-label="Billing duration"
            className="inline-flex items-center rounded-full bg-[#ffffff] border border-[#ebebeb] p-1 w-full md:w-auto shrink-0"
          >
            {BILLING_INTERVALS.map((interval) => {
              const meta = BILLING_INTERVAL_META[interval];
              const isSelected = selectedInterval === interval;
              return (
                <button
                  key={interval}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedInterval(interval)}
                  className={`flex-1 md:flex-initial h-9 px-3 sm:px-4 rounded-full text-[12px] font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-[0.96] transition-[background-color,color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BC5633] cursor-pointer ${
                    isSelected
                      ? "bg-[#BC5633] text-white"
                      : "text-[#332f2d] hover:bg-[#f2f4f5]"
                  }`}
                >
                  <span>{meta.label}</span>
                  {meta.savingsLabel && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-medium tabular-nums ${
                        isSelected
                          ? "bg-[#A34828] text-white"
                          : "bg-[#16794f] text-white"
                      }`}
                    >
                      {meta.savingsLabel}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
          {PAID_PLANS.map((plan) => {
            const isCurrentTier = plan.id === billing.planTier;
            const isSameInterval =
              isCurrentTier &&
              (billing.billingInterval === null ||
                billing.billingInterval === selectedInterval);
            const isFocal = focalPlanId === plan.id;
            const isLoadingThis = checkoutBusyPlan === plan.id;
            const priceSpec = plan.prices[selectedInterval];
            const isConfigured = configuredProducts[plan.id][selectedInterval];

            return (
              <article
                key={plan.id}
                className="rounded-[20px] bg-[#ffffff] border border-[#ebebeb] p-5 sm:p-6 flex flex-col min-w-0"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-[18px] font-semibold tracking-[-0.025em] text-[#0f0e0d]">
                      {plan.name}
                    </h3>
                    <p className="text-[12.5px] text-[#6e6a68] mt-0.5">
                      {plan.description}
                    </p>
                  </div>

                  {isCurrentTier ? (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#16794f] text-white shrink-0">
                      Current
                    </span>
                  ) : (
                    plan.highlighted && (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#BC5633] text-white shrink-0">
                        Recommended
                      </span>
                    )
                  )}
                </div>

                <div className="mt-4">
                  <div className="flex items-baseline gap-1.5 flex-wrap">
                    <span className="text-[28px] sm:text-[32px] font-semibold tracking-[-0.035em] leading-[1.1] text-[#0f0e0d] tabular-nums">
                      {priceSpec.priceFormatted}
                    </span>
                    <span className="text-[12.5px] text-[#6e6a68]">
                      / {intervalMeta.periodLabel}
                    </span>
                  </div>
                  <p className="mt-1 text-[12px] text-[#6e6a68] tabular-nums">
                    {priceSpec.monthlyEquivalentFormatted} ·{" "}
                    {intervalMeta.billedText}
                    {intervalMeta.savingsLabel
                      ? ` · ${intervalMeta.savingsLabel}`
                      : ""}
                  </p>
                </div>

                <ul className="flex-1 space-y-2.5 my-5 pt-5 border-t border-[#ebebeb]">
                  {plan.features.map((feature) => (
                    <li
                      key={feature}
                      className="flex items-start gap-2.5 text-[13.5px] text-[#332f2d]"
                    >
                      <CheckIcon
                        className="w-4 h-4 text-[#16794f] mt-0.5 shrink-0"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                      <span className="min-w-0 leading-[1.4]">{feature}</span>
                    </li>
                  ))}
                </ul>

                {isSameInterval ? (
                  <button
                    type="button"
                    disabled
                    className="w-full min-h-[44px] px-4 rounded-full bg-[#f2f4f5] text-[#6e6a68] text-[13.5px] font-medium inline-flex items-center justify-center gap-1.5 cursor-default"
                  >
                    <CheckIcon className="w-4 h-4 shrink-0" strokeWidth={2} />
                    <span>Current Plan</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleStartUpgrade(plan.id)}
                    disabled={checkoutBusyPlan !== null}
                    data-configured={isConfigured ? "true" : "false"}
                    className={`w-full min-h-[44px] px-4 rounded-full text-[13.5px] font-medium inline-flex items-center justify-center gap-2 active:scale-[0.96] transition-[background-color,transform] duration-150 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BC5633] focus-visible:ring-offset-2 cursor-pointer ${
                      isFocal
                        ? "bg-[#BC5633] hover:bg-[#A34828] text-white"
                        : "bg-[#ffffff] hover:bg-[#f2f4f5] border border-[#d9d9d9] text-[#0f0e0d]"
                    }`}
                  >
                    {isLoadingThis ? (
                      <>
                        <Loader2Icon
                          className="w-4 h-4 animate-spin shrink-0"
                          strokeWidth={1.75}
                        />
                        <span>Opening Checkout...</span>
                      </>
                    ) : (
                      <span>
                        {isCurrentTier
                          ? `Switch ${plan.name} to ${intervalMeta.label}`
                          : `Upgrade to ${plan.name} · ${intervalMeta.label}`}
                      </span>
                    )}
                  </button>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* Feature Comparison */}
      <section
        aria-label="Plan feature comparison"
        className="rounded-[20px] bg-[#ffffff] border border-[#ebebeb] overflow-hidden min-w-0"
      >
        <div className="px-4 sm:px-5 py-4 border-b border-[#ebebeb] flex items-center justify-between gap-2">
          <h2 className="dash-section-title">Compare Plans</h2>
          <span className="text-[12px] text-[#6e6a68]">Grow vs Pro</span>
        </div>

        {/* Mobile Stacked Comparison */}
        <div className="md:hidden divide-y divide-[#ebebeb] px-4">
          {PLAN_FEATURE_COMPARISON.map((row) => (
            <div key={row.label} className="py-3.5 space-y-2">
              <p className="text-[13.5px] font-medium text-[#0f0e0d]">
                {row.label}
              </p>
              <div className="grid grid-cols-2 gap-2 text-[12px]">
                <div className="rounded-[10px] bg-[#f8f9fa] border border-[#ebebeb] px-3 py-2 min-w-0">
                  <span className="block text-[10.5px] text-[#6e6a68]">
                    Grow
                  </span>
                  <span className="font-medium text-[#0f0e0d] tabular-nums truncate block mt-0.5">
                    {row.grow}
                  </span>
                </div>
                <div className="rounded-[10px] bg-[#f8f9fa] border border-[#ebebeb] px-3 py-2 min-w-0">
                  <span className="block text-[10.5px] text-[#6e6a68]">
                    Pro
                  </span>
                  <span className="font-medium text-[#0f0e0d] tabular-nums truncate block mt-0.5">
                    {row.pro}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-[13.5px] border-collapse">
            <thead>
              <tr className="bg-[#f8f9fa] border-b border-[#ebebeb] text-[12px] text-[#6e6a68]">
                <th className="py-3 px-5 font-medium">Feature</th>
                <th className="py-3 px-4 font-medium">Grow</th>
                <th className="py-3 px-5 font-medium">Pro</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ebebeb]">
              {PLAN_FEATURE_COMPARISON.map((row) => (
                <tr key={row.label}>
                  <td className="py-3 px-5 font-medium text-[#0f0e0d]">
                    {row.label}
                  </td>
                  <td className="py-3 px-4 text-[#332f2d] tabular-nums">
                    {row.grow}
                  </td>
                  <td className="py-3 px-5 text-[#332f2d] tabular-nums">
                    {row.pro}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
