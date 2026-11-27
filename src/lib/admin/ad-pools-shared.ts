import type { AdminAuditLogDTO } from "@/src/lib/admin/audit";
import type { StorePlanValue } from "@/src/lib/admin/subscriptions-shared";

export const AD_POOL_STATUSES = [
  "DRAFT",
  "OPEN",
  "RUNNING",
  "COMPLETED",
  "PAUSED",
] as const;
export type AdPoolStatusValue = (typeof AD_POOL_STATUSES)[number];

export type AdPoolParticipantStatusValue = "ACTIVE" | "REMOVED";

export interface AdminNicheOption {
  id: string;
  name: string;
  storeCount: number;
}

export interface AdminAdPoolListItem {
  id: string;
  name: string;
  niche: {
    id: string;
    name: string;
  };
  status: AdPoolStatusValue;
  targetBudget: number;
  collectedAmount: number;
  activeParticipantsCount: number;
  startDate: string | null;
  endDate: string | null;
  targetUrl: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminAdPoolParticipantDTO {
  id: string;
  storeId: string;
  storeName: string;
  storeSlug: string;
  storePlan: StorePlanValue;
  storeNicheId: string;
  storeNicheName: string;
  contributionAmount: number;
  status: AdPoolParticipantStatusValue;
  joinedAt: string;
}

export interface AdminAdPoolStoreCandidate {
  id: string;
  storeName: string;
  slug: string;
  plan: StorePlanValue;
  nicheId: string;
  nicheName: string;
  isSameNiche: boolean;
  isSuspended: boolean;
}

export interface AdminAdPoolDetailDTO {
  pool: AdminAdPoolListItem;
  participants: AdminAdPoolParticipantDTO[];
  eligibleStores: AdminAdPoolStoreCandidate[];
  auditLogs: AdminAuditLogDTO[];
}

export function parseAdPoolStatusFilter(
  raw?: string | null,
): AdPoolStatusValue | "all" {
  const val = raw?.trim().toUpperCase();
  if (
    val === "DRAFT" ||
    val === "OPEN" ||
    val === "RUNNING" ||
    val === "COMPLETED" ||
    val === "PAUSED"
  ) {
    return val;
  }
  return "all";
}

export function formatNaira(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: safe % 1 === 0 ? 0 : 2,
  }).format(safe);
}

export function formatAdPoolDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-NG", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function getFundingPercent(collected: number, target: number): number {
  if (!Number.isFinite(target) || target <= 0) return 0;
  const pct = (collected / target) * 100;
  return Math.max(0, Math.min(100, Math.round(pct)));
}

export function getAdPoolStatusMeta(status: AdPoolStatusValue): {
  label: string;
  badgeClasses: string;
} {
  switch (status) {
    case "OPEN":
      return {
        label: "Open",
        badgeClasses:
          "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] border-[var(--dash-brand-border)]",
      };
    case "RUNNING":
      return {
        label: "Running",
        badgeClasses:
          "bg-[var(--dash-success-soft)] text-[var(--dash-success)] border-[var(--dash-success-border)]",
      };
    case "PAUSED":
      return {
        label: "Paused",
        badgeClasses:
          "bg-[var(--dash-warning-soft)] text-[var(--dash-warning)] border-[var(--dash-warning-border)]",
      };
    case "COMPLETED":
      return {
        label: "Completed",
        badgeClasses:
          "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)]",
      };
    default:
      return {
        label: "Draft",
        badgeClasses:
          "bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-tertiary)] border-[var(--dash-border)]",
      };
  }
}
