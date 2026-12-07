// src/lib/admin/wholesale.queries.ts
// Server-side Admin Wholesale Query Engine.
// Every exported query strictly enforces admin RBAC via `requireAdmin()` before
// touching Prisma or returning platform wholesale data.

import { requireAdmin } from "@/src/lib/admin/auth";
import {
  executeGetAdminWholesaleOverview,
  executeGetAdminWholesalerDetail,
  executeSearchStoresForWholesalerPromotion,
  type AdminPromotableStoreRow,
  type AdminWholesaleOverviewParams,
  type AdminWholesaleOverviewResult,
  type AdminWholesalerDetailResult,
} from "./wholesale.service";

export {
  ADMIN_WHOLESALE_FILTERS,
  AdminWholesaleAuthError,
  assertAdminWholesaleActor,
  buildAdminWhatsAppUrl,
  isValidWholesaleLinkStatus,
  maskWholesaleCode,
  normalizeAdminWholesaleCode,
  normalizeAdminWholesaleNote,
  parseAdminWholesaleFilter,
  type AdminConnectedResellerRow,
  type AdminPromotableStoreRow,
  type AdminWholesaleActor,
  type AdminWholesaleFilter,
  type AdminWholesaleKpis,
  type AdminWholesaleOverviewParams,
  type AdminWholesaleOverviewResult,
  type AdminWholesalerDetailCounts,
  type AdminWholesalerDetailResult,
  type AdminWholesalerProductRow,
  type AdminWholesalerProfile,
  type AdminWholesalerSummaryRow,
} from "./wholesale.service";

/**
 * Loads platform-wide Wholesale KPIs, approved wholesalers list (filtered by
 * status/search), and matching non-wholesaler promotable stores when `search`
 * is provided. Strictly guarded by server-side admin RBAC.
 */
export async function getAdminWholesaleOverview(
  params: AdminWholesaleOverviewParams = {},
): Promise<AdminWholesaleOverviewResult> {
  const actor = await requireAdmin();
  return executeGetAdminWholesaleOverview(params, {
    requireAdmin: async () => actor,
  });
}

/**
 * Lightweight search returning non-wholesaler registered stores so an admin can
 * locate and promote any eligible store to Wholesaler in one tap.
 * Strictly guarded by server-side admin RBAC.
 */
export async function searchStoresForWholesalerPromotion(
  query: string,
  options?: { limit?: number; includeEmptyQuery?: boolean },
): Promise<AdminPromotableStoreRow[]> {
  const actor = await requireAdmin();
  return executeSearchStoresForWholesalerPromotion(
    query,
    { requireAdmin: async () => actor },
    options,
  );
}

/**
 * Loads the full admin detail view for a single wholesaler store: profile,
 * clone URL, eligible vs. excluded original products with clone counts, and
 * every connected WholesaleResellerLink with markup, sync flags, and cloned
 * order counts. Strictly guarded by server-side admin RBAC.
 */
export async function getAdminWholesalerDetail(
  wholesalerStoreId: string,
): Promise<AdminWholesalerDetailResult | null> {
  const actor = await requireAdmin();
  return executeGetAdminWholesalerDetail(wholesalerStoreId, {
    requireAdmin: async () => actor,
  });
}
