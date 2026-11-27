import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { AdPoolStatus } from "@prisma/client";
import { prisma } from "@/src/lib/prisma";
import { handleAdminApiError, requireAdmin } from "@/src/lib/auth";
import {
  ADMIN_AUDIT_ACTIONS,
  ADMIN_AUDIT_TARGETS,
  logAdminAction,
} from "@/src/lib/admin/audit";

export const dynamic = "force-dynamic";

const ALLOWED_STATUSES = new Set<AdPoolStatus>([
  "DRAFT",
  "OPEN",
  "RUNNING",
  "COMPLETED",
  "PAUSED",
]);

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireAdmin(["SUPER_ADMIN"]);
    const { id } = await context.params;

    if (!id || !id.trim()) {
      return NextResponse.json(
        { error: "Ad pool id is required." },
        { status: 400 },
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 },
      );
    }

    if (
      typeof rawBody !== "object" ||
      rawBody === null ||
      Array.isArray(rawBody)
    ) {
      return NextResponse.json(
        { error: "Invalid request payload." },
        { status: 400 },
      );
    }

    const body = rawBody as Record<string, unknown>;
    const nextStatusRaw =
      typeof body.status === "string" ? body.status.trim().toUpperCase() : "";
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";

    if (!ALLOWED_STATUSES.has(nextStatusRaw as AdPoolStatus)) {
      return NextResponse.json(
        { error: "Invalid pool status." },
        { status: 400 },
      );
    }
    const nextStatus = nextStatusRaw as AdPoolStatus;

    const existing = await prisma.adPool.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        status: true,
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Ad pool not found." },
        { status: 404 },
      );
    }

    if (existing.status === nextStatus) {
      return NextResponse.json(
        { error: `Ad pool is already ${nextStatus}.` },
        { status: 400 },
      );
    }

    const updated = await prisma.adPool.update({
      where: { id: existing.id },
      data: { status: nextStatus },
      select: {
        id: true,
        status: true,
        updatedAt: true,
      },
    });

    await logAdminAction({
      actorId: actor.id,
      action: ADMIN_AUDIT_ACTIONS.AD_POOL_STATUS_CHANGED,
      targetType: ADMIN_AUDIT_TARGETS.AD_POOL,
      targetId: existing.id,
      metadata: {
        poolName: existing.name,
        previousStatus: existing.status,
        nextStatus: updated.status,
        reason: reason || null,
      },
      headers: req.headers,
    });

    revalidatePath("/admin/ad-pools");
    revalidatePath(`/admin/ad-pools/${existing.id}`);

    return NextResponse.json({
      pool: {
        id: updated.id,
        status: updated.status,
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
