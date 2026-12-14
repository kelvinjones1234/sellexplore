import { headers as getNextHeaders } from "next/headers";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/src/lib/prisma";
import { getClientIp } from "@/src/lib/auth/rate-limit";
import type { UserRole } from "@/src/lib/auth/roles";

export const ADMIN_AUDIT_ACTIONS = {
  ADMIN_SIGN_IN: "ADMIN_SIGN_IN",
  ROLE_UPDATED: "ROLE_UPDATED",
  STORE_SUSPENDED: "STORE_SUSPENDED",
  STORE_UNSUSPENDED: "STORE_UNSUSPENDED",
  STORE_VERIFIED: "STORE_VERIFIED",
  STORE_UNVERIFIED: "STORE_UNVERIFIED",
  STORE_FEATURED: "STORE_FEATURED",
  STORE_UNFEATURED: "STORE_UNFEATURED",
  STORE_RESTORED: "STORE_RESTORED",
  STORE_FEATURED_UPDATED: "STORE_FEATURED_UPDATED",
  PRODUCT_UNLISTED: "PRODUCT_UNLISTED",
  PRODUCT_RELISTED: "PRODUCT_RELISTED",
  PRODUCT_FEATURED: "PRODUCT_FEATURED",
  PRODUCT_UNFEATURED: "PRODUCT_UNFEATURED",
  PRODUCT_RESTORED: "PRODUCT_RESTORED",
  TEMPLATE_CREATED: "TEMPLATE_CREATED",
  TEMPLATE_UPDATED: "TEMPLATE_UPDATED",
  TEMPLATE_DELETED: "TEMPLATE_DELETED",
  TEMPLATE_CATEGORY_CREATED: "TEMPLATE_CATEGORY_CREATED",
  TEMPLATE_CATEGORY_UPDATED: "TEMPLATE_CATEGORY_UPDATED",
  TEMPLATE_CATEGORY_DELETED: "TEMPLATE_CATEGORY_DELETED",
  EXPLORE_CATEGORY_CREATED: "EXPLORE_CATEGORY_CREATED",
  EXPLORE_CATEGORY_UPDATED: "EXPLORE_CATEGORY_UPDATED",
  EXPLORE_CATEGORY_REORDERED: "EXPLORE_CATEGORY_REORDERED",
  EXPLORE_CATEGORY_DELETED: "EXPLORE_CATEGORY_DELETED",
  EXPLORE_CONFIG_UPDATED: "EXPLORE_CONFIG_UPDATED",
  EXPLORE_BANNER_CREATED: "EXPLORE_BANNER_CREATED",
  EXPLORE_BANNER_UPDATED: "EXPLORE_BANNER_UPDATED",
  EXPLORE_BANNER_REORDERED: "EXPLORE_BANNER_REORDERED",
  EXPLORE_BANNER_DELETED: "EXPLORE_BANNER_DELETED",
  SUBSCRIPTION_OVERRIDDEN: "SUBSCRIPTION_OVERRIDDEN",
  SUBSCRIPTION_EXTENDED: "SUBSCRIPTION_EXTENDED",
  SUBSCRIPTION_REVOKED: "SUBSCRIPTION_REVOKED",
  AD_POOL_CREATED: "AD_POOL_CREATED",
  AD_POOL_UPDATED: "AD_POOL_UPDATED",
  AD_POOL_STATUS_CHANGED: "AD_POOL_STATUS_CHANGED",
  AD_POOL_PARTICIPANT_ADDED: "AD_POOL_PARTICIPANT_ADDED",
  AD_POOL_PARTICIPANT_REMOVED: "AD_POOL_PARTICIPANT_REMOVED",
  BACHS_ACCOUNT_SYNCED: "BACHS_ACCOUNT_SYNCED",
  PAYSTACK_SUBACCOUNT_SYNCED: "PAYSTACK_SUBACCOUNT_SYNCED",
  PAYSTACK_ORDER_REFUNDED: "PAYSTACK_ORDER_REFUNDED",
  PAYMENT_WEBHOOK_RETRIED: "PAYMENT_WEBHOOK_RETRIED",
  STORE_PIXEL_CLEARED: "STORE_PIXEL_CLEARED",
  WHOLESALER_APPROVED: "WHOLESALER_APPROVED",
  WHOLESALER_REVOKED: "WHOLESALER_REVOKED",
  WHOLESALER_SETTINGS_UPDATED: "WHOLESALER_SETTINGS_UPDATED",
  WHOLESALE_RESELLER_LINK_STATUS_UPDATED:
    "WHOLESALE_RESELLER_LINK_STATUS_UPDATED",
  WHOLESALER_CATALOG_FORCE_SYNCED: "WHOLESALER_CATALOG_FORCE_SYNCED",
  SETTINGS_UPDATED: "SETTINGS_UPDATED",
  PLATFORM_SETTINGS_UPDATED: "PLATFORM_SETTINGS_UPDATED",
  KILL_SWITCH_TOGGLED: "KILL_SWITCH_TOGGLED",
  PLAN_CONFIG_UPDATED: "PLAN_CONFIG_UPDATED",
} as const;

export const ADMIN_AUDIT_TARGETS = {
  AUTH: "AUTH",
  USER: "USER",
  STORE: "STORE",
  PRODUCT: "PRODUCT",
  TEMPLATE: "TEMPLATE",
  TEMPLATE_CATEGORY: "TEMPLATE_CATEGORY",
  EXPLORE_CATEGORY: "EXPLORE_CATEGORY",
  EXPLORE_CONFIG: "EXPLORE_CONFIG",
  EXPLORE_BANNER: "EXPLORE_BANNER",
  SUBSCRIPTION: "SUBSCRIPTION",
  AD_POOL: "AD_POOL",
  WHOLESALE_LINK: "WHOLESALE_LINK",
  PAYSTACK_SUBACCOUNT: "PAYSTACK_SUBACCOUNT",
  ORDER: "ORDER",
  PAYMENT_WEBHOOK: "PAYMENT_WEBHOOK",
  SYSTEM: "SYSTEM",
  PLATFORM_SETTINGS: "PLATFORM_SETTINGS",
  PLAN_CONFIG: "PLAN_CONFIG",
} as const;

export type AdminAuditHeaderSource =
  | Headers
  | Record<string, string | string[] | undefined>
  | undefined;

export interface LogAdminActionInput {
  actorId: string;
  action: string;
  targetType: string;
  targetId?: string | null;
  metadata?: Record<string, unknown> | null;
  headers?: AdminAuditHeaderSource;
  ipAddress?: string | null;
  userAgent?: string | null;
  // ─── /admin/settings extensions (all optional; legacy callers unaffected) ───
  actorEmail?: string | null;
  section?: string | null;
  reason?: string | null;
  beforeState?: Record<string, unknown> | null;
  afterState?: Record<string, unknown> | null;
  /** Pass a `prisma.$transaction` client to write atomically with the change. */
  client?: Prisma.TransactionClient;
}

export interface AdminRequestContext {
  ipAddress: string | null;
  userAgent: string | null;
}

export interface AdminAuditLogDTO {
  id: string;
  actorId: string;
  actor: {
    id: string;
    name: string;
    email: string;
    role: UserRole;
  };
  action: string;
  targetType: string;
  targetId: string | null;
  metadata: Record<string, unknown>;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
}

export interface QueryAdminAuditLogsParams {
  page?: number;
  pageSize?: number;
  action?: string;
  targetType?: string;
  actor?: string;
  from?: string;
  to?: string;
}

export interface QueryAdminAuditLogsResult {
  items: AdminAuditLogDTO[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

export interface AdminAuditFilterOptions {
  actions: string[];
  targetTypes: string[];
}

function readHeaderValue(
  source: AdminAuditHeaderSource,
  name: string,
): string | null {
  if (!source) return null;
  if (typeof (source as Headers).get === "function") {
    const val = (source as Headers).get(name);
    return val ? val.trim() : null;
  }
  const bag = source as Record<string, string | string[] | undefined>;
  const raw = bag[name] ?? bag[name.toLowerCase()];
  if (Array.isArray(raw)) {
    return raw[0]?.trim() || null;
  }
  return typeof raw === "string" ? raw.trim() || null : null;
}

async function resolveHeaderSource(
  provided?: AdminAuditHeaderSource,
): Promise<AdminAuditHeaderSource> {
  if (provided) return provided;
  try {
    return await getNextHeaders();
  } catch {
    return undefined;
  }
}

function sanitizeUserAgent(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, 512);
}

function sanitizeMetadata(
  metadata: Record<string, unknown> | null | undefined,
): Prisma.InputJsonValue {
  if (!metadata) return {};
  try {
    return JSON.parse(JSON.stringify(metadata)) as Prisma.InputJsonValue;
  } catch {
    return { serializationError: true };
  }
}

function normalizeMetadataObject(
  value: Prisma.JsonValue,
): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

function parseDateFilter(
  raw: string | undefined,
  endOfDay: boolean,
): Date | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(trimmed);
  const normalized = isDateOnly
    ? `${trimmed}T${endOfDay ? "23:59:59.999Z" : "00:00:00.000Z"}`
    : trimmed;

  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

function sanitizeOptionalJson(
  value: Record<string, unknown> | null | undefined,
): Prisma.InputJsonValue | undefined {
  if (value === null || value === undefined) return undefined;
  return sanitizeMetadata(value);
}

/**
 * Resolves IP / User-Agent from the current request once, so callers can read
 * it BEFORE opening a transaction and pass it into `logAdminAction`.
 */
export async function resolveAdminRequestContext(
  headers?: AdminAuditHeaderSource,
): Promise<AdminRequestContext> {
  const headerSource = await resolveHeaderSource(headers);
  const extractedIp = headerSource ? getClientIp(headerSource) : "unknown";
  return {
    ipAddress: extractedIp !== "unknown" ? extractedIp : null,
    userAgent: sanitizeUserAgent(readHeaderValue(headerSource, "user-agent")),
  };
}

/**
 * Strictly append-only audit logger for administrative actions.
 * Extracts IP address and User-Agent automatically when request headers are
 * provided or available via Next.js server request context.
 */
export async function logAdminAction(input: LogAdminActionInput) {
  const headerSource = await resolveHeaderSource(input.headers);
  const extractedIp = headerSource ? getClientIp(headerSource) : "unknown";
  const ipAddress =
    input.ipAddress !== undefined
      ? input.ipAddress
      : extractedIp !== "unknown"
        ? extractedIp
        : null;

  const userAgent =
    input.userAgent !== undefined
      ? sanitizeUserAgent(input.userAgent)
      : sanitizeUserAgent(readHeaderValue(headerSource, "user-agent"));

  const client = input.client ?? prisma;
  return client.adminAuditLog.create({
    data: {
      actorId: input.actorId,
      action: input.action.trim(),
      targetType: input.targetType.trim(),
      targetId: input.targetId?.trim() || null,
      metadata: sanitizeMetadata(input.metadata),
      ipAddress,
      userAgent,
      actorEmail: input.actorEmail?.trim() || null,
      section: input.section?.trim() || null,
      reason: input.reason?.trim() || null,
      beforeState: sanitizeOptionalJson(input.beforeState),
      afterState: sanitizeOptionalJson(input.afterState),
    },
  });
}

export async function queryAdminAuditLogs(
  params: QueryAdminAuditLogsParams = {},
): Promise<QueryAdminAuditLogsResult> {
  const page = Math.max(1, Math.floor(params.page ?? 1));
  const pageSize = Math.min(100, Math.max(1, Math.floor(params.pageSize ?? 25)));

  const where: Prisma.AdminAuditLogWhereInput = {};

  const action = params.action?.trim();
  if (action) {
    where.action = action;
  }

  const targetType = params.targetType?.trim();
  if (targetType) {
    where.targetType = targetType;
  }

  const actor = params.actor?.trim();
  if (actor) {
    where.OR = [
      { actorId: actor },
      { actor: { email: { contains: actor, mode: "insensitive" } } },
      { actor: { name: { contains: actor, mode: "insensitive" } } },
    ];
  }

  const fromDate = parseDateFilter(params.from, false);
  const toDate = parseDateFilter(params.to, true);
  if (fromDate || toDate) {
    where.createdAt = {
      ...(fromDate ? { gte: fromDate } : {}),
      ...(toDate ? { lte: toDate } : {}),
    };
  }

  const [total, rows] = await Promise.all([
    prisma.adminAuditLog.count({ where }),
    prisma.adminAuditLog.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        actorId: true,
        action: true,
        targetType: true,
        targetId: true,
        metadata: true,
        ipAddress: true,
        userAgent: true,
        createdAt: true,
        actor: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
      },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return {
    items: rows.map((row) => ({
      id: row.id,
      actorId: row.actorId,
      actor: {
        id: row.actor.id,
        name: row.actor.name,
        email: row.actor.email,
        role: row.actor.role as UserRole,
      },
      action: row.action,
      targetType: row.targetType,
      targetId: row.targetId,
      metadata: normalizeMetadataObject(row.metadata),
      ipAddress: row.ipAddress,
      userAgent: row.userAgent,
      createdAt: row.createdAt.toISOString(),
    })),
    pagination: {
      page,
      pageSize,
      total,
      totalPages,
    },
  };
}

export async function countRecentAdminAuditLogs(
  hours = 24,
): Promise<number> {
  const since = new Date(Date.now() - hours * 60 * 60 * 1000);
  return prisma.adminAuditLog.count({
    where: { createdAt: { gte: since } },
  });
}

export async function getAdminAuditFilterOptions(): Promise<AdminAuditFilterOptions> {
  const [distinctActions, distinctTargets] = await Promise.all([
    prisma.adminAuditLog.findMany({
      distinct: ["action"],
      select: { action: true },
      orderBy: { action: "asc" },
    }),
    prisma.adminAuditLog.findMany({
      distinct: ["targetType"],
      select: { targetType: true },
      orderBy: { targetType: "asc" },
    }),
  ]);

  const actions = Array.from(
    new Set([
      ...Object.values(ADMIN_AUDIT_ACTIONS),
      ...distinctActions.map((r) => r.action),
    ]),
  ).sort();

  const targetTypes = Array.from(
    new Set([
      ...Object.values(ADMIN_AUDIT_TARGETS),
      ...distinctTargets.map((r) => r.targetType),
    ]),
  ).sort();

  return { actions, targetTypes };
}
