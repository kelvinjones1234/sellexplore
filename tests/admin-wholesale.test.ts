import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  AdminWholesaleAuthError,
  assertAdminWholesaleActor,
  buildAdminWhatsAppUrl,
  executeAdminForceSyncWholesaler,
  executeAdminUpdateResellerLinkStatus,
  executeAdminUpdateWholesalerSettings,
  executeGetAdminWholesaleOverview,
  executeGetAdminWholesalerDetail,
  executeSearchStoresForWholesalerPromotion,
  executeSetStoreWholesalerStatus,
  maskWholesaleCode,
  parseAdminWholesaleFilter,
  type AdminWholesaleActor,
  type AdminWholesaleAuditLoggerInput,
  type AdminWholesaleCacheInvalidators,
  type AdminWholesaleDbClient,
  type PlatformClonedOrderSummary,
  type ResellerClonedOrderSummary,
} from "@/src/lib/admin/wholesale.service";
import { SYNC_BATCH_SIZE } from "@/src/lib/wholesale/sync.service";

interface MemUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
}

interface MemStore {
  id: string;
  store_name: string;
  slug: string;
  logo: string | null;
  location: string;
  phone: string | null;
  contactEmail: string | null;
  plan: "FREE" | "GROW" | "PRO";
  planStatus: "ACTIVE" | "PAST_DUE" | "CANCELED" | "MANUAL_OVERRIDE";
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
  ownerId: string;
  createdAt: Date;
}

interface MemProduct {
  id: string;
  storeId: string;
  name: string;
  slug: string;
  price: number;
  wholesalePrice: number | null;
  quantity: number;
  availability: boolean;
  allowResellerClone: boolean;
  adminUnlistedAt: Date | null;
  sourceProductId: string | null;
  sourceStoreId: string | null;
  categoryName: string | null;
  thumbnailUrl: string | null;
  createdAt: Date;
}

interface MemLink {
  id: string;
  wholesalerStoreId: string;
  resellerStoreId: string;
  markupType: "FIXED" | "PERCENT";
  markupValue: number;
  roundTo: number;
  autoSyncStock: boolean;
  autoSyncPrice: boolean;
  status: "ACTIVE" | "PAUSED" | "REVOKED";
  lastSyncedAt: Date | null;
  createdAt: Date;
}

interface MemOrder {
  id: string;
  storeId: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  items: Array<{
    productId: string;
    quantity: number;
    price: number;
    discountPrice: number | null;
  }>;
}

function matchesContains(
  haystack: string | null | undefined,
  needle: string | undefined,
): boolean {
  if (!needle) return true;
  if (!haystack) return false;
  return haystack.toLowerCase().includes(needle.toLowerCase());
}

function createInMemoryAdminWholesaleDb(seed: {
  users: MemUser[];
  stores: MemStore[];
  products: MemProduct[];
  links: MemLink[];
  orders?: MemOrder[];
}) {
  const users = seed.users.map((u) => ({ ...u }));
  const stores = seed.stores.map((s) => ({ ...s }));
  const products = seed.products.map((p) => ({ ...p }));
  const links = seed.links.map((l) => ({ ...l }));
  const orders = (seed.orders ?? []).map((o) => ({
    ...o,
    items: o.items.map((i) => ({ ...i })),
  }));
  let touched = false;

  const isConfirmedOrder = (o: MemOrder): boolean => {
    if (o.status === "cancelled" || o.status === "abandoned") return false;
    if (o.paymentStatus === "failed") return false;
    return (
      o.paymentStatus === "paid" ||
      o.paymentStatus === "disputed" ||
      o.paymentStatus === "refunded" ||
      o.paymentMethod === "cash_on_delivery"
    );
  };

  const matchStoreWhere = (
    store: MemStore,
    where: Record<string, unknown> = {},
  ): boolean => {
    if (
      typeof where.isApprovedWholesaler === "boolean" &&
      store.isApprovedWholesaler !== where.isApprovedWholesaler
    ) {
      return false;
    }
    if (
      typeof where.isWholesaleSource === "boolean" &&
      store.isWholesaleSource !== where.isWholesaleSource
    ) {
      return false;
    }
    if (where.suspendedAt && typeof where.suspendedAt === "object") {
      const cond = where.suspendedAt as { not?: null };
      if (cond.not === null && store.suspendedAt === null) {
        return false;
      }
    }
    if (Array.isArray(where.OR)) {
      const owner = users.find((u) => u.id === store.ownerId);
      const anyMatch = where.OR.some((branch) => {
        const b = branch as {
          store_name?: { contains?: string };
          slug?: { contains?: string };
          owner?: {
            name?: { contains?: string };
            email?: { contains?: string };
          };
        };
        if (b.store_name?.contains) {
          return matchesContains(store.store_name, b.store_name.contains);
        }
        if (b.slug?.contains) {
          return matchesContains(store.slug, b.slug.contains);
        }
        if (b.owner?.name?.contains) {
          return matchesContains(owner?.name, b.owner.name.contains);
        }
        if (b.owner?.email?.contains) {
          return matchesContains(owner?.email, b.owner.email.contains);
        }
        return false;
      });
      if (!anyMatch) return false;
    }
    return true;
  };

  const hydrateStore = (s: MemStore) => {
    const owner = users.find((u) => u.id === s.ownerId)!;
    const productsCount = products.filter((p) => p.storeId === s.id).length;
    return {
      ...s,
      owner,
      _count: { products: productsCount },
    };
  };

  const matchProductWhere = (
    p: MemProduct,
    where: Record<string, unknown> = {},
  ): boolean => {
    if (typeof where.storeId === "string" && p.storeId !== where.storeId) {
      return false;
    }
    if (
      where.storeId &&
      typeof where.storeId === "object" &&
      Array.isArray((where.storeId as { in?: string[] }).in)
    ) {
      if (!(where.storeId as { in: string[] }).in.includes(p.storeId)) {
        return false;
      }
    }
    if (
      typeof where.sourceStoreId === "string" &&
      p.sourceStoreId !== where.sourceStoreId
    ) {
      return false;
    }
    if (
      where.sourceStoreId &&
      typeof where.sourceStoreId === "object" &&
      Array.isArray((where.sourceStoreId as { in?: string[] }).in)
    ) {
      if (
        !p.sourceStoreId ||
        !(where.sourceStoreId as { in: string[] }).in.includes(p.sourceStoreId)
      ) {
        return false;
      }
    }
    if (where.sourceProductId === null && p.sourceProductId !== null) {
      return false;
    }
    if (
      where.sourceProductId &&
      typeof where.sourceProductId === "object" &&
      (where.sourceProductId as { not?: null }).not === null &&
      p.sourceProductId === null
    ) {
      return false;
    }
    if (
      typeof where.allowResellerClone === "boolean" &&
      p.allowResellerClone !== where.allowResellerClone
    ) {
      return false;
    }
    if (where.adminUnlistedAt === null && p.adminUnlistedAt !== null) {
      return false;
    }
    return true;
  };

  const db: AdminWholesaleDbClient = {
    store: {
      async count(args) {
        touched = true;
        const where = (args.where ?? {}) as Record<string, unknown>;
        return stores.filter((s) => matchStoreWhere(s, where)).length;
      },
      async findUnique(args) {
        touched = true;
        const w = args.where as { id: string };
        const found = stores.find((s) => s.id === w.id);
        return found ? hydrateStore(found) : null;
      },
      async findMany(args) {
        touched = true;
        const where = (args.where ?? {}) as Record<string, unknown>;
        const take = typeof args.take === "number" ? args.take : undefined;
        let filtered = stores.filter((s) => matchStoreWhere(s, where));
        if (typeof take === "number") {
          filtered = filtered.slice(0, take);
        }
        return filtered.map(hydrateStore);
      },
      async update(args) {
        touched = true;
        const w = args.where as { id: string };
        const data = args.data as Partial<MemStore>;
        const found = stores.find((s) => s.id === w.id);
        if (!found) throw new Error("Store not found");
        Object.assign(found, data);
        return hydrateStore(found);
      },
    },
    user: {
      async findUnique(args) {
        touched = true;
        const w = args.where as { id: string };
        const found = users.find((u) => u.id === w.id);
        return found
          ? { id: found.id, name: found.name, email: found.email }
          : null;
      },
    },
    product: {
      async count(args) {
        touched = true;
        const where = (args.where ?? {}) as Record<string, unknown>;
        return products.filter((p) => matchProductWhere(p, where)).length;
      },
      async findMany(args) {
        touched = true;
        const where = (args.where ?? {}) as Record<string, unknown>;
        return products
          .filter((p) => matchProductWhere(p, where))
          .map((p) => ({
            ...p,
            category: p.categoryName ? { name: p.categoryName } : null,
            images: p.thumbnailUrl ? [{ url: p.thumbnailUrl }] : [],
            _count: {
              clonedProducts: products.filter(
                (clone) => clone.sourceProductId === p.id,
              ).length,
            },
          }));
      },
      async groupBy(args) {
        touched = true;
        const by = args.by as string[];
        const where = (args.where ?? {}) as Record<string, unknown>;
        const matched = products.filter((p) => matchProductWhere(p, where));
        const buckets = new Map<string, { key: Record<string, unknown>; count: number }>();

        for (const p of matched) {
          const keyObj: Record<string, unknown> = {};
          for (const field of by) {
            keyObj[field] = (p as unknown as Record<string, unknown>)[field];
          }
          const sig = JSON.stringify(keyObj);
          const cur = buckets.get(sig) ?? { key: keyObj, count: 0 };
          cur.count += 1;
          buckets.set(sig, cur);
        }

        return [...buckets.values()].map((b) => ({
          ...b.key,
          _count: { _all: b.count },
        }));
      },
    },
    wholesaleResellerLink: {
      async count(args) {
        touched = true;
        const w = (args.where ?? {}) as { status?: string };
        return links.filter((l) => !w.status || l.status === w.status).length;
      },
      async findUnique(args) {
        touched = true;
        const w = args.where as { id: string };
        const found = links.find((l) => l.id === w.id);
        if (!found) return null;
        const ws = stores.find((s) => s.id === found.wholesalerStoreId)!;
        const rs = stores.find((s) => s.id === found.resellerStoreId)!;
        return {
          ...found,
          wholesalerStore: hydrateStore(ws),
          resellerStore: hydrateStore(rs),
        };
      },
      async findMany(args) {
        touched = true;
        const w = (args.where ?? {}) as {
          wholesalerStoreId?: string;
          status?: string;
        };
        return links
          .filter(
            (l) =>
              (!w.wholesalerStoreId ||
                l.wholesalerStoreId === w.wholesalerStoreId) &&
              (!w.status || l.status === w.status),
          )
          .map((l) => {
            const ws = stores.find((s) => s.id === l.wholesalerStoreId)!;
            const rs = stores.find((s) => s.id === l.resellerStoreId)!;
            return {
              ...l,
              wholesalerStore: hydrateStore(ws),
              resellerStore: hydrateStore(rs),
            };
          });
      },
      async groupBy(args) {
        touched = true;
        const w = (args.where ?? {}) as {
          wholesalerStoreId?: { in?: string[] };
        };
        const matched = links.filter(
          (l) =>
            !w.wholesalerStoreId?.in ||
            w.wholesalerStoreId.in.includes(l.wholesalerStoreId),
        );
        const buckets = new Map<
          string,
          { wholesalerStoreId: string; status: string; count: number }
        >();
        for (const l of matched) {
          const sig = `${l.wholesalerStoreId}:${l.status}`;
          const cur = buckets.get(sig) ?? {
            wholesalerStoreId: l.wholesalerStoreId,
            status: l.status,
            count: 0,
          };
          cur.count += 1;
          buckets.set(sig, cur);
        }
        return [...buckets.values()].map((b) => ({
          wholesalerStoreId: b.wholesalerStoreId,
          status: b.status,
          _count: { _all: b.count },
        }));
      },
      async update(args) {
        touched = true;
        const w = args.where as { id: string };
        const data = args.data as Partial<MemLink>;
        const found = links.find((l) => l.id === w.id);
        if (!found) throw new Error("Link not found");
        Object.assign(found, data);
        return { ...found };
      },
      async updateMany(args) {
        touched = true;
        const w = (args.where ?? {}) as {
          wholesalerStoreId?: string;
          status?: string;
        };
        const data = args.data as Partial<MemLink>;
        let count = 0;
        for (const l of links) {
          if (
            (!w.wholesalerStoreId ||
              l.wholesalerStoreId === w.wholesalerStoreId) &&
            (!w.status || l.status === w.status)
          ) {
            Object.assign(l, data);
            count += 1;
          }
        }
        return { count };
      },
    },
    async $transaction<T>(fn: (tx: AdminWholesaleDbClient) => Promise<T>) {
      touched = true;
      return fn(db);
    },
    async getPlatformClonedOrderMetrics(): Promise<PlatformClonedOrderSummary> {
      touched = true;
      const orderIds = new Set<string>();
      let itemsSoldCount = 0;
      let confirmedGmv = 0;

      for (const order of orders) {
        if (!isConfirmedOrder(order)) continue;
        for (const item of order.items) {
          const prod = products.find((p) => p.id === item.productId);
          if (!prod || prod.sourceProductId === null) continue;
          orderIds.add(order.id);
          itemsSoldCount += item.quantity;
          const unit = item.discountPrice ?? item.price;
          confirmedGmv += unit * item.quantity;
        }
      }

      return {
        confirmedOrdersCount: orderIds.size,
        itemsSoldCount,
        confirmedGmv,
      };
    },
    async getWholesalerResellerOrderMetrics(
      wholesalerStoreId: string,
    ): Promise<ResellerClonedOrderSummary[]> {
      touched = true;
      const perReseller = new Map<
        string,
        { orderIds: Set<string>; gmv: number }
      >();

      for (const order of orders) {
        if (!isConfirmedOrder(order)) continue;
        for (const item of order.items) {
          const prod = products.find((p) => p.id === item.productId);
          if (
            !prod ||
            prod.sourceProductId === null ||
            prod.sourceStoreId !== wholesalerStoreId
          ) {
            continue;
          }
          const entry = perReseller.get(order.storeId) ?? {
            orderIds: new Set<string>(),
            gmv: 0,
          };
          entry.orderIds.add(order.id);
          entry.gmv += (item.discountPrice ?? item.price) * item.quantity;
          perReseller.set(order.storeId, entry);
        }
      }

      return [...perReseller.entries()].map(([resellerStoreId, stats]) => ({
        resellerStoreId,
        confirmedOrdersCount: stats.orderIds.size,
        confirmedGmv: stats.gmv,
      }));
    },
  };

  return {
    db,
    stores,
    products,
    links,
    orders,
    wasTouched: () => touched,
  };
}

function createFixture() {
  const adminActor: AdminWholesaleActor = {
    id: "admin-1",
    name: "Super Admin",
    email: "admin@sellexplore.shop",
    role: "SUPER_ADMIN",
  };

  const baseDate = new Date("2026-12-01T10:00:00.000Z");

  const mem = createInMemoryAdminWholesaleDb({
    users: [
      {
        id: "admin-1",
        name: "Super Admin",
        email: "admin@sellexplore.shop",
        phone: null,
      },
      {
        id: "u-w1",
        name: "Chidi Wholesale",
        email: "chidi@lagosbags.ng",
        phone: "08011112222",
      },
      {
        id: "u-w2",
        name: "Bola Fabrics",
        email: "bola@ankara.ng",
        phone: "08033334444",
      },
      {
        id: "u-reg",
        name: "Tunde Sneakers",
        email: "tunde@kicks.ng",
        phone: "08055556666",
      },
      {
        id: "u-susp",
        name: "Suspended Merchant",
        email: "bad@suspended.ng",
        phone: "08077778888",
      },
      {
        id: "u-r1",
        name: "Ada Reseller",
        email: "ada@shopada.ng",
        phone: "08099990000",
      },
      {
        id: "u-r2",
        name: "Kemi Boutique",
        email: "kemi@boutique.ng",
        phone: "08022223333",
      },
    ],
    stores: [
      {
        id: "store-w1",
        store_name: "Lagos Leather Wholesale",
        slug: "lagos-leather",
        logo: null,
        location: "Lagos",
        phone: "08011112222",
        contactEmail: "sales@lagosbags.ng",
        plan: "PRO",
        planStatus: "ACTIVE",
        isVerified: true,
        suspendedAt: null,
        suspendedReason: null,
        maintenanceMode: false,
        isApprovedWholesaler: true,
        isWholesaleSource: true,
        wholesaleCode: "LAGOS2026",
        wholesaleNote: "Min order 3 units.",
        wholesaleApprovedAt: baseDate,
        wholesaleApprovedBy: "admin-1",
        ownerId: "u-w1",
        createdAt: baseDate,
      },
      {
        id: "store-w2",
        store_name: "Bola Ankara Depot",
        slug: "bola-ankara",
        logo: null,
        location: "Abuja",
        phone: null,
        contactEmail: null,
        plan: "GROW",
        planStatus: "ACTIVE",
        isVerified: false,
        suspendedAt: null,
        suspendedReason: null,
        maintenanceMode: false,
        isApprovedWholesaler: true,
        isWholesaleSource: false,
        wholesaleCode: null,
        wholesaleNote: null,
        wholesaleApprovedAt: baseDate,
        wholesaleApprovedBy: "admin-1",
        ownerId: "u-w2",
        createdAt: baseDate,
      },
      {
        id: "store-reg",
        store_name: "Tunde Kicks Studio",
        slug: "tunde-kicks",
        logo: null,
        location: "Lagos",
        phone: "08055556666",
        contactEmail: "tunde@kicks.ng",
        plan: "GROW",
        planStatus: "ACTIVE",
        isVerified: true,
        suspendedAt: null,
        suspendedReason: null,
        maintenanceMode: false,
        isApprovedWholesaler: false,
        isWholesaleSource: false,
        wholesaleCode: null,
        wholesaleNote: null,
        wholesaleApprovedAt: null,
        wholesaleApprovedBy: null,
        ownerId: "u-reg",
        createdAt: baseDate,
      },
      {
        id: "store-susp",
        store_name: "Suspended Outlet",
        slug: "suspended-outlet",
        logo: null,
        location: "Kano",
        phone: "08077778888",
        contactEmail: null,
        plan: "FREE",
        planStatus: "ACTIVE",
        isVerified: false,
        suspendedAt: new Date("2026-11-20T00:00:00.000Z"),
        suspendedReason: "Policy violation",
        maintenanceMode: false,
        isApprovedWholesaler: false,
        isWholesaleSource: false,
        wholesaleCode: null,
        wholesaleNote: null,
        wholesaleApprovedAt: null,
        wholesaleApprovedBy: null,
        ownerId: "u-susp",
        createdAt: baseDate,
      },
      {
        id: "store-r1",
        store_name: "Ada Luxury Finds",
        slug: "ada-luxury",
        logo: null,
        location: "Lagos",
        phone: "08099990000",
        contactEmail: "ada@shopada.ng",
        plan: "PRO",
        planStatus: "ACTIVE",
        isVerified: false,
        suspendedAt: null,
        suspendedReason: null,
        maintenanceMode: false,
        isApprovedWholesaler: false,
        isWholesaleSource: false,
        wholesaleCode: null,
        wholesaleNote: null,
        wholesaleApprovedAt: null,
        wholesaleApprovedBy: null,
        ownerId: "u-r1",
        createdAt: baseDate,
      },
      {
        id: "store-r2",
        store_name: "Kemi Fashion Hub",
        slug: "kemi-fashion",
        logo: null,
        location: "Port Harcourt",
        phone: "08022223333",
        contactEmail: null,
        plan: "FREE",
        planStatus: "ACTIVE",
        isVerified: false,
        suspendedAt: null,
        suspendedReason: null,
        maintenanceMode: false,
        isApprovedWholesaler: false,
        isWholesaleSource: false,
        wholesaleCode: null,
        wholesaleNote: null,
        wholesaleApprovedAt: null,
        wholesaleApprovedBy: null,
        ownerId: "u-r2",
        createdAt: baseDate,
      },
    ],
    products: [
      {
        id: "p-w1-1",
        storeId: "store-w1",
        name: "Leather Tote Bag",
        slug: "leather-tote-bag",
        price: 25_000,
        wholesalePrice: 18_000,
        quantity: 30,
        availability: true,
        allowResellerClone: true,
        adminUnlistedAt: null,
        sourceProductId: null,
        sourceStoreId: null,
        categoryName: "Bags",
        thumbnailUrl: "https://cdn.example.com/tote.webp",
        createdAt: baseDate,
      },
      {
        id: "p-w1-2",
        storeId: "store-w1",
        name: "Private Limited Edition Clutch",
        slug: "limited-clutch",
        price: 45_000,
        wholesalePrice: null,
        quantity: 5,
        availability: true,
        allowResellerClone: false,
        adminUnlistedAt: null,
        sourceProductId: null,
        sourceStoreId: null,
        categoryName: "Bags",
        thumbnailUrl: null,
        createdAt: baseDate,
      },
      {
        id: "p-reg-1",
        storeId: "store-reg",
        name: "Air Runner Sneaker",
        slug: "air-runner-sneaker",
        price: 35_000,
        wholesalePrice: null,
        quantity: 12,
        availability: true,
        allowResellerClone: true,
        adminUnlistedAt: null,
        sourceProductId: null,
        sourceStoreId: null,
        categoryName: "Shoes",
        thumbnailUrl: null,
        createdAt: baseDate,
      },
      {
        id: "p-clone-r1",
        storeId: "store-r1",
        name: "Leather Tote Bag",
        slug: "leather-tote-bag",
        price: 23_000,
        wholesalePrice: null,
        quantity: 30,
        availability: true,
        allowResellerClone: false,
        adminUnlistedAt: null,
        sourceProductId: "p-w1-1",
        sourceStoreId: "store-w1",
        categoryName: "Bags",
        thumbnailUrl: "https://cdn.example.com/tote.webp",
        createdAt: baseDate,
      },
      {
        id: "p-clone-r2",
        storeId: "store-r2",
        name: "Leather Tote Bag",
        slug: "leather-tote-bag",
        price: 24_000,
        wholesalePrice: null,
        quantity: 30,
        availability: true,
        allowResellerClone: false,
        adminUnlistedAt: null,
        sourceProductId: "p-w1-1",
        sourceStoreId: "store-w1",
        categoryName: "Bags",
        thumbnailUrl: "https://cdn.example.com/tote.webp",
        createdAt: baseDate,
      },
    ],
    links: [
      {
        id: "link-1",
        wholesalerStoreId: "store-w1",
        resellerStoreId: "store-r1",
        markupType: "FIXED",
        markupValue: 5000,
        roundTo: 500,
        autoSyncStock: true,
        autoSyncPrice: true,
        status: "ACTIVE",
        lastSyncedAt: new Date("2026-12-05T15:00:00.000Z"),
        createdAt: baseDate,
      },
      {
        id: "link-2",
        wholesalerStoreId: "store-w1",
        resellerStoreId: "store-r2",
        markupType: "PERCENT",
        markupValue: 30,
        roundTo: 100,
        autoSyncStock: false,
        autoSyncPrice: false,
        status: "REVOKED",
        lastSyncedAt: null,
        createdAt: baseDate,
      },
    ],
    orders: [
      {
        id: "ord-1",
        storeId: "store-r1",
        status: "processing",
        paymentStatus: "paid",
        paymentMethod: "online",
        items: [
          {
            productId: "p-clone-r1",
            quantity: 2,
            price: 23_000,
            discountPrice: null,
          },
        ],
      },
      {
        id: "ord-2",
        storeId: "store-r2",
        status: "pending",
        paymentStatus: "pending",
        paymentMethod: "cash_on_delivery",
        items: [
          {
            productId: "p-clone-r2",
            quantity: 1,
            price: 24_000,
            discountPrice: 22_000,
          },
        ],
      },
      {
        // Cancelled order must be excluded from confirmed cloned orders/GMV
        id: "ord-cancelled",
        storeId: "store-r1",
        status: "cancelled",
        paymentStatus: "paid",
        paymentMethod: "online",
        items: [
          {
            productId: "p-clone-r1",
            quantity: 5,
            price: 23_000,
            discountPrice: null,
          },
        ],
      },
    ],
  });

  const auditLogs: AdminWholesaleAuditLoggerInput[] = [];
  const cacheCalls = {
    stores: [] as Array<{ storeId: string; slug: string }>,
    products: [] as string[],
    wholesale: [] as string[],
    adminCount: 0,
    paths: [] as string[],
  };

  const cache: AdminWholesaleCacheInvalidators = {
    invalidateStore: (storeId, slug) => {
      cacheCalls.stores.push({ storeId, slug });
    },
    invalidateProducts: (storeId) => {
      cacheCalls.products.push(storeId);
    },
    invalidateWholesale: (storeId) => {
      cacheCalls.wholesale.push(storeId);
    },
    invalidateAdmin: () => {
      cacheCalls.adminCount += 1;
    },
    revalidatePaths: (paths) => {
      cacheCalls.paths.push(...paths);
    },
  };

  const logAdminAction = async (entry: AdminWholesaleAuditLoggerInput) => {
    auditLogs.push(entry);
  };

  return {
    adminActor,
    mem,
    auditLogs,
    cacheCalls,
    cache,
    logAdminAction,
    requireAdmin: async () => adminActor,
  };
}

describe("Admin Wholesale RBAC rejection across all queries and actions", () => {
  it("rejects unauthenticated and non-admin callers on every query without touching DB", async () => {
    const callers = [
      {
        label: "unauthenticated",
        guard: async () => assertAdminWholesaleActor(null),
        expectedCode: "UNAUTHENTICATED",
      },
      {
        label: "SELLER role",
        guard: async () =>
          assertAdminWholesaleActor({ id: "u-seller", role: "SELLER" }),
        expectedCode: "FORBIDDEN",
      },
      {
        label: "USER role",
        guard: async () =>
          assertAdminWholesaleActor({ id: "u-buyer", role: "USER" }),
        expectedCode: "FORBIDDEN",
      },
    ] as const;

    for (const caller of callers) {
      const fx = createFixture();

      await assert.rejects(
        () =>
          executeGetAdminWholesaleOverview(
            { search: "lagos" },
            { requireAdmin: caller.guard, db: fx.mem.db },
          ),
        (err: unknown) =>
          err instanceof AdminWholesaleAuthError &&
          err.code === caller.expectedCode,
        `Overview query should reject ${caller.label}`,
      );

      await assert.rejects(
        () =>
          executeSearchStoresForWholesalerPromotion("tunde", {
            requireAdmin: caller.guard,
            db: fx.mem.db,
          }),
        (err: unknown) =>
          err instanceof AdminWholesaleAuthError &&
          err.code === caller.expectedCode,
        `Promotable stores search should reject ${caller.label}`,
      );

      await assert.rejects(
        () =>
          executeGetAdminWholesalerDetail("store-w1", {
            requireAdmin: caller.guard,
            db: fx.mem.db,
          }),
        (err: unknown) =>
          err instanceof AdminWholesaleAuthError &&
          err.code === caller.expectedCode,
        `Wholesaler detail query should reject ${caller.label}`,
      );

      assert.equal(
        fx.mem.wasTouched(),
        false,
        `DB must not be touched for rejected ${caller.label} query`,
      );
    }
  });

  it("rejects unauthenticated and non-admin callers on every management action without DB/audit/cache side effects", async () => {
    const callers = [
      {
        guard: async () => assertAdminWholesaleActor(null),
        expectedCode: "UNAUTHENTICATED" as const,
        expectedStatus: 401,
      },
      {
        guard: async () =>
          assertAdminWholesaleActor({ id: "seller-1", role: "SELLER" }),
        expectedCode: "FORBIDDEN" as const,
        expectedStatus: 403,
      },
      {
        guard: async () =>
          assertAdminWholesaleActor({ id: "user-1", role: "USER" }),
        expectedCode: "FORBIDDEN" as const,
        expectedStatus: 403,
      },
    ];

    for (const caller of callers) {
      const fx = createFixture();
      const deps = {
        requireAdmin: caller.guard,
        db: fx.mem.db,
        logAdminAction: fx.logAdminAction,
        cache: fx.cache,
      };

      const r1 = await executeSetStoreWholesalerStatus(
        { storeId: "store-reg", approved: true },
        deps,
      );
      assert.equal(r1.success, false);
      if (!r1.success) {
        assert.equal(r1.code, caller.expectedCode);
        assert.equal(r1.status, caller.expectedStatus);
      }

      const r2 = await executeAdminUpdateWholesalerSettings(
        { storeId: "store-w1", isWholesaleSource: false },
        deps,
      );
      assert.equal(r2.success, false);
      if (!r2.success) {
        assert.equal(r2.code, caller.expectedCode);
        assert.equal(r2.status, caller.expectedStatus);
      }

      const r3 = await executeAdminUpdateResellerLinkStatus(
        { linkId: "link-1", status: "PAUSED" },
        deps,
      );
      assert.equal(r3.success, false);
      if (!r3.success) {
        assert.equal(r3.code, caller.expectedCode);
        assert.equal(r3.status, caller.expectedStatus);
      }

      const r4 = await executeAdminForceSyncWholesaler("store-w1", deps);
      assert.equal(r4.success, false);
      if (!r4.success) {
        assert.equal(r4.code, caller.expectedCode);
        assert.equal(r4.status, caller.expectedStatus);
      }

      assert.equal(fx.mem.wasTouched(), false);
      assert.equal(fx.auditLogs.length, 0);
      assert.equal(fx.cacheCalls.adminCount, 0);
    }
  });

  it("guards every exported server query and action with requireAdmin before Prisma/service/cache", () => {
    const queriesSource = fs.readFileSync(
      path.join(process.cwd(), "src/lib/admin/wholesale.queries.ts"),
      "utf8",
    );
    for (const fnName of [
      "getAdminWholesaleOverview",
      "searchStoresForWholesalerPromotion",
      "getAdminWholesalerDetail",
    ]) {
      const start = queriesSource.indexOf(`export async function ${fnName}`);
      assert.ok(start >= 0, `${fnName} must be exported`);
      const nextExport = queriesSource.indexOf(
        "export async function ",
        start + 1,
      );
      const body = queriesSource.slice(
        start,
        nextExport > start ? nextExport : undefined,
      );
      const authIdx = body.indexOf("await requireAdmin(");
      const execIdx = body.indexOf("execute");
      assert.ok(authIdx >= 0, `${fnName} must call await requireAdmin()`);
      assert.ok(
        execIdx > authIdx,
        `${fnName} must call requireAdmin() before executing query`,
      );
    }

    const actionsSource = fs.readFileSync(
      path.join(process.cwd(), "src/actions/admin-wholesale.actions.ts"),
      "utf8",
    );
    assert.ok(
      actionsSource.startsWith('"use server";'),
      "admin-wholesale.actions.ts must have 'use server' directive",
    );
    for (const fnName of [
      "setStoreWholesalerStatusAction",
      "adminUpdateWholesalerSettingsAction",
      "adminUpdateResellerLinkStatusAction",
      "adminForceSyncWholesalerAction",
    ]) {
      const start = actionsSource.indexOf(`export async function ${fnName}`);
      assert.ok(start >= 0, `${fnName} must be exported`);
      const nextExport = actionsSource.indexOf(
        "export async function ",
        start + 1,
      );
      const body = actionsSource.slice(
        start,
        nextExport > start ? nextExport : undefined,
      );
      const authIdx = body.indexOf("await requireAdmin(");
      const execIdx = body.indexOf("execute");
      assert.ok(authIdx >= 0, `${fnName} must call await requireAdmin()`);
      assert.ok(
        execIdx > authIdx,
        `${fnName} must call requireAdmin() before executing mutation`,
      );
    }

    assert.ok(actionsSource.includes("logAdminAction("));
    assert.ok(actionsSource.includes("invalidateStoreShell("));
    assert.ok(actionsSource.includes("invalidateProduct("));
    assert.ok(actionsSource.includes("invalidateWholesaleStore("));
    assert.ok(actionsSource.includes("invalidateAdminWholesale("));
    assert.ok(actionsSource.includes("invalidateAdminAnalytics("));
  });
});

describe("Admin Wholesale promotion, revocation, settings, links, and force sync", () => {
  it("promotes a registered store, sets approval metadata, optionally enables source, and blocks suspended stores", async () => {
    const fx = createFixture();
    const fixedNow = new Date("2026-12-06T16:55:00.000Z");

    // Suspended store must be blocked from promotion
    const blocked = await executeSetStoreWholesalerStatus(
      {
        storeId: "store-susp",
        approved: true,
        enableSourceImmediately: true,
      },
      {
        requireAdmin: fx.requireAdmin,
        db: fx.mem.db,
        logAdminAction: fx.logAdminAction,
        cache: fx.cache,
        now: () => fixedNow,
      },
    );
    assert.equal(blocked.success, false);
    if (!blocked.success) {
      assert.equal(blocked.code, "STORE_SUSPENDED");
      assert.equal(blocked.status, 400);
    }
    const suspRow = fx.mem.stores.find((s) => s.id === "store-susp")!;
    assert.equal(suspRow.isApprovedWholesaler, false);
    assert.equal(suspRow.wholesaleApprovedAt, null);
    assert.equal(suspRow.wholesaleApprovedBy, null);
    assert.equal(fx.auditLogs.length, 0);

    // Promote healthy registered store with enableSourceImmediately & wholesaleNote
    const promoted = await executeSetStoreWholesalerStatus(
      {
        storeId: "store-reg",
        approved: true,
        enableSourceImmediately: true,
        wholesaleNote: "Bulk pricing starts at 5 pairs.",
      },
      {
        requireAdmin: fx.requireAdmin,
        db: fx.mem.db,
        logAdminAction: fx.logAdminAction,
        cache: fx.cache,
        now: () => fixedNow,
      },
    );

    assert.equal(promoted.success, true);
    if (promoted.success) {
      assert.equal(promoted.storeId, "store-reg");
      assert.equal(promoted.isApprovedWholesaler, true);
      assert.equal(promoted.isWholesaleSource, true);
      assert.equal(promoted.wholesaleApprovedAt, fixedNow.toISOString());
      assert.equal(promoted.wholesaleApprovedBy, "admin-1");
      assert.equal(promoted.wholesaleNote, "Bulk pricing starts at 5 pairs.");
      assert.equal(promoted.pausedLinksCount, 0);
    }

    const updatedStore = fx.mem.stores.find((s) => s.id === "store-reg")!;
    assert.equal(updatedStore.isApprovedWholesaler, true);
    assert.equal(updatedStore.isWholesaleSource, true);
    assert.equal(
      updatedStore.wholesaleApprovedAt?.toISOString(),
      fixedNow.toISOString(),
    );
    assert.equal(updatedStore.wholesaleApprovedBy, "admin-1");

    assert.equal(fx.auditLogs.length, 1);
    assert.equal(fx.auditLogs[0].action, "WHOLESALER_APPROVED");
    assert.equal(fx.auditLogs[0].targetId, "store-reg");
    assert.equal(fx.cacheCalls.adminCount, 1);
    assert.ok(fx.cacheCalls.stores.some((s) => s.storeId === "store-reg"));
    assert.ok(fx.cacheCalls.products.includes("store-reg"));
    assert.ok(fx.cacheCalls.wholesale.includes("store-reg"));
  });

  it("revokes wholesaler status, disables source, pauses ACTIVE links only, preserves history, and invalidates reseller caches", async () => {
    const fx = createFixture();
    const initialLinkCount = fx.mem.links.length;
    const initialProductCount = fx.mem.products.length;
    const initialOrderCount = fx.mem.orders.length;

    const revoked = await executeSetStoreWholesalerStatus(
      { storeId: "store-w1", approved: false },
      {
        requireAdmin: fx.requireAdmin,
        db: fx.mem.db,
        logAdminAction: fx.logAdminAction,
        cache: fx.cache,
      },
    );

    assert.equal(revoked.success, true);
    if (revoked.success) {
      assert.equal(revoked.isApprovedWholesaler, false);
      assert.equal(revoked.isWholesaleSource, false);
      assert.equal(revoked.pausedLinksCount, 1);
      assert.deepEqual(revoked.affectedResellerStoreIds, ["store-r1"]);
    }

    // Store flags flipped
    const w1 = fx.mem.stores.find((s) => s.id === "store-w1")!;
    assert.equal(w1.isApprovedWholesaler, false);
    assert.equal(w1.isWholesaleSource, false);

    // ACTIVE link paused; already-REVOKED link left intact; ZERO rows deleted
    assert.equal(fx.mem.links.length, initialLinkCount);
    assert.equal(fx.mem.products.length, initialProductCount);
    assert.equal(fx.mem.orders.length, initialOrderCount);
    assert.equal(
      fx.mem.links.find((l) => l.id === "link-1")?.status,
      "PAUSED",
    );
    assert.equal(
      fx.mem.links.find((l) => l.id === "link-2")?.status,
      "REVOKED",
    );

    // Both wholesaler and affected reseller caches invalidated
    assert.ok(fx.cacheCalls.stores.some((s) => s.storeId === "store-w1"));
    assert.ok(fx.cacheCalls.stores.some((s) => s.storeId === "store-r1"));
    assert.ok(fx.cacheCalls.products.includes("store-r1"));
    assert.ok(fx.cacheCalls.wholesale.includes("store-r1"));
    assert.equal(fx.cacheCalls.adminCount, 1);

    assert.equal(fx.auditLogs.length, 1);
    assert.equal(fx.auditLogs[0].action, "WHOLESALER_REVOKED");
  });

  it("updates wholesaler settings cleanly and validates invite code & approval preconditions", async () => {
    const fx = createFixture();
    const deps = {
      requireAdmin: fx.requireAdmin,
      db: fx.mem.db,
      logAdminAction: fx.logAdminAction,
      cache: fx.cache,
    };

    // Cannot enable source on non-approved store
    const unapproved = await executeAdminUpdateWholesalerSettings(
      { storeId: "store-reg", isWholesaleSource: true },
      deps,
    );
    assert.equal(unapproved.success, false);
    if (!unapproved.success) {
      assert.equal(unapproved.code, "WHOLESALER_NOT_APPROVED");
    }

    // Invalid invite code rejected
    const badCode = await executeAdminUpdateWholesalerSettings(
      { storeId: "store-w1", wholesaleCode: "no spaces!" },
      deps,
    );
    assert.equal(badCode.success, false);
    if (!badCode.success) {
      assert.equal(badCode.code, "INVALID_WHOLESALE_CODE");
    }

    // Valid update pauses live source, rotates invite code, and updates note
    const ok = await executeAdminUpdateWholesalerSettings(
      {
        storeId: "store-w1",
        isWholesaleSource: false,
        wholesaleCode: "VIP_2027",
        wholesaleNote: "Updated terms: dispatch in 24h.",
      },
      deps,
    );
    assert.equal(ok.success, true);
    if (ok.success) {
      assert.equal(ok.isWholesaleSource, false);
      assert.equal(ok.wholesaleCode, "VIP_2027");
      assert.equal(ok.maskedWholesaleCode, "VI••••27");
      assert.equal(ok.wholesaleNote, "Updated terms: dispatch in 24h.");
    }
    assert.equal(fx.auditLogs[0].action, "WHOLESALER_SETTINGS_UPDATED");
  });

  it("pauses, revokes, and reactivates reseller links cleanly with dual-store cache invalidation", async () => {
    const fx = createFixture();
    const deps = {
      requireAdmin: fx.requireAdmin,
      db: fx.mem.db,
      logAdminAction: fx.logAdminAction,
      cache: fx.cache,
    };

    // Pause ACTIVE link
    const paused = await executeAdminUpdateResellerLinkStatus(
      { linkId: "link-1", status: "PAUSED" },
      deps,
    );
    assert.equal(paused.success, true);
    if (paused.success) {
      assert.equal(paused.previousStatus, "ACTIVE");
      assert.equal(paused.status, "PAUSED");
    }
    assert.equal(
      fx.mem.links.find((l) => l.id === "link-1")?.status,
      "PAUSED",
    );
    assert.ok(fx.cacheCalls.stores.some((s) => s.storeId === "store-w1"));
    assert.ok(fx.cacheCalls.stores.some((s) => s.storeId === "store-r1"));
    assert.ok(fx.cacheCalls.wholesale.includes("store-w1"));
    assert.ok(fx.cacheCalls.wholesale.includes("store-r1"));

    // Revoke link
    const revoked = await executeAdminUpdateResellerLinkStatus(
      { linkId: "link-1", status: "REVOKED" },
      deps,
    );
    assert.equal(revoked.success, true);
    assert.equal(
      fx.mem.links.find((l) => l.id === "link-1")?.status,
      "REVOKED",
    );

    // Invalid status rejected
    const bad = await executeAdminUpdateResellerLinkStatus(
      {
        linkId: "link-1",
        status: "DELETED" as unknown as "ACTIVE",
      },
      deps,
    );
    assert.equal(bad.success, false);
    if (!bad.success) {
      assert.equal(bad.code, "INVALID_STATUS");
    }

    assert.equal(
      fx.auditLogs.filter(
        (a) => a.action === "WHOLESALE_RESELLER_LINK_STATUS_UPDATED",
      ).length,
      2,
    );
  });

  it("force-syncs an approved wholesaler via bounded sync service and returns synced count + timestamp", async () => {
    const fx = createFixture();
    const fixedNow = new Date("2026-12-06T17:00:00.000Z");
    let receivedBatchSize: number | undefined;

    const synced = await executeAdminForceSyncWholesaler("store-w1", {
      requireAdmin: fx.requireAdmin,
      db: fx.mem.db,
      logAdminAction: fx.logAdminAction,
      cache: fx.cache,
      now: () => fixedNow,
      syncAllSourceProductsForWholesaler: async (_storeId, opts) => {
        receivedBatchSize = opts?.batchSize;
        return { totalSyncedCount: 7, sourceProductCount: 2 };
      },
    });

    assert.equal(synced.success, true);
    if (synced.success) {
      assert.equal(synced.wholesalerStoreId, "store-w1");
      assert.equal(synced.syncedCount, 7);
      assert.equal(synced.sourceProductCount, 2);
      assert.equal(synced.syncedAt, fixedNow.toISOString());
    }
    assert.equal(receivedBatchSize, SYNC_BATCH_SIZE);
    assert.equal(fx.auditLogs[0].action, "WHOLESALER_CATALOG_FORCE_SYNCED");

    // Non-approved store cannot be force-synced
    const denied = await executeAdminForceSyncWholesaler("store-reg", {
      requireAdmin: fx.requireAdmin,
      db: fx.mem.db,
      logAdminAction: fx.logAdminAction,
      cache: fx.cache,
    });
    assert.equal(denied.success, false);
    if (!denied.success) {
      assert.equal(denied.code, "WHOLESALER_NOT_APPROVED");
    }
  });
});

describe("Admin Wholesale overview & detail query engine", () => {
  it("computes accurate KPIs, filters wholesalers, masks invite codes, and returns promotable stores on search", async () => {
    const fx = createFixture();

    const overview = await executeGetAdminWholesaleOverview(
      { search: "tunde", filter: "all" },
      { requireAdmin: fx.requireAdmin, db: fx.mem.db },
    );

    // KPIs: 2 approved, 1 active source, 1 active link, 2 cloned products, 2 confirmed cloned orders (46k + 22k = 68k)
    assert.equal(overview.kpis.approvedWholesalersCount, 2);
    assert.equal(overview.kpis.activeWholesaleSourcesCount, 1);
    assert.equal(overview.kpis.totalActiveResellerLinksCount, 1);
    assert.equal(overview.kpis.totalClonedProductsCount, 2);
    assert.equal(overview.kpis.clonedOrdersCount, 2);
    assert.equal(overview.kpis.clonedItemsSoldCount, 3);
    assert.equal(overview.kpis.clonedOrdersGmv, 68_000);

    // Promotable stores matched "tunde" (non-wholesaler only)
    assert.equal(overview.promotableStores.length, 1);
    assert.equal(overview.promotableStores[0].storeId, "store-reg");
    assert.equal(overview.promotableStores[0].productsCount, 1);
    assert.equal(overview.promotableStores[0].plan, "GROW");
    assert.equal(overview.promotableStores[0].isSuspended, false);

    // Unfiltered overview returns both approved wholesalers with accurate counts
    const allView = await executeGetAdminWholesaleOverview(
      { filter: "all" },
      { requireAdmin: fx.requireAdmin, db: fx.mem.db },
    );
    assert.equal(allView.wholesalers.length, 2);
    assert.equal(allView.promotableStores.length, 0);

    const w1Row = allView.wholesalers.find((w) => w.storeId === "store-w1")!;
    assert.equal(w1Row.isWholesaleSource, true);
    assert.equal(w1Row.hasWholesaleCode, true);
    assert.equal(w1Row.maskedWholesaleCode, "LA•••••26");
    assert.equal(w1Row.wholesaleCode, "LAGOS2026");
    assert.equal(w1Row.eligibleProductsCount, 1);
    assert.equal(w1Row.totalOriginalProductsCount, 2);
    assert.equal(w1Row.activeResellersCount, 1);
    assert.equal(w1Row.pausedResellersCount, 0);
    assert.equal(w1Row.revokedResellersCount, 1);
    assert.equal(w1Row.totalClonedProductsCount, 2);
    assert.ok(w1Row.ownerWhatsappUrl?.startsWith("https://wa.me/2348011112222"));

    // Active filter returns only active wholesale sources
    const activeOnly = await executeGetAdminWholesaleOverview(
      { filter: "active" },
      { requireAdmin: fx.requireAdmin, db: fx.mem.db },
    );
    assert.equal(activeOnly.wholesalers.length, 1);
    assert.equal(activeOnly.wholesalers[0].storeId, "store-w1");

    // Dedicated promotable search helper excludes already-approved wholesalers
    const promoSearch = await executeSearchStoresForWholesalerPromotion(
      "suspended",
      { requireAdmin: fx.requireAdmin, db: fx.mem.db },
    );
    assert.equal(promoSearch.length, 1);
    assert.equal(promoSearch[0].storeId, "store-susp");
    assert.equal(promoSearch[0].isSuspended, true);

    assert.equal(maskWholesaleCode("AB12"), "••••");
    assert.equal(maskWholesaleCode(null), null);
    assert.equal(parseAdminWholesaleFilter("PAUSED"), "paused");
    assert.equal(parseAdminWholesaleFilter("invalid"), "all");
    assert.equal(buildAdminWhatsAppUrl(""), null);
  });

  it("loads full wholesaler detail with eligible vs excluded products, clone URL, and connected resellers metrics", async () => {
    const fx = createFixture();

    const detail = await executeGetAdminWholesalerDetail("store-w1", {
      requireAdmin: fx.requireAdmin,
      db: fx.mem.db,
    });

    assert.ok(detail);
    assert.equal(detail.wholesaler.storeId, "store-w1");
    assert.equal(detail.wholesaler.clonePath, "/clone/lagos-leather");
    assert.equal(
      detail.wholesaler.canonicalWholesalePath,
      "/wholesale/lagos-leather",
    );
    assert.ok(detail.wholesaler.cloneUrl.endsWith("/clone/lagos-leather"));
    assert.equal(detail.wholesaler.approvedByAdmin?.id, "admin-1");
    assert.ok(
      detail.wholesaler.owner.whatsappUrl?.startsWith(
        "https://wa.me/2348011112222",
      ),
    );

    assert.equal(detail.eligibleProducts.length, 1);
    assert.equal(detail.excludedProducts.length, 1);
    assert.equal(detail.eligibleProducts[0].title, "Leather Tote Bag");
    assert.equal(detail.eligibleProducts[0].retailPrice, 25_000);
    assert.equal(detail.eligibleProducts[0].wholesalePrice, 18_000);
    assert.equal(detail.eligibleProducts[0].stock, 30);
    assert.equal(detail.eligibleProducts[0].clonedByResellersCount, 2);

    assert.equal(detail.resellers.length, 2);
    const r1 = detail.resellers.find((r) => r.resellerStoreId === "store-r1")!;
    assert.equal(r1.planTier, "PRO");
    assert.equal(r1.clonedProductsCount, 1);
    assert.equal(r1.markupType, "FIXED");
    assert.equal(r1.markupValue, 5000);
    assert.equal(r1.roundTo, 500);
    assert.equal(r1.autoSyncStock, true);
    assert.equal(r1.autoSyncPrice, true);
    assert.equal(r1.status, "ACTIVE");
    assert.equal(r1.clonedOrdersCount, 1);
    assert.equal(r1.clonedOrdersGmv, 46_000);
    assert.ok(r1.ownerWhatsappUrl?.startsWith("https://wa.me/2348099990000"));

    assert.equal(detail.counts.totalClonedOrdersCount, 2);
    assert.equal(detail.counts.totalClonedOrdersGmv, 68_000);
  });
});
