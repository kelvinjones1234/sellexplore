import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/src/lib/prisma";
import { handleAdminApiError, requireAdmin } from "@/src/lib/auth";
import { invalidateExplore } from "@/src/lib/cache/invalidate";
import {
  ADMIN_AUDIT_ACTIONS,
  ADMIN_AUDIT_TARGETS,
  logAdminAction,
} from "@/src/lib/admin/audit";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAdmin(["SUPER_ADMIN"]);

    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 },
      );
    }

    const orderedIds =
      typeof rawBody === "object" &&
      rawBody !== null &&
      !Array.isArray(rawBody) &&
      Array.isArray((rawBody as { orderedIds?: unknown }).orderedIds)
        ? ((rawBody as { orderedIds: unknown[] }).orderedIds.filter(
            (id): id is string => typeof id === "string" && id.trim().length > 0,
          ) as string[])
        : null;

    if (!orderedIds || orderedIds.length === 0) {
      return NextResponse.json(
        { error: "orderedIds array is required." },
        { status: 400 },
      );
    }

    const uniqueIds = Array.from(new Set(orderedIds));
    const existingCount = await prisma.exploreCategory.count({
      where: { id: { in: uniqueIds } },
    });
    if (existingCount !== uniqueIds.length) {
      return NextResponse.json(
        { error: "One or more Explore categories were not found." },
        { status: 400 },
      );
    }

    await prisma.$transaction(
      uniqueIds.map((id, index) =>
        prisma.exploreCategory.update({
          where: { id },
          data: { sortOrder: index },
        }),
      ),
    );

    invalidateExplore({ source: "route" });
    revalidatePath("/explore", "layout");
    revalidatePath("/admin/explore");
    revalidatePath("/admin/products");

    const auditLog = await logAdminAction({
      actorId: actor.id,
      action: ADMIN_AUDIT_ACTIONS.EXPLORE_CATEGORY_REORDERED,
      targetType: ADMIN_AUDIT_TARGETS.EXPLORE_CATEGORY,
      targetId: null,
      metadata: {
        orderedIds: uniqueIds,
      },
      headers: req.headers,
    });

    return NextResponse.json(
      { ok: true, auditLogId: auditLog.id },
      { status: 200 },
    );
  } catch (error) {
    return handleAdminApiError(error);
  }
}
