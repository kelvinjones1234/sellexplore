// src/lib/platform-settings-shared.ts
//
// Client-safe types, defaults, and serializers for /admin/settings.
// MUST NOT import Prisma runtime, Next.js server APIs, or process.env.
// (Type-only Prisma imports are erased at build time and are safe.)
//
// The defaults below MUST stay in sync with the bootstrap INSERTs in
// prisma/migrations/20261211230000_add_platform_settings_plan_configs_audit_ext.

import type { PlanConfig, PlatformSettings } from "@prisma/client";

export const PLATFORM_SETTINGS_ID = "global" as const;

export const PLAN_TIERS = ["FREE", "GROW", "PRO"] as const;
export type PlanTier = (typeof PLAN_TIERS)[number];

/** Section keys written to `AdminAuditLog.section` for settings changes. */
export const SETTINGS_SECTIONS = [
  "general",
  "announcements",
  "kill_switches",
  "payments",
  "plans",
  "explore_wholesale",
  "moderation",
  "admin_roles",
] as const;
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];

/** UI tab keys for `/admin/settings?tab=...` (shared between Server & Client Components). */
export const SETTINGS_TAB_KEYS = [
  "general",
  "announcements",
  "payments",
  "plans",
  "explore",
  "moderation",
  "access",
] as const;
export type SettingsTabKey = (typeof SETTINGS_TAB_KEYS)[number];

// ─── Announcement Bar ───

export interface AnnouncementBarItemDTO {
  id: string;
  text: string;
  subtext: string | null;
  href: string | null;
  isActive: boolean;
}

export const DEFAULT_ANNOUNCEMENT_BAR_INTERVAL_SEC = 5;
export const MIN_ANNOUNCEMENT_BAR_INTERVAL_SEC = 3;
export const MAX_ANNOUNCEMENT_BAR_INTERVAL_SEC = 3600;
export const MAX_ANNOUNCEMENT_BAR_ITEMS = 10;

export const DEFAULT_ANNOUNCEMENT_BAR_ITEMS: readonly AnnouncementBarItemDTO[] =
  Object.freeze([
    Object.freeze({
      id: "default-launch-store",
      text: "Launch your free store",
      subtext: "Live in 5 minutes",
      href: "/signup",
      isActive: true,
    }),
  ]);

export function cloneDefaultAnnouncementBarItems(): AnnouncementBarItemDTO[] {
  return DEFAULT_ANNOUNCEMENT_BAR_ITEMS.map((item) => ({ ...item }));
}

function sanitizeAnnouncementHref(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  if (trimmed.startsWith("/")) {
    return !trimmed.startsWith("//") && !/[\s\\]/.test(trimmed)
      ? trimmed
      : null;
  }
  try {
    const url = new URL(trimmed);
    return url.protocol === "https:" && Boolean(url.hostname) ? trimmed : null;
  } catch {
    return null;
  }
}

export function normalizeAnnouncementBarItems(
  raw: unknown,
): AnnouncementBarItemDTO[] {
  if (raw === null || raw === undefined || !Array.isArray(raw)) {
    return cloneDefaultAnnouncementBarItems();
  }

  const out: AnnouncementBarItemDTO[] = [];
  const seenIds = new Set<string>();

  for (let idx = 0; idx < raw.length; idx += 1) {
    if (out.length >= MAX_ANNOUNCEMENT_BAR_ITEMS) break;
    const entry = raw[idx];
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;

    const record = entry as Record<string, unknown>;
    if (typeof record.text !== "string") continue;
    const text = record.text.trim().slice(0, 90);
    if (!text) continue;

    const baseId =
      typeof record.id === "string" && record.id.trim().length > 0
        ? record.id.trim().slice(0, 64)
        : `item-${idx}`;
    let uniqueId = baseId;
    let suffix = 1;
    while (seenIds.has(uniqueId)) {
      uniqueId = `${baseId.slice(0, 56)}-${suffix}`;
      suffix += 1;
    }
    seenIds.add(uniqueId);

    const subtext =
      typeof record.subtext === "string" && record.subtext.trim().length > 0
        ? record.subtext.trim().slice(0, 60)
        : null;

    out.push({
      id: uniqueId,
      text,
      subtext,
      href: sanitizeAnnouncementHref(record.href),
      isActive: typeof record.isActive === "boolean" ? record.isActive : true,
    });
  }

  return out;
}

export function clampAnnouncementIntervalSec(raw: unknown): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) {
    return DEFAULT_ANNOUNCEMENT_BAR_INTERVAL_SEC;
  }
  const intVal = Math.trunc(raw);
  return Math.min(
    MAX_ANNOUNCEMENT_BAR_INTERVAL_SEC,
    Math.max(MIN_ANNOUNCEMENT_BAR_INTERVAL_SEC, intVal),
  );
}

// ─── DTOs (JSON-safe: Dates → ISO strings) ───

export interface PlatformSettingsDTO {
  id: string;
  platformName: string;
  supportEmail: string | null;
  supportWhatsapp: string | null;
  termsUrl: string | null;
  privacyUrl: string | null;

  announcementBarEnabled: boolean;
  announcementBarIntervalSec: number;
  announcementBarItems: AnnouncementBarItemDTO[];

  maintenanceMode: boolean;
  maintenanceMessage: string | null;
  allowNewSignups: boolean;
  enablePaystackCheckout: boolean;
  enableWhatsappCheckout: boolean;
  enableWholesaleCloning: boolean;

  platformFeeBps: number;
  platformFeeCapKobo: number;
  minPayoutKobo: number;

  hideEmptyStores: boolean;
  minProductsForExplore: number;
  inactiveStoreHideDays: number;
  maxWholesaleMarkupPct: number;

  autoFlagReportThreshold: number;
  reportNotificationEmail: string | null;
  reservedSlugs: string[];
  bannedKeywords: string[];

  updatedAt: string | null;
  updatedById: string | null;
  /** True when served from in-code defaults because the DB was unreachable. */
  isFallback: boolean;
}

export interface PlanConfigDTO {
  tier: PlanTier;
  displayName: string;
  monthlyPriceKobo: number;
  quarterlyPriceKobo: number;
  /** null = unlimited */
  maxProducts: number | null;
  /** null = unlimited */
  maxWholesaleClones: number | null;
  allowCustomDomain: boolean;
  allowAnalytics: boolean;
  gracePeriodDays: number;
  isActive: boolean;
  updatedAt: string | null;
}

// ─── Defaults ───

/** Editable fields only (no id / metadata) — shape used for Prisma `create`. */
export type PlatformSettingsDefaults = Omit<
  PlatformSettingsDTO,
  "id" | "updatedAt" | "updatedById" | "isFallback"
>;

export const DEFAULT_PLATFORM_SETTINGS: Readonly<PlatformSettingsDefaults> =
  Object.freeze({
    platformName: "Riff",
    supportEmail: null,
    supportWhatsapp: null,
    termsUrl: null,
    privacyUrl: null,

    announcementBarEnabled: true,
    announcementBarIntervalSec: DEFAULT_ANNOUNCEMENT_BAR_INTERVAL_SEC,
    announcementBarItems: cloneDefaultAnnouncementBarItems(),

    maintenanceMode: false,
    maintenanceMessage: null,
    allowNewSignups: true,
    enablePaystackCheckout: true,
    enableWhatsappCheckout: true,
    enableWholesaleCloning: true,

    platformFeeBps: 0,
    platformFeeCapKobo: 0,
    minPayoutKobo: 0,

    hideEmptyStores: false,
    minProductsForExplore: 1,
    inactiveStoreHideDays: 0,
    // Mirrors MAX_PERCENT_MARKUP in src/lib/wholesale/pricing.ts.
    maxWholesaleMarkupPct: 1000,

    autoFlagReportThreshold: 5,
    reportNotificationEmail: null,
    reservedSlugs: [],
    bannedKeywords: [],
  });

export type PlanConfigDefaults = Omit<PlanConfigDTO, "updatedAt">;

// Prices mirror PAID_PLAN_CATALOG in src/lib/payments/plans.ts
// (GROW ₦6,000 / quarter ≈ ₦2,000 / month; PRO ₦12,000 / quarter ≈ ₦4,000 / month).
export const DEFAULT_PLAN_CONFIGS: Readonly<Record<PlanTier, PlanConfigDefaults>> =
  Object.freeze({
    FREE: {
      tier: "FREE",
      displayName: "Free",
      monthlyPriceKobo: 0,
      quarterlyPriceKobo: 0,
      maxProducts: null,
      maxWholesaleClones: null,
      allowCustomDomain: false,
      allowAnalytics: false,
      gracePeriodDays: 0,
      isActive: true,
    },
    GROW: {
      tier: "GROW",
      displayName: "Grow",
      monthlyPriceKobo: 200_000,
      quarterlyPriceKobo: 600_000,
      maxProducts: null,
      maxWholesaleClones: null,
      allowCustomDomain: false,
      allowAnalytics: true,
      gracePeriodDays: 3,
      isActive: true,
    },
    PRO: {
      tier: "PRO",
      displayName: "Pro",
      monthlyPriceKobo: 400_000,
      quarterlyPriceKobo: 1_200_000,
      maxProducts: null,
      maxWholesaleClones: null,
      allowCustomDomain: true,
      allowAnalytics: true,
      gracePeriodDays: 3,
      isActive: true,
    },
  });

export function isPlanTier(value: unknown): value is PlanTier {
  return (
    typeof value === "string" && (PLAN_TIERS as readonly string[]).includes(value)
  );
}

// ─── Serializers ───

export function serializePlatformSettings(
  row: PlatformSettings,
): PlatformSettingsDTO {
  return {
    id: row.id,
    platformName: row.platformName,
    supportEmail: row.supportEmail,
    supportWhatsapp: row.supportWhatsapp,
    termsUrl: row.termsUrl,
    privacyUrl: row.privacyUrl,
    announcementBarEnabled: row.announcementBarEnabled,
    announcementBarIntervalSec: clampAnnouncementIntervalSec(
      row.announcementBarIntervalSec,
    ),
    announcementBarItems: normalizeAnnouncementBarItems(row.announcementBarItems),
    maintenanceMode: row.maintenanceMode,
    maintenanceMessage: row.maintenanceMessage,
    allowNewSignups: row.allowNewSignups,
    enablePaystackCheckout: row.enablePaystackCheckout,
    enableWhatsappCheckout: row.enableWhatsappCheckout,
    enableWholesaleCloning: row.enableWholesaleCloning,
    platformFeeBps: row.platformFeeBps,
    platformFeeCapKobo: row.platformFeeCapKobo,
    minPayoutKobo: row.minPayoutKobo,
    hideEmptyStores: row.hideEmptyStores,
    minProductsForExplore: row.minProductsForExplore,
    inactiveStoreHideDays: row.inactiveStoreHideDays,
    maxWholesaleMarkupPct: row.maxWholesaleMarkupPct,
    autoFlagReportThreshold: row.autoFlagReportThreshold,
    reportNotificationEmail: row.reportNotificationEmail,
    reservedSlugs: [...(row.reservedSlugs ?? [])],
    bannedKeywords: [...(row.bannedKeywords ?? [])],
    updatedAt: row.updatedAt.toISOString(),
    updatedById: row.updatedById,
    isFallback: false,
  };
}

export function serializePlanConfig(row: PlanConfig): PlanConfigDTO {
  return {
    tier: row.tier,
    displayName: row.displayName,
    monthlyPriceKobo: row.monthlyPriceKobo,
    quarterlyPriceKobo: row.quarterlyPriceKobo,
    maxProducts: row.maxProducts,
    maxWholesaleClones: row.maxWholesaleClones,
    allowCustomDomain: row.allowCustomDomain,
    allowAnalytics: row.allowAnalytics,
    gracePeriodDays: row.gracePeriodDays,
    isActive: row.isActive,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function fallbackPlatformSettings(): PlatformSettingsDTO {
  return {
    id: PLATFORM_SETTINGS_ID,
    ...DEFAULT_PLATFORM_SETTINGS,
    announcementBarItems: cloneDefaultAnnouncementBarItems(),
    reservedSlugs: [],
    bannedKeywords: [],
    updatedAt: null,
    updatedById: null,
    isFallback: true,
  };
}

export function fallbackPlanConfigs(): PlanConfigDTO[] {
  return PLAN_TIERS.map((tier) => ({
    ...DEFAULT_PLAN_CONFIGS[tier],
    updatedAt: null,
  }));
}

/** Formats integer kobo as a Naira string, e.g. 600000 → "₦6,000". */
export function formatKobo(kobo: number): string {
  const naira = Math.trunc(kobo) / 100;
  return `₦${naira.toLocaleString("en-NG", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}
