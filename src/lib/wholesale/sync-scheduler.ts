// src/lib/wholesale/sync-scheduler.ts
// Non-blocking Next.js `after()` wrapper for wholesale stock/price sync tasks.
// Isolated from `sync.service.ts` so unit tests running under Node's test
// loader do not import `next/server`.

import { after } from "next/server";
import {
  syncAllSourceProductsForWholesaler,
  syncClonedProductsForSource,
  syncClonedProductsForSources,
  syncWholesaleOrderStockChange,
  type SyncClonedProductsOptions,
} from "./sync.service";

/**
 * Schedules a wholesale sync task via Next.js `after()` with structured error
 * logging so sync failures never break checkout, webhook, or catalog mutations.
 */
export function scheduleWholesaleSyncTask(
  task: () => Promise<unknown>,
  context: Record<string, unknown> = {},
): void {
  const safeRun = async () => {
    try {
      await task();
    } catch (error) {
      console.error(
        JSON.stringify({
          event: "wholesale_sync_unhandled_error",
          ...context,
          errorMessage:
            error instanceof Error ? error.message : String(error),
        }),
      );
    }
  };

  try {
    after(safeRun);
  } catch {
    // Fallback if invoked outside a Next.js request scope (e.g. instrumentation/tests).
    void safeRun();
  }
}

export function scheduleWholesaleProductSync(
  sourceProductId: string,
  options: SyncClonedProductsOptions = {},
): void {
  scheduleWholesaleSyncTask(
    () =>
      syncClonedProductsForSource(sourceProductId, {
        invalidationSource: "route",
        ...options,
      }),
    { scope: "source_product", sourceProductId },
  );
}

export function scheduleWholesaleProductsSync(
  sourceProductIds: readonly string[],
  options: SyncClonedProductsOptions = {},
): void {
  if (sourceProductIds.length === 0) return;
  scheduleWholesaleSyncTask(
    () =>
      syncClonedProductsForSources(sourceProductIds, {
        invalidationSource: "route",
        ...options,
      }),
    { scope: "source_products", count: sourceProductIds.length },
  );
}

export function scheduleWholesaleOrderStockSync(
  storeId: string,
  productIds: readonly string[],
): void {
  if (!storeId || productIds.length === 0) return;
  scheduleWholesaleSyncTask(
    () =>
      syncWholesaleOrderStockChange(storeId, productIds, {
        invalidationSource: "route",
      }),
    { scope: "order_stock", storeId, productCount: productIds.length },
  );
}

export function scheduleWholesalerCatalogSync(wholesalerStoreId: string): void {
  if (!wholesalerStoreId) return;
  scheduleWholesaleSyncTask(
    () =>
      syncAllSourceProductsForWholesaler(wholesalerStoreId, {
        includePriceSync: false,
        invalidationSource: "route",
      }),
    { scope: "wholesaler_catalog", wholesalerStoreId },
  );
}
