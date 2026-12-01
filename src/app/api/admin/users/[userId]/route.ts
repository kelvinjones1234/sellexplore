import { NextRequest, NextResponse } from "next/server";
import { handleAdminApiError, requireAdmin } from "@/src/lib/auth";
import { getAdminUserDetail } from "@/src/lib/admin/users";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ userId: string }> },
) {
  try {
    await requireAdmin(["SUPER_ADMIN", "MODERATOR"]);
    const { userId } = await context.params;

    const user = await getAdminUserDetail(userId);
    if (!user) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    return NextResponse.json(
      { user },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      },
    );
  } catch (error) {
    return handleAdminApiError(error);
  }
}
