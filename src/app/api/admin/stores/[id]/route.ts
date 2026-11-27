import { NextRequest, NextResponse } from "next/server";
import { handleAdminApiError, requireAdmin } from "@/src/lib/auth";
import { getAdminStoreDetail } from "@/src/lib/admin/stores";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdmin(["SUPER_ADMIN", "MODERATOR"]);
    const { id } = await context.params;

    const store = await getAdminStoreDetail(id);
    if (!store) {
      return NextResponse.json({ error: "Store not found." }, { status: 404 });
    }

    return NextResponse.json(
      { store },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      },
    );
  } catch (error) {
    return handleAdminApiError(error);
  }
}
