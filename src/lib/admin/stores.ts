import { Prisma, StorePlan } from "@prisma/client";
import {
  adminPayoutSubaccountSelect,
  derivePayoutStatus,
} from "@/src/lib/admin/payout-status";
import { prisma } from "@/src/lib/prisma";
import type { AdminAuditLogDTO } from "@/src/lib/admin/audit";
import type { UserRole } from "@/src/lib/auth/roles";

export const ADMIN_STORE_STATUSES = [
  "all",
  "live",
  "maintenance",
  "suspended",
] as const;
export type AdminStoreStatusFilter = (typeof ADMIN_STORE_STATUSES)[number];

export const ADMIN_STORE_PLANS = ["all", "free", "grow", "pro"] as const;
export type AdminStorePlanFilter = (typeof ADMIN_STORE_PLANS)[number];

export const ADMIN_STORE_VERIFIED_FILTERS = [
  "all",
  "verified",
  "unverified",
] as const;
export type AdminStoreVerifiedFilter =
  (typeof ADMIN_STORE_VERIFIED_FILTERS)[number];

export type ComputedStoreStatus = "live" | "maintenance" | "suspended";

export type AdminStorePlanLabel = "Free" | "Grow" | "Pro";

function mapStorePlanLabel(plan: StorePlan): AdminStorePlanLabel {
  switch (plan) {
    case "GROW":
      return "Grow";
    case "PRO":
      return "Pro";
    default:
      return "Free";
  }
}

export interface AdminStoreListItem {
  id: string;
  storeName: string;
  slug: string;
  plan: AdminStorePlanLabel;
  status: ComputedStoreStatus;
  maintenanceMode: boolean;
  isVerified: boolean;
  verifiedAt: string | null;
  suspendedAt: string | null;
  suspendedReason: string | null;
  adminFeatured: boolean;
  isApprovedWholesaler: boolean;
  isWholesaleSource: boolean;
  productsCount: number;
  ordersCount: number;
  payoutAccountCode: string | null;
  payoutStatus: string;
  payoutActive: boolean;
  payoutVerified: boolean;
  owner: {
    id: string;
    name: string;
    email: string;
  };
  createdAt: string;
}

export interface QueryAdminStoresParams {
  page?: number;
  pageSize?: number;
  q?: string;
  status?: string;
  plan?: string;
  verified?: string;
}

export interface QueryAdminStoresResult {
  items: AdminStoreListItem[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

export interface AdminStoreDetailDTO extends AdminStoreListItem {
  description: string | null;
  location: string;
  contactEmail: string | null;
  phone: string | null;
  niche: {
    id: string;
    name: string;
  };
  suspendedBy: {
    id: string;
    name: string;
    email: string;
  } | null;
  customersCount: number;
  categoriesCount: number;
  updatedAt: string;
  auditLogs: AdminAuditLogDTO[];
}

export function parseStoreStatusFilter(
  raw?: string | null,
): AdminStoreStatusFilter {
  const val = raw?.trim().toLowerCase();
  if (
    val === "live" ||
    val === "maintenance" ||
    val === "suspended" ||
    val === "all"
  ) {
    return val;
  }
  return "all";
}

export function parseStorePlanFilter(raw?: string | null): AdminStorePlanFilter {
  const val = raw?.trim().toLowerCase();
  if (val === "free" || val === "grow" || val === "pro" || val === "all") {
    return val;
  }
  return "all";
}

export function parseStoreVerifiedFilter(
  raw?: string | null,
): AdminStoreVerifiedFilter {
  const val = raw?.trim().toLowerCase();
  if (val === "verified" || val === "unverified" || val === "all") {
    return val;
  }
  return "all";
}

export function computeStoreStatus(store: {
  suspendedAt: Date | null;
  maintenanceMode: boolean;
}): ComputedStoreStatus {
  if (store.suspendedAt) return "suspended";
  if (store.maintenanceMode) return "maintenance";
  return "live";
}

export async function queryAdminStores(
  params: QueryAdminStoresParams = {},
): Promise<QueryAdminStoresResult> {
  const page = Math.max(1, Math.floor(params.page ?? 1));
  const pageSize = Math.min(100, Math.max(1, Math.floor(params.pageSize ?? 20)));

  const status = parseStoreStatusFilter(params.status);
  const plan = parseStorePlanFilter(params.plan);
  const verified = parseStoreVerifiedFilter(params.verified);
  const q = params.q?.trim() ?? "";

  const where: Prisma.StoreWhereInput = {};

  if (plan === "free") {
    where.plan = StorePlan.FREE;
  } else if (plan === "grow") {
    where.plan = StorePlan.GROW;
  } else if (plan === "pro") {
    where.plan = StorePlan.PRO;
  }

  if (q) {
    where.OR = [
      { store_name: { contains: q, mode: "insensitive" } },
      { slug: { contains: q, mode: "insensitive" } },
      { owner: { name: { contains: q, mode: "insensitive" } } },
      { owner: { email: { contains: q, mode: "insensitive" } } },
    ];
  }

  if (status === "suspended") {
    where.suspendedAt = { not: null };
  } else if (status === "maintenance") {
    where.suspendedAt = null;
    where.maintenanceMode = true;
  } else if (status === "live") {
    where.suspendedAt = null;
    where.maintenanceMode = false;
  }

  if (verified === "verified") {
    where.isVerified = true;
  } else if (verified === "unverified") {
    where.isVerified = false;
  }

  const [total, rows] = await Promise.all([
    prisma.store.count({ where }),
    prisma.store.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        store_name: true,
        slug: true,
        plan: true,
        maintenanceMode: true,
        isVerified: true,
        verifiedAt: true,
        suspendedAt: true,
        suspendedReason: true,
        adminFeatured: true,
        isApprovedWholesaler: true,
        isWholesaleSource: true,
        paystackSubaccount: adminPayoutSubaccountSelect,
        createdAt: true,
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        _count: {
          select: {
            products: true,
            orders: true,
          },
        },
      },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return {
    items: rows.map((row) => ({
      id: row.id,
      storeName: row.store_name,
      slug: row.slug,
      plan: mapStorePlanLabel(row.plan),
      status: computeStoreStatus({
        suspendedAt: row.suspendedAt,
        maintenanceMode: row.maintenanceMode,
      }),
      maintenanceMode: row.maintenanceMode,
      isVerified: row.isVerified,
      verifiedAt: row.verifiedAt ? row.verifiedAt.toISOString() : null,
      suspendedAt: row.suspendedAt ? row.suspendedAt.toISOString() : null,
      suspendedReason: row.suspendedReason,
      adminFeatured: row.adminFeatured,
      isApprovedWholesaler: row.isApprovedWholesaler,
      isWholesaleSource: row.isWholesaleSource,
      productsCount: row._count.products,
      ordersCount: row._count.orders,
      payoutAccountCode: row.paystackSubaccount?.subaccountCode ?? null,
      payoutStatus: derivePayoutStatus(row.paystackSubaccount),
      payoutActive: row.paystackSubaccount?.isActive ?? false,
      payoutVerified: row.paystackSubaccount?.isVerified ?? false,
      owner: row.owner,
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

function normalizeMetadataObject(
  value: Prisma.JsonValue,
): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

export async function getAdminStoreDetail(
  storeId: string,
): Promise<AdminStoreDetailDTO | null> {
  if (!storeId || !storeId.trim()) return null;

  const [store, auditRows] = await Promise.all([
    prisma.store.findUnique({
      where: { id: storeId },
      select: {
        id: true,
        store_name: true,
        slug: true,
        plan: true,
        description: true,
        location: true,
        contactEmail: true,
        phone: true,
        maintenanceMode: true,
        isVerified: true,
        verifiedAt: true,
        suspendedAt: true,
        suspendedReason: true,
        adminFeatured: true,
        isApprovedWholesaler: true,
        isWholesaleSource: true,
        paystackSubaccount: adminPayoutSubaccountSelect,
        createdAt: true,
        updatedAt: true,
        niche: {
          select: { id: true, name: true },
        },
        owner: {
          select: { id: true, name: true, email: true },
        },
        suspendedBy: {
          select: { id: true, name: true, email: true },
        },
        _count: {
          select: {
            products: true,
            orders: true,
            customers: true,
            categories: true,
          },
        },
      },
    }),
    prisma.adminAuditLog.findMany({
      where: {
        targetType: "STORE",
        targetId: storeId,
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 20,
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

  if (!store) return null;

  return {
    id: store.id,
    storeName: store.store_name,
    slug: store.slug,
    plan: mapStorePlanLabel(store.plan),
    status: computeStoreStatus({
      suspendedAt: store.suspendedAt,
      maintenanceMode: store.maintenanceMode,
    }),
    description: store.description,
    location: store.location,
    contactEmail: store.contactEmail,
    phone: store.phone,
    maintenanceMode: store.maintenanceMode,
    isVerified: store.isVerified,
    verifiedAt: store.verifiedAt ? store.verifiedAt.toISOString() : null,
    suspendedAt: store.suspendedAt ? store.suspendedAt.toISOString() : null,
    suspendedReason: store.suspendedReason,
    suspendedBy: store.suspendedBy,
    adminFeatured: store.adminFeatured,
    isApprovedWholesaler: store.isApprovedWholesaler,
    isWholesaleSource: store.isWholesaleSource,
    productsCount: store._count.products,
    ordersCount: store._count.orders,
    customersCount: store._count.customers,
    categoriesCount: store._count.categories,
    payoutAccountCode: store.paystackSubaccount?.subaccountCode ?? null,
    payoutStatus: derivePayoutStatus(store.paystackSubaccount),
    payoutActive: store.paystackSubaccount?.isActive ?? false,
    payoutVerified: store.paystackSubaccount?.isVerified ?? false,
    niche: store.niche,
    owner: store.owner,
    createdAt: store.createdAt.toISOString(),
    updatedAt: store.updatedAt.toISOString(),
    auditLogs: auditRows.map((row) => ({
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
  };
}
