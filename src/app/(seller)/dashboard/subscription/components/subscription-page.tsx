"use client";

import React from "react";
import Link from "next/link";
import {
  CheckIcon,
  ChevronDownIcon,
  CreditCardIcon,
  RefreshCwIcon,
  RocketIcon,
  ShieldCheckIcon,
  TrendingUpIcon,
  StoreIcon,
} from "@/src/components/icons";
import { useToast } from "@/src/context/toast-context";

type StorePlanValue = "FREE" | "GROW" | "PRO";
type StorePlanStatusValue = "ACTIVE" | "PAST_DUE" | "CANCELED" | "MANUAL_OVERRIDE";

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

  return (
    <div className="min-h-screen bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)] flex flex-col">
      <header className="sticky top-0 bg-[var(--color-bg-surface)] border-b border-[var(--color-border-default)] px-4 py-3 z-50">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
            <Link href="/dashboard">
              <span className="font-medium text-[var(--color-brand-primary)] hover:text-[var(--color-brand-hover)] transition-colors">
                Dashboard
              </span>
            </Link>
            <span>›</span>
            <span>Subscription</span>
          </div>
          <div className="flex items-center gap-2">
            <RefreshCwIcon className="w-4 h-4 text-[var(--color-text-muted)]" />
            <ChevronDownIcon className="w-4 h-4 text-[var(--color-text-muted)]" />
          </div>
        </div>
      </header>

      <main className="flex-1 pb-16 bg-[var(--color-bg-primary)]">
        <div className="max-w-6xl mx-auto py-6 px-4 sm:py-10">
          <div className="text-center mb-10">
            <h1 className="text-xl sm:text-2xl font-semibold text-[var(--color-text-primary)]">
              Choose your plan
            </h1>
            <p className="text-sm text-[var(--color-text-secondary)] mt-2 max-w-md mx-auto">
              Start free and upgrade when you&apos;re ready. No hidden fees,
              cancel anytime.
            </p>
          </div>

          {/* Current plan summary */}
          <div className="mb-10 p-5 rounded-2xl bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] flex flex-wrap items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-[var(--color-brand-primary)]/10 flex items-center justify-center flex-shrink-0">
              <ShieldCheckIcon className="w-6 h-6 text-[var(--color-brand-primary)]" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs uppercase tracking-wider text-[var(--color-text-muted)] font-semibold">
                Current plan
              </p>
              <div className="flex items-center gap-2 flex-wrap mt-0.5">
                <p className="text-base font-semibold text-[var(--color-text-primary)]">
                  {formatPlanLabel(currentPlan)}
                </p>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--color-bg-primary)] text-[var(--color-text-secondary)] border border-[var(--color-border-default)]">
                  {formatPlanStatusLabel(planStatus, isExpired)}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs text-[var(--color-text-muted)] tabular-nums">
              <CreditCardIcon className="w-4 h-4" />
              {currentPlan === "FREE"
                ? "No billing method on file"
                : `${isExpired ? "Expired" : "Renews / expires"}: ${formatExpiryDate(planExpiresAt)}`}
            </div>
          </div>

          {/* Plan cards */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {PLANS.map((plan) => {
              const Icon = plan.icon;
              const isCurrent = plan.id === currentPlan;
              const ctaLabel = isCurrent
                ? "Current plan"
                : plan.id === "FREE"
                  ? "Downgrade to Free"
                  : plan.id === "GROW"
                    ? "Upgrade to Grow"
                    : "Upgrade to Pro";

              return (
                <div
                  key={plan.id}
                  className={`relative flex flex-col rounded-2xl p-6 border transition-shadow ${
                    isCurrent || plan.highlighted
                      ? "bg-[var(--color-bg-surface)] border-[var(--color-brand-primary)] shadow-lg"
                      : "bg-[var(--color-bg-surface)] border-[var(--color-border-default)]"
                  }`}
                >
                  {isCurrent ? (
                    <span className="absolute -top-3 left-6 px-3 py-1 rounded-full bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] text-[10px] font-bold uppercase tracking-wider">
                      Active
                    </span>
                  ) : (
                    plan.highlighted && (
                      <span className="absolute -top-3 left-6 px-3 py-1 rounded-full bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] text-[10px] font-bold uppercase tracking-wider">
                        Popular
                      </span>
                    )
                  )}
                  <div className="w-10 h-10 rounded-xl bg-[var(--color-brand-primary)]/10 flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5 text-[var(--color-brand-primary)]" />
                  </div>
                  <h3 className="text-base font-semibold text-[var(--color-text-primary)]">
                    {plan.name}
                  </h3>
                  <p className="text-xs text-[var(--color-text-secondary)] mt-1 mb-4">
                    {plan.description}
                  </p>
                  <div className="mb-4">
                    <span className="text-2xl font-bold text-[var(--color-text-primary)] tabular-nums">
                      {plan.price}
                    </span>
                    <span className="text-xs text-[var(--color-text-muted)]">
                      {" "}
                      / {plan.period}
                    </span>
                  </div>
                  <ul className="flex-1 space-y-2.5 mb-6">
                    {plan.features.map((feature) => (
                      <li
                        key={feature}
                        className="flex items-start gap-2 text-xs text-[var(--color-text-secondary)]"
                      >
                        <CheckIcon className="w-3.5 h-3.5 text-[var(--color-brand-primary)] mt-0.5 flex-shrink-0" />
                        {feature}
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    onClick={() => handleUpgrade(plan)}
                    disabled={isCurrent}
                    className={`w-full py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                      isCurrent
                        ? "bg-[var(--color-bg-primary)] text-[var(--color-text-muted)] cursor-default"
                        : plan.highlighted
                          ? "bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] hover:bg-[var(--color-brand-hover)]"
                          : "border border-[var(--color-border-strong)] text-[var(--color-text-primary)] hover:border-[var(--color-brand-primary)] hover:text-[var(--color-brand-primary)]"
                    }`}
                  >
                    {ctaLabel}
                  </button>
                </div>
              );
            })}
          </div>

          <p className="text-center text-xs text-[var(--color-text-muted)] mt-8">
            Need something custom?{" "}
            <Link
              href="/dashboard/payment"
              className="text-[var(--color-brand-primary)] font-semibold hover:text-[var(--color-brand-hover)]"
            >
              Contact support
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
