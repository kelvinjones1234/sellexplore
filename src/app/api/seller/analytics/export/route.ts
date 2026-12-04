import { NextResponse } from "next/server";

import { buildProductsCsv } from "@/src/lib/analytics/csv";
import { getVendorAnalyticsForCurrentStore } from "@/src/lib/analytics/queries";

export const dynamic = "force-dynamic";

/**
 * Pro-only CSV export of the seller's product analytics. The store is derived
 * from the signed-in session; no store identifier is read from the request.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const result = await getVendorAnalyticsForCurrentStore({
    range: url.searchParams.get("range") ?? undefined,
    from: url.searchParams.get("from") ?? undefined,
    to: url.searchParams.get("to") ?? undefined,
  });

  if (!result.success) {
    const status =
      result.code === "UNAUTHENTICATED" ? 401 : result.code === "NO_STORE" ? 404 : 403;
    return NextResponse.json({ error: result.error }, { status });
  }

  if (!result.data.store.hasProAnalytics) {
    return NextResponse.json(
      { error: "CSV export is available on the Pro plan.", code: "PLAN_REQUIRED" },
      { status: 403 },
    );
  }

  const csv = buildProductsCsv(result.data.products.items);
  const { range } = result.data;
  const filename = `sellexplore-products-${range.effective}-${range.to}.csv`;

  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
