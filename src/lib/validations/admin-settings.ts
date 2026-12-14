// src/lib/validations/admin-settings.ts
//
// Client-safe Zod schemas for every /admin/settings tab. They are shared by the
// Server Actions (authoritative validation) and Chunks 3–5 forms (inline
// errors). MUST NOT import Prisma runtime, Next.js server APIs, or process.env.
//
// Money is integer kobo; fees are integer basis points. Every numeric field is
// bounded to PostgreSQL INTEGER range so writes can never overflow.

import { z } from "zod";
import {
  MAX_ANNOUNCEMENT_BAR_INTERVAL_SEC,
  MAX_ANNOUNCEMENT_BAR_ITEMS,
  MIN_ANNOUNCEMENT_BAR_INTERVAL_SEC,
  PLAN_TIERS,
  SETTINGS_SECTIONS,
} from "@/src/lib/platform-settings-shared";

// ─── Shared result contract for every settings Server Action ───

export type AdminSettingsErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "VALIDATION"
  | "NOT_FOUND"
  | "CONFLICT"
  | "NOT_INITIALIZED"
  | "INTERNAL";

export type AdminSettingsFieldErrors = Record<string, string[]>;

export type AdminSettingsActionResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      error: string;
      code: AdminSettingsErrorCode;
      fieldErrors?: AdminSettingsFieldErrors;
    };

/** Flattens Zod issues into `{ "field.path": ["message", ...] }`. */
export function toFieldErrors(error: z.ZodError): AdminSettingsFieldErrors {
  const out: AdminSettingsFieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "_form";
    (out[key] ??= []).push(issue.message);
  }
  return out;
}

// ─── Limits ───

/** Largest safe value for a PostgreSQL INTEGER column (≈ ₦20M in kobo). */
export const MAX_INT_KOBO = 2_000_000_000;
export const MAX_RESERVED_SLUGS = 500;
export const MAX_BANNED_KEYWORDS = 500;
export const KILL_SWITCH_CONFIRMATION_TEXT = "CONFIRM" as const;

// ─── Primitive helpers ───

// Strips ASCII control characters except \n and \t.
const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

function stripControlChars(value: string): string {
  return value.replace(CONTROL_CHARS_RE, "");
}

/** Converts "", whitespace-only, and undefined into null before validation. */
function emptyToNull(value: unknown): unknown {
  if (value === undefined) return null;
  if (typeof value === "string" && value.trim() === "") return null;
  return value;
}

function nullable<T extends z.ZodTypeAny>(schema: T) {
  return z.preprocess(emptyToNull, schema.nullable());
}

const intField = (label: string, min: number, max: number) =>
  z
    .number({ error: `${label} must be a number.` })
    .int(`${label} must be a whole number.`)
    .min(min, `${label} must be at least ${min.toLocaleString("en-US")}.`)
    .max(max, `${label} must be at most ${max.toLocaleString("en-US")}.`);

const koboField = (label: string, min = 0) => intField(label, min, MAX_INT_KOBO);

const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "Email is too long.")
  .pipe(z.email("Enter a valid email address."));

/**
 * Accepts absolute https URLs or site-relative paths ("/terms").
 * Rejects javascript:, data:, protocol-relative ("//evil.com"), and http.
 */
const safeLinkField = z
  .string()
  .trim()
  .max(2048, "URL is too long.")
  .refine((value) => {
    if (value.startsWith("/")) {
      return !value.startsWith("//") && !/[\s\\]/.test(value);
    }
    try {
      const url = new URL(value);
      return url.protocol === "https:" && Boolean(url.hostname);
    } catch {
      return false;
    }
  }, "Use an https:// URL or a site path starting with /.");

/**
 * Normalizes WhatsApp numbers to E.164. Accepts "+234 801 234 5678",
 * "0801-234-5678" (Nigerian local → +234), or "2348012345678".
 */
export function normalizeWhatsappNumber(raw: string): string | null {
  const cleaned = raw.trim().replace(/[\s\-().]/g, "");
  if (!cleaned) return null;
  let digits: string;
  if (cleaned.startsWith("+")) {
    digits = cleaned.slice(1);
  } else if (cleaned.startsWith("00")) {
    digits = cleaned.slice(2);
  } else if (/^0\d{10}$/.test(cleaned)) {
    digits = `234${cleaned.slice(1)}`;
  } else {
    digits = cleaned;
  }
  return /^[1-9]\d{7,14}$/.test(digits) ? `+${digits}` : null;
}

const whatsappField = z
  .string()
  .transform((value, ctx) => {
    const normalized = normalizeWhatsappNumber(value);
    if (!normalized) {
      ctx.addIssue({
        code: "custom",
        message: "Enter a valid WhatsApp number, e.g. +2348012345678.",
      });
      return z.NEVER;
    }
    return normalized;
  });

/** Optional audit note for non-destructive saves (stored on AdminAuditLog.reason). */
const optionalReasonField = nullable(
  z
    .string()
    .trim()
    .max(500, "Reason must be 500 characters or fewer.")
    .transform(stripControlChars),
).optional();

// ─── Danger actions (kill switches, role changes) ───

export const dangerActionSchema = z.object({
  reason: z
    .string({ error: "A reason is required." })
    .trim()
    .transform(stripControlChars)
    .pipe(
      z
        .string()
        .min(5, "Reason must be at least 5 characters.")
        .max(500, "Reason must be 500 characters or fewer."),
    ),
  confirmationText: z
    .string({ error: `Type ${KILL_SWITCH_CONFIRMATION_TEXT} to continue.` })
    .trim()
    .refine((value) => value === KILL_SWITCH_CONFIRMATION_TEXT, {
      message: `Type ${KILL_SWITCH_CONFIRMATION_TEXT} exactly to continue.`,
    }),
});
export type DangerActionInput = z.input<typeof dangerActionSchema>;

// ─── General tab ───

export const generalSettingsSchema = z.object({
  platformName: z
    .string()
    .trim()
    .transform(stripControlChars)
    .pipe(
      z
        .string()
        .min(2, "Platform name must be at least 2 characters.")
        .max(60, "Platform name must be 60 characters or fewer."),
    ),
  supportEmail: nullable(emailField),
  supportWhatsapp: nullable(whatsappField),
  termsUrl: nullable(safeLinkField),
  privacyUrl: nullable(safeLinkField),
  maintenanceMessage: nullable(
    z
      .string()
      .trim()
      .transform(stripControlChars)
      .pipe(
        z
          .string()
          .min(10, "Maintenance message must be at least 10 characters.")
          .max(280, "Maintenance message must be 280 characters or fewer.")
          .refine((value) => !/[<>]/.test(value), {
            message: "Maintenance message cannot contain HTML.",
          }),
      ),
  ),
  reason: optionalReasonField,
});
export type GeneralSettingsInput = z.input<typeof generalSettingsSchema>;
export type GeneralSettingsValues = z.output<typeof generalSettingsSchema>;

// ─── Announcement bar tab ───

export const announcementBarItemSchema = z.object({
  id: z
    .string()
    .trim()
    .transform(stripControlChars)
    .pipe(
      z
        .string()
        .min(1, "Item ID is required.")
        .max(64, "Item ID must be 64 characters or fewer."),
    ),
  text: z
    .string()
    .trim()
    .transform(stripControlChars)
    .pipe(
      z
        .string()
        .min(2, "Message text must be at least 2 characters.")
        .max(90, "Message text must be 90 characters or fewer.")
        .refine((value) => !/[<>]/.test(value), {
          message: "Message text cannot contain HTML.",
        }),
    ),
  subtext: nullable(
    z
      .string()
      .trim()
      .transform(stripControlChars)
      .pipe(
        z
          .string()
          .max(60, "Supporting text must be 60 characters or fewer.")
          .refine((value) => !/[<>]/.test(value), {
            message: "Supporting text cannot contain HTML.",
          }),
      ),
  ),
  href: nullable(safeLinkField),
  isActive: z.boolean(),
});

export const announcementBarSettingsSchema = z.object({
  announcementBarEnabled: z.boolean({
    error: "Announcement bar visibility must be true or false.",
  }),
  announcementBarIntervalSec: intField(
    "Rotation interval",
    MIN_ANNOUNCEMENT_BAR_INTERVAL_SEC,
    MAX_ANNOUNCEMENT_BAR_INTERVAL_SEC,
  ),
  announcementBarItems: z
    .array(announcementBarItemSchema)
    .max(
      MAX_ANNOUNCEMENT_BAR_ITEMS,
      `At most ${MAX_ANNOUNCEMENT_BAR_ITEMS} announcements can be configured.`,
    )
    .superRefine((items, ctx) => {
      const seen = new Set<string>();
      for (let i = 0; i < items.length; i += 1) {
        const id = items[i].id;
        if (seen.has(id)) {
          ctx.addIssue({
            code: "custom",
            path: [i, "id"],
            message: "Announcement item IDs must be unique.",
          });
        }
        seen.add(id);
      }
    }),
  reason: optionalReasonField,
});

export type AnnouncementBarItemInput = z.input<typeof announcementBarItemSchema>;
export type AnnouncementBarSettingsInput = z.input<
  typeof announcementBarSettingsSchema
>;
export type AnnouncementBarSettingsValues = z.output<
  typeof announcementBarSettingsSchema
>;

// ─── Kill switches ───

/**
 * Kill switch ids are phrased as the *danger* state, so `active: true` always
 * means "the emergency brake is engaged":
 *   maintenanceMode          → PlatformSettings.maintenanceMode = active
 *   pauseNewSignups          → PlatformSettings.allowNewSignups = !active
 *   disablePaystackCheckout  → PlatformSettings.enablePaystackCheckout = !active
 */
export const KILL_SWITCH_KEYS = [
  "maintenanceMode",
  "pauseNewSignups",
  "disablePaystackCheckout",
] as const;
export type KillSwitchKey = (typeof KILL_SWITCH_KEYS)[number];

export const killSwitchSchema = dangerActionSchema.extend({
  key: z.enum(KILL_SWITCH_KEYS, { error: "Unknown kill switch." }),
  active: z.boolean({ error: "Kill switch state must be true or false." }),
});
export type KillSwitchInput = z.input<typeof killSwitchSchema>;
export type KillSwitchValues = z.output<typeof killSwitchSchema>;

// ─── Payments tab ───

export const paymentsSettingsSchema = z.object({
  platformFeeBps: intField("Platform fee", 0, 1000),
  platformFeeCapKobo: koboField("Platform fee cap"),
  minPayoutKobo: koboField("Minimum payout", 100_000),
  // Paystack is toggled ONLY via the kill switch (requires reason + CONFIRM).
  enableWhatsappCheckout: z.boolean({ error: "WhatsApp checkout must be on or off." }),
  reason: optionalReasonField,
});
export type PaymentsSettingsInput = z.input<typeof paymentsSettingsSchema>;
export type PaymentsSettingsValues = z.output<typeof paymentsSettingsSchema>;

// ─── Plans tab ───

export const planConfigUpdateSchema = z
  .object({
    tier: z.enum(PLAN_TIERS, { error: "Plan tier must be FREE, GROW or PRO." }),
    displayName: z
      .string()
      .trim()
      .transform(stripControlChars)
      .pipe(
        z
          .string()
          .min(2, "Display name must be at least 2 characters.")
          .max(40, "Display name must be 40 characters or fewer."),
      ),
    monthlyPriceKobo: koboField("Monthly price"),
    quarterlyPriceKobo: koboField("Quarterly price"),
    /** null = unlimited */
    maxProducts: intField("Product limit", 1, 100_000).nullable(),
    /** null = unlimited */
    maxWholesaleClones: intField("Wholesale clone limit", 0, 100_000).nullable(),
    allowCustomDomain: z.boolean(),
    allowAnalytics: z.boolean(),
    gracePeriodDays: intField("Grace period", 0, 90),
    isActive: z.boolean(),
    reason: optionalReasonField,
  })
  .superRefine((value, ctx) => {
    if (value.tier === "FREE") {
      if (value.monthlyPriceKobo !== 0) {
        ctx.addIssue({
          code: "custom",
          path: ["monthlyPriceKobo"],
          message: "The FREE plan must cost ₦0.",
        });
      }
      if (value.quarterlyPriceKobo !== 0) {
        ctx.addIssue({
          code: "custom",
          path: ["quarterlyPriceKobo"],
          message: "The FREE plan must cost ₦0.",
        });
      }
      if (!value.isActive) {
        ctx.addIssue({
          code: "custom",
          path: ["isActive"],
          message: "The FREE plan cannot be deactivated (it is every store's default).",
        });
      }
      return;
    }

    if (value.isActive && value.monthlyPriceKobo <= 0) {
      ctx.addIssue({
        code: "custom",
        path: ["monthlyPriceKobo"],
        message: "Active paid plans need a monthly price above ₦0.",
      });
    }
    if (value.isActive && value.quarterlyPriceKobo <= 0) {
      ctx.addIssue({
        code: "custom",
        path: ["quarterlyPriceKobo"],
        message: "Active paid plans need a quarterly price above ₦0.",
      });
    }
    if (
      value.monthlyPriceKobo > 0 &&
      value.quarterlyPriceKobo > value.monthlyPriceKobo * 3
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["quarterlyPriceKobo"],
        message: "Quarterly price should not exceed 3× the monthly price.",
      });
    }
  });
export type PlanConfigUpdateInput = z.input<typeof planConfigUpdateSchema>;
export type PlanConfigUpdateValues = z.output<typeof planConfigUpdateSchema>;

// ─── Explore & Wholesale tab ───

export const exploreWholesaleSchema = z.object({
  hideEmptyStores: z.boolean(),
  minProductsForExplore: intField("Minimum products", 1, 50),
  /** 0 = disabled; otherwise 7..365 days. */
  inactiveStoreHideDays: z.union(
    [z.literal(0), intField("Inactive store window", 7, 365)],
    { error: "Inactive store window must be 0 (off) or between 7 and 365 days." },
  ),
  maxWholesaleMarkupPct: intField("Max wholesale markup", 10, 1000),
  enableWholesaleCloning: z.boolean(),
  reason: optionalReasonField,
});
export type ExploreWholesaleInput = z.input<typeof exploreWholesaleSchema>;
export type ExploreWholesaleValues = z.output<typeof exploreWholesaleSchema>;

// ─── Moderation & Trust tab ───

/** "My Store!!" → "my-store". Returns "" when nothing usable remains. */
export function toKebabSlug(raw: string): string {
  return raw
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Accepts an array or a comma/newline separated string. */
function toStringList(value: unknown): unknown {
  if (typeof value === "string") return value.split(/[\n,]/);
  if (value === null || value === undefined) return [];
  return value;
}

const reservedSlugsField = z.preprocess(
  toStringList,
  z
    .array(z.string().max(64, "Each reserved slug must be 64 characters or fewer."))
    .transform((items) => {
      const seen = new Set<string>();
      for (const item of items) {
        const slug = toKebabSlug(item);
        if (slug) seen.add(slug);
      }
      return [...seen].sort();
    })
    .pipe(
      z
        .array(z.string().min(2, "Reserved slugs must be at least 2 characters."))
        .max(MAX_RESERVED_SLUGS, `At most ${MAX_RESERVED_SLUGS} reserved slugs.`),
    ),
);

const bannedKeywordsField = z.preprocess(
  toStringList,
  z
    .array(z.string().max(64, "Each keyword must be 64 characters or fewer."))
    .transform((items) => {
      const seen = new Map<string, string>();
      for (const item of items) {
        const keyword = stripControlChars(item).trim().replace(/\s+/g, " ").toLowerCase();
        if (keyword && !seen.has(keyword)) seen.set(keyword, keyword);
      }
      return [...seen.values()].sort();
    })
    .pipe(
      z
        .array(z.string())
        .max(MAX_BANNED_KEYWORDS, `At most ${MAX_BANNED_KEYWORDS} banned keywords.`),
    ),
);

export const moderationTrustSchema = z.object({
  autoFlagReportThreshold: intField("Auto-flag threshold", 1, 20),
  reportNotificationEmail: nullable(emailField),
  reservedSlugs: reservedSlugsField,
  bannedKeywords: bannedKeywordsField,
  reason: optionalReasonField,
});
export type ModerationTrustInput = z.input<typeof moderationTrustSchema>;
export type ModerationTrustValues = z.output<typeof moderationTrustSchema>;

// ─── Admin roles ───

export const ASSIGNABLE_ROLES = ["USER", "SELLER", "MODERATOR", "SUPER_ADMIN"] as const;
export type AssignableRole = (typeof ASSIGNABLE_ROLES)[number];

/** Static shape check (safe on the client). */
export const adminRoleUpdateSchema = dangerActionSchema.extend({
  targetUserId: z.string().trim().min(1, "Target user is required.").max(64),
  role: z.enum(ASSIGNABLE_ROLES, { error: "Invalid role." }),
});
export type AdminRoleUpdateInput = z.input<typeof adminRoleUpdateSchema>;
export type AdminRoleUpdateValues = z.output<typeof adminRoleUpdateSchema>;

export interface AdminRoleGuardContext {
  actorId: string;
  /** Target's current role, read inside the write transaction. */
  targetCurrentRole: AssignableRole;
  /** SUPER_ADMIN count, read with row locks inside the write transaction. */
  superAdminCount: number;
}

/**
 * Server-side business-rule layer on top of `adminRoleUpdateSchema`:
 *  - an admin can never change their own role (no self-demotion / lockout)
 *  - the last remaining SUPER_ADMIN can never be demoted or revoked
 */
export function createAdminRoleUpdateSchema(context: AdminRoleGuardContext) {
  return adminRoleUpdateSchema.superRefine((value, ctx) => {
    if (value.targetUserId === context.actorId) {
      ctx.addIssue({
        code: "custom",
        path: ["targetUserId"],
        message: "You cannot change your own role. Ask another SUPER_ADMIN.",
      });
    }
    if (
      context.targetCurrentRole === "SUPER_ADMIN" &&
      value.role !== "SUPER_ADMIN" &&
      context.superAdminCount <= 1
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["role"],
        message: "This is the last SUPER_ADMIN. Promote another SUPER_ADMIN first.",
      });
    }
  });
}

// ─── Audit log query ───

export const auditLogQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  section: z.preprocess(emptyToNull, z.enum(SETTINGS_SECTIONS).nullable()).optional(),
  q: nullable(z.string().trim().max(100).transform(stripControlChars)).optional(),
});
export type AuditLogQueryInput = z.input<typeof auditLogQuerySchema>;
export type AuditLogQueryValues = z.output<typeof auditLogQuerySchema>;
