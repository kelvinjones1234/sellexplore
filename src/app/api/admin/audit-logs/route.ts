import { NextRequest, NextResponse } from "next/server";
import { handleAdminApiError, requireAdmin } from "@/src/lib/auth";
import {
  getAdminAuditFilterOptions,
  queryAdminAuditLogs,
} from "@/src/lib/admin/audit";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await requireAdmin(["SUPER_ADMIN", "MODERATOR"]);

    const sp = req.nextUrl.searchParams;
    const rawPage = Number.parseInt(sp.get("page") ?? "1", 10);
    const rawPageSize = Number.parseInt(sp.get("pageSize") ?? "25", 10);

    const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;
    const pageSize =
      Number.isFinite(rawPageSize) && rawPageSize >= 1
        ? Math.min(100, rawPageSize)
        : 25;

    const [logsResult, filters] = await Promise.all([
      queryAdminAuditLogs({
        page,
        pageSize,
        action: sp.get("action") ?? undefined,
        targetType: sp.get("targetType") ?? undefined,
        actor: sp.get("actor") ?? undefined,
        from: sp.get("from") ?? undefined,
        to: sp.get("to") ?? undefined,
      }),
      getAdminAuditFilterOptions(),
    ]);

    return NextResponse.json(
      {
        ...logsResult,
        filters,
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      },
    );
  } catch (error) {
    return handleAdminApiError(error);
  }
}
