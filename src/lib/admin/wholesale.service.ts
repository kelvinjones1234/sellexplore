// src/lib/admin/wholesale.service.ts
// DB- and RBAC-injectable Admin Wholesale query & management engine.
// Kept free of `next/navigation`, `next/headers`, and `next/server` imports so
// Node unit tests can exercise every RBAC guard, query projection, and mutation
// directly against an in-memory database adapter.

import { Prisma } from "@prisma/client";
import { prisma } from "@/src/lib/prisma";
import {
  ADMIN_ROLES,
  hasAllowedAdminRole,
  type AdminRole,
} from "@/src/lib/auth/roles";
import type { StorePlanStatusValue, StorePlanValue } from "@/src/lib/admin/subscriptions-shared";
import { getApexUrl } from "@/src/lib/site";
import {
  buildWhatsAppShareUrl,
  formatPhoneNumberForWhatsApp,
} from "@/src/lib/whatsapp";
import {
  isValidWholesaleRoundTo,
  resolveWholesaleBasePrice,
  type NumericPriceInput,
  type WholesaleMarkupType,
  type WholesaleRoundTo,
} from "@/src/lib/wholesale/pricing";
import {
  SYNC_BATCH_SIZE,
  syncAllSourceProductsForWholesaler,
  type SyncClonedProductsOptions,
} from "@/src/lib/wholesale/sync.service";
import type { WholesaleLinkStatusValue } from "@/src/lib/wholesale/validation";
import { errorMessage } from "@/src/lib/error-message";

const WHOLESALE_CODE_RE = /^[A-Za-z0-9_-]{3,32}$/;
const MAX_WHOLESALE_NOTE_LEN = 500;
const DEFAULT_PROMOTABLE_SEARCH_LIMIT = 15;
const MAX_PROMOTABLE_SEARCH_LIMIT = 50;

export const ADMIN_WHOLESALE_FILTERS = [
  "all",
  "active",
  "paused",
  "suspended",
] as const;

export type AdminWholesaleFilter = (typeof ADMIN_WHOLESALE_FILTERS)[number];

export interface AdminWholesaleActor {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
}

export class AdminWholesaleAuthError extends Error {
  readonly code: "UNAUTHENTICATED" | "FORBIDDEN";
  readonly status: 401 | 403;

  constructor(code: "UNAUTHENTICATED" | "FORBIDDEN", message: string) {
    super(message);
    this.name = "AdminWholesaleAuthError";
    this.code = code;
    this.status = code === "UNAUTHENTICATED" ? 401 : 403;
  }
}

export function assertAdminWholesaleActor(
  actor:
    | {
        id?: string | null;
        name?: string | null;
        email?: string | null;
        role?: unknown;
      }
    | null
    | undefined,
  allowedRoles: readonly AdminRole[] = ADMIN_ROLES,
): AdminWholesaleActor {
  if (!actor?.id || typeof actor.id !== "string" || !actor.id.trim()) {
    throw new AdminWholesaleAuthError(
      "UNAUTHENTICATED",
      "Unauthorized: Please sign in.",
    );
  }
  if (!hasAllowedAdminRole(actor.role, allowedRoles)) {
    throw new AdminWholesaleAuthError(
      "FORBIDDEN",
      "Forbidden: Admin permissions are required.",
    );
  }
  return {
    id: actor.id,
    name: actor.name?.trim() || "Admin",
    email: actor.email?.trim() || "",
    role: actor.role,
  };
}

export function extractAdminAuthError(
  error: unknown,
): { code: "UNAUTHENTICATED" | "FORBIDDEN"; status: 401 | 403; message: string } | null {
  if (!error || typeof error !== "object") return null;
  const candidate = error as {
    code?: unknown;
    status?: unknown;
    message?: unknown;
  };
  if (candidate.code === "UNAUTHENTICATED") {
    return {
      code: "UNAUTHENTICATED",
      status: 401,
      message:
        typeof candidate.message === "string" && candidate.message.trim()
          ? candidate.message
          : "Unauthorized: Please sign in.",
    };
  }
  if (candidate.code === "FORBIDDEN") {
    return {
      code: "FORBIDDEN",
      status: 403,
      message:
        typeof candidate.message === "string" && candidate.message.trim()
          ? candidate.message
          : "Forbidden: Insufficient permissions.",
    };
  }
  return null;
}

export function parseAdminWholesaleFilter(
  raw?: string | null,
): AdminWholesaleFilter {
  const normalized = raw?.trim().toLowerCase();
  if (
    normalized === "active" ||
    normalized === "paused" ||
    normalized === "suspended" ||
    normalized === "all"
  ) {
    return normalized;
  }
  return "all";
}

export function maskWholesaleCode(
  code: string | null | undefined,
): string | null {
  const trimmed = code?.trim();
  if (!trimmed) return null;
  if (trimmed.length <= 4) {
    return "•".repeat(trimmed.length);
  }
  const visiblePrefix = trimmed.slice(0, 2);
  const visibleSuffix = trimmed.slice(-2);
  const hiddenLen = Math.max(2, trimmed.length - 4);
  return `${visiblePrefix}${"•".repeat(hiddenLen)}${visibleSuffix}`;
}

export function buildAdminWhatsAppUrl(
  phone: string | null | undefined,
  message?: string,
): string | null {
  const raw = phone?.trim();
  if (!raw) return null;
  const normalized = formatPhoneNumberForWhatsApp(raw);
  if (!normalized) return null;
  if (message && message.trim()) {
    return buildWhatsAppShareUrl(raw, message.trim());
  }
  return `https://wa.me/${normalized}`;
}

export function normalizeAdminWholesaleCode(
  raw: string | null | undefined,
):
  | { ok: true; value: string | null }
  | { ok: false; error: string; code: "INVALID_WHOLESALE_CODE" } {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) {
    return { ok: true, value: null };
  }
  if (!WHOLESALE_CODE_RE.test(trimmed)) {
    return {
      ok: false,
      error:
        "Invite code must be 3–32 characters using letters, numbers, hyphens, or underscores.",
      code: "INVALID_WHOLESALE_CODE",
    };
  }
  return { ok: true, value: trimmed };
}

export function normalizeAdminWholesaleNote(
  raw: string | null | undefined,
):
  | { ok: true; value: string | null }
  | { ok: false; error: string; code: "INVALID_WHOLESALE_NOTE" } {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) {
    return { ok: true, value: null };
  }
  if (trimmed.length > MAX_WHOLESALE_NOTE_LEN) {
    return {
      ok: false,
      error: `Wholesale note must be ${MAX_WHOLESALE_NOTE_LEN} characters or fewer.`,
      code: "INVALID_WHOLESALE_NOTE",
    };
  }
  return { ok: true, value: trimmed };
}

export function isValidWholesaleLinkStatus(
  value: unknown,
): value is WholesaleLinkStatusValue {
  return value === "ACTIVE" || value === "PAUSED" || value === "REVOKED";
}

function toNumericAmount(value: NumericPriceInput | null | undefined): number {
  if (value === null || value === undefined) return 0;
  const num = typeof value === "number" ? value : Number(value.toString());
  return Number.isFinite(num) ? num : 0;
}

function roundTwo(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100) / 100;
}

// ─── Query DTOs ───

export interface AdminWholesaleOverviewParams {
  search?: string | null;
  filter?: AdminWholesaleFilter | string | null;
}

export interface AdminWholesaleKpis {
  approvedWholesalersCount: number;
  activeWholesaleSourcesCount: number;
  totalActiveResellerLinksCount: number;
  totalClonedProductsCount: number;
  clonedOrdersCount: number;
  clonedItemsSoldCount: number;
  clonedOrdersGmv: number;
}

export interface AdminWholesalerSummaryRow {
  storeId: string;
  storeName: string;
  slug: string;
  plan: StorePlanValue;
  isSuspended: boolean;
  maintenanceMode: boolean;
  isApprovedWholesaler: boolean;
  isWholesaleSource: boolean;
  hasWholesaleCode: boolean;
  maskedWholesaleCode: string | null;
  wholesaleCode: string | null;
  wholesaleNote: string | null;
  wholesaleApprovedAt: string | null;
  wholesaleApprovedBy: string | null;
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string | null;
  ownerWhatsappUrl: string | null;
  eligibleProductsCount: number;
  totalOriginalProductsCount: number;
  activeResellersCount: number;
  pausedResellersCount: number;
  revokedResellersCount: number;
  totalResellersCount: number;
  totalClonedProductsCount: number;
  clonePath: string;
  canonicalWholesalePath: string;
}

export interface AdminPromotableStoreRow {
  storeId: string;
  storeName: string;
  slug: string;
  plan: StorePlanValue;
  productsCount: number;
  isSuspended: boolean;
  suspendedAt: string | null;
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string | null;
  ownerWhatsappUrl: string | null;
}

export interface AdminWholesaleOverviewResult {
  kpis: AdminWholesaleKpis;
  filter: AdminWholesaleFilter;
  search: string;
  wholesalers: AdminWholesalerSummaryRow[];
  promotableStores: AdminPromotableStoreRow[];
  generatedAt: string;
}

export interface AdminWholesalerProductRow {
  id: string;
  title: string;
  slug: string;
  categoryName: string | null;
  thumbnailUrl: string | null;
  retailPrice: number;
  wholesalePrice: number | null;
  effectiveWholesalePrice: number;
  stock: number;
  availability: boolean;
  allowResellerClone: boolean;
  adminUnlistedAt: string | null;
  isEligible: boolean;
  clonedByResellersCount: number;
}

export interface AdminConnectedResellerRow {
  linkId: string;
  resellerStoreId: string;
  resellerStoreName: string;
  resellerStoreSlug: string;
  resellerStoreLogo: string | null;
  planTier: StorePlanValue;
  planStatus: StorePlanStatusValue;
  isSuspended: boolean;
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string | null;
  ownerWhatsappUrl: string | null;
  clonedProductsCount: number;
  markupType: WholesaleMarkupType;
  markupValue: number;
  roundTo: WholesaleRoundTo;
  autoSyncStock: boolean;
  autoSyncPrice: boolean;
  status: WholesaleLinkStatusValue;
  lastSyncedAt: string | null;
  createdAt: string;
  clonedOrdersCount: number;
  clonedOrdersGmv: number;
}

export interface AdminWholesalerProfile {
  storeId: string;
  storeName: string;
  slug: string;
  logo: string | null;
  location: string;
  plan: StorePlanValue;
  planStatus: StorePlanStatusValue;
  isVerified: boolean;
  isSuspended: boolean;
  suspendedAt: string | null;
  suspendedReason: string | null;
  maintenanceMode: boolean;
  isApprovedWholesaler: boolean;
  isWholesaleSource: boolean;
  hasWholesaleCode: boolean;
  maskedWholesaleCode: string | null;
  wholesaleCode: string | null;
  wholesaleNote: string | null;
  wholesaleApprovedAt: string | null;
  wholesaleApprovedBy: string | null;
  approvedByAdmin: {
    id: string;
    name: string;
    email: string;
  } | null;
  clonePath: string;
  canonicalWholesalePath: string;
  cloneUrl: string;
  canonicalWholesaleUrl: string;
  contactEmail: string | null;
  storePhone: string | null;
  owner: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    whatsappUrl: string | null;
  };
  createdAt: string;
}

export interface AdminWholesalerDetailCounts {
  eligibleProductsCount: number;
  excludedProductsCount: number;
  totalOriginalProductsCount: number;
  activeResellersCount: number;
  pausedResellersCount: number;
  revokedResellersCount: number;
  totalResellersCount: number;
  totalClonedProductsCount: number;
  totalClonedOrdersCount: number;
  totalClonedOrdersGmv: number;
}

export interface AdminWholesalerDetailResult {
  wholesaler: AdminWholesalerProfile;
  counts: AdminWholesalerDetailCounts;
  products: AdminWholesalerProductRow[];
  eligibleProducts: AdminWholesalerProductRow[];
  excludedProducts: AdminWholesalerProductRow[];
  resellers: AdminConnectedResellerRow[];
  generatedAt: string;
}

// ─── Action Input & Result Types ───

export type AdminWholesaleActionErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "LINK_NOT_FOUND"
  | "STORE_SUSPENDED"
  | "WHOLESALER_NOT_APPROVED"
  | "INVALID_WHOLESALE_CODE"
  | "INVALID_WHOLESALE_NOTE"
  | "INVALID_STATUS"
  | "INTERNAL_ERROR";

export interface AdminWholesaleActionError {
  success: false;
  error: string;
  code: AdminWholesaleActionErrorCode;
  status: number;
}

export interface SetStoreWholesalerStatusInput {
  storeId: string;
  approved: boolean;
  enableSourceImmediately?: boolean;
  wholesaleNote?: string | null;
}

export type SetStoreWholesalerStatusResult =
  | {
      success: true;
      storeId: string;
      isApprovedWholesaler: boolean;
      isWholesaleSource: boolean;
      wholesaleApprovedAt: string | null;
      wholesaleApprovedBy: string | null;
      wholesaleNote: string | null;
      pausedLinksCount: number;
      affectedResellerStoreIds: string[];
    }
  | AdminWholesaleActionError;

export interface AdminUpdateWholesalerSettingsInput {
  storeId: string;
  isWholesaleSource?: boolean;
  wholesaleCode?: string | null;
  wholesaleNote?: string | null;
}

export type AdminUpdateWholesalerSettingsResult =
  | {
      success: true;
      storeId: string;
      isWholesaleSource: boolean;
      wholesaleCode: string | null;
      maskedWholesaleCode: string | null;
      wholesaleNote: string | null;
    }
  | AdminWholesaleActionError;

export interface AdminUpdateResellerLinkStatusInput {
  linkId: string;
  status: WholesaleLinkStatusValue;
}

export type AdminUpdateResellerLinkStatusResult =
  | {
      success: true;
      linkId: string;
      wholesalerStoreId: string;
      resellerStoreId: string;
      previousStatus: WholesaleLinkStatusValue;
      status: WholesaleLinkStatusValue;
    }
  | AdminWholesaleActionError;

export type AdminForceSyncWholesalerResult =
  | {
      success: true;
      wholesalerStoreId: string;
      syncedCount: number;
      sourceProductCount: number;
      syncedAt: string;
    }
  | AdminWholesaleActionError;

// ─── DB & Dependency Interfaces ───

export interface PlatformClonedOrderSummary {
  confirmedOrdersCount: number;
  itemsSoldCount: number;
  confirmedGmv: number;
}

export interface ResellerClonedOrderSummary {
  resellerStoreId: string;
  confirmedOrdersCount: number;
  confirmedGmv: number;
}

export interface AdminWholesaleDbClient {
  store: {
    count(args: Record<string, unknown>): Promise<number>;
    findUnique(args: Record<string, unknown>): Promise<Record<string, unknown> | null>;
    findMany(args: Record<string, unknown>): Promise<Array<Record<string, unknown>>>;
    update(args: Record<string, unknown>): Promise<Record<string, unknown>>;
  };
  user: {
    findUnique(args: Record<string, unknown>): Promise<{
      id: string;
      name: string;
      email: string;
    } | null>;
  };
  product: {
    count(args: Record<string, unknown>): Promise<number>;
    findMany(args: Record<string, unknown>): Promise<Array<Record<string, unknown>>>;
    groupBy(args: Record<string, unknown>): Promise<Array<Record<string, unknown>>>;
  };
  wholesaleResellerLink: {
    count(args: Record<string, unknown>): Promise<number>;
    findUnique(args: Record<string, unknown>): Promise<Record<string, unknown> | null>;
    findMany(args: Record<string, unknown>): Promise<Array<Record<string, unknown>>>;
    groupBy(args: Record<string, unknown>): Promise<Array<Record<string, unknown>>>;
    update(args: Record<string, unknown>): Promise<Record<string, unknown>>;
    updateMany(args: Record<string, unknown>): Promise<{ count: number }>;
  };
  $transaction<T>(fn: (tx: AdminWholesaleDbClient) => Promise<T>): Promise<T>;
  getPlatformClonedOrderMetrics?: () => Promise<PlatformClonedOrderSummary>;
  getWholesalerResellerOrderMetrics?: (
    wholesalerStoreId: string,
  ) => Promise<ResellerClonedOrderSummary[]>;
}

export interface AdminWholesaleAuditLoggerInput {
  actorId: string;
  action: string;
  targetType: string;
  targetId?: string | null;
  metadata?: Record<string, unknown> | null;
}

export interface AdminWholesaleCacheInvalidators {
  invalidateStore: (storeId: string, slug: string) => void;
  invalidateProducts: (storeId: string) => void;
  invalidateWholesale: (storeId: string) => void;
  invalidateAdmin: () => void;
  revalidatePaths?: (paths: readonly string[]) => void;
}

export interface AdminWholesaleQueryDeps {
  requireAdmin: () => Promise<AdminWholesaleActor>;
  db?: AdminWholesaleDbClient;
  now?: () => Date;
}

export interface AdminWholesaleMutationDeps {
  requireAdmin: () => Promise<AdminWholesaleActor>;
  db?: AdminWholesaleDbClient;
  logAdminAction?: (input: AdminWholesaleAuditLoggerInput) => Promise<unknown>;
  cache?: AdminWholesaleCacheInvalidators;
  syncAllSourceProductsForWholesaler?: (
    wholesalerStoreId: string,
    options?: SyncClonedProductsOptions,
  ) => Promise<{ totalSyncedCount: number; sourceProductCount: number }>;
  now?: () => Date;
}

// ─── Confirmed Cloned-Order SQL Aggregators (matches analytics CONFIRMED_ORDER_SQL) ───

const CONFIRMED_CLONED_ORDER_SQL = Prisma.sql`
  o."status" NOT IN ('cancelled', 'abandoned')
  AND o."paymentStatus" <> 'failed'
  AND (
    o."paymentStatus" IN ('paid', 'disputed', 'refunded')
    OR o."paymentMethod" = 'cash_on_delivery'
  )
`;

async function queryPlatformClonedOrderMetricsFromPrisma(): Promise<PlatformClonedOrderSummary> {
  const [row] = await prisma.$queryRaw<
    Array<{
      confirmed_orders: number;
      items_sold: number;
      confirmed_gmv: number;
    }>
  >`
    SELECT
      COUNT(DISTINCT oi."orderId")::int AS confirmed_orders,
      COALESCE(SUM(oi."quantity"), 0)::int AS items_sold,
      COALESCE(SUM(COALESCE(oi."discountPrice", oi."price") * oi."quantity"), 0)::float8 AS confirmed_gmv
    FROM "order_items" oi
    JOIN "orders" o ON o."id" = oi."orderId"
    JOIN "products" p ON p."id" = oi."productId"
    WHERE p."source_product_id" IS NOT NULL
      AND ${CONFIRMED_CLONED_ORDER_SQL}
  `;

  return {
    confirmedOrdersCount: Number(row?.confirmed_orders ?? 0),
    itemsSoldCount: Number(row?.items_sold ?? 0),
    confirmedGmv: roundTwo(Number(row?.confirmed_gmv ?? 0)),
  };
}

async function queryWholesalerResellerOrderMetricsFromPrisma(
  wholesalerStoreId: string,
): Promise<ResellerClonedOrderSummary[]> {
  const rows = await prisma.$queryRaw<
    Array<{
      reseller_store_id: string;
      confirmed_orders: number;
      confirmed_gmv: number;
    }>
  >`
    SELECT
      o."storeId" AS reseller_store_id,
      COUNT(DISTINCT oi."orderId")::int AS confirmed_orders,
      COALESCE(SUM(COALESCE(oi."discountPrice", oi."price") * oi."quantity"), 0)::float8 AS confirmed_gmv
    FROM "order_items" oi
    JOIN "orders" o ON o."id" = oi."orderId"
    JOIN "products" p ON p."id" = oi."productId"
    WHERE p."source_store_id" = ${wholesalerStoreId}
      AND p."source_product_id" IS NOT NULL
      AND ${CONFIRMED_CLONED_ORDER_SQL}
    GROUP BY o."storeId"
  `;

  return rows.map((row) => ({
    resellerStoreId: row.reseller_store_id,
    confirmedOrdersCount: Number(row.confirmed_orders ?? 0),
    confirmedGmv: roundTwo(Number(row.confirmed_gmv ?? 0)),
  }));
}

function resolveDb(db?: AdminWholesaleDbClient): AdminWholesaleDbClient {
  return db ?? (prisma as unknown as AdminWholesaleDbClient);
}

// ─── Internal Row Shapes for Minimal Projections ───

interface RawWholesalerStoreRow {
  id: string;
  store_name: string;
  slug: string;
  phone: string | null;
  plan: StorePlanValue;
  suspendedAt: Date | null;
  maintenanceMode: boolean;
  isApprovedWholesaler: boolean;
  isWholesaleSource: boolean;
  wholesaleCode: string | null;
  wholesaleNote: string | null;
  wholesaleApprovedAt: Date | null;
  wholesaleApprovedBy: string | null;
  owner: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
  };
}

interface RawPromotableStoreRow {
  id: string;
  store_name: string;
  slug: string;
  plan: StorePlanValue;
  phone: string | null;
  suspendedAt: Date | null;
  owner: {
    name: string;
    email: string;
    phone: string | null;
  };
  _count: {
    products: number;
  };
}

function buildPromotableStoreSearchWhere(
  search: string,
): Record<string, unknown> {
  const trimmed = search.trim();
  if (!trimmed) {
    return { isApprovedWholesaler: false };
  }
  return {
    isApprovedWholesaler: false,
    OR: [
      { store_name: { contains: trimmed, mode: "insensitive" } },
      { slug: { contains: trimmed, mode: "insensitive" } },
      { owner: { name: { contains: trimmed, mode: "insensitive" } } },
      { owner: { email: { contains: trimmed, mode: "insensitive" } } },
    ],
  };
}

function mapPromotableStoreRow(
  row: RawPromotableStoreRow,
): AdminPromotableStoreRow {
  const contactPhone = row.phone?.trim() || row.owner.phone?.trim() || null;
  return {
    storeId: row.id,
    storeName: row.store_name,
    slug: row.slug,
    plan: row.plan,
    productsCount: row._count?.products ?? 0,
    isSuspended: row.suspendedAt !== null,
    suspendedAt: row.suspendedAt ? row.suspendedAt.toISOString() : null,
    ownerName: row.owner.name,
    ownerEmail: row.owner.email,
    ownerPhone: contactPhone,
    ownerWhatsappUrl: buildAdminWhatsAppUrl(
      contactPhone,
      `Hi ${row.owner.name}, regarding wholesale onboarding for ${row.store_name} on SellExplore.`,
    ),
  };
}

async function fetchPromotableStoresInternal(
  db: AdminWholesaleDbClient,
  query: string,
  limit: number,
): Promise<AdminPromotableStoreRow[]> {
  const rows = (await db.store.findMany({
    where: buildPromotableStoreSearchWhere(query),
    orderBy: [{ suspendedAt: "asc" }, { createdAt: "desc" }],
    take: limit,
    select: {
      id: true,
      store_name: true,
      slug: true,
      plan: true,
      phone: true,
      suspendedAt: true,
      owner: {
        select: {
          name: true,
          email: true,
          phone: true,
        },
      },
      _count: {
        select: {
          products: true,
        },
      },
    },
  })) as unknown as RawPromotableStoreRow[];

  return rows.map(mapPromotableStoreRow);
}

// ─── Query 1: Admin Wholesale Overview ───

export async function executeGetAdminWholesaleOverview(
  params: AdminWholesaleOverviewParams,
  deps: AdminWholesaleQueryDeps,
): Promise<AdminWholesaleOverviewResult> {
  await deps.requireAdmin();

  const db = resolveDb(deps.db);
  const now = deps.now ? deps.now() : new Date();
  const filter = parseAdminWholesaleFilter(params.filter);
  const search = (params.search ?? "").trim();

  const wholesalerWhere: Record<string, unknown> = {
    isApprovedWholesaler: true,
  };
  if (filter === "active") {
    wholesalerWhere.isWholesaleSource = true;
  } else if (filter === "paused") {
    wholesalerWhere.isWholesaleSource = false;
  } else if (filter === "suspended") {
    wholesalerWhere.suspendedAt = { not: null };
  }

  if (search) {
    wholesalerWhere.OR = [
      { store_name: { contains: search, mode: "insensitive" } },
      { slug: { contains: search, mode: "insensitive" } },
      { owner: { name: { contains: search, mode: "insensitive" } } },
      { owner: { email: { contains: search, mode: "insensitive" } } },
    ];
  }

  const fetchOrderMetrics =
    db.getPlatformClonedOrderMetrics ?? queryPlatformClonedOrderMetricsFromPrisma;

  const [
    approvedWholesalersCount,
    activeWholesaleSourcesCount,
    totalActiveResellerLinksCount,
    totalClonedProductsCount,
    clonedOrderMetrics,
    rawWholesalers,
    promotableStores,
  ] = await Promise.all([
    db.store.count({ where: { isApprovedWholesaler: true } }),
    db.store.count({
      where: { isApprovedWholesaler: true, isWholesaleSource: true },
    }),
    db.wholesaleResellerLink.count({ where: { status: "ACTIVE" } }),
    db.product.count({ where: { sourceProductId: { not: null } } }),
    fetchOrderMetrics(),
    db.store.findMany({
      where: wholesalerWhere,
      orderBy: [{ wholesaleApprovedAt: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        store_name: true,
        slug: true,
        phone: true,
        plan: true,
        suspendedAt: true,
        maintenanceMode: true,
        isApprovedWholesaler: true,
        isWholesaleSource: true,
        wholesaleCode: true,
        wholesaleNote: true,
        wholesaleApprovedAt: true,
        wholesaleApprovedBy: true,
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
      },
    }) as Promise<unknown[]>,
    search
      ? fetchPromotableStoresInternal(
          db,
          search,
          DEFAULT_PROMOTABLE_SEARCH_LIMIT,
        )
      : Promise.resolve([] as AdminPromotableStoreRow[]),
  ]);

  const wholesalerRows = rawWholesalers as RawWholesalerStoreRow[];
  const wholesalerIds = wholesalerRows.map((row) => row.id);

  const eligibleProductCountByStore = new Map<string, number>();
  const originalProductCountByStore = new Map<string, number>();
  const linkCountsByStore = new Map<
    string,
    { active: number; paused: number; revoked: number }
  >();
  const clonedCountBySourceStore = new Map<string, number>();

  if (wholesalerIds.length > 0) {
    const [
      eligibleGroups,
      originalGroups,
      linkGroups,
      clonedGroups,
    ] = await Promise.all([
      db.product.groupBy({
        by: ["storeId"],
        where: {
          storeId: { in: wholesalerIds },
          sourceProductId: null,
          allowResellerClone: true,
          adminUnlistedAt: null,
        },
        _count: { _all: true },
      }),
      db.product.groupBy({
        by: ["storeId"],
        where: {
          storeId: { in: wholesalerIds },
          sourceProductId: null,
        },
        _count: { _all: true },
      }),
      db.wholesaleResellerLink.groupBy({
        by: ["wholesalerStoreId", "status"],
        where: {
          wholesalerStoreId: { in: wholesalerIds },
        },
        _count: { _all: true },
      }),
      db.product.groupBy({
        by: ["sourceStoreId"],
        where: {
          sourceStoreId: { in: wholesalerIds },
          sourceProductId: { not: null },
        },
        _count: { _all: true },
      }),
    ]);

    for (const row of eligibleGroups as Array<{
      storeId: string;
      _count: { _all: number };
    }>) {
      eligibleProductCountByStore.set(row.storeId, row._count._all);
    }

    for (const row of originalGroups as Array<{
      storeId: string;
      _count: { _all: number };
    }>) {
      originalProductCountByStore.set(row.storeId, row._count._all);
    }

    for (const row of linkGroups as Array<{
      wholesalerStoreId: string;
      status: WholesaleLinkStatusValue;
      _count: { _all: number };
    }>) {
      const entry = linkCountsByStore.get(row.wholesalerStoreId) ?? {
        active: 0,
        paused: 0,
        revoked: 0,
      };
      if (row.status === "ACTIVE") entry.active += row._count._all;
      else if (row.status === "PAUSED") entry.paused += row._count._all;
      else if (row.status === "REVOKED") entry.revoked += row._count._all;
      linkCountsByStore.set(row.wholesalerStoreId, entry);
    }

    for (const row of clonedGroups as Array<{
      sourceStoreId: string | null;
      _count: { _all: number };
    }>) {
      if (row.sourceStoreId) {
        clonedCountBySourceStore.set(row.sourceStoreId, row._count._all);
      }
    }
  }

  const wholesalers: AdminWholesalerSummaryRow[] = wholesalerRows.map((row) => {
    const contactPhone = row.phone?.trim() || row.owner.phone?.trim() || null;
    const links = linkCountsByStore.get(row.id) ?? {
      active: 0,
      paused: 0,
      revoked: 0,
    };
    const encodedSlug = encodeURIComponent(row.slug);
    return {
      storeId: row.id,
      storeName: row.store_name,
      slug: row.slug,
      plan: row.plan,
      isSuspended: row.suspendedAt !== null,
      maintenanceMode: row.maintenanceMode,
      isApprovedWholesaler: row.isApprovedWholesaler,
      isWholesaleSource: row.isWholesaleSource,
      hasWholesaleCode: Boolean(row.wholesaleCode?.trim()),
      maskedWholesaleCode: maskWholesaleCode(row.wholesaleCode),
      wholesaleCode: row.wholesaleCode ?? null,
      wholesaleNote: row.wholesaleNote ?? null,
      wholesaleApprovedAt: row.wholesaleApprovedAt
        ? row.wholesaleApprovedAt.toISOString()
        : null,
      wholesaleApprovedBy: row.wholesaleApprovedBy ?? null,
      ownerName: row.owner.name,
      ownerEmail: row.owner.email,
      ownerPhone: contactPhone,
      ownerWhatsappUrl: buildAdminWhatsAppUrl(
        contactPhone,
        `Hi ${row.owner.name}, regarding ${row.store_name}'s wholesale catalog on SellExplore.`,
      ),
      eligibleProductsCount: eligibleProductCountByStore.get(row.id) ?? 0,
      totalOriginalProductsCount: originalProductCountByStore.get(row.id) ?? 0,
      activeResellersCount: links.active,
      pausedResellersCount: links.paused,
      revokedResellersCount: links.revoked,
      totalResellersCount: links.active + links.paused + links.revoked,
      totalClonedProductsCount: clonedCountBySourceStore.get(row.id) ?? 0,
      clonePath: `/clone/${encodedSlug}`,
      canonicalWholesalePath: `/wholesale/${encodedSlug}`,
    };
  });

  return {
    kpis: {
      approvedWholesalersCount,
      activeWholesaleSourcesCount,
      totalActiveResellerLinksCount,
      totalClonedProductsCount,
      clonedOrdersCount: clonedOrderMetrics.confirmedOrdersCount,
      clonedItemsSoldCount: clonedOrderMetrics.itemsSoldCount,
      clonedOrdersGmv: roundTwo(clonedOrderMetrics.confirmedGmv),
    },
    filter,
    search,
    wholesalers,
    promotableStores,
    generatedAt: now.toISOString(),
  };
}

// ─── Helper Query: Search Non-Wholesaler Stores for Promotion ───

export async function executeSearchStoresForWholesalerPromotion(
  query: string,
  deps: AdminWholesaleQueryDeps,
  options: { limit?: number; includeEmptyQuery?: boolean } = {},
): Promise<AdminPromotableStoreRow[]> {
  await deps.requireAdmin();

  const trimmed = (query ?? "").trim();
  if (!trimmed && !options.includeEmptyQuery) {
    return [];
  }

  const limit = Math.min(
    MAX_PROMOTABLE_SEARCH_LIMIT,
    Math.max(1, Math.floor(options.limit ?? DEFAULT_PROMOTABLE_SEARCH_LIMIT)),
  );
  const db = resolveDb(deps.db);
  return fetchPromotableStoresInternal(db, trimmed, limit);
}

// ─── Query 2: Admin Wholesaler Detail ───

interface RawWholesalerDetailStore {
  id: string;
  store_name: string;
  slug: string;
  logo: string | null;
  location: string;
  phone: string | null;
  contactEmail: string | null;
  plan: StorePlanValue;
  planStatus: StorePlanStatusValue;
  isVerified: boolean;
  suspendedAt: Date | null;
  suspendedReason: string | null;
  maintenanceMode: boolean;
  isApprovedWholesaler: boolean;
  isWholesaleSource: boolean;
  wholesaleCode: string | null;
  wholesaleNote: string | null;
  wholesaleApprovedAt: Date | null;
  wholesaleApprovedBy: string | null;
  createdAt: Date;
  owner: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
  };
}

interface RawWholesalerProduct {
  id: string;
  name: string;
  slug: string;
  price: NumericPriceInput;
  wholesalePrice: NumericPriceInput | null;
  quantity: number;
  availability: boolean;
  allowResellerClone: boolean;
  adminUnlistedAt: Date | null;
  category: { name: string } | null;
  images: Array<{ url: string }>;
  _count: { clonedProducts: number };
}

interface RawWholesalerResellerLink {
  id: string;
  wholesalerStoreId: string;
  resellerStoreId: string;
  markupType: WholesaleMarkupType;
  markupValue: NumericPriceInput;
  roundTo: number;
  autoSyncStock: boolean;
  autoSyncPrice: boolean;
  status: WholesaleLinkStatusValue;
  lastSyncedAt: Date | null;
  createdAt: Date;
  resellerStore: {
    id: string;
    store_name: string;
    slug: string;
    logo: string | null;
    plan: StorePlanValue;
    planStatus: StorePlanStatusValue;
    phone: string | null;
    suspendedAt: Date | null;
    owner: {
      id: string;
      name: string;
      email: string;
      phone: string | null;
    };
  };
}

export async function executeGetAdminWholesalerDetail(
  wholesalerStoreId: string,
  deps: AdminWholesaleQueryDeps,
): Promise<AdminWholesalerDetailResult | null> {
  await deps.requireAdmin();

  const cleanStoreId = (wholesalerStoreId ?? "").trim();
  if (!cleanStoreId) return null;

  const db = resolveDb(deps.db);
  const now = deps.now ? deps.now() : new Date();
  const fetchResellerOrderMetrics =
    db.getWholesalerResellerOrderMetrics ??
    queryWholesalerResellerOrderMetricsFromPrisma;

  const [
    rawStore,
    rawProducts,
    rawLinks,
    clonedCountsByReseller,
    resellerOrderMetrics,
  ] = await Promise.all([
    db.store.findUnique({
      where: { id: cleanStoreId },
      select: {
        id: true,
        store_name: true,
        slug: true,
        logo: true,
        location: true,
        phone: true,
        contactEmail: true,
        plan: true,
        planStatus: true,
        isVerified: true,
        suspendedAt: true,
        suspendedReason: true,
        maintenanceMode: true,
        isApprovedWholesaler: true,
        isWholesaleSource: true,
        wholesaleCode: true,
        wholesaleNote: true,
        wholesaleApprovedAt: true,
        wholesaleApprovedBy: true,
        createdAt: true,
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
      },
    }),
    db.product.findMany({
      where: {
        storeId: cleanStoreId,
        sourceProductId: null,
      },
      orderBy: [{ allowResellerClone: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        name: true,
        slug: true,
        price: true,
        wholesalePrice: true,
        quantity: true,
        availability: true,
        allowResellerClone: true,
        adminUnlistedAt: true,
        category: { select: { name: true } },
        images: {
          orderBy: [{ isThumbnail: "desc" }, { order: "asc" }],
          take: 1,
          select: { url: true },
        },
        _count: {
          select: { clonedProducts: true },
        },
      },
    }),
    db.wholesaleResellerLink.findMany({
      where: { wholesalerStoreId: cleanStoreId },
      orderBy: [{ createdAt: "desc" }],
      select: {
        id: true,
        wholesalerStoreId: true,
        resellerStoreId: true,
        markupType: true,
        markupValue: true,
        roundTo: true,
        autoSyncStock: true,
        autoSyncPrice: true,
        status: true,
        lastSyncedAt: true,
        createdAt: true,
        resellerStore: {
          select: {
            id: true,
            store_name: true,
            slug: true,
            logo: true,
            plan: true,
            planStatus: true,
            phone: true,
            suspendedAt: true,
            owner: {
              select: {
                id: true,
                name: true,
                email: true,
                phone: true,
              },
            },
          },
        },
      },
    }),
    db.product.groupBy({
      by: ["storeId"],
      where: {
        sourceStoreId: cleanStoreId,
        sourceProductId: { not: null },
      },
      _count: { _all: true },
    }),
    fetchResellerOrderMetrics(cleanStoreId),
  ]);

  if (!rawStore) return null;

  const store = rawStore as unknown as RawWholesalerDetailStore;
  const approvedByAdmin = store.wholesaleApprovedBy
    ? await db.user.findUnique({
        where: { id: store.wholesaleApprovedBy },
        select: { id: true, name: true, email: true },
      })
    : null;

  const clonedCountByReseller = new Map<string, number>();
  for (const row of clonedCountsByReseller as Array<{
    storeId: string;
    _count: { _all: number };
  }>) {
    clonedCountByReseller.set(row.storeId, row._count._all);
  }

  const orderMetricsByReseller = new Map<
    string,
    { orders: number; gmv: number }
  >();
  for (const metric of resellerOrderMetrics) {
    orderMetricsByReseller.set(metric.resellerStoreId, {
      orders: metric.confirmedOrdersCount,
      gmv: roundTwo(metric.confirmedGmv),
    });
  }

  const products: AdminWholesalerProductRow[] = (
    rawProducts as unknown as RawWholesalerProduct[]
  ).map((p) => {
    const retailPrice = toNumericAmount(p.price);
    const wholesalePrice =
      p.wholesalePrice !== null && p.wholesalePrice !== undefined
        ? toNumericAmount(p.wholesalePrice)
        : null;
    const isEligible = p.allowResellerClone && p.adminUnlistedAt === null;

    return {
      id: p.id,
      title: p.name,
      slug: p.slug,
      categoryName: p.category?.name ?? null,
      thumbnailUrl: p.images?.[0]?.url ?? null,
      retailPrice,
      wholesalePrice,
      effectiveWholesalePrice: resolveWholesaleBasePrice(
        retailPrice,
        wholesalePrice,
      ),
      stock: p.quantity,
      availability: p.availability,
      allowResellerClone: p.allowResellerClone,
      adminUnlistedAt: p.adminUnlistedAt
        ? p.adminUnlistedAt.toISOString()
        : null,
      isEligible,
      clonedByResellersCount: p._count?.clonedProducts ?? 0,
    };
  });

  const eligibleProducts = products.filter((p) => p.isEligible);
  const excludedProducts = products.filter((p) => !p.isEligible);

  let activeResellersCount = 0;
  let pausedResellersCount = 0;
  let revokedResellersCount = 0;
  let totalClonedProductsCount = 0;
  let totalClonedOrdersCount = 0;
  let totalClonedOrdersGmv = 0;

  const resellers: AdminConnectedResellerRow[] = (
    rawLinks as unknown as RawWholesalerResellerLink[]
  ).map((link) => {
    if (link.status === "ACTIVE") activeResellersCount += 1;
    else if (link.status === "PAUSED") pausedResellersCount += 1;
    else if (link.status === "REVOKED") revokedResellersCount += 1;

    const clonedProductsCount =
      clonedCountByReseller.get(link.resellerStoreId) ?? 0;
    const orderMetric = orderMetricsByReseller.get(link.resellerStoreId) ?? {
      orders: 0,
      gmv: 0,
    };
    totalClonedProductsCount += clonedProductsCount;
    totalClonedOrdersCount += orderMetric.orders;
    totalClonedOrdersGmv += orderMetric.gmv;

    const resellerPhone =
      link.resellerStore.phone?.trim() ||
      link.resellerStore.owner.phone?.trim() ||
      null;

    return {
      linkId: link.id,
      resellerStoreId: link.resellerStore.id,
      resellerStoreName: link.resellerStore.store_name,
      resellerStoreSlug: link.resellerStore.slug,
      resellerStoreLogo: link.resellerStore.logo ?? null,
      planTier: link.resellerStore.plan,
      planStatus: link.resellerStore.planStatus,
      isSuspended: link.resellerStore.suspendedAt !== null,
      ownerName: link.resellerStore.owner.name,
      ownerEmail: link.resellerStore.owner.email,
      ownerPhone: resellerPhone,
      ownerWhatsappUrl: buildAdminWhatsAppUrl(
        resellerPhone,
        `Hi ${link.resellerStore.owner.name}, regarding ${link.resellerStore.store_name}'s wholesale connection with ${store.store_name} on SellExplore.`,
      ),
      clonedProductsCount,
      markupType: link.markupType,
      markupValue: toNumericAmount(link.markupValue),
      roundTo: isValidWholesaleRoundTo(link.roundTo) ? link.roundTo : 0,
      autoSyncStock: link.autoSyncStock,
      autoSyncPrice: link.autoSyncPrice,
      status: link.status,
      lastSyncedAt: link.lastSyncedAt ? link.lastSyncedAt.toISOString() : null,
      createdAt: link.createdAt.toISOString(),
      clonedOrdersCount: orderMetric.orders,
      clonedOrdersGmv: orderMetric.gmv,
    };
  });

  const encodedSlug = encodeURIComponent(store.slug);
  const clonePath = `/clone/${encodedSlug}`;
  const canonicalWholesalePath = `/wholesale/${encodedSlug}`;
  const apexUrl = getApexUrl();
  const ownerContactPhone =
    store.phone?.trim() || store.owner.phone?.trim() || null;

  return {
    wholesaler: {
      storeId: store.id,
      storeName: store.store_name,
      slug: store.slug,
      logo: store.logo ?? null,
      location: store.location,
      plan: store.plan,
      planStatus: store.planStatus,
      isVerified: store.isVerified,
      isSuspended: store.suspendedAt !== null,
      suspendedAt: store.suspendedAt ? store.suspendedAt.toISOString() : null,
      suspendedReason: store.suspendedReason ?? null,
      maintenanceMode: store.maintenanceMode,
      isApprovedWholesaler: store.isApprovedWholesaler,
      isWholesaleSource: store.isWholesaleSource,
      hasWholesaleCode: Boolean(store.wholesaleCode?.trim()),
      maskedWholesaleCode: maskWholesaleCode(store.wholesaleCode),
      wholesaleCode: store.wholesaleCode ?? null,
      wholesaleNote: store.wholesaleNote ?? null,
      wholesaleApprovedAt: store.wholesaleApprovedAt
        ? store.wholesaleApprovedAt.toISOString()
        : null,
      wholesaleApprovedBy: store.wholesaleApprovedBy ?? null,
      approvedByAdmin,
      clonePath,
      canonicalWholesalePath,
      cloneUrl: `${apexUrl}${clonePath}`,
      canonicalWholesaleUrl: `${apexUrl}${canonicalWholesalePath}`,
      contactEmail: store.contactEmail ?? null,
      storePhone: store.phone ?? null,
      owner: {
        id: store.owner.id,
        name: store.owner.name,
        email: store.owner.email,
        phone: ownerContactPhone,
        whatsappUrl: buildAdminWhatsAppUrl(
          ownerContactPhone,
          `Hi ${store.owner.name}, regarding ${store.store_name}'s wholesale catalog on SellExplore.`,
        ),
      },
      createdAt: store.createdAt.toISOString(),
    },
    counts: {
      eligibleProductsCount: eligibleProducts.length,
      excludedProductsCount: excludedProducts.length,
      totalOriginalProductsCount: products.length,
      activeResellersCount,
      pausedResellersCount,
      revokedResellersCount,
      totalResellersCount: resellers.length,
      totalClonedProductsCount,
      totalClonedOrdersCount,
      totalClonedOrdersGmv: roundTwo(totalClonedOrdersGmv),
    },
    products,
    eligibleProducts,
    excludedProducts,
    resellers,
    generatedAt: now.toISOString(),
  };
}

// ─── Shared Action Error Mapper ───

function mapMutationError(
  error: unknown,
  fallback: string,
): AdminWholesaleActionError {
  const authError = extractAdminAuthError(error);
  if (authError) {
    return {
      success: false,
      error: authError.message,
      code: authError.code,
      status: authError.status,
    };
  }
  return {
    success: false,
    error: errorMessage(error, fallback),
    code: "INTERNAL_ERROR",
    status: 500,
  };
}

// ─── Action 1: Grant or Revoke Wholesaler Status ───

export async function executeSetStoreWholesalerStatus(
  input: SetStoreWholesalerStatusInput,
  deps: AdminWholesaleMutationDeps,
): Promise<SetStoreWholesalerStatusResult> {
  try {
    const actor = await deps.requireAdmin();

    const storeId = typeof input?.storeId === "string" ? input.storeId.trim() : "";
    if (!storeId) {
      return {
        success: false,
        error: "A valid store ID is required.",
        code: "VALIDATION_ERROR",
        status: 400,
      };
    }

    if (typeof input.approved !== "boolean") {
      return {
        success: false,
        error: "A boolean 'approved' flag is required.",
        code: "VALIDATION_ERROR",
        status: 400,
      };
    }

    let nextNoteValue: string | null | undefined = undefined;
    if (input.wholesaleNote !== undefined) {
      const noteCheck = normalizeAdminWholesaleNote(input.wholesaleNote);
      if (!noteCheck.ok) {
        return {
          success: false,
          error: noteCheck.error,
          code: noteCheck.code,
          status: 400,
        };
      }
      nextNoteValue = noteCheck.value;
    }

    const db = resolveDb(deps.db);
    const now = deps.now ? deps.now() : new Date();

    const store = (await db.store.findUnique({
      where: { id: storeId },
      select: {
        id: true,
        store_name: true,
        slug: true,
        suspendedAt: true,
        isApprovedWholesaler: true,
        isWholesaleSource: true,
        wholesaleApprovedAt: true,
        wholesaleApprovedBy: true,
        wholesaleNote: true,
      },
    })) as {
      id: string;
      store_name: string;
      slug: string;
      suspendedAt: Date | null;
      isApprovedWholesaler: boolean;
      isWholesaleSource: boolean;
      wholesaleApprovedAt: Date | null;
      wholesaleApprovedBy: string | null;
      wholesaleNote: string | null;
    } | null;

    if (!store) {
      return {
        success: false,
        error: "Store not found.",
        code: "NOT_FOUND",
        status: 404,
      };
    }

    if (input.approved) {
      if (store.suspendedAt !== null) {
        return {
          success: false,
          error:
            "Suspended stores cannot be approved as wholesalers. Unsuspend the store first.",
          code: "STORE_SUSPENDED",
          status: 400,
        };
      }

      const nextIsWholesaleSource =
        typeof input.enableSourceImmediately === "boolean"
          ? input.enableSourceImmediately
          : store.isWholesaleSource;

      const updated = (await db.store.update({
        where: { id: store.id },
        data: {
          isApprovedWholesaler: true,
          wholesaleApprovedAt: now,
          wholesaleApprovedBy: actor.id,
          isWholesaleSource: nextIsWholesaleSource,
          ...(nextNoteValue !== undefined ? { wholesaleNote: nextNoteValue } : {}),
        },
        select: {
          id: true,
          isApprovedWholesaler: true,
          isWholesaleSource: true,
          wholesaleApprovedAt: true,
          wholesaleApprovedBy: true,
          wholesaleNote: true,
        },
      })) as {
        id: string;
        isApprovedWholesaler: boolean;
        isWholesaleSource: boolean;
        wholesaleApprovedAt: Date | null;
        wholesaleApprovedBy: string | null;
        wholesaleNote: string | null;
      };

      deps.cache?.invalidateStore(store.id, store.slug);
      deps.cache?.invalidateProducts(store.id);
      deps.cache?.invalidateWholesale(store.id);
      deps.cache?.invalidateAdmin();
      deps.cache?.revalidatePaths?.([
        "/admin/wholesale",
        `/admin/wholesale/${store.id}`,
        "/admin/stores",
        `/admin/stores/${store.id}`,
        "/dashboard/wholesale",
        `/wholesale/${store.slug}`,
        `/clone/${store.slug}`,
      ]);

      await deps.logAdminAction?.({
        actorId: actor.id,
        action: "WHOLESALER_APPROVED",
        targetType: "STORE",
        targetId: store.id,
        metadata: {
          storeName: store.store_name,
          slug: store.slug,
          enableSourceImmediately: Boolean(input.enableSourceImmediately),
          before: {
            isApprovedWholesaler: store.isApprovedWholesaler,
            isWholesaleSource: store.isWholesaleSource,
            wholesaleApprovedAt:
              store.wholesaleApprovedAt?.toISOString() ?? null,
            wholesaleApprovedBy: store.wholesaleApprovedBy,
            wholesaleNote: store.wholesaleNote,
          },
          after: {
            isApprovedWholesaler: updated.isApprovedWholesaler,
            isWholesaleSource: updated.isWholesaleSource,
            wholesaleApprovedAt:
              updated.wholesaleApprovedAt?.toISOString() ?? now.toISOString(),
            wholesaleApprovedBy: updated.wholesaleApprovedBy,
            wholesaleNote: updated.wholesaleNote,
          },
        },
      });

      return {
        success: true,
        storeId: store.id,
        isApprovedWholesaler: updated.isApprovedWholesaler,
        isWholesaleSource: updated.isWholesaleSource,
        wholesaleApprovedAt: updated.wholesaleApprovedAt
          ? updated.wholesaleApprovedAt.toISOString()
          : now.toISOString(),
        wholesaleApprovedBy: updated.wholesaleApprovedBy ?? actor.id,
        wholesaleNote: updated.wholesaleNote,
        pausedLinksCount: 0,
        affectedResellerStoreIds: [],
      };
    }

    // Revoking wholesaler approval: flip both flags to false and pause ACTIVE
    // outgoing reseller links inside one transaction without deleting links,
    // cloned products, or historical orders.
    const revokeOutcome = await db.$transaction(async (tx) => {
      const activeLinks = (await tx.wholesaleResellerLink.findMany({
        where: {
          wholesalerStoreId: store.id,
          status: "ACTIVE",
        },
        select: {
          id: true,
          resellerStoreId: true,
          resellerStore: {
            select: {
              slug: true,
            },
          },
        },
      })) as Array<{
        id: string;
        resellerStoreId: string;
        resellerStore?: { slug: string } | null;
      }>;

      const updatedStore = (await tx.store.update({
        where: { id: store.id },
        data: {
          isApprovedWholesaler: false,
          isWholesaleSource: false,
          ...(nextNoteValue !== undefined ? { wholesaleNote: nextNoteValue } : {}),
        },
        select: {
          id: true,
          isApprovedWholesaler: true,
          isWholesaleSource: true,
          wholesaleApprovedAt: true,
          wholesaleApprovedBy: true,
          wholesaleNote: true,
        },
      })) as {
        id: string;
        isApprovedWholesaler: boolean;
        isWholesaleSource: boolean;
        wholesaleApprovedAt: Date | null;
        wholesaleApprovedBy: string | null;
        wholesaleNote: string | null;
      };

      const paused = await tx.wholesaleResellerLink.updateMany({
        where: {
          wholesalerStoreId: store.id,
          status: "ACTIVE",
        },
        data: {
          status: "PAUSED",
        },
      });

      return {
        updatedStore,
        pausedLinksCount: paused.count,
        affectedResellers: activeLinks.map((link) => ({
          storeId: link.resellerStoreId,
          slug: link.resellerStore?.slug ?? "",
        })),
      };
    });

    deps.cache?.invalidateStore(store.id, store.slug);
    deps.cache?.invalidateProducts(store.id);
    deps.cache?.invalidateWholesale(store.id);

    const seenResellers = new Set<string>();
    const affectedResellerStoreIds: string[] = [];
    for (const reseller of revokeOutcome.affectedResellers) {
      if (seenResellers.has(reseller.storeId)) continue;
      seenResellers.add(reseller.storeId);
      affectedResellerStoreIds.push(reseller.storeId);
      if (reseller.slug) {
        deps.cache?.invalidateStore(reseller.storeId, reseller.slug);
      }
      deps.cache?.invalidateProducts(reseller.storeId);
      deps.cache?.invalidateWholesale(reseller.storeId);
    }

    deps.cache?.invalidateAdmin();
    deps.cache?.revalidatePaths?.([
      "/admin/wholesale",
      `/admin/wholesale/${store.id}`,
      "/admin/stores",
      `/admin/stores/${store.id}`,
      "/dashboard/wholesale",
      "/dashboard/product",
      `/wholesale/${store.slug}`,
      `/clone/${store.slug}`,
    ]);

    await deps.logAdminAction?.({
      actorId: actor.id,
      action: "WHOLESALER_REVOKED",
      targetType: "STORE",
      targetId: store.id,
      metadata: {
        storeName: store.store_name,
        slug: store.slug,
        pausedLinksCount: revokeOutcome.pausedLinksCount,
        affectedResellerStoreIds,
        before: {
          isApprovedWholesaler: store.isApprovedWholesaler,
          isWholesaleSource: store.isWholesaleSource,
          wholesaleNote: store.wholesaleNote,
        },
        after: {
          isApprovedWholesaler: revokeOutcome.updatedStore.isApprovedWholesaler,
          isWholesaleSource: revokeOutcome.updatedStore.isWholesaleSource,
          wholesaleNote: revokeOutcome.updatedStore.wholesaleNote,
        },
      },
    });

    return {
      success: true,
      storeId: store.id,
      isApprovedWholesaler: revokeOutcome.updatedStore.isApprovedWholesaler,
      isWholesaleSource: revokeOutcome.updatedStore.isWholesaleSource,
      wholesaleApprovedAt: revokeOutcome.updatedStore.wholesaleApprovedAt
        ? revokeOutcome.updatedStore.wholesaleApprovedAt.toISOString()
        : null,
      wholesaleApprovedBy: revokeOutcome.updatedStore.wholesaleApprovedBy,
      wholesaleNote: revokeOutcome.updatedStore.wholesaleNote,
      pausedLinksCount: revokeOutcome.pausedLinksCount,
      affectedResellerStoreIds,
    };
  } catch (error) {
    return mapMutationError(error, "Could not update store wholesaler status.");
  }
}

// ─── Action 2: Admin Update Wholesaler Settings ───

export async function executeAdminUpdateWholesalerSettings(
  input: AdminUpdateWholesalerSettingsInput,
  deps: AdminWholesaleMutationDeps,
): Promise<AdminUpdateWholesalerSettingsResult> {
  try {
    const actor = await deps.requireAdmin();

    const storeId = typeof input?.storeId === "string" ? input.storeId.trim() : "";
    if (!storeId) {
      return {
        success: false,
        error: "A valid store ID is required.",
        code: "VALIDATION_ERROR",
        status: 400,
      };
    }

    const db = resolveDb(deps.db);
    const store = (await db.store.findUnique({
      where: { id: storeId },
      select: {
        id: true,
        store_name: true,
        slug: true,
        suspendedAt: true,
        isApprovedWholesaler: true,
        isWholesaleSource: true,
        wholesaleCode: true,
        wholesaleNote: true,
      },
    })) as {
      id: string;
      store_name: string;
      slug: string;
      suspendedAt: Date | null;
      isApprovedWholesaler: boolean;
      isWholesaleSource: boolean;
      wholesaleCode: string | null;
      wholesaleNote: string | null;
    } | null;

    if (!store) {
      return {
        success: false,
        error: "Store not found.",
        code: "NOT_FOUND",
        status: 404,
      };
    }

    if (input.isWholesaleSource === true) {
      if (!store.isApprovedWholesaler) {
        return {
          success: false,
          error:
            "Approve this store as a wholesaler before enabling its wholesale catalog.",
          code: "WHOLESALER_NOT_APPROVED",
          status: 400,
        };
      }
      if (store.suspendedAt !== null) {
        return {
          success: false,
          error:
            "Suspended stores cannot be enabled as active wholesale sources.",
          code: "STORE_SUSPENDED",
          status: 400,
        };
      }
    }

    let nextWholesaleCode = store.wholesaleCode;
    if (input.wholesaleCode !== undefined) {
      const codeCheck = normalizeAdminWholesaleCode(input.wholesaleCode);
      if (!codeCheck.ok) {
        return {
          success: false,
          error: codeCheck.error,
          code: codeCheck.code,
          status: 400,
        };
      }
      nextWholesaleCode = codeCheck.value;
    }

    let nextWholesaleNote = store.wholesaleNote;
    if (input.wholesaleNote !== undefined) {
      const noteCheck = normalizeAdminWholesaleNote(input.wholesaleNote);
      if (!noteCheck.ok) {
        return {
          success: false,
          error: noteCheck.error,
          code: noteCheck.code,
          status: 400,
        };
      }
      nextWholesaleNote = noteCheck.value;
    }

    const nextIsWholesaleSource =
      typeof input.isWholesaleSource === "boolean"
        ? input.isWholesaleSource
        : store.isWholesaleSource;

    const updated = (await db.store.update({
      where: { id: store.id },
      data: {
        isWholesaleSource: nextIsWholesaleSource,
        wholesaleCode: nextWholesaleCode,
        wholesaleNote: nextWholesaleNote,
      },
      select: {
        isWholesaleSource: true,
        wholesaleCode: true,
        wholesaleNote: true,
      },
    })) as {
      isWholesaleSource: boolean;
      wholesaleCode: string | null;
      wholesaleNote: string | null;
    };

    deps.cache?.invalidateStore(store.id, store.slug);
    deps.cache?.invalidateProducts(store.id);
    deps.cache?.invalidateWholesale(store.id);
    deps.cache?.invalidateAdmin();
    deps.cache?.revalidatePaths?.([
      "/admin/wholesale",
      `/admin/wholesale/${store.id}`,
      "/dashboard/wholesale",
      `/wholesale/${store.slug}`,
      `/clone/${store.slug}`,
    ]);

    await deps.logAdminAction?.({
      actorId: actor.id,
      action: "WHOLESALER_SETTINGS_UPDATED",
      targetType: "STORE",
      targetId: store.id,
      metadata: {
        storeName: store.store_name,
        slug: store.slug,
        before: {
          isWholesaleSource: store.isWholesaleSource,
          hasWholesaleCode: Boolean(store.wholesaleCode),
          wholesaleNote: store.wholesaleNote,
        },
        after: {
          isWholesaleSource: updated.isWholesaleSource,
          hasWholesaleCode: Boolean(updated.wholesaleCode),
          wholesaleCodeChanged: store.wholesaleCode !== updated.wholesaleCode,
          wholesaleNote: updated.wholesaleNote,
        },
      },
    });

    return {
      success: true,
      storeId: store.id,
      isWholesaleSource: updated.isWholesaleSource,
      wholesaleCode: updated.wholesaleCode,
      maskedWholesaleCode: maskWholesaleCode(updated.wholesaleCode),
      wholesaleNote: updated.wholesaleNote,
    };
  } catch (error) {
    return mapMutationError(error, "Could not update wholesaler settings.");
  }
}

// ─── Action 3: Admin Update Reseller Link Status ───

export async function executeAdminUpdateResellerLinkStatus(
  input: AdminUpdateResellerLinkStatusInput,
  deps: AdminWholesaleMutationDeps,
): Promise<AdminUpdateResellerLinkStatusResult> {
  try {
    const actor = await deps.requireAdmin();

    const linkId = typeof input?.linkId === "string" ? input.linkId.trim() : "";
    if (!linkId) {
      return {
        success: false,
        error: "A valid link ID is required.",
        code: "VALIDATION_ERROR",
        status: 400,
      };
    }

    if (!isValidWholesaleLinkStatus(input.status)) {
      return {
        success: false,
        error: "Reseller link status must be ACTIVE, PAUSED, or REVOKED.",
        code: "INVALID_STATUS",
        status: 400,
      };
    }

    const db = resolveDb(deps.db);
    const link = (await db.wholesaleResellerLink.findUnique({
      where: { id: linkId },
      select: {
        id: true,
        wholesalerStoreId: true,
        resellerStoreId: true,
        status: true,
        wholesalerStore: {
          select: {
            id: true,
            store_name: true,
            slug: true,
            isApprovedWholesaler: true,
            suspendedAt: true,
          },
        },
        resellerStore: {
          select: {
            id: true,
            store_name: true,
            slug: true,
            suspendedAt: true,
          },
        },
      },
    })) as {
      id: string;
      wholesalerStoreId: string;
      resellerStoreId: string;
      status: WholesaleLinkStatusValue;
      wholesalerStore: {
        id: string;
        store_name: string;
        slug: string;
        isApprovedWholesaler: boolean;
        suspendedAt: Date | null;
      };
      resellerStore: {
        id: string;
        store_name: string;
        slug: string;
        suspendedAt: Date | null;
      };
    } | null;

    if (!link) {
      return {
        success: false,
        error: "Reseller link not found.",
        code: "LINK_NOT_FOUND",
        status: 404,
      };
    }

    if (input.status === "ACTIVE") {
      if (!link.wholesalerStore.isApprovedWholesaler) {
        return {
          success: false,
          error:
            "Cannot reactivate a reseller link while the wholesaler store is not approved.",
          code: "WHOLESALER_NOT_APPROVED",
          status: 400,
        };
      }
      if (link.wholesalerStore.suspendedAt !== null) {
        return {
          success: false,
          error:
            "Cannot reactivate a reseller link while the wholesaler store is suspended.",
          code: "STORE_SUSPENDED",
          status: 400,
        };
      }
    }

    const updated = (await db.wholesaleResellerLink.update({
      where: { id: link.id },
      data: { status: input.status },
      select: {
        id: true,
        status: true,
      },
    })) as { id: string; status: WholesaleLinkStatusValue };

    // Invalidate BOTH wholesaler and reseller stores + wholesale + admin tags.
    deps.cache?.invalidateStore(
      link.wholesalerStore.id,
      link.wholesalerStore.slug,
    );
    deps.cache?.invalidateProducts(link.wholesalerStore.id);
    deps.cache?.invalidateWholesale(link.wholesalerStore.id);

    deps.cache?.invalidateStore(link.resellerStore.id, link.resellerStore.slug);
    deps.cache?.invalidateProducts(link.resellerStore.id);
    deps.cache?.invalidateWholesale(link.resellerStore.id);

    deps.cache?.invalidateAdmin();
    deps.cache?.revalidatePaths?.([
      "/admin/wholesale",
      `/admin/wholesale/${link.wholesalerStore.id}`,
      "/dashboard/wholesale",
      "/dashboard/product",
    ]);

    await deps.logAdminAction?.({
      actorId: actor.id,
      action: "WHOLESALE_RESELLER_LINK_STATUS_UPDATED",
      targetType: "WHOLESALE_LINK",
      targetId: link.id,
      metadata: {
        wholesalerStoreId: link.wholesalerStoreId,
        wholesalerStoreName: link.wholesalerStore.store_name,
        resellerStoreId: link.resellerStoreId,
        resellerStoreName: link.resellerStore.store_name,
        previousStatus: link.status,
        nextStatus: updated.status,
      },
    });

    return {
      success: true,
      linkId: updated.id,
      wholesalerStoreId: link.wholesalerStoreId,
      resellerStoreId: link.resellerStoreId,
      previousStatus: link.status,
      status: updated.status,
    };
  } catch (error) {
    return mapMutationError(error, "Could not update reseller link status.");
  }
}

// ─── Action 4: Admin Force Sync Wholesaler Catalog ───

export async function executeAdminForceSyncWholesaler(
  wholesalerStoreId: string,
  deps: AdminWholesaleMutationDeps,
): Promise<AdminForceSyncWholesalerResult> {
  try {
    const actor = await deps.requireAdmin();

    const cleanStoreId =
      typeof wholesalerStoreId === "string" ? wholesalerStoreId.trim() : "";
    if (!cleanStoreId) {
      return {
        success: false,
        error: "A valid wholesaler store ID is required.",
        code: "VALIDATION_ERROR",
        status: 400,
      };
    }

    const db = resolveDb(deps.db);
    const store = (await db.store.findUnique({
      where: { id: cleanStoreId },
      select: {
        id: true,
        store_name: true,
        slug: true,
        isApprovedWholesaler: true,
        isWholesaleSource: true,
        suspendedAt: true,
      },
    })) as {
      id: string;
      store_name: string;
      slug: string;
      isApprovedWholesaler: boolean;
      isWholesaleSource: boolean;
      suspendedAt: Date | null;
    } | null;

    if (!store) {
      return {
        success: false,
        error: "Wholesaler store not found.",
        code: "NOT_FOUND",
        status: 404,
      };
    }

    if (!store.isApprovedWholesaler) {
      return {
        success: false,
        error: "Store is not an approved wholesaler.",
        code: "WHOLESALER_NOT_APPROVED",
        status: 400,
      };
    }

    const runSync =
      deps.syncAllSourceProductsForWholesaler ??
      syncAllSourceProductsForWholesaler;

    const summary = await runSync(store.id, {
      includePriceSync: true,
      batchSize: SYNC_BATCH_SIZE,
      invalidationSource: "action",
    });

    const syncedAt = (deps.now ? deps.now() : new Date()).toISOString();

    deps.cache?.invalidateStore(store.id, store.slug);
    deps.cache?.invalidateProducts(store.id);
    deps.cache?.invalidateWholesale(store.id);
    deps.cache?.invalidateAdmin();
    deps.cache?.revalidatePaths?.([
      "/admin/wholesale",
      `/admin/wholesale/${store.id}`,
      "/dashboard/wholesale",
      "/dashboard/product",
    ]);

    await deps.logAdminAction?.({
      actorId: actor.id,
      action: "WHOLESALER_CATALOG_FORCE_SYNCED",
      targetType: "STORE",
      targetId: store.id,
      metadata: {
        storeName: store.store_name,
        slug: store.slug,
        syncedCount: summary.totalSyncedCount,
        sourceProductCount: summary.sourceProductCount,
        syncedAt,
      },
    });

    return {
      success: true,
      wholesalerStoreId: store.id,
      syncedCount: summary.totalSyncedCount,
      sourceProductCount: summary.sourceProductCount,
      syncedAt,
    };
  } catch (error) {
    return mapMutationError(error, "Could not sync wholesaler catalog.");
  }
}
