"use server";

import { prisma } from "@/src/lib/prisma";
import { getCachedStoreDeliveryAreas } from "@/src/lib/cache/queries";
import {
  flattenOptions,
  type RawOption,
} from "@/src/storefront-core/product";

export interface CartPriceRefreshInput {
  id: string;
  selectedOption: string;
}

export interface CartPriceRefreshResult {
  id: string;
  name: string;
  price: number;
  discountPrice: number | null;
  effectivePrice: number;
  quantity: number;
  available: boolean;
}

/**
 * Reconciles the client-side cart against the live catalog: current price,
 * discount price, per-option price override and available stock. The cart
 * stores a snapshot at add-to-cart time; this returns what the item costs
 * *now* so the checkout UI never shows stale pricing.
 */
export async function refreshCartPricesAction(
  storeSlug: string,
  items: CartPriceRefreshInput[],
): Promise<
  | { success: true; items: CartPriceRefreshResult[] }
  | { success: false; error: string }
> {
  try {
    if (!Array.isArray(items) || items.length === 0) {
      return { success: true, items: [] };
    }
    if (items.length > 100) {
      return { success: false, error: "Too many cart items requested." };
    }

    const store = await prisma.store.findUnique({
      where: { slug: storeSlug },
      select: { id: true, suspendedAt: true },
    });
    if (!store) return { success: false, error: "Store not found." };
    if (store.suspendedAt) {
      return { success: false, error: "This store is currently unavailable." };
    }

    const ids = [...new Set(items.map((i) => i.id))];
    const products = await prisma.product.findMany({
      where: { id: { in: ids }, storeId: store.id },
      select: {
        id: true,
        name: true,
        price: true,
        discountPrice: true,
        quantity: true,
        availability: true,
        adminUnlistedAt: true,
        options: true,
      },
    });

    const productMap = new Map(products.map((p) => [p.id, p]));

    const refreshed: CartPriceRefreshResult[] = items.map((item) => {
      const product = productMap.get(item.id);
      if (!product || product.adminUnlistedAt) {
        return {
          id: item.id,
          name: "Unavailable",
          price: 0,
          discountPrice: null,
          effectivePrice: 0,
          quantity: 0,
          available: false,
        };
      }

      let effectivePrice = Number(product.discountPrice ?? product.price);

      // Variant options can carry an absolute price override (e.g. "Red:100").
      if (item.selectedOption && item.selectedOption !== "default") {
        const flat = flattenOptions(product.options as RawOption[] | null | undefined);
        const option = flat.find((o) => o.name === item.selectedOption);
        if (option && option.price > 0) effectivePrice = option.price;
      }

      return {
        id: product.id,
        name: product.name,
        price: Number(product.price),
        discountPrice:
          product.discountPrice != null ? Number(product.discountPrice) : null,
        effectivePrice,
        quantity: product.quantity,
        available: product.availability && product.quantity > 0,
      };
    });

    return { success: true, items: refreshed };
  } catch (error) {
    console.error("refreshCartPrices", error);
    return { success: false, error: "Could not refresh cart prices." };
  }
}

export async function getPublicStoreCheckoutConfigAction(storeSlug: string) {
  try {
    const store = await prisma.store.findUnique({
      where: { slug: storeSlug },
      select: {
        id: true,
        suspendedAt: true,
        bachsAccountId: true,
        bachsChargesEnabled: true,
      },
    });

    if (!store) {
      throw new Error("Store not found");
    }
    if (store.suspendedAt) {
      return {
        success: false as const,
        onlinePaymentsEnabled: false,
        areas: [],
        error: "This store is currently unavailable.",
      };
    }

    const areas = await getCachedStoreDeliveryAreas(store.id);

    return {
      success: true as const,
      onlinePaymentsEnabled: Boolean(
        store.bachsAccountId && store.bachsChargesEnabled,
      ),
      areas: areas.map((area) => ({
        id: area.id,
        label: area.location,
        fee: area.deliveryFee,
      })),
    };
  } catch (error) {
    console.error("Error fetching store checkout config:", error);
    return {
      success: false as const,
      onlinePaymentsEnabled: false,
      areas: [],
      error: "Failed to load checkout options.",
    };
  }
}