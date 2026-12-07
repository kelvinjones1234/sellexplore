"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  CheckCircle2Icon,
  CheckIcon,
  CreditCardIcon,
  ExternalLinkIcon,
  Loader2Icon,
  RefreshCwIcon,
  ShieldCheckIcon,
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

interface SubscriptionPageProps {
  initialBilling: StoreBillingSummary;
  checkoutReturn: "success" | "cancelled" | null;
  availableIntervals: {
    monthly: boolean;
    quarterly: boolean;
  };
}

type PlanId = "FREE" | "GROW" | "PRO";

interface PlanDefinition {
  id: PlanId;
  name: string;
  monthlyPrice: string;
  quarterlyPrice: string;
  description: string;
  features: string[];
  highlighted?: boolean;
}

const PLANS: PlanDefinition[] = [
  {
    id: "FREE",
    name: "Free",
    monthlyPrice: "₦0",
    quarterlyPrice: "₦0",
    description: "Everything you need to start selling.",
    features: [
      "Up to 25 products",
      "Direct online payments via Paystack (T+1)",
      "Basic storefront",
      "Order & customer management",
    ],
  },
  {
    id: "GROW",
    name: "Grow",
    monthlyPrice: "₦2,500",
    quarterlyPrice: "₦6,750",
    description: "For stores ready to scale up.",
    highlighted: true,
    features: [
      "Unlimited products",
      "Advanced storefront themes",
      "Invoices & delivery area zones",
      "Priority email support",
    ],
  },
  {
    id: "PRO",
    name: "Pro",
    monthlyPrice: "₦5,000",
    quarterlyPrice: "₦13,500",
    description: "Maximum power for high-volume sellers.",
    features: [
      "Everything in Grow",
      "Wholesale auto-sync & staff",
      "Advanced store analytics",
      "Custom domain support",
    ],
  },
];

const FEATURE_COMPARISON: Array<{
  label: string;
  free: string;
  grow: string;
  pro: string;
}> = [
  { label: "Products", free: "25", grow: "Unlimited", pro: "Unlimited" },
  {
    label: "Paystack T+1 payouts",
    free: "Included",
    grow: "Included",
    pro: "Included",
  },
  { label: "Pro themes", free: "—", grow: "Included", pro: "Included" },
  { label: "Analytics & export", free: "Basic", grow: "Standard", pro: "Full" },
  { label: "Custom domain", free: "—", grow: "—", pro: "Included" },
];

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

function getTierBadgeClasses(planTier: PlanId): string {
  if (planTier === "PRO") {
    return "bg-[#BC5633] text-white border border-[#BC5633]";
  }
  if (planTier === "GROW") {
    return "bg-[#ecf7f1] text-[#116341] border border-[#b7dfc9]";
  }
  return "bg-[#f2f4f5] text-[#332f2d] border border-[#d9d9d9]";
}

function getStatusBadgeInfo(billing: StoreBillingSummary): {
  label: string;
  classes: string;
  isHealthy: boolean;
} {
  if (
    billing.subscriptionStatus === "PAST_DUE" ||
    billing.planStatus === "PAST_DUE"
  ) {
    return {
      label: "Past Due",
      classes: "bg-[#fdeeee] text-[#b42318] border border-[#f3c2be]",
      isHealthy: false,
    };
  }
  if (billing.subscriptionStatus === "UNPAID") {
    return {
      label: "Unpaid",
      classes: "bg-[#fdeeee] text-[#b42318] border border-[#f3c2be]",
      isHealthy: false,
    };
  }
  if (billing.cancelAtPeriodEnd && billing.planTier !== "FREE") {
    return {
      label: "Canceling",
      classes: "bg-[#fdf6e7] text-[#854d0e] border border-[#ebd5a7]",
      isHealthy: false,
    };
  }
  if (
    billing.subscriptionStatus === "CANCELED" ||
    billing.planStatus === "CANCELED"
  ) {
    return {
      label: "Canceled",
      classes: "bg-[#f2f4f5] text-[#332f2d] border border-[#d9d9d9]",
      isHealthy: false,
    };
  }
  if (billing.planStatus === "MANUAL_OVERRIDE") {
    return {
      label: "Manual Override",
      classes: "bg-[#fdf6e7] text-[#854d0e] border border-[#ebd5a7]",
      isHealthy: true,
    };
  }
  if (billing.subscriptionStatus === "TRIALING") {
    return {
      label: "Trialing",
      classes: "bg-[#ecf7f1] text-[#116341] border border-[#b7dfc9]",
      isHealthy: true,
    };
  }
  return {
    label: "Active",
    classes: "bg-[#ecf7f1] text-[#116341] border border-[#b7dfc9]",
    isHealthy: true,
  };
}

export default function SubscriptionPage({
  initialBilling,
  checkoutReturn,
  availableIntervals,
}: SubscriptionPageProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [billing, setBilling] = useState<StoreBillingSummary>(initialBilling);
  const [returnNotice, setReturnNotice] = useState<
    "success" | "cancelled" | null
  >(checkoutReturn);
  const [selectedInterval, setSelectedInterval] = useState<
    "monthly" | "quarterly"
  >(availableIntervals.quarterly ? "quarterly" : "monthly");
  const [checkoutBusyPlan, setCheckoutBusyPlan] = useState<
    "GROW" | "PRO" | null
  >(null);
  const [portalBusy, setPortalBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [pollCount, setPollCount] = useState(0);

  const showIntervalToggle =
    availableIntervals.monthly && availableIntervals.quarterly;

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

  // Poll Bachs-updated DB state briefly after returning from checkout=success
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

  const handleStartUpgrade = async (planId: "GROW" | "PRO") => {
    setCheckoutBusyPlan(planId);
    try {
      const res = await createSubscriptionCheckoutAction({
        planKey: planId,
        ...(showIntervalToggle ? { interval: selectedInterval } : {}),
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
  const activePlanDef =
    PLANS.find((p) => p.id === billing.planTier) ?? PLANS[0];
  const focalPlanId: PlanId | null =
    billing.planTier === "FREE"
      ? "GROW"
      : billing.planTier === "GROW"
        ? "PRO"
        : null;

  return (
    <div className="max-w-[1200px] mx-auto px-3 sm:px-6 py-4 md:py-7 pb-[calc(2rem+env(safe-area-inset-bottom))] space-y-4 md:space-y-5 min-w-0">
      <DashboardPageHeader
        title="Subscription"
        subtitle="Manage your store plan, invoices, and billing powered by Bachs."
      />

      {/* High-Visibility PAST_DUE / Payment Action Required Banner */}
      {isPastDueAlert && (
        <section
          role="alert"
          className="rounded-[16px] bg-[#fff4f2] border border-[#c83232] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 min-w-0"
        >
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-[#c83232] text-white flex items-center justify-center shrink-0">
              <AlertTriangleIcon className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-semibold tracking-[-0.02em] text-[#0f0e0d]">
                Payment past due — action required
              </h2>
              <p className="text-xs sm:text-sm text-[#332f2d] mt-1 tabular-nums text-pretty">
                {billing.graceAccess
                  ? `Your ${billing.planTier} features remain active during your grace period, but renewal failed.`
                  : "Your latest subscription renewal could not be completed."}{" "}
                {billing.currentPeriodEnd
                  ? `Next check / period end: ${formattedRenewal} (WAT).`
                  : ""}{" "}
                Update your payment method to prevent automatic downgrade to Free.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleOpenPortal}
            disabled={portalBusy || !billing.hasBillingPortal}
            className="w-full sm:w-auto h-11 min-h-[44px] px-5 rounded-full bg-[#c83232] hover:bg-[#a62626] text-white text-sm font-medium inline-flex items-center justify-center gap-2 shrink-0 active:scale-[0.96] transition-[background-color,transform] duration-150 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c83232] focus-visible:ring-offset-2"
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

      {/* Return State Banners */}
      {returnNotice === "success" && (
        <section
          role="status"
          className="rounded-[16px] bg-[#ecf7f1] border border-[#b7dfc9] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0"
        >
          <div className="flex items-start gap-3 min-w-0">
            <CheckCircle2Icon
              className="w-5 h-5 text-[#116341] shrink-0 mt-0.5"
              strokeWidth={1.75}
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#0f0e0d]">
                Checkout completed — syncing your Bachs subscription
              </p>
              <p className="text-xs text-[#116341] mt-0.5">
                Your plan updates automatically as soon as Bachs confirms
                payment.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={refreshBillingStatus}
              disabled={refreshing}
              className="h-10 min-h-[40px] px-4 rounded-full bg-[#ffffff] border border-[#b7dfc9] text-[#116341] text-xs font-medium inline-flex items-center justify-center gap-1.5 active:scale-[0.96] transition-[background-color,transform] duration-150"
            >
              <RefreshCwIcon
                className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
                strokeWidth={1.75}
              />
              <span>{refreshing ? "Syncing..." : "Refresh Status"}</span>
            </button>
            <button
              type="button"
              onClick={dismissReturnNotice}
              aria-label="Dismiss notice"
              className="w-10 h-10 min-h-[40px] rounded-full bg-[#ffffff] border border-[#b7dfc9] text-[#116341] inline-flex items-center justify-center"
            >
              <XIcon className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
        </section>
      )}

      {returnNotice === "cancelled" && (
        <section
          role="status"
          className="rounded-[16px] bg-[#ffffff] border border-[#d9d9d9] p-4 flex items-center justify-between gap-3 min-w-0"
        >
          <p className="text-sm text-[#332f2d] min-w-0">
            Subscription checkout was cancelled. No changes were made to your
            current plan.
          </p>
          <button
            type="button"
            onClick={dismissReturnNotice}
            aria-label="Dismiss notice"
            className="w-10 h-10 min-h-[40px] rounded-full bg-[#f2f4f5] border border-[#d9d9d9] text-[#332f2d] inline-flex items-center justify-center shrink-0"
          >
            <XIcon className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </section>
      )}

      {/* Current Plan Summary */}
      <section className="rounded-[16px] bg-[#ffffff] border border-[#ebebeb] p-4 sm:p-5 space-y-4 min-w-0">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0 space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-medium uppercase tracking-[0.05em] text-[#787574]">
                Current tier
              </span>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getTierBadgeClasses(
                  billing.planTier,
                )}`}
              >
                {billing.planTier}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${statusBadge.classes}`}
              >
                {statusBadge.isHealthy && (
                  <CheckCircle2Icon className="w-3 h-3 shrink-0" />
                )}
                <span>{statusBadge.label}</span>
              </span>
            </div>

            <div className="flex items-baseline gap-2.5 flex-wrap">
              <h2 className="text-xl sm:text-2xl font-semibold tracking-[-0.03em] text-[#0f0e0d]">
                {activePlanDef.name} Plan
              </h2>
              <span className="text-xs text-[#787574]">Powered by Bachs</span>
            </div>

            <p className="text-sm text-[#787574]">
              {activePlanDef.description}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleOpenPortal}
              disabled={portalBusy || !billing.hasBillingPortal}
              className="h-11 min-h-[44px] px-5 rounded-full bg-[#ffffff] hover:bg-[#f2f4f5] border border-[#d9d9d9] text-[#0f0e0d] text-sm font-medium inline-flex items-center justify-center gap-2 active:scale-[0.96] transition-[background-color,transform] duration-150 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BC5633] focus-visible:ring-offset-2"
            >
              {portalBusy ? (
                <Loader2Icon
                  className="w-4 h-4 animate-spin shrink-0"
                  strokeWidth={1.75}
                />
              ) : (
                <ExternalLinkIcon
                  className="w-4 h-4 shrink-0"
                  strokeWidth={1.75}
                />
              )}
              <span>
                {portalBusy
                  ? "Opening Portal..."
                  : "Manage Billing & Invoices"}
              </span>
            </button>
          </div>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-3 border-t border-[#ebebeb]">
          <div className="rounded-[12px] bg-[#f8f9fa] border border-[#ebebeb] p-3 min-w-0">
            <dt className="text-xs text-[#787574]">Next renewal date (WAT)</dt>
            <dd className="mt-1 text-sm font-medium text-[#0f0e0d] tabular-nums">
              {billing.planTier === "FREE"
                ? "No recurring charge"
                : billing.cancelAtPeriodEnd
                  ? `Ends ${formattedRenewal}`
                  : formattedRenewal}
            </dd>
          </div>

          <div className="rounded-[12px] bg-[#f8f9fa] border border-[#ebebeb] p-3 min-w-0">
            <dt className="text-xs text-[#787574]">Billing provider</dt>
            <dd className="mt-1 text-sm font-medium text-[#0f0e0d] truncate">
              {billing.hasBillingPortal
                ? "Bachs Subscription Portal"
                : "No card on file yet"}
            </dd>
          </div>

          <div className="rounded-[12px] bg-[#f8f9fa] border border-[#ebebeb] p-3 min-w-0 sm:col-span-2 lg:col-span-1">
            <dt className="text-xs text-[#787574]">Storefront payments</dt>
            <dd className="mt-1 text-sm font-medium text-[#0f0e0d]">
              Paystack Direct Split (T+1)
            </dd>
          </div>
        </dl>

        {!billing.hasBillingPortal && (
          <p className="text-xs text-[#787574]">
            Invoices and card management in the Bachs Customer Portal become
            available after you start a Grow or Pro subscription.
          </p>
        )}
      </section>

      {/* Plans Grid */}
      <section className="space-y-3.5 min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold tracking-[-0.02em] text-[#0f0e0d]">
              Available plans
            </h2>
            <p className="text-xs sm:text-sm text-[#787574] mt-0.5">
              Upgrade anytime in Naira. Cancel or switch cards in the Bachs
              portal.
            </p>
          </div>

          {showIntervalToggle && (
            <div
              role="group"
              aria-label="Billing interval"
              className="inline-flex rounded-full bg-[#ffffff] border border-[#d9d9d9] p-1 self-start shrink-0"
            >
              <button
                type="button"
                onClick={() => setSelectedInterval("monthly")}
                className={`h-9 min-h-[36px] px-4 rounded-full text-xs font-medium transition-colors duration-150 ${
                  selectedInterval === "monthly"
                    ? "bg-[#BC5633] text-white"
                    : "text-[#332f2d] hover:bg-[#f2f4f5]"
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setSelectedInterval("quarterly")}
                className={`h-9 min-h-[36px] px-4 rounded-full text-xs font-medium transition-colors duration-150 ${
                  selectedInterval === "quarterly"
                    ? "bg-[#BC5633] text-white"
                    : "text-[#332f2d] hover:bg-[#f2f4f5]"
                }`}
              >
                Quarterly
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5 items-stretch">
          {PLANS.map((plan) => {
            const isCurrent = plan.id === billing.planTier;
            const isFocal = focalPlanId === plan.id;
            const isLoadingThis = checkoutBusyPlan === plan.id;
            const effectiveInterval = showIntervalToggle
              ? selectedInterval
              : availableIntervals.quarterly
                ? "quarterly"
                : "monthly";
            const priceText =
              plan.id === "FREE"
                ? plan.monthlyPrice
                : effectiveInterval === "quarterly"
                  ? plan.quarterlyPrice
                  : plan.monthlyPrice;
            const periodText =
              plan.id === "FREE"
                ? "forever"
                : effectiveInterval === "quarterly"
                  ? "per quarter"
                  : "per month";

            return (
              <article
                key={plan.id}
                className={`rounded-[16px] bg-[#ffffff] p-4 sm:p-5 flex flex-col min-w-0 ${
                  isFocal
                    ? "border border-[#BC5633]"
                    : isCurrent
                      ? "border border-[#0f0e0d]"
                      : "border border-[#ebebeb]"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-base font-semibold tracking-[-0.02em] text-[#0f0e0d]">
                      {plan.name}
                    </h3>
                    <p className="text-xs text-[#787574] mt-0.5">
                      {plan.description}
                    </p>
                  </div>

                  {isCurrent ? (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#ecf7f1] text-[#116341] border border-[#b7dfc9] shrink-0">
                      Current
                    </span>
                  ) : (
                    plan.highlighted && (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#fdf6e7] text-[#854d0e] border border-[#ebd5a7] shrink-0">
                        Recommended
                      </span>
                    )
                  )}
                </div>

                <div className="mt-4 flex items-baseline gap-1.5">
                  <span className="text-2xl font-semibold tracking-[-0.03em] text-[#0f0e0d] tabular-nums">
                    {priceText}
                  </span>
                  <span className="text-xs text-[#787574]">/ {periodText}</span>
                </div>

                <ul className="flex-1 space-y-2.5 my-4 pt-4 border-t border-[#ebebeb]">
                  {plan.features.map((feature) => (
                    <li
                      key={feature}
                      className="flex items-start gap-2.5 text-sm text-[#332f2d]"
                    >
                      <span
                        aria-hidden="true"
                        className="w-4 h-4 rounded-full bg-[#f2f4f5] border border-[#d9d9d9] text-[#0f0e0d] flex items-center justify-center mt-0.5 shrink-0"
                      >
                        <CheckIcon className="w-2.5 h-2.5" strokeWidth={2} />
                      </span>
                      <span className="min-w-0">{feature}</span>
                    </li>
                  ))}
                </ul>

                {isCurrent ? (
                  <button
                    type="button"
                    disabled
                    className="w-full h-11 min-h-[44px] px-4 rounded-full bg-[#f2f4f5] border border-[#ebebeb] text-[#787574] text-sm font-medium inline-flex items-center justify-center gap-1.5 cursor-default"
                  >
                    <CheckIcon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                    <span>Current Plan</span>
                  </button>
                ) : plan.id === "FREE" ? (
                  <button
                    type="button"
                    onClick={handleOpenPortal}
                    disabled={portalBusy || !billing.hasBillingPortal}
                    className="w-full h-11 min-h-[44px] px-4 rounded-full bg-[#ffffff] hover:bg-[#f2f4f5] border border-[#d9d9d9] text-[#0f0e0d] text-sm font-medium inline-flex items-center justify-center gap-1.5 active:scale-[0.96] transition-[background-color,transform] duration-150 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BC5633] focus-visible:ring-offset-2"
                  >
                    <span>
                      {billing.hasBillingPortal
                        ? "Manage / Downgrade in Portal"
                        : "Included Free Tier"}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleStartUpgrade(plan.id as "GROW" | "PRO")}
                    disabled={checkoutBusyPlan !== null}
                    className={`w-full h-11 min-h-[44px] px-4 rounded-full text-sm font-medium inline-flex items-center justify-center gap-2 active:scale-[0.96] transition-[background-color,transform] duration-150 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BC5633] focus-visible:ring-offset-2 ${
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
                        <span>Opening Bachs Checkout...</span>
                      </>
                    ) : (
                      <>
                        <span>Upgrade Plan — {plan.name}</span>
                        <ArrowRightIcon
                          className="w-4 h-4 shrink-0"
                          strokeWidth={1.75}
                        />
                      </>
                    )}
                  </button>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* Concise Feature Comparison */}
      <section className="rounded-[16px] bg-[#ffffff] border border-[#ebebeb] p-4 sm:p-5 space-y-3 min-w-0">
        <h2 className="text-base font-semibold tracking-[-0.02em] text-[#0f0e0d]">
          Plan comparison
        </h2>

        {/* Mobile Stacked Comparison */}
        <div className="md:hidden divide-y divide-[#ebebeb]">
          {FEATURE_COMPARISON.map((row) => (
            <div key={row.label} className="py-3 first:pt-1 last:pb-1 space-y-1.5">
              <p className="text-sm font-medium text-[#0f0e0d]">{row.label}</p>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-[8px] bg-[#f8f9fa] border border-[#ebebeb] px-2 py-1.5 min-w-0">
                  <span className="block text-[10px] text-[#787574]">Free</span>
                  <span className="font-medium text-[#0f0e0d] tabular-nums truncate block">
                    {row.free}
                  </span>
                </div>
                <div className="rounded-[8px] bg-[#f8f9fa] border border-[#ebebeb] px-2 py-1.5 min-w-0">
                  <span className="block text-[10px] text-[#787574]">Grow</span>
                  <span className="font-medium text-[#0f0e0d] tabular-nums truncate block">
                    {row.grow}
                  </span>
                </div>
                <div className="rounded-[8px] bg-[#f8f9fa] border border-[#ebebeb] px-2 py-1.5 min-w-0">
                  <span className="block text-[10px] text-[#787574]">Pro</span>
                  <span className="font-medium text-[#0f0e0d] tabular-nums truncate block">
                    {row.pro}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b border-[#ebebeb] text-xs text-[#787574]">
                <th className="py-2.5 pr-4 font-medium">Feature</th>
                <th className="py-2.5 px-3 font-medium">Free</th>
                <th className="py-2.5 px-3 font-medium">Grow</th>
                <th className="py-2.5 pl-3 font-medium">Pro</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ebebeb]">
              {FEATURE_COMPARISON.map((row) => (
                <tr key={row.label}>
                  <td className="py-2.5 pr-4 font-medium text-[#0f0e0d]">
                    {row.label}
                  </td>
                  <td className="py-2.5 px-3 text-[#332f2d] tabular-nums">
                    {row.free}
                  </td>
                  <td className="py-2.5 px-3 text-[#332f2d] tabular-nums">
                    {row.grow}
                  </td>
                  <td className="py-2.5 pl-3 text-[#332f2d] tabular-nums">
                    {row.pro}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bank & Payouts Cross-Link */}
      <section className="rounded-[16px] bg-[#ffffff] border border-[#ebebeb] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 min-w-0">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-[12px] bg-[#f8f9fa] border border-[#ebebeb] text-[#0f0e0d] flex items-center justify-center shrink-0">
            <ShieldCheckIcon className="w-5 h-5" strokeWidth={1.75} />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[#0f0e0d]">
              Storefront payouts &amp; bank setup
            </h2>
            <p className="text-xs sm:text-sm text-[#787574] mt-0.5">
              Connect your Nigerian bank account for automatic T+1 Paystack
              order settlements.
            </p>
          </div>
        </div>

        <Link
          href="/dashboard/payments"
          className="h-11 min-h-[44px] px-4 rounded-full bg-[#ffffff] hover:bg-[#f2f4f5] border border-[#d9d9d9] text-[#0f0e0d] text-sm font-medium w-full sm:w-auto inline-flex items-center justify-center gap-2 shrink-0 active:scale-[0.96] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BC5633] focus-visible:ring-offset-2"
        >
          <span>Bank &amp; Payouts</span>
          <ArrowRightIcon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
        </Link>
      </section>
    </div>
  );
}
