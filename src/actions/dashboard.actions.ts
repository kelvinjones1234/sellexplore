"use server";

import { requireAuthStore } from "@/src/lib/auth";
import { errorMessage } from "@/src/lib/error-message";
import {
  getSellerDashboardData,
  parseSellerDashboardRange,
  type SellerDashboardData,
} from "@/src/lib/seller/dashboard-overview";

/**
 * Loads the authenticated seller's dashboard overview for the requested timeframe.
 */
export async function getSellerDashboardAction(rawRange?: string): Promise<
  | { success: true; data: SellerDashboardData }
  | { success: false; error: string }
> {
  try {
    const auth = await requireAuthStore();
    if (!auth.success) {
      return { success: false, error: auth.error };
    }

    const range = parseSellerDashboardRange(rawRange);
    const data = await getSellerDashboardData({
      userId: auth.user.id,
      preferredStoreId: auth.store.id,
      range,
    });

    if (!data) {
      return { success: false, error: "Store dashboard data not found." };
    }

    return { success: true, data };
  } catch (error: unknown) {
    return {
      success: false,
      error: errorMessage(error, "Unable to load your dashboard metrics."),
    };
  }
}
