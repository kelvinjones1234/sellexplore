import { prisma } from "@/src/lib/prisma";
import { splitFullName } from "@/src/lib/auth/validation";
import { abandonStaleOrders } from "@/src/lib/orders/order.service";

export const SELLER_DASHBOARD_RANGES = ["7d", "30d", "90d", "all"] as const;
export type SellerDashboardRange = (typeof SELLER_DASHBOARD_RANGES)[number];

export function parseSellerDashboardRange(
  raw?: string | null,
): SellerDashboardRange {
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

export interface SalesSeriesPoint {
  bucket: string;
  label: string;
  revenue: number;
  orders: number;
}

export interface SalesSeriesData {
  granularity: "day" | "week" | "month";
  points: SalesSeriesPoint[];
  totals: {
    revenue: number;
    orders: number;
  };
}

export interface SellerAttentionData {
  pendingOrders: number;
  processingOrders: number;
  failedPayouts: number;
  outOfStockProducts: number;
  lowStockProducts: number;
  adminUnlistedProducts: number;
  activeDeliveryAreas: number;
  maintenanceMode: boolean;
  suspendedAt: string | null;
  paystackPayoutStatus: PaystackPayoutStatus;
  totalActionableCount: number;
}

export type PaystackPayoutStatus = "not_connected" | "pending" | "active";

function resolvePaystackPayoutStatus(
  subaccount: { isActive: boolean; isVerified: boolean } | null | undefined,
): PaystackPayoutStatus {
  if (!subaccount) return "not_connected";
  return subaccount.isActive && subaccount.isVerified ? "active" : "pending";
}

export interface RecentOrderItem {
  id: string;
  reference: string | null;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  total: number;
  currency: string;
  itemsCount: number;
  customerName: string;
  createdAt: string;
}

export interface TopProductItem {
  id: string;
  name: string;
  slug: string;
  imageUrl: string | null;
  unitsSold: number;
  revenue: number;
  stockQuantity: number;
  availability: boolean;
}

export interface SellerDashboardData {
  range: SellerDashboardRange;
  generatedAt: string;
  seller: {
    firstName: string;
    name: string;
  };
  store: {
    id: string;
    name: string;
    slug: string;
    logo: string | null;
    maintenanceMode: boolean;
    suspendedAt: string | null;
    isVerified: boolean;
    plan: "FREE" | "GROW" | "PRO";
    planStatus: string;
    planExpiresAt: string | null;
    paystackPayoutStatus: PaystackPayoutStatus;
  };
  setup: {
    completedCount: number;
    totalSteps: number;
    progressPercentage: number;
    nextStep: { label: string; href: string } | null;
    hasProducts: boolean;
    hasPayouts: boolean;
    hasWhatsApp: boolean;
    emailVerified: boolean;
  };
  kpis: {
    revenue: {
      paidInPeriod: number;
      previousPeriodPaid: number;
      changePercent: number | null;
      paidOrdersInPeriod: number;
      avgOrderValue: number;
    };
    orders: {
      totalInPeriod: number;
      pending: number;
      processing: number;
      fulfilledInPeriod: number;
      cancelledInPeriod: number;
      fulfillmentRate: number;
    };
    customers: {
      total: number;
      newInPeriod: number;
      repeatCustomers: number;
    };
    catalog: {
      total: number;
      listed: number;
      draft: number;
      lowStock: number;
      outOfStock: number;
      adminUnlisted: number;
    };
  };
  series: SalesSeriesData;
  attention: SellerAttentionData;
  recentOrders: RecentOrderItem[];
  topProducts: TopProductItem[];
}

interface RawSeriesRow {
  bucket: Date;
  revenue: number;
  orders: number;
}

interface RawTopProductRow {
  productId: string;
  unitsSold: number;
  revenue: number;
}

interface RawCountRow {
  count: number;
}

function getRangeBounds(
  range: SellerDashboardRange,
  now: Date,
): {
  since: Date | null;
  previousSince: Date | null;
  previousUntil: Date | null;
} {
  if (range === "all") {
    return { since: null, previousSince: null, previousUntil: null };
  }
  const days = range === "7d" ? 7 : range === "30d" ? 30 : 90;
  const since = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() - (days - 1),
      0,
      0,
      0,
      0,
    ),
  );
  const previousSince = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() - (days * 2 - 1),
      0,
      0,
      0,
      0,
    ),
  );
  return { since, previousSince, previousUntil: since };
}

function toUtcDateStart(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
}

function toUtcWeekStart(date: Date): Date {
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

function bucketKey(date: Date): string {
  return date.toISOString().slice(0, 10);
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

function hasSocialLinks(socialLinks: unknown): boolean {
  if (typeof socialLinks !== "object" || socialLinks === null) return false;
  return Object.values(socialLinks as Record<string, unknown>).some(
    (v) => typeof v === "string" && v.trim().length > 0,
  );
}

function hasNotifications(notifications: unknown): boolean {
  if (typeof notifications !== "object" || notifications === null) return false;
  return Object.values(notifications as Record<string, unknown>).some(
    (v) => v === true,
  );
}

async function fetchSalesSeries(
  storeId: string,
  range: SellerDashboardRange,
  since: Date | null,
  now: Date,
): Promise<SalesSeriesData> {
  const granularity: "day" | "week" | "month" =
    range === "7d" || range === "30d"
      ? "day"
      : range === "90d"
        ? "week"
        : "month";

  let effectiveSince = since;
  if (range === "all") {
    const earliestOrder = await prisma.order.findFirst({
      where: { storeId },
      orderBy: { createdAt: "asc" },
      select: { createdAt: true },
    });

    if (!earliestOrder) {
      effectiveSince = toUtcMonthStart(now);
    } else {
      const maxWindowStart = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 23, 1),
      );
      const minMonth = toUtcMonthStart(earliestOrder.createdAt);
      effectiveSince = minMonth < maxWindowStart ? maxWindowStart : minMonth;
    }
  }

  const sinceBound = effectiveSince!;

  const rows =
    granularity === "day"
      ? await prisma.$queryRaw<RawSeriesRow[]>`
          SELECT DATE_TRUNC('day', "createdAt" AT TIME ZONE 'UTC') AS bucket,
                 COALESCE(SUM(CASE WHEN "paymentStatus" = 'paid' THEN "total" ELSE 0 END), 0)::float8 AS revenue,
                 COUNT(*)::int AS orders
          FROM "orders"
          WHERE "storeId" = ${storeId}
            AND "createdAt" >= ${sinceBound}
          GROUP BY 1
          ORDER BY 1 ASC
        `
      : granularity === "week"
        ? await prisma.$queryRaw<RawSeriesRow[]>`
            SELECT DATE_TRUNC('week', "createdAt" AT TIME ZONE 'UTC') AS bucket,
                   COALESCE(SUM(CASE WHEN "paymentStatus" = 'paid' THEN "total" ELSE 0 END), 0)::float8 AS revenue,
                   COUNT(*)::int AS orders
            FROM "orders"
            WHERE "storeId" = ${storeId}
              AND "createdAt" >= ${sinceBound}
            GROUP BY 1
            ORDER BY 1 ASC
          `
        : await prisma.$queryRaw<RawSeriesRow[]>`
            SELECT DATE_TRUNC('month', "createdAt" AT TIME ZONE 'UTC') AS bucket,
                   COALESCE(SUM(CASE WHEN "paymentStatus" = 'paid' THEN "total" ELSE 0 END), 0)::float8 AS revenue,
                   COUNT(*)::int AS orders
            FROM "orders"
            WHERE "storeId" = ${storeId}
              AND "createdAt" >= ${sinceBound}
            GROUP BY 1
            ORDER BY 1 ASC
          `;

  const rowMap = new Map<string, { revenue: number; orders: number }>();
  for (const row of rows) {
    rowMap.set(bucketKey(new Date(row.bucket)), {
      revenue: Number(row.revenue) || 0,
      orders: Number(row.orders) || 0,
    });
  }

  const startBucket =
    granularity === "day"
      ? toUtcDateStart(sinceBound)
      : granularity === "week"
        ? toUtcWeekStart(sinceBound)
        : toUtcMonthStart(sinceBound);

  const endBucket =
    granularity === "day"
      ? toUtcDateStart(now)
      : granularity === "week"
        ? toUtcWeekStart(now)
        : toUtcMonthStart(now);

  const points: SalesSeriesPoint[] = [];
  let cursor = new Date(startBucket);
  let totalRevenue = 0;
  let totalOrders = 0;

  while (cursor <= endBucket) {
    const key = bucketKey(cursor);
    const val = rowMap.get(key) ?? { revenue: 0, orders: 0 };
    totalRevenue += val.revenue;
    totalOrders += val.orders;

    points.push({
      bucket: key,
      label: formatBucketLabel(cursor, granularity),
      revenue: val.revenue,
      orders: val.orders,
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
      revenue: totalRevenue,
      orders: totalOrders,
    },
  };
}

/**
 * Loads aggregated merchant KPIs, sales trend series, action queue counts,
 * recent orders, and top selling products scoped strictly to `(userId, storeId)`.
 */
export async function getSellerDashboardData(params: {
  userId: string;
  preferredStoreId?: string | null;
  range: SellerDashboardRange;
}): Promise<SellerDashboardData | null> {
  const { userId, preferredStoreId, range } = params;

  const storeSelect = {
    id: true,
    store_name: true,
    slug: true,
    logo: true,
    phone: true,
    maintenanceMode: true,
    suspendedAt: true,
    isVerified: true,
    plan: true,
    planStatus: true,
    planExpiresAt: true,
    paystackSubaccount: { select: { isActive: true, isVerified: true } },
    socialLinks: true,
    setupProgress: {
      select: { email_verified: true, community_joined: true },
    },
  } as const;

  const [user, preferredStore] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, firstName: true, notifications: true },
    }),
    preferredStoreId
      ? prisma.store.findFirst({
          where: { id: preferredStoreId, ownerId: userId },
          select: storeSelect,
        })
      : Promise.resolve(null),
  ]);

  if (!user) return null;

  const store =
    preferredStore ??
    (await prisma.store.findFirst({
      where: { ownerId: userId },
      orderBy: { createdAt: "asc" },
      select: storeSelect,
    }));

  if (!store) return null;

  await abandonStaleOrders({
    storeId: store.id,
    limit: 25,
    source: "action",
  }).catch(() => {});

  const now = new Date();
  const { since, previousSince, previousUntil } = getRangeBounds(range, now);
  const periodCreatedAt = since ? { createdAt: { gte: since } } : {};

  const [
    paidAgg,
    previousPaidAgg,
    periodStatusGroups,
    pendingAllCount,
    processingAllCount,
    customersTotal,
    customersNew,
    repeatCustomersRows,
    catalogTotal,
    catalogListed,
    catalogAdminUnlisted,
    outOfStockCount,
    lowStockCount,
    activeDeliveryAreas,
    failedPayoutsCount,
    recentOrdersRaw,
    topProductRows,
    series,
  ] = await Promise.all([
    prisma.order.aggregate({
      where: {
        storeId: store.id,
        paymentStatus: "paid",
        ...periodCreatedAt,
      },
      _sum: { total: true },
      _count: { _all: true },
    }),
    previousSince && previousUntil
      ? prisma.order.aggregate({
          where: {
            storeId: store.id,
            paymentStatus: "paid",
            createdAt: { gte: previousSince, lt: previousUntil },
          },
          _sum: { total: true },
        })
      : Promise.resolve(null),
    prisma.order.groupBy({
      by: ["status"],
      where: {
        storeId: store.id,
        ...periodCreatedAt,
      },
      _count: { _all: true },
    }),
    prisma.order.count({
      where: { storeId: store.id, status: "pending" },
    }),
    prisma.order.count({
      where: { storeId: store.id, status: "processing" },
    }),
    prisma.customer.count({
      where: { storeId: store.id },
    }),
    prisma.customer.count({
      where: { storeId: store.id, ...periodCreatedAt },
    }),
    prisma.$queryRaw<RawCountRow[]>`
      SELECT COUNT(*)::int AS count
      FROM (
        SELECT "customerId"
        FROM "orders"
        WHERE "storeId" = ${store.id}
          AND "status" NOT IN ('cancelled', 'abandoned')
        GROUP BY "customerId"
        HAVING COUNT(*) >= 2
      ) sub
    `,
    prisma.product.count({
      where: { storeId: store.id },
    }),
    prisma.product.count({
      where: { storeId: store.id, availability: true, adminUnlistedAt: null },
    }),
    prisma.product.count({
      where: { storeId: store.id, adminUnlistedAt: { not: null } },
    }),
    prisma.product.count({
      where: {
        storeId: store.id,
        availability: true,
        adminUnlistedAt: null,
        quantity: { lte: 0 },
      },
    }),
    prisma.product.count({
      where: {
        storeId: store.id,
        availability: true,
        adminUnlistedAt: null,
        quantity: { gt: 0, lte: 5 },
      },
    }),
    prisma.deliveryArea.count({
      where: { storeId: store.id, isActive: true },
    }),
    prisma.payoutLog.count({
      where: { storeId: store.id, status: "failed" },
    }),
    prisma.order.findMany({
      where: { storeId: store.id },
      orderBy: { createdAt: "desc" },
      take: 6,
      select: {
        id: true,
        reference: true,
        status: true,
        paymentStatus: true,
        paymentMethod: true,
        total: true,
        currency: true,
        createdAt: true,
        customer: { select: { name: true } },
        _count: { select: { items: true } },
      },
    }),
    since
      ? prisma.$queryRaw<RawTopProductRow[]>`
          SELECT oi."productId" AS "productId",
                 COALESCE(SUM(oi."quantity"), 0)::int AS "unitsSold",
                 COALESCE(SUM(COALESCE(oi."discountPrice", oi."price") * oi."quantity"), 0)::float8 AS revenue
          FROM "order_items" oi
          INNER JOIN "orders" o ON o."id" = oi."orderId"
          WHERE o."storeId" = ${store.id}
            AND o."paymentStatus" = 'paid'
            AND o."createdAt" >= ${since}
          GROUP BY oi."productId"
          ORDER BY revenue DESC, "unitsSold" DESC
          LIMIT 5
        `
      : prisma.$queryRaw<RawTopProductRow[]>`
          SELECT oi."productId" AS "productId",
                 COALESCE(SUM(oi."quantity"), 0)::int AS "unitsSold",
                 COALESCE(SUM(COALESCE(oi."discountPrice", oi."price") * oi."quantity"), 0)::float8 AS revenue
          FROM "order_items" oi
          INNER JOIN "orders" o ON o."id" = oi."orderId"
          WHERE o."storeId" = ${store.id}
            AND o."paymentStatus" = 'paid'
          GROUP BY oi."productId"
          ORDER BY revenue DESC, "unitsSold" DESC
          LIMIT 5
        `,
    fetchSalesSeries(store.id, range, since, now),
  ]);

  // Hydrate top product metadata and first thumbnail
  const topIds = topProductRows.map((row) => row.productId);
  const topProductsMeta =
    topIds.length > 0
      ? await prisma.product.findMany({
          where: { id: { in: topIds }, storeId: store.id },
          select: {
            id: true,
            name: true,
            slug: true,
            quantity: true,
            availability: true,
            images: {
              orderBy: { order: "asc" },
              take: 1,
              select: { url: true },
            },
          },
        })
      : [];

  const productMetaMap = new Map(topProductsMeta.map((p) => [p.id, p]));
  const topProducts: TopProductItem[] = topProductRows
    .map((row): TopProductItem | null => {
      const meta = productMetaMap.get(row.productId);
      if (!meta) return null;
      return {
        id: meta.id,
        name: meta.name,
        slug: meta.slug,
        imageUrl: meta.images[0]?.url ?? null,
        unitsSold: Number(row.unitsSold) || 0,
        revenue: Number(row.revenue) || 0,
        stockQuantity: meta.quantity,
        availability: meta.availability,
      };
    })
    .filter((item): item is TopProductItem => item !== null);

  // Paid revenue & comparison metrics
  const paidInPeriod = paidAgg._sum.total ? Number(paidAgg._sum.total) : 0;
  const paidOrdersInPeriod = paidAgg._count._all;
  const previousPeriodPaid = previousPaidAgg?._sum.total
    ? Number(previousPaidAgg._sum.total)
    : 0;
  const changePercent =
    previousSince && previousPeriodPaid > 0
      ? Math.round(
          ((paidInPeriod - previousPeriodPaid) / previousPeriodPaid) * 100,
        )
      : null;
  const avgOrderValue =
    paidOrdersInPeriod > 0 ? paidInPeriod / paidOrdersInPeriod : 0;

  // Order status counts in period
  let totalOrdersInPeriod = 0;
  let fulfilledInPeriod = 0;
  let cancelledInPeriod = 0;
  for (const row of periodStatusGroups) {
    const count = row._count._all;
    totalOrdersInPeriod += count;
    if (row.status === "fulfilled") fulfilledInPeriod += count;
    if (row.status === "cancelled") cancelledInPeriod += count;
  }
  const fulfillmentRate =
    totalOrdersInPeriod > 0
      ? Math.round((fulfilledInPeriod / totalOrdersInPeriod) * 100)
      : 0;

  // Catalog & setup progress
  const catalogDraft = Math.max(
    0,
    catalogTotal - catalogListed - catalogAdminUnlisted,
  );
  const emailVerified = store.setupProgress?.email_verified ?? false;
  const hasProducts = catalogTotal > 0;
  const productUploaded = catalogTotal >= 2;
  const paystackPayoutStatus = resolvePaystackPayoutStatus(
    store.paystackSubaccount,
  );
  const identityVerified = paystackPayoutStatus === "active";
  const hasWhatsApp =
    Boolean(store.phone?.trim()) ||
    Boolean(
      typeof (store.socialLinks as Record<string, unknown> | null)?.whatsapp ===
        "string" &&
        String(
          (store.socialLinks as Record<string, unknown>).whatsapp,
        ).trim().length > 0,
    );
  const notificationEnabled = hasNotifications(user.notifications);
  const addedSocials = hasSocialLinks(store.socialLinks);
  const joinedCommunity = store.setupProgress?.community_joined ?? false;

  const setupFlags = [
    emailVerified,
    productUploaded,
    identityVerified,
    notificationEnabled,
    addedSocials,
    joinedCommunity,
  ];
  const completedCount = setupFlags.filter(Boolean).length;
  const totalSteps = setupFlags.length;
  const progressPercentage = Math.round((completedCount / totalSteps) * 100);

  let nextStep: { label: string; href: string } | null = null;
  if (!productUploaded) {
    nextStep = {
      label: "Upload at least 2 products",
      href: "/dashboard/product/add-product",
    };
  } else if (!identityVerified) {
    nextStep = { label: "Set up Payouts", href: "/dashboard/payments" };
  } else if (!notificationEnabled) {
    nextStep = {
      label: "Enable Notifications",
      href: "/dashboard/profile-settings",
    };
  } else if (!addedSocials) {
    nextStep = {
      label: "Add store link to socials",
      href: "/dashboard/store-details",
    };
  } else if (!joinedCommunity) {
    nextStep = {
      label: "Join WhatsApp community",
      href: "/dashboard/get-started",
    };
  } else if (!emailVerified) {
    nextStep = {
      label: "Verify your email",
      href: "/dashboard/get-started",
    };
  }

  // Action center count

  const actionableFlags = [
    pendingAllCount > 0,
    processingAllCount > 0,
    failedPayoutsCount > 0,
    !identityVerified,
    outOfStockCount > 0,
    lowStockCount > 0,
    catalogAdminUnlisted > 0,
    store.maintenanceMode,
    activeDeliveryAreas === 0,
  ];
  const totalActionableCount = actionableFlags.filter(Boolean).length;

  return {
    range,
    generatedAt: now.toISOString(),
    seller: {
      firstName: user.firstName?.trim() || splitFullName(user.name).firstName,
      name: user.name || "",
    },
    store: {
      id: store.id,
      name: store.store_name,
      slug: store.slug,
      logo: store.logo ?? null,
      maintenanceMode: store.maintenanceMode,
      suspendedAt: store.suspendedAt ? store.suspendedAt.toISOString() : null,
      isVerified: store.isVerified,
      plan: store.plan,
      planStatus: store.planStatus,
      planExpiresAt: store.planExpiresAt
        ? store.planExpiresAt.toISOString()
        : null,
      paystackPayoutStatus,
    },
    setup: {
      completedCount,
      totalSteps,
      progressPercentage,
      nextStep,
      hasProducts,
      hasPayouts: identityVerified,
      hasWhatsApp,
      emailVerified,
    },
    kpis: {
      revenue: {
        paidInPeriod,
        previousPeriodPaid,
        changePercent,
        paidOrdersInPeriod,
        avgOrderValue,
      },
      orders: {
        totalInPeriod: totalOrdersInPeriod,
        pending: pendingAllCount,
        processing: processingAllCount,
        fulfilledInPeriod,
        cancelledInPeriod,
        fulfillmentRate,
      },
      customers: {
        total: customersTotal,
        newInPeriod: customersNew,
        repeatCustomers: Number(repeatCustomersRows[0]?.count ?? 0),
      },
      catalog: {
        total: catalogTotal,
        listed: catalogListed,
        draft: catalogDraft,
        lowStock: lowStockCount,
        outOfStock: outOfStockCount,
        adminUnlisted: catalogAdminUnlisted,
      },
    },
    series,
    attention: {
      pendingOrders: pendingAllCount,
      processingOrders: processingAllCount,
      failedPayouts: failedPayoutsCount,
      outOfStockProducts: outOfStockCount,
      lowStockProducts: lowStockCount,
      adminUnlistedProducts: catalogAdminUnlisted,
      activeDeliveryAreas,
      maintenanceMode: store.maintenanceMode,
      suspendedAt: store.suspendedAt ? store.suspendedAt.toISOString() : null,
      paystackPayoutStatus,
      totalActionableCount,
    },
    recentOrders: recentOrdersRaw.map((order) => ({
      id: order.id,
      reference: order.reference,
      status: order.status,
      paymentStatus: order.paymentStatus,
      paymentMethod: order.paymentMethod,
      total: Number(order.total),
      currency: order.currency,
      itemsCount: order._count.items,
      customerName: order.customer?.name || "Customer",
      createdAt: order.createdAt.toISOString(),
    })),
    topProducts,
  };
}
