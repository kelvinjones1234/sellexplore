import { NextResponse } from "next/server";

import { buildProductsCsv } from "@/src/lib/analytics/csv";
import { getVendorAnalyticsForCurrentStore } from "@/src/lib/analytics/queries";
import { checkRateLimit, getClientIp } from "@/src/lib/auth/rate-limit";

export const dynamic = "force-dynamic";

/**
 * Pro-only CSV export of the seller's product analytics. The store is derived
 * from the signed-in session; no store identifier is read from the request.
 */
export async function GET(request: Request) {
  const ip = getClientIp(request.headers);
  const ipRate = checkRateLimit("analytics:export:ip", ip, 20, 60_000);
  if (!ipRate.allowed) {
    return NextResponse.json(
      { error: "Too many export requests. Please wait a moment." },
      {
        status: 429,
        headers: { "Retry-After": String(ipRate.retryAfterSeconds) },
      },
    );
  }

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
      { error: "CSV export is available on the Grow or Pro plan.", code: "PLAN_REQUIRED" },
      { status: 403 },
    );
  }

  const storeRate = checkRateLimit(
    "analytics:export:store",
    result.data.store.id,
    10,
    60_000,
  );
  if (!storeRate.allowed) {
    return NextResponse.json(
      { error: "Export rate limit exceeded. Please try again shortly." },
      {
        status: 429,
        headers: { "Retry-After": String(storeRate.retryAfterSeconds) },
      },
    );
  }

  const csv = buildProductsCsv(result.data.products.items);
  const { range } = result.data;
  const dateStamp = range.to.slice(0, 10).replace(/[^0-9-]/g, "");
  const filename = `riffcommerce-products-${range.effective}-${dateStamp}.csv`;

  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
