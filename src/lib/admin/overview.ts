import { prisma } from "@/src/lib/prisma";
import {
  queryAdminAuditLogs,
  type AdminAuditLogDTO,
} from "@/src/lib/admin/audit";
import type { UserRole } from "@/src/lib/auth/roles";

export const OVERVIEW_RANGES = ["7d", "30d", "90d", "all"] as const;
export type OverviewRange = (typeof OVERVIEW_RANGES)[number];

export function parseOverviewRange(raw?: string | null): OverviewRange {
  const normalized = raw?.trim().toLowerCase();
  if (
    normalized === "7d" ||
    normalized === "30d" ||
    normalized === "90d" ||
    normalized === "all"
  ) {
    return normalized;
  }
  return "30d";
}

export type WidgetResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export interface OverviewKpis {
  stores: {
    total: number;
    live: number;
    maintenance: number;
    suspended: number;
    featured: number;
    newInPeriod: number;
  };
  products: {
    total: number;
    listed: number;
    draft: number;
    adminUnlisted: number;
    unlisted: number;
    newInPeriod: number;
  };
  plans: {
    free: number;
    grow: number;
    pro: number;
    billingActive: boolean;
  };
  users: {
    total: number;
    sellers: number;
    admins: number;
    standardUsers: number;
    newInPeriod: number;
  };
}

export interface GrowthPoint {
  bucket: string;
  label: string;
  stores: number;
  products: number;
}

export interface GrowthSeriesData {
  granularity: "day" | "week" | "month";
  points: GrowthPoint[];
  totals: {
    stores: number;
    products: number;
  };
}

export interface AttentionConnectedAccountItem {
  storeId: string;
  storeName: string;
  slug: string;
  contactEmail: string | null;
  bachsAccountId: string | null;
  onboardingStatus: string;
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
  updatedAt: string;
}

export interface AttentionMaintenanceStoreItem {
  storeId: string;
  storeName: string;
  slug: string;
  ownerEmail: string;
  updatedAt: string;
}

export interface AttentionSuspendedStoreItem {
  storeId: string;
  storeName: string;
  slug: string;
  suspendedReason: string | null;
  suspendedAt: string;
}

export interface NeedsAttentionData {
  connectedAccounts: {
    totalConnected: number;
    active: number;
    pending: number;
    restricted: number;
    notStarted: number;
    chargesDisabled: number;
    payoutsDisabled: number;
    items: AttentionConnectedAccountItem[];
  };
  maintenanceStores: {
    count: number;
    items: AttentionMaintenanceStoreItem[];
  };
  suspendedStores: {
    count: number;
    items: AttentionSuspendedStoreItem[];
  };
  payments: {
    failedOrDisputed: number;
    failedPayouts: number;
  };
  totalActionableCount: number;
}

export interface RecentStoreSignupItem {
  id: string;
  storeName: string;
  slug: string;
  ownerName: string;
  ownerEmail: string;
  maintenanceMode: boolean;
  suspendedAt: string | null;
  isVerified: boolean;
  adminFeatured: boolean;
  bachsConnected: boolean;
  bachsOnboardingStatus: string;
  createdAt: string;
}

export interface AdminOverviewData {
  range: OverviewRange;
  generatedAt: string;
  kpis: WidgetResult<OverviewKpis>;
  growth: WidgetResult<GrowthSeriesData>;
  attention: WidgetResult<NeedsAttentionData>;
  recentStores: WidgetResult<RecentStoreSignupItem[]>;
  recentAuditLogs: WidgetResult<AdminAuditLogDTO[]>;
}

function getRangeSince(range: OverviewRange, now: Date): Date | null {
  if (range === "all") return null;
  const days = range === "7d" ? 7 : range === "30d" ? 30 : 90;
  const utcMidnight = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() - (days - 1),
    0,
    0,
    0,
    0,
  );
  return new Date(utcMidnight);
}

function toUtcDateStart(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
}

function toUtcWeekStart(date: Date): Date {
  // PostgreSQL DATE_TRUNC('week', ...) starts on Monday (ISO week).
  const day = date.getUTCDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  return new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate() + diffToMonday,
    ),
  );
}

function toUtcMonthStart(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

function formatBucketLabel(
  bucketDate: Date,
  granularity: "day" | "week" | "month",
): string {
  if (granularity === "month") {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      year: "2-digit",
      timeZone: "UTC",
    }).format(bucketDate);
  }
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(bucketDate);
}

function bucketKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

async function fetchKpis(since: Date | null): Promise<OverviewKpis> {
  const periodFilter = since ? { createdAt: { gte: since } } : undefined;

  const [
    storesTotal,
    storesSuspended,
    storesMaintenance,
    storesFeatured,
    storesNew,
    storesByPlan,
    productsTotal,
    productsListed,
    productsAdminUnlisted,
    productsNew,
    usersByRole,
    usersNew,
  ] = await Promise.all([
    prisma.store.count(),
    prisma.store.count({ where: { suspendedAt: { not: null } } }),
    prisma.store.count({
      where: { maintenanceMode: true, suspendedAt: null },
    }),
    prisma.store.count({ where: { isFeatured: true } }),
    prisma.store.count({ where: periodFilter }),
    prisma.store.groupBy({
      by: ["plan"],
      _count: { _all: true },
    }),
    prisma.product.count(),
    prisma.product.count({
      where: { availability: true, adminUnlistedAt: null },
    }),
    prisma.product.count({ where: { adminUnlistedAt: { not: null } } }),
    prisma.product.count({ where: periodFilter }),
    prisma.user.groupBy({
      by: ["role"],
      _count: { _all: true },
    }),
    prisma.user.count({ where: periodFilter }),
  ]);

  let sellers = 0;
  let admins = 0;
  let standardUsers = 0;
  let usersTotal = 0;

  for (const row of usersByRole) {
    const count = row._count._all;
    usersTotal += count;
    const role = row.role as UserRole;
    if (role === "SELLER") sellers += count;
    else if (role === "SUPER_ADMIN" || role === "MODERATOR") admins += count;
    else if (role === "USER") standardUsers += count;
  }

  const productsDraft = Math.max(
    0,
    productsTotal - productsListed - productsAdminUnlisted,
  );

  let planFree = 0;
  let planGrow = 0;
  let planPro = 0;
  for (const row of storesByPlan) {
    const count = row._count._all;
    if (row.plan === "GROW") planGrow += count;
    else if (row.plan === "PRO") planPro += count;
    else planFree += count;
  }

  return {
    stores: {
      total: storesTotal,
      live: Math.max(0, storesTotal - storesSuspended - storesMaintenance),
      maintenance: storesMaintenance,
      suspended: storesSuspended,
      featured: storesFeatured,
      newInPeriod: storesNew,
    },
    products: {
      total: productsTotal,
      listed: productsListed,
      draft: productsDraft,
      adminUnlisted: productsAdminUnlisted,
      unlisted: Math.max(0, productsTotal - productsListed),
      newInPeriod: productsNew,
    },
    plans: {
      free: planFree,
      grow: planGrow,
      pro: planPro,
      billingActive: true,
    },
    users: {
      total: usersTotal,
      sellers,
      admins,
      standardUsers,
      newInPeriod: usersNew,
    },
  };
}

interface RawBucketRow {
  bucket: Date;
  count: number;
}

async function fetchGrowthSeries(
  range: OverviewRange,
  since: Date | null,
  now: Date,
): Promise<GrowthSeriesData> {
  const granularity: "day" | "week" | "month" =
    range === "7d" || range === "30d"
      ? "day"
      : range === "90d"
        ? "week"
        : "month";

  let effectiveSince = since;
  if (range === "all") {
    const [earliestStore, earliestProduct] = await Promise.all([
      prisma.store.findFirst({
        orderBy: { createdAt: "asc" },
        select: { createdAt: true },
      }),
      prisma.product.findFirst({
        orderBy: { createdAt: "asc" },
        select: { createdAt: true },
      }),
    ]);

    const earliestDates = [
      earliestStore?.createdAt,
      earliestProduct?.createdAt,
    ].filter((d): d is Date => Boolean(d));

    if (earliestDates.length === 0) {
      effectiveSince = toUtcMonthStart(now);
    } else {
      const minDate = new Date(
        Math.min(...earliestDates.map((d) => d.getTime())),
      );
      const maxWindowStart = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 23, 1),
      );
      const minMonth = toUtcMonthStart(minDate);
      effectiveSince = minMonth < maxWindowStart ? maxWindowStart : minMonth;
    }
  }

  const [storeRows, productRows] = await Promise.all([
    granularity === "day"
      ? prisma.$queryRaw<RawBucketRow[]>`
          SELECT DATE_TRUNC('day', "createdAt" AT TIME ZONE 'UTC') AS bucket,
                 COUNT(*)::int AS count
          FROM "Store"
          WHERE "createdAt" >= ${effectiveSince}
          GROUP BY 1
          ORDER BY 1 ASC
        `
      : granularity === "week"
        ? prisma.$queryRaw<RawBucketRow[]>`
            SELECT DATE_TRUNC('week', "createdAt" AT TIME ZONE 'UTC') AS bucket,
                   COUNT(*)::int AS count
            FROM "Store"
            WHERE "createdAt" >= ${effectiveSince}
            GROUP BY 1
            ORDER BY 1 ASC
          `
        : prisma.$queryRaw<RawBucketRow[]>`
            SELECT DATE_TRUNC('month', "createdAt" AT TIME ZONE 'UTC') AS bucket,
                   COUNT(*)::int AS count
            FROM "Store"
            WHERE "createdAt" >= ${effectiveSince}
            GROUP BY 1
            ORDER BY 1 ASC
          `,
    granularity === "day"
      ? prisma.$queryRaw<RawBucketRow[]>`
          SELECT DATE_TRUNC('day', "createdAt" AT TIME ZONE 'UTC') AS bucket,
                 COUNT(*)::int AS count
          FROM "products"
          WHERE "createdAt" >= ${effectiveSince}
          GROUP BY 1
          ORDER BY 1 ASC
        `
      : granularity === "week"
        ? prisma.$queryRaw<RawBucketRow[]>`
            SELECT DATE_TRUNC('week', "createdAt" AT TIME ZONE 'UTC') AS bucket,
                   COUNT(*)::int AS count
            FROM "products"
            WHERE "createdAt" >= ${effectiveSince}
            GROUP BY 1
            ORDER BY 1 ASC
          `
        : prisma.$queryRaw<RawBucketRow[]>`
            SELECT DATE_TRUNC('month', "createdAt" AT TIME ZONE 'UTC') AS bucket,
                   COUNT(*)::int AS count
            FROM "products"
            WHERE "createdAt" >= ${effectiveSince}
            GROUP BY 1
            ORDER BY 1 ASC
          `,
  ]);

  const storeMap = new Map<string, number>();
  for (const row of storeRows) {
    storeMap.set(bucketKey(new Date(row.bucket)), Number(row.count) || 0);
  }

  const productMap = new Map<string, number>();
  for (const row of productRows) {
    productMap.set(bucketKey(new Date(row.bucket)), Number(row.count) || 0);
  }

  const startBucket =
    granularity === "day"
      ? toUtcDateStart(effectiveSince!)
      : granularity === "week"
        ? toUtcWeekStart(effectiveSince!)
        : toUtcMonthStart(effectiveSince!);

  const endBucket =
    granularity === "day"
      ? toUtcDateStart(now)
      : granularity === "week"
        ? toUtcWeekStart(now)
        : toUtcMonthStart(now);

  const points: GrowthPoint[] = [];
  let cursor = new Date(startBucket);
  let totalStores = 0;
  let totalProducts = 0;

  while (cursor <= endBucket) {
    const key = bucketKey(cursor);
    const stores = storeMap.get(key) ?? 0;
    const products = productMap.get(key) ?? 0;
    totalStores += stores;
    totalProducts += products;

    points.push({
      bucket: key,
      label: formatBucketLabel(cursor, granularity),
      stores,
      products,
    });

    if (granularity === "day") {
      cursor = new Date(
        Date.UTC(
          cursor.getUTCFullYear(),
          cursor.getUTCMonth(),
          cursor.getUTCDate() + 1,
        ),
      );
    } else if (granularity === "week") {
      cursor = new Date(
        Date.UTC(
          cursor.getUTCFullYear(),
          cursor.getUTCMonth(),
          cursor.getUTCDate() + 7,
        ),
      );
    } else {
      cursor = new Date(
        Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 1),
      );
    }
  }

  return {
    granularity,
    points,
    totals: {
      stores: totalStores,
      products: totalProducts,
    },
  };
}

async function fetchAttention(): Promise<NeedsAttentionData> {
  const [
    connectedStatusGroups,
    chargesDisabled,
    payoutsDisabled,
    attentionStores,
    maintenanceCount,
    maintenanceList,
    suspendedCount,
    suspendedList,
    failedOrDisputedPayments,
    failedPayouts,
  ] = await Promise.all([
    prisma.store.groupBy({
      by: ["bachsOnboardingStatus"],
      where: { bachsAccountId: { not: null } },
      _count: { _all: true },
    }),
    prisma.store.count({
      where: { bachsAccountId: { not: null }, bachsChargesEnabled: false },
    }),
    prisma.store.count({
      where: { bachsAccountId: { not: null }, bachsPayoutsEnabled: false },
    }),
    prisma.store.findMany({
      where: {
        bachsAccountId: { not: null },
        OR: [
          {
            bachsOnboardingStatus: {
              in: ["restricted", "pending", "not_started"],
            },
          },
          { bachsChargesEnabled: false },
          { bachsPayoutsEnabled: false },
        ],
      },
      select: {
        id: true,
        store_name: true,
        slug: true,
        contactEmail: true,
        bachsAccountId: true,
        bachsOnboardingStatus: true,
        bachsChargesEnabled: true,
        bachsPayoutsEnabled: true,
        updatedAt: true,
      },
      orderBy: [{ updatedAt: "desc" }],
      take: 12,
    }),
    prisma.store.count({ where: { maintenanceMode: true, suspendedAt: null } }),
    prisma.store.findMany({
      where: { maintenanceMode: true, suspendedAt: null },
      select: {
        id: true,
        store_name: true,
        slug: true,
        updatedAt: true,
        owner: { select: { email: true } },
      },
      orderBy: { updatedAt: "desc" },
      take: 4,
    }),
    prisma.store.count({ where: { suspendedAt: { not: null } } }),
    prisma.store.findMany({
      where: { suspendedAt: { not: null } },
      select: {
        id: true,
        store_name: true,
        slug: true,
        suspendedReason: true,
        suspendedAt: true,
      },
      orderBy: { suspendedAt: "desc" },
      take: 4,
    }),
    prisma.payment.count({
      where: { paymentStatus: { in: ["failed", "disputed"] } },
    }),
    prisma.payoutLog.count({
      where: { status: "failed" },
    }),
  ]);

  let totalConnected = 0;
  let active = 0;
  let pending = 0;
  let restricted = 0;
  let notStarted = 0;

  for (const row of connectedStatusGroups) {
    const count = row._count._all;
    totalConnected += count;
    if (row.bachsOnboardingStatus === "active") active += count;
    else if (row.bachsOnboardingStatus === "pending") pending += count;
    else if (row.bachsOnboardingStatus === "restricted") restricted += count;
    else notStarted += count;
  }

  const priorityRank = (status: string): number => {
    if (status === "restricted") return 0;
    if (status === "pending") return 1;
    if (status === "not_started") return 2;
    return 3;
  };

  const sortedAttentionStores = [...attentionStores]
    .sort(
      (a, b) =>
        priorityRank(a.bachsOnboardingStatus) -
        priorityRank(b.bachsOnboardingStatus),
    )
    .slice(0, 6);

  const totalActionableCount =
    restricted +
    pending +
    notStarted +
    maintenanceCount +
    suspendedCount +
    failedOrDisputedPayments +
    failedPayouts;

  return {
    connectedAccounts: {
      totalConnected,
      active,
      pending,
      restricted,
      notStarted,
      chargesDisabled,
      payoutsDisabled,
      items: sortedAttentionStores.map((s) => ({
        storeId: s.id,
        storeName: s.store_name,
        slug: s.slug,
        contactEmail: s.contactEmail,
        bachsAccountId: s.bachsAccountId,
        onboardingStatus: s.bachsOnboardingStatus,
        chargesEnabled: s.bachsChargesEnabled,
        payoutsEnabled: s.bachsPayoutsEnabled,
        updatedAt: s.updatedAt.toISOString(),
      })),
    },
    maintenanceStores: {
      count: maintenanceCount,
      items: maintenanceList.map((s) => ({
        storeId: s.id,
        storeName: s.store_name,
        slug: s.slug,
        ownerEmail: s.owner.email,
        updatedAt: s.updatedAt.toISOString(),
      })),
    },
    suspendedStores: {
      count: suspendedCount,
      items: suspendedList.map((s) => ({
        storeId: s.id,
        storeName: s.store_name,
        slug: s.slug,
        suspendedReason: s.suspendedReason,
        suspendedAt: s.suspendedAt?.toISOString() ?? "",
      })),
    },
    payments: {
      failedOrDisputed: failedOrDisputedPayments,
      failedPayouts,
    },
    totalActionableCount,
  };
}

async function fetchRecentStores(): Promise<RecentStoreSignupItem[]> {
  const stores = await prisma.store.findMany({
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 8,
    select: {
      id: true,
      store_name: true,
      slug: true,
      maintenanceMode: true,
      suspendedAt: true,
      isVerified: true,
      adminFeatured: true,
      bachsAccountId: true,
      bachsOnboardingStatus: true,
      createdAt: true,
      owner: {
        select: {
          name: true,
          email: true,
        },
      },
    },
  });

  return stores.map((s) => ({
    id: s.id,
    storeName: s.store_name,
    slug: s.slug,
    ownerName: s.owner.name,
    ownerEmail: s.owner.email,
    maintenanceMode: s.maintenanceMode,
    suspendedAt: s.suspendedAt ? s.suspendedAt.toISOString() : null,
    isVerified: s.isVerified,
    adminFeatured: s.adminFeatured,
    bachsConnected: Boolean(s.bachsAccountId),
    bachsOnboardingStatus: s.bachsOnboardingStatus,
    createdAt: s.createdAt.toISOString(),
  }));
}

async function wrapWidget<T>(
  label: string,
  fn: () => Promise<T>,
): Promise<WidgetResult<T>> {
  try {
    const data = await fn();
    return { ok: true, data };
  } catch (error) {
    console.error(
      `[admin/overview] widget "${label}" failed:`,
      error instanceof Error ? error.message : "unknown",
    );
    return {
      ok: false,
      error: `Unable to load ${label}.`,
    };
  }
}

export async function getAdminOverviewData(
  range: OverviewRange = "30d",
): Promise<AdminOverviewData> {
  const now = new Date();
  const since = getRangeSince(range, now);

  const [kpis, growth, attention, recentStores, recentAuditLogs] =
    await Promise.all([
      wrapWidget("KPI metrics", () => fetchKpis(since)),
      wrapWidget("growth chart", () => fetchGrowthSeries(range, since, now)),
      wrapWidget("platform health", () => fetchAttention()),
      wrapWidget("recent store signups", () => fetchRecentStores()),
      wrapWidget("recent admin activity", async () => {
        const result = await queryAdminAuditLogs({ page: 1, pageSize: 8 });
        return result.items;
      }),
    ]);

  return {
    range,
    generatedAt: now.toISOString(),
    kpis,
    growth,
    attention,
    recentStores,
    recentAuditLogs,
  };
}
