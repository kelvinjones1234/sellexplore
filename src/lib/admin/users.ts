import { Prisma, Role, StorePlan } from "@prisma/client";
import {
  adminPayoutSubaccountSelect,
  derivePayoutStatus,
} from "@/src/lib/admin/payout-status";
import { prisma } from "@/src/lib/prisma";
import type { AdminAuditLogDTO } from "@/src/lib/admin/audit";
import {
  computeStoreStatus,
  type AdminStorePlanLabel,
  type ComputedStoreStatus,
} from "@/src/lib/admin/stores";
import type { UserRole } from "@/src/lib/auth/roles";

export const ADMIN_USER_ROLE_FILTERS = [
  "all",
  "seller",
  "user",
  "moderator",
  "super_admin",
  "admins",
] as const;
export type AdminUserRoleFilter = (typeof ADMIN_USER_ROLE_FILTERS)[number];

export const ADMIN_USER_STORE_FILTERS = [
  "all",
  "with_store",
  "no_store",
] as const;
export type AdminUserStoreFilter = (typeof ADMIN_USER_STORE_FILTERS)[number];

export interface AdminUserStoreSummary {
  id: string;
  storeName: string;
  slug: string;
  plan: AdminStorePlanLabel;
  status: ComputedStoreStatus;
  isVerified: boolean;
  productsCount: number;
  ordersCount: number;
}

export interface AdminUserListItem {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  createdAt: string;
  updatedAt: string;
  store: AdminUserStoreSummary | null;
}

export interface AdminUsersSummary {
  total: number;
  sellers: number;
  standardUsers: number;
  moderators: number;
  superAdmins: number;
  withStore: number;
}

export interface QueryAdminUsersParams {
  page?: number;
  pageSize?: number;
  q?: string;
  role?: string;
  hasStore?: string;
}

export interface QueryAdminUsersResult {
  items: AdminUserListItem[];
  summary: AdminUsersSummary;
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

export interface AdminUserDetailStore extends AdminUserStoreSummary {
  location: string;
  nicheName: string;
  payoutAccountCode: string | null;
  payoutStatus: string;
  customersCount: number;
  createdAt: string;
}

export interface AdminUserDetailDTO extends Omit<AdminUserListItem, "store"> {
  bio: string | null;
  store: AdminUserDetailStore | null;
  adminActionsCount: number;
  targetAuditLogs: AdminAuditLogDTO[];
  actorAuditLogs: AdminAuditLogDTO[];
}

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

function normalizeMetadataObject(
  value: Prisma.JsonValue,
): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

const AUDIT_LOG_SELECT = {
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
} satisfies Prisma.AdminAuditLogSelect;

function mapAuditRows(
  rows: Array<Prisma.AdminAuditLogGetPayload<{ select: typeof AUDIT_LOG_SELECT }>>,
): AdminAuditLogDTO[] {
  return rows.map((row) => ({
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
  }));
}

export function parseUserRoleFilter(raw?: string | null): AdminUserRoleFilter {
  const val = raw?.trim().toLowerCase();
  if (
    val === "seller" ||
    val === "user" ||
    val === "moderator" ||
    val === "super_admin" ||
    val === "admins" ||
    val === "all"
  ) {
    return val;
  }
  return "all";
}

export function parseUserStoreFilter(
  raw?: string | null,
): AdminUserStoreFilter {
  const val = raw?.trim().toLowerCase();
  if (val === "with_store" || val === "no_store" || val === "all") {
    return val;
  }
  return "all";
}

/**
 * Queries platform users with optional search, role, and storefront filters.
 * Never selects or returns password hashes.
 */
export async function queryAdminUsers(
  params: QueryAdminUsersParams = {},
): Promise<QueryAdminUsersResult> {
  const page = Math.max(1, Math.floor(params.page ?? 1));
  const pageSize = Math.min(100, Math.max(1, Math.floor(params.pageSize ?? 20)));

  const roleFilter = parseUserRoleFilter(params.role);
  const storeFilter = parseUserStoreFilter(params.hasStore);
  const q = params.q?.trim() ?? "";

  const where: Prisma.UserWhereInput = {};

  if (roleFilter === "seller") {
    where.role = Role.SELLER;
  } else if (roleFilter === "user") {
    where.role = Role.USER;
  } else if (roleFilter === "moderator") {
    where.role = Role.MODERATOR;
  } else if (roleFilter === "super_admin") {
    where.role = Role.SUPER_ADMIN;
  } else if (roleFilter === "admins") {
    where.role = { in: [Role.MODERATOR, Role.SUPER_ADMIN] };
  }

  if (storeFilter === "with_store") {
    where.store = { isNot: null };
  } else if (storeFilter === "no_store") {
    where.store = { is: null };
  }

  if (q) {
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { email: { contains: q, mode: "insensitive" } },
      { firstName: { contains: q, mode: "insensitive" } },
      { lastName: { contains: q, mode: "insensitive" } },
      { phone: { contains: q, mode: "insensitive" } },
      { store: { is: { store_name: { contains: q, mode: "insensitive" } } } },
      { store: { is: { slug: { contains: q, mode: "insensitive" } } } },
    ];
  }

  const [total, rows, roleGroups, withStoreCount] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        firstName: true,
        lastName: true,
        phone: true,
        createdAt: true,
        updatedAt: true,
        store: {
          select: {
            id: true,
            store_name: true,
            slug: true,
            plan: true,
            maintenanceMode: true,
            suspendedAt: true,
            isVerified: true,
            _count: {
              select: {
                products: true,
                orders: true,
              },
            },
          },
        },
      },
    }),
    prisma.user.groupBy({
      by: ["role"],
      _count: { _all: true },
    }),
    prisma.user.count({
      where: { store: { isNot: null } },
    }),
  ]);

  const summary: AdminUsersSummary = {
    total: 0,
    sellers: 0,
    standardUsers: 0,
    moderators: 0,
    superAdmins: 0,
    withStore: withStoreCount,
  };

  for (const group of roleGroups) {
    const count = group._count._all;
    summary.total += count;
    if (group.role === Role.SELLER) {
      summary.sellers = count;
    } else if (group.role === Role.USER) {
      summary.standardUsers = count;
    } else if (group.role === Role.MODERATOR) {
      summary.moderators = count;
    } else if (group.role === Role.SUPER_ADMIN) {
      summary.superAdmins = count;
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return {
    items: rows.map((row) => ({
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role as UserRole,
      firstName: row.firstName,
      lastName: row.lastName,
      phone: row.phone,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      store: row.store
        ? {
            id: row.store.id,
            storeName: row.store.store_name,
            slug: row.store.slug,
            plan: mapStorePlanLabel(row.store.plan),
            status: computeStoreStatus({
              suspendedAt: row.store.suspendedAt,
              maintenanceMode: row.store.maintenanceMode,
            }),
            isVerified: row.store.isVerified,
            productsCount: row.store._count.products,
            ordersCount: row.store._count.orders,
          }
        : null,
    })),
    summary,
    pagination: {
      page,
      pageSize,
      total,
      totalPages,
    },
  };
}

/**
 * Fetches full admin profile details for a single user, including their
 * linked store (if any) and relevant user/actor audit trails.
 */
export async function getAdminUserDetail(
  userId: string,
): Promise<AdminUserDetailDTO | null> {
  if (!userId || !userId.trim()) return null;

  const [user, targetAuditRows, actorAuditRows] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        firstName: true,
        lastName: true,
        phone: true,
        bio: true,
        createdAt: true,
        updatedAt: true,
        store: {
          select: {
            id: true,
            store_name: true,
            slug: true,
            plan: true,
            location: true,
            maintenanceMode: true,
            suspendedAt: true,
            isVerified: true,
            paystackSubaccount: adminPayoutSubaccountSelect,
            createdAt: true,
            niche: {
              select: { name: true },
            },
            _count: {
              select: {
                products: true,
                orders: true,
                customers: true,
              },
            },
          },
        },
        _count: {
          select: {
            adminAuditLogs: true,
          },
        },
      },
    }),
    prisma.adminAuditLog.findMany({
      where: {
        targetType: "USER",
        targetId: userId,
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 20,
      select: AUDIT_LOG_SELECT,
    }),
    prisma.adminAuditLog.findMany({
      where: {
        actorId: userId,
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 10,
      select: AUDIT_LOG_SELECT,
    }),
  ]);

  if (!user) return null;

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role as UserRole,
    firstName: user.firstName,
    lastName: user.lastName,
    phone: user.phone,
    bio: user.bio,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
    store: user.store
      ? {
          id: user.store.id,
          storeName: user.store.store_name,
          slug: user.store.slug,
          plan: mapStorePlanLabel(user.store.plan),
          status: computeStoreStatus({
            suspendedAt: user.store.suspendedAt,
            maintenanceMode: user.store.maintenanceMode,
          }),
          isVerified: user.store.isVerified,
          productsCount: user.store._count.products,
          ordersCount: user.store._count.orders,
          customersCount: user.store._count.customers,
          location: user.store.location,
          nicheName: user.store.niche.name,
          payoutAccountCode:
            user.store.paystackSubaccount?.subaccountCode ?? null,
          payoutStatus: derivePayoutStatus(user.store.paystackSubaccount),
          createdAt: user.store.createdAt.toISOString(),
        }
      : null,
    adminActionsCount: user._count.adminAuditLogs,
    targetAuditLogs: mapAuditRows(targetAuditRows),
    actorAuditLogs: mapAuditRows(actorAuditRows),
  };
}
