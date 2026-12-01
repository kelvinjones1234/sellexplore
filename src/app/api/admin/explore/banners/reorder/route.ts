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

    const orderedIds = Array.isArray(
      (rawBody as Record<string, unknown>)?.orderedIds,
    )
      ? ((rawBody as Record<string, unknown>).orderedIds as unknown[]).filter(
          (id): id is string => typeof id === "string" && id.trim().length > 0,
        )
      : [];

    if (orderedIds.length === 0) {
      return NextResponse.json(
        { error: "orderedIds is required." },
        { status: 400 },
      );
    }

    const uniqueIds = Array.from(new Set(orderedIds));
    const existing = await prisma.exploreBanner.findMany({
      where: { id: { in: uniqueIds } },
      select: { id: true },
    });

    if (existing.length !== uniqueIds.length) {
      return NextResponse.json(
        { error: "One or more banner ids were not found." },
        { status: 404 },
      );
    }

    await prisma.$transaction(
      uniqueIds.map((id, idx) =>
        prisma.exploreBanner.update({
          where: { id },
          data: { order: idx },
        }),
      ),
    );

    invalidateExplore({ source: "route" });
    revalidatePath("/explore", "layout");
    revalidatePath("/explore");
    revalidatePath("/admin/explore");

    const auditLog = await logAdminAction({
      actorId: actor.id,
      action: ADMIN_AUDIT_ACTIONS.EXPLORE_BANNER_REORDERED,
      targetType: ADMIN_AUDIT_TARGETS.EXPLORE_BANNER,
      targetId: null,
      metadata: { orderedIds: uniqueIds },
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
