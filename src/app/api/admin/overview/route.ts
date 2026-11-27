import { NextRequest, NextResponse } from "next/server";
import { handleAdminApiError, requireAdmin } from "@/src/lib/auth";
import {
  getAdminOverviewData,
  parseOverviewRange,
} from "@/src/lib/admin/overview";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await requireAdmin(["SUPER_ADMIN", "MODERATOR"]);

    const range = parseOverviewRange(req.nextUrl.searchParams.get("range"));
    const overview = await getAdminOverviewData(range);

    return NextResponse.json(overview, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
