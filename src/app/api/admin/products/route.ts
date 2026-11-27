import { NextRequest, NextResponse } from "next/server";
import { handleAdminApiError, requireAdmin } from "@/src/lib/auth";
import { queryAdminProducts } from "@/src/lib/admin/products";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await requireAdmin(["SUPER_ADMIN", "MODERATOR"]);

    const sp = req.nextUrl.searchParams;
    const rawPage = Number.parseInt(sp.get("page") ?? "1", 10);
    const rawPageSize = Number.parseInt(sp.get("pageSize") ?? "20", 10);

    const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;
    const pageSize =
      Number.isFinite(rawPageSize) && rawPageSize >= 1
        ? Math.min(100, Math.max(1, rawPageSize))
        : 20;

    const result = await queryAdminProducts({
      page,
      pageSize,
      q: sp.get("q") ?? undefined,
      status: sp.get("status") ?? undefined,
      featured: sp.get("featured") ?? undefined,
      category: sp.get("category") ?? undefined,
      store: sp.get("store") ?? undefined,
    });

    return NextResponse.json(result, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
