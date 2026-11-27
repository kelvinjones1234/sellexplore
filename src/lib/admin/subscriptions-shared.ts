export const STORE_PLAN_FILTERS = ["all", "free", "grow", "pro"] as const;
export type AdminSubscriptionPlanFilter = (typeof STORE_PLAN_FILTERS)[number];

export const STORE_SUBSCRIPTION_STATUS_FILTERS = [
  "all",
  "active",
  "expiring_soon",
  "expired",
  "manual_override",
] as const;
export type AdminSubscriptionStatusFilter =
  (typeof STORE_SUBSCRIPTION_STATUS_FILTERS)[number];

export type StorePlanValue = "FREE" | "GROW" | "PRO";
export type StorePlanStatusValue =
  | "ACTIVE"
  | "PAST_DUE"
  | "CANCELED"
  | "MANUAL_OVERRIDE";

export type ComputedSubscriptionStatus =
  | "active"
  | "expiring_soon"
  | "expired"
  | "manual_override"
  | "past_due"
  | "canceled";

export const EXPIRING_SOON_DAYS = 7;

export interface AdminSubscriptionItem {
  storeId: string;
  storeName: string;
  slug: string;
  plan: StorePlanValue;
  planStatus: StorePlanStatusValue;
  computedStatus: ComputedSubscriptionStatus;
  planExpiresAt: string | null;
  planUpdatedAt: string | null;
  isSuspended: boolean;
  nicheName: string;
  owner: {
    id: string;
    name: string;
    email: string;
  };
}

export interface SubscriptionsSummaryDTO {
  free: number;
  grow: number;
  pro: number;
  expiringSoon: number;
  manualOverrides: number;
  total: number;
}

export interface QueryAdminSubscriptionsResult {
  items: AdminSubscriptionItem[];
  summary: SubscriptionsSummaryDTO;
  serverNowMs: number;
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

export function parseSubscriptionPlanFilter(
  raw?: string | null,
): AdminSubscriptionPlanFilter {
  const val = raw?.trim().toLowerCase();
  if (val === "free" || val === "grow" || val === "pro") return val;
  return "all";
}

export function parseSubscriptionStatusFilter(
  raw?: string | null,
): AdminSubscriptionStatusFilter {
  const val = raw?.trim().toLowerCase();
  if (
    val === "active" ||
    val === "expiring_soon" ||
    val === "expired" ||
    val === "manual_override"
  ) {
    return val;
  }
  return "all";
}

export function computeSubscriptionStatus(params: {
  plan: StorePlanValue;
  planStatus: StorePlanStatusValue;
  planExpiresAt: Date | string | null;
  nowMs?: number;
}): ComputedSubscriptionStatus {
  const nowMs = params.nowMs ?? Date.now();
  const expiresMs = params.planExpiresAt
    ? new Date(params.planExpiresAt).getTime()
    : null;

  if (
    params.plan !== "FREE" &&
    expiresMs !== null &&
    !Number.isNaN(expiresMs) &&
    expiresMs <= nowMs
  ) {
    return "expired";
  }

  if (params.planStatus === "CANCELED") return "canceled";
  if (params.planStatus === "PAST_DUE") return "past_due";

  if (
    params.plan !== "FREE" &&
    expiresMs !== null &&
    !Number.isNaN(expiresMs) &&
    expiresMs <= nowMs + EXPIRING_SOON_DAYS * 24 * 60 * 60 * 1000
  ) {
    return "expiring_soon";
  }

  if (params.planStatus === "MANUAL_OVERRIDE") return "manual_override";
  return "active";
}

export function formatPlanTierLabel(plan: StorePlanValue): string {
  switch (plan) {
    case "GROW":
      return "Grow";
    case "PRO":
      return "Pro";
    default:
      return "Free";
  }
}

export function getPlanTierBadgeClasses(plan: StorePlanValue): string {
  switch (plan) {
    case "PRO":
      return "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] border-[var(--dash-brand-border)]";
    case "GROW":
      return "bg-[var(--dash-success-soft)] text-[var(--dash-success)] border-[var(--dash-success-border)]";
    default:
      return "bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] border-[var(--dash-border)]";
  }
}

export function getSubscriptionStatusMeta(
  status: ComputedSubscriptionStatus,
): { label: string; badgeClasses: string } {
  switch (status) {
    case "manual_override":
      return {
        label: "Manual Override",
        badgeClasses:
          "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] border-[var(--dash-brand-border)]",
      };
    case "expiring_soon":
      return {
        label: "Expiring Soon",
        badgeClasses:
          "bg-[var(--dash-warning-soft)] text-[var(--dash-warning)] border-[var(--dash-warning-border)]",
      };
    case "expired":
      return {
        label: "Expired",
        badgeClasses:
          "bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border-[var(--dash-danger-border)]",
      };
    case "past_due":
      return {
        label: "Past Due",
        badgeClasses:
          "bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border-[var(--dash-danger-border)]",
      };
    case "canceled":
      return {
        label: "Canceled",
        badgeClasses:
          "bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-tertiary)] border-[var(--dash-border)]",
      };
    default:
      return {
        label: "Active",
        badgeClasses:
          "bg-[var(--dash-success-soft)] text-[var(--dash-success)] border-[var(--dash-success-border)]",
      };
  }
}

export function formatSubscriptionDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-NG", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function daysUntilExpiry(
  iso: string | null,
  referenceNowMs: number,
): number | null {
  if (!iso) return null;
  const targetMs = new Date(iso).getTime();
  if (Number.isNaN(targetMs)) return null;
  return Math.ceil((targetMs - referenceNowMs) / (24 * 60 * 60 * 1000));
}
