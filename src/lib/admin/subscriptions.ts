import { Prisma, StorePlan, StorePlanStatus } from "@prisma/client";
import { prisma } from "@/src/lib/prisma";
import {
  EXPIRING_SOON_DAYS,
  computeSubscriptionStatus,
  parseSubscriptionPlanFilter,
  parseSubscriptionStatusFilter,
  type QueryAdminSubscriptionsResult,
} from "@/src/lib/admin/subscriptions-shared";

export interface QueryAdminSubscriptionsParams {
  page?: number;
  pageSize?: number;
  q?: string;
  plan?: string;
  status?: string;
}

export async function queryAdminSubscriptions(
  params: QueryAdminSubscriptionsParams = {},
): Promise<QueryAdminSubscriptionsResult> {
  const page = Math.max(1, Math.floor(params.page ?? 1));
  const pageSize = Math.min(50, Math.max(5, Math.floor(params.pageSize ?? 20)));
  const planFilter = parseSubscriptionPlanFilter(params.plan);
  const statusFilter = parseSubscriptionStatusFilter(params.status);
  const q = params.q?.trim() ?? "";

  const now = new Date();
  const soonCutoff = new Date(
    now.getTime() + EXPIRING_SOON_DAYS * 24 * 60 * 60 * 1000,
  );

  const andClauses: Prisma.StoreWhereInput[] = [];

  if (q) {
    andClauses.push({
      OR: [
        { store_name: { contains: q, mode: "insensitive" } },
        { slug: { contains: q, mode: "insensitive" } },
        { owner: { name: { contains: q, mode: "insensitive" } } },
        { owner: { email: { contains: q, mode: "insensitive" } } },
      ],
    });
  }

  if (planFilter === "free") andClauses.push({ plan: StorePlan.FREE });
  else if (planFilter === "grow") andClauses.push({ plan: StorePlan.GROW });
  else if (planFilter === "pro") andClauses.push({ plan: StorePlan.PRO });

  if (statusFilter === "manual_override") {
    andClauses.push({ planStatus: StorePlanStatus.MANUAL_OVERRIDE });
  } else if (statusFilter === "expiring_soon") {
    andClauses.push({
      plan: { not: StorePlan.FREE },
      planExpiresAt: { gt: now, lte: soonCutoff },
      planStatus: {
        in: [StorePlanStatus.ACTIVE, StorePlanStatus.MANUAL_OVERRIDE],
      },
    });
  } else if (statusFilter === "expired") {
    andClauses.push({
      OR: [
        {
          plan: { not: StorePlan.FREE },
          planExpiresAt: { lte: now },
        },
        { planStatus: StorePlanStatus.CANCELED },
        { planStatus: StorePlanStatus.PAST_DUE },
      ],
    });
  } else if (statusFilter === "active") {
    andClauses.push({
      planStatus: {
        in: [StorePlanStatus.ACTIVE, StorePlanStatus.MANUAL_OVERRIDE],
      },
      OR: [
        { plan: StorePlan.FREE },
        { planExpiresAt: null },
        { planExpiresAt: { gt: now } },
      ],
    });
  }

  const where: Prisma.StoreWhereInput =
    andClauses.length > 0 ? { AND: andClauses } : {};

  const [total, rows, planGroups, expiringSoonCount, manualOverrideCount] =
    await Promise.all([
      prisma.store.count({ where }),
      prisma.store.findMany({
        where,
        orderBy: [
          { planUpdatedAt: { sort: "desc", nulls: "last" } },
          { createdAt: "desc" },
          { id: "desc" },
        ],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          store_name: true,
          slug: true,
          plan: true,
          planStatus: true,
          planExpiresAt: true,
          planUpdatedAt: true,
          suspendedAt: true,
          niche: {
            select: { name: true },
          },
          owner: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      }),
      prisma.store.groupBy({
        by: ["plan"],
        _count: { _all: true },
      }),
      prisma.store.count({
        where: {
          plan: { not: StorePlan.FREE },
          planExpiresAt: { gt: now, lte: soonCutoff },
          planStatus: {
            in: [StorePlanStatus.ACTIVE, StorePlanStatus.MANUAL_OVERRIDE],
          },
        },
      }),
      prisma.store.count({
        where: {
          planStatus: StorePlanStatus.MANUAL_OVERRIDE,
        },
      }),
    ]);

  let free = 0;
  let grow = 0;
  let pro = 0;
  for (const group of planGroups) {
    const count = group._count._all;
    if (group.plan === StorePlan.GROW) grow += count;
    else if (group.plan === StorePlan.PRO) pro += count;
    else free += count;
  }

  const nowMs = now.getTime();
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return {
    items: rows.map((row) => ({
      storeId: row.id,
      storeName: row.store_name,
      slug: row.slug,
      plan: row.plan,
      planStatus: row.planStatus,
      computedStatus: computeSubscriptionStatus({
        plan: row.plan,
        planStatus: row.planStatus,
        planExpiresAt: row.planExpiresAt,
        nowMs,
      }),
      planExpiresAt: row.planExpiresAt ? row.planExpiresAt.toISOString() : null,
      planUpdatedAt: row.planUpdatedAt ? row.planUpdatedAt.toISOString() : null,
      isSuspended: row.suspendedAt !== null,
      nicheName: row.niche.name,
      owner: {
        id: row.owner.id,
        name: row.owner.name,
        email: row.owner.email,
      },
    })),
    summary: {
      free,
      grow,
      pro,
      expiringSoon: expiringSoonCount,
      manualOverrides: manualOverrideCount,
      total: free + grow + pro,
    },
    serverNowMs: nowMs,
    pagination: {
      page,
      pageSize,
      total,
      totalPages,
    },
  };
}

export async function getSellerSubscriptionStatus(params: {
  userId: string;
  preferredStoreId?: string | null;
}): Promise<{
  storeFound: boolean;
  currentPlan: StorePlan;
  planStatus: StorePlanStatus;
  planExpiresAt: string | null;
  isExpired: boolean;
}> {
  const select = {
    id: true,
    plan: true,
    planStatus: true,
    planExpiresAt: true,
  } as const;

  let store = params.preferredStoreId
    ? await prisma.store.findFirst({
        where: { id: params.preferredStoreId, ownerId: params.userId },
        select,
      })
    : null;

  if (!store) {
    store = await prisma.store.findFirst({
      where: { ownerId: params.userId },
      orderBy: { createdAt: "asc" },
      select,
    });
  }

  if (!store) {
    return {
      storeFound: false,
      currentPlan: StorePlan.FREE,
      planStatus: StorePlanStatus.ACTIVE,
      planExpiresAt: null,
      isExpired: false,
    };
  }

  const isExpired = Boolean(
    store.planExpiresAt &&
      store.plan !== StorePlan.FREE &&
      store.planExpiresAt.getTime() <= Date.now(),
  );

  return {
    storeFound: true,
    currentPlan: store.plan,
    planStatus: store.planStatus,
    planExpiresAt: store.planExpiresAt
      ? store.planExpiresAt.toISOString()
      : null,
    isExpired,
  };
}
