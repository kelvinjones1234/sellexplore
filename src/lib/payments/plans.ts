// src/lib/payments/plans.ts
//
// Client-safe single source of truth for Riff paid plans (GROW, PRO)
// across 3-month (quarterly), 6-month (biannual), and 1-year (yearly) billing.
// Zero server-only or Next.js imports so server services, client UIs, and
// Node `--experimental-strip-types` unit tests can all import directly.

export type PaidPlanTier = "GROW" | "PRO";
export type StorePlanTier = "FREE" | PaidPlanTier;
export type BillingInterval = "quarterly" | "biannual" | "yearly";

export const DRAFT_THEME_LIMITS_BY_PLAN: Readonly<
  Record<StorePlanTier, number>
> = {
  FREE: 0,
  GROW: 2,
  PRO: 6,
};

export function getDraftThemeLimitForPlan(plan: StorePlanTier): number {
  return DRAFT_THEME_LIMITS_BY_PLAN[plan] ?? 0;
}

export const BILLING_INTERVALS = [
  "quarterly",
  "biannual",
  "yearly",
] as const satisfies readonly BillingInterval[];

export interface BillingIntervalMeta {
  id: BillingInterval;
  label: string;
  shortLabel: string;
  months: 3 | 6 | 12;
  periodLabel: string;
  billedText: string;
  savingsLabel: string | null;
}

export const BILLING_INTERVAL_META: Record<
  BillingInterval,
  BillingIntervalMeta
> = {
  quarterly: {
    id: "quarterly",
    label: "3 Months",
    shortLabel: "3 mo",
    months: 3,
    periodLabel: "per 3 months",
    billedText: "billed every 3 months",
    savingsLabel: null,
  },
  biannual: {
    id: "biannual",
    label: "6 Months",
    shortLabel: "6 mo",
    months: 6,
    periodLabel: "per 6 months",
    billedText: "billed every 6 months",
    savingsLabel: "Save 17%",
  },
  yearly: {
    id: "yearly",
    label: "1 Year",
    shortLabel: "1 yr",
    months: 12,
    periodLabel: "per year",
    billedText: "billed yearly",
    savingsLabel: "Save 25%",
  },
};

export interface PlanPriceSpec {
  amountNgn: number;
  priceFormatted: string;
  monthlyEquivalentFormatted: string;
}

export interface PaidPlanSpec {
  id: PaidPlanTier;
  name: string;
  description: string;
  highlighted?: boolean;
  prices: Record<BillingInterval, PlanPriceSpec>;
  features: string[];
}

export const PAID_PLAN_CATALOG: Record<PaidPlanTier, PaidPlanSpec> = {
  GROW: {
    id: "GROW",
    name: "Grow",
    description: "For growing stores ready to unlock themes and unlimited listings.",
    prices: {
      quarterly: {
        amountNgn: 6_000,
        priceFormatted: "₦6,000",
        monthlyEquivalentFormatted: "₦2,000 / month",
      },
      biannual: {
        amountNgn: 10_000,
        priceFormatted: "₦10,000",
        monthlyEquivalentFormatted: "₦1,667 / month",
      },
      yearly: {
        amountNgn: 18_000,
        priceFormatted: "₦18,000",
        monthlyEquivalentFormatted: "₦1,500 / month",
      },
    },
    features: [
      "Unlimited products",
      "Advanced storefront themes",
      "Up to 2 draft themes",
      "Invoices & delivery area zones",
      "Direct online payments via Paystack (T+1)",
      "Priority email support",
    ],
  },
  PRO: {
    id: "PRO",
    name: "Pro",
    description: "Maximum power for high-volume brands scaling sales and operations.",
    highlighted: true,
    prices: {
      quarterly: {
        amountNgn: 12_000,
        priceFormatted: "₦12,000",
        monthlyEquivalentFormatted: "₦4,000 / month",
      },
      biannual: {
        amountNgn: 20_000,
        priceFormatted: "₦20,000",
        monthlyEquivalentFormatted: "₦3,333 / month",
      },
      yearly: {
        amountNgn: 36_000,
        priceFormatted: "₦36,000",
        monthlyEquivalentFormatted: "₦3,000 / month",
      },
    },
    features: [
      "Everything in Grow",
      "Full storefront customization",
      "Up to 6 draft themes",
      "Wholesale auto-sync & staff tools",
      "Advanced store analytics & exports",
      "Custom domain support",
    ],
  },
};

export const PAID_PLANS: readonly PaidPlanSpec[] = [
  PAID_PLAN_CATALOG.GROW,
  PAID_PLAN_CATALOG.PRO,
];

export const FREE_PLAN_SUMMARY = {
  id: "FREE" as const,
  name: "Free",
  description: "Everything you need to start selling.",
  priceFormatted: "₦0",
};

export interface PlanComparisonRow {
  label: string;
  grow: string;
  pro: string;
}

export const PLAN_FEATURE_COMPARISON: readonly PlanComparisonRow[] = [
  { label: "Products", grow: "Unlimited", pro: "Unlimited" },
  { label: "Paystack T+1 payouts", grow: "Included", pro: "Included" },
  {
    label: "Storefront themes & customization",
    grow: "Advanced themes",
    pro: "Full customization",
  },
  {
    label: "Draft themes",
    grow: "Up to 2",
    pro: "Up to 6",
  },
  {
    label: "Invoices & delivery zones",
    grow: "Included",
    pro: "Included",
  },
  { label: "Wholesale auto-sync", grow: "—", pro: "Included" },
  {
    label: "Analytics & CSV export",
    grow: "Standard",
    pro: "Full + CSV export",
  },
  { label: "Custom domain", grow: "—", pro: "Included" },
];

export function isBillingInterval(value: unknown): value is BillingInterval {
  return (
    value === "quarterly" || value === "biannual" || value === "yearly"
  );
}

export function formatBillingIntervalLabel(interval: BillingInterval): string {
  return BILLING_INTERVAL_META[interval].label;
}
