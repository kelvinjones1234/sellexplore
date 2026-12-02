"use client";

import React from "react";
import Link from "next/link";
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  CalendarIcon,
  CheckCircle2Icon,
  CheckIcon,
  CreditCardIcon,
  RocketIcon,
  ShieldCheckIcon,
  StoreIcon,
  TrendingUpIcon,
} from "@/src/components/icons";
import DashboardPageHeader from "@/src/app/(seller)/components/dashboard-page-header";
import { useToast } from "@/src/context/toast-context";

type StorePlanValue = "FREE" | "GROW" | "PRO";
type StorePlanStatusValue =
  | "ACTIVE"
  | "PAST_DUE"
  | "CANCELED"
  | "MANUAL_OVERRIDE";

interface SubscriptionPageProps {
  currentPlan: StorePlanValue;
  planStatus: StorePlanStatusValue;
  planExpiresAt: string | null;
  isExpired: boolean;
}

interface PlanOption {
  id: StorePlanValue;
  name: string;
  price: string;
  period: string;
  description: string;
  features: string[];
  icon: React.ComponentType<{ className?: string }>;
  highlighted?: boolean;
}

const PLANS: PlanOption[] = [
  {
    id: "FREE",
    name: "Free",
    price: "₦0",
    period: "forever",
    description: "Everything you need to start selling.",
    icon: StoreIcon,
    features: [
      "Up to 25 products",
      "Chat order links",
      "Basic storefront",
      "Order & customer management",
      "Direct online payments via Bachs",
    ],
  },
  {
    id: "GROW",
    name: "Grow",
    price: "₦2,500",
    period: "per month",
    description: "For stores ready to scale up.",
    icon: RocketIcon,
    highlighted: true,
    features: [
      "Unlimited products",
      "Advanced storefront themes",
      "Email notifications & invoices",
      "Delivery area zones",
      "Premium support",
    ],
  },
  {
    id: "PRO",
    name: "Pro",
    price: "₦5,000",
    period: "per month",
    description: "Maximum power for high-volume sellers.",
    icon: TrendingUpIcon,
    features: [
      "Everything in Grow",
      "Multiple store staff",
      "Advanced analytics",
      "Custom domain",
      "Priority onboarding",
    ],
  },
];

function formatPlanLabel(plan: StorePlanValue): string {
  switch (plan) {
    case "GROW":
      return "Grow";
    case "PRO":
      return "Pro";
    default:
      return "Free";
  }
}

function formatPlanStatusLabel(
  status: StorePlanStatusValue,
  isExpired: boolean,
): string {
  if (isExpired) return "Expired";
  switch (status) {
    case "MANUAL_OVERRIDE":
      return "Manual Override";
    case "PAST_DUE":
      return "Past Due";
    case "CANCELED":
      return "Canceled";
    default:
      return "Active";
  }
}

function getPlanStatusBadge(
  status: StorePlanStatusValue,
  isExpired: boolean,
): { label: string; classes: string; isActive: boolean } {
  const label = formatPlanStatusLabel(status, isExpired);

  if (isExpired || status === "PAST_DUE") {
    return {
      label,
      classes:
        "bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border-[var(--dash-danger-border)]",
      isActive: false,
    };
  }

  if (status === "CANCELED") {
    return {
      label,
      classes:
        "bg-[var(--dash-warning-soft)] text-[var(--dash-warning)] border-transparent",
      isActive: false,
    };
  }

  if (status === "MANUAL_OVERRIDE") {
    return {
      label,
      classes:
        "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] border-[var(--dash-brand-border)]",
      isActive: true,
    };
  }

  return {
    label,
    classes:
      "bg-[var(--dash-success-soft)] text-[var(--dash-success)] border-[var(--dash-success-border)]",
    isActive: true,
  };
}

function formatExpiryDate(iso: string | null): string {
  if (!iso) return "No expiry date";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "No expiry date";
  return d.toLocaleDateString("en-NG", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default function SubscriptionPage({
  currentPlan,
  planStatus,
  planExpiresAt,
  isExpired,
}: SubscriptionPageProps) {
  const { showToast } = useToast();

  const handleUpgrade = (plan: PlanOption) => {
    if (plan.id === currentPlan) return;
    showToast(
      "Upgrade",
      `${plan.name} self-serve billing is coming soon — contact support to activate it.`,
      "info",
    );
  };

  const activePlan = PLANS.find((p) => p.id === currentPlan) ?? PLANS[0];
  const statusBadge = getPlanStatusBadge(planStatus, isExpired);
  const focalPlanId: StorePlanValue | null =
    currentPlan === "FREE" ? "GROW" : currentPlan === "GROW" ? "PRO" : null;
  const formattedExpiry = formatExpiryDate(planExpiresAt);

  return (
    <div className="mx-auto w-full max-w-[1160px] px-3 sm:px-6 lg:px-8 py-4 md:py-7 space-y-4 md:space-y-5">
      <DashboardPageHeader
        title="Subscription"
        subtitle="Manage your store plan, included features, and billing status."
      />

      {/* Conditional Status Notice */}
      {(isExpired || planStatus === "PAST_DUE") && (
        <section
          role="alert"
          className="dash-card shadow-none p-4 bg-[var(--dash-danger-soft)] border-[var(--dash-danger-border)] flex items-start gap-3"
        >
          <AlertTriangleIcon className="w-5 h-5 text-[var(--dash-danger)] shrink-0 mt-0.5" />
          <div className="min-w-0">
            <h2 className="dash-item-title">
              {isExpired
                ? "Your plan has expired"
                : "Your subscription needs attention"}
            </h2>
            <p className="dash-body-sm mt-0.5 tabular-nums">
              {isExpired
                ? `Your ${formatPlanLabel(currentPlan)} plan expired on ${formattedExpiry}. Choose a plan or contact support to restore full access.`
                : `Your ${formatPlanLabel(currentPlan)} plan is past due${planExpiresAt ? ` as of ${formattedExpiry}` : ""}. Contact support to update your billing status.`}
            </p>
          </div>
        </section>
      )}

      {!isExpired && planStatus === "CANCELED" && (
        <section
          role="status"
          className="dash-card shadow-none p-4 bg-[var(--dash-warning-soft)] border-transparent flex items-start gap-3"
        >
          <AlertTriangleIcon className="w-5 h-5 text-[var(--dash-warning)] shrink-0 mt-0.5" />
          <div className="min-w-0">
            <h2 className="dash-item-title">Your subscription is canceled</h2>
            <p className="dash-body-sm mt-0.5 tabular-nums">
              Your {formatPlanLabel(currentPlan)} plan is marked as canceled
              {planExpiresAt
                ? ` and remains active until ${formattedExpiry}`
                : ""}
              . Select a plan below whenever you&apos;re ready to reactivate.
            </p>
          </div>
        </section>
      )}

      {/* Current Plan Summary */}
      <section className="dash-card shadow-none p-4 sm:p-5 md:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="dash-overline">Current plan</span>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11.5px] font-medium border ${statusBadge.classes}`}
              >
                {statusBadge.isActive && (
                  <CheckCircle2Icon className="w-3 h-3" />
                )}
                <span>{statusBadge.label}</span>
              </span>
            </div>

            <div className="flex items-baseline gap-2.5 flex-wrap">
              <h2 className="dash-metric">{formatPlanLabel(currentPlan)}</h2>
              <span className="dash-caption tabular-nums">
                {activePlan.price} / {activePlan.period}
              </span>
            </div>

            <p className="dash-body-sm">{activePlan.description}</p>
          </div>
        </div>

        <div className="rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <CreditCardIcon className="w-4 h-4 text-[var(--dash-ink-tertiary)] shrink-0" />
            <div className="min-w-0">
              <p className="dash-caption">Billing</p>
              <p className="text-[13px] font-medium text-[var(--dash-ink)] truncate">
                {currentPlan === "FREE"
                  ? "No billing method on file"
                  : "Monthly plan"}
              </p>
            </div>
          </div>

          <div
            aria-hidden="true"
            className="hidden sm:block w-px h-7 bg-[var(--dash-border)] shrink-0"
          />

          <div className="flex items-center gap-2.5 min-w-0">
            <CalendarIcon className="w-4 h-4 text-[var(--dash-ink-tertiary)] shrink-0" />
            <div className="min-w-0">
              <p className="dash-caption">
                {currentPlan === "FREE"
                  ? "Renewal"
                  : isExpired
                    ? "Expired"
                    : "Renews / expires"}
              </p>
              <p className="text-[13px] font-medium text-[var(--dash-ink)] tabular-nums truncate">
                {formattedExpiry}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Available Plans */}
      <section className="space-y-3.5">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="dash-section-title">Available plans</h2>
            <p className="dash-body-sm mt-0.5">
              Start free and upgrade when you&apos;re ready. No hidden fees,
              cancel anytime.
            </p>
          </div>
          <span className="dash-caption hidden sm:inline shrink-0">
            Billed in NGN
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5 sm:gap-4 items-stretch">
          {PLANS.map((plan) => {
            const Icon = plan.icon;
            const isCurrent = plan.id === currentPlan;
            const isFocalUpgrade = focalPlanId === plan.id;
            const ctaLabel = isCurrent
              ? "Current plan"
              : plan.id === "FREE"
                ? "Downgrade to Free"
                : plan.id === "GROW"
                  ? "Upgrade to Grow"
                  : "Upgrade to Pro";

            return (
              <article
                key={plan.id}
                className={`dash-card shadow-none p-4 sm:p-5 flex flex-col ${
                  isFocalUpgrade
                    ? "border-[var(--dash-brand-border)]"
                    : isCurrent
                      ? "border-[var(--dash-border-strong)]"
                      : ""
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-[10px] border flex items-center justify-center shrink-0 ${
                        isFocalUpgrade
                          ? "bg-[var(--dash-brand-soft)] border-[var(--dash-brand-border)] text-[var(--dash-brand)]"
                          : "bg-[var(--dash-surface-subtle)] border-[var(--dash-border)] text-[var(--dash-ink-secondary)]"
                      }`}
                    >
                      <Icon className="w-[18px] h-[18px]" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="dash-section-title">{plan.name}</h3>
                      <p className="dash-caption mt-0.5">{plan.description}</p>
                    </div>
                  </div>

                  {isCurrent ? (
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11.5px] font-medium border shrink-0 ${
                        statusBadge.isActive
                          ? "bg-[var(--dash-success-soft)] text-[var(--dash-success)] border-[var(--dash-success-border)]"
                          : statusBadge.classes
                      }`}
                    >
                      {statusBadge.isActive ? "Current" : statusBadge.label}
                    </span>
                  ) : (
                    plan.highlighted && (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11.5px] font-medium border bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] border-[var(--dash-brand-border)] shrink-0">
                        Popular
                      </span>
                    )
                  )}
                </div>

                <div className="mt-4 flex items-baseline gap-1.5">
                  <span className="dash-metric tabular-nums">{plan.price}</span>
                  <span className="dash-caption">/ {plan.period}</span>
                </div>

                <ul className="flex-1 space-y-2.5 my-4 pt-4 border-t border-[var(--dash-border)]">
                  {plan.features.map((feature) => (
                    <li
                      key={feature}
                      className="flex items-start gap-2.5 text-[13px] leading-[1.45] text-[var(--dash-ink-secondary)]"
                    >
                      <span
                        aria-hidden="true"
                        className={`w-4 h-4 rounded-full flex items-center justify-center mt-[2px] shrink-0 ${
                          isFocalUpgrade
                            ? "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)]"
                            : "bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)]"
                        }`}
                      >
                        <CheckIcon className="w-2.5 h-2.5" />
                      </span>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>

                {isCurrent ? (
                  <button
                    type="button"
                    disabled
                    className="w-full min-h-[44px] sm:min-h-0 sm:h-10 px-4 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[13px] font-medium text-[var(--dash-ink-tertiary)] inline-flex items-center justify-center gap-1.5 cursor-default"
                  >
                    <CheckIcon className="w-3.5 h-3.5" />
                    <span>{ctaLabel}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleUpgrade(plan)}
                    className={`${
                      isFocalUpgrade
                        ? "dash-btn-primary shadow-none"
                        : "dash-btn-secondary shadow-none"
                    } w-full min-h-[44px] sm:min-h-0 sm:h-10 px-4 inline-flex items-center justify-center gap-1.5`}
                  >
                    <span>{ctaLabel}</span>
                    <ArrowRightIcon
                      className={`w-3.5 h-3.5 ${
                        isFocalUpgrade
                          ? "text-[var(--dash-on-brand)]"
                          : "text-[var(--dash-ink-tertiary)]"
                      }`}
                    />
                  </button>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* Billing & Custom Inquiries */}
      <section className="dash-card shadow-none p-4 md:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-9 h-9 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[var(--dash-ink-secondary)] flex items-center justify-center shrink-0">
            <CreditCardIcon className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="dash-item-title">Need something custom?</h2>
            <p className="dash-body-sm mt-0.5">
              Reach out for custom store limits, priority onboarding, or billing
              assistance.
            </p>
          </div>
        </div>

        <Link
          href="/dashboard/payment"
          className="dash-btn-secondary shadow-none min-h-[44px] sm:min-h-0 sm:h-9 px-4 w-full sm:w-auto inline-flex items-center justify-center gap-1.5 shrink-0"
        >
          <span>Contact support</span>
          <ArrowRightIcon className="w-3.5 h-3.5 text-[var(--dash-ink-tertiary)]" />
        </Link>
      </section>
    </div>
  );
}
