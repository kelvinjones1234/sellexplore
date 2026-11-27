import { NextRequest, NextResponse } from "next/server";
import { handleAdminApiError, requireAdmin } from "@/src/lib/auth";
import { queryAdminSubscriptions } from "@/src/lib/admin/subscriptions";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await requireAdmin(["SUPER_ADMIN", "MODERATOR"]);

    const sp = req.nextUrl.searchParams;
    const pageRaw = Number(sp.get("page") ?? "1");
    const pageSizeRaw = Number(sp.get("pageSize") ?? "20");

    const result = await queryAdminSubscriptions({
      page: Number.isFinite(pageRaw) ? pageRaw : 1,
      pageSize: Number.isFinite(pageSizeRaw) ? pageSizeRaw : 20,
      q: sp.get("q") ?? undefined,
      plan: sp.get("plan") ?? undefined,
      status: sp.get("status") ?? undefined,
    });

    return NextResponse.json(result);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
