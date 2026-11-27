import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/src/lib/prisma";
import { handleAdminApiError, requireAdmin } from "@/src/lib/auth";
import {
  ADMIN_AUDIT_ACTIONS,
  ADMIN_AUDIT_TARGETS,
  logAdminAction,
} from "@/src/lib/admin/audit";
import { getAdminAdPoolDetail } from "@/src/lib/admin/ad-pools";

export const dynamic = "force-dynamic";

function parseOptionalDate(raw: unknown): Date | null | "invalid" {
  if (raw === undefined || raw === null || raw === "") return null;
  if (typeof raw !== "string") return "invalid";
  const d = new Date(raw.trim());
  if (Number.isNaN(d.getTime())) return "invalid";
  return d;
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdmin(["SUPER_ADMIN", "MODERATOR"]);
    const { id } = await context.params;
    const detail = await getAdminAdPoolDetail(id);

    if (!detail) {
      return NextResponse.json(
        { error: "Ad pool not found." },
        { status: 404 },
      );
    }

    return NextResponse.json(detail);
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function PATCH(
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

    const existing = await prisma.adPool.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        nicheId: true,
        targetBudget: true,
        startDate: true,
        endDate: true,
        targetUrl: true,
        notes: true,
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Ad pool not found." },
        { status: 404 },
      );
    }

    const body = rawBody as Record<string, unknown>;
    const name =
      body.name !== undefined
        ? typeof body.name === "string"
          ? body.name.trim()
          : ""
        : existing.name;
    const nicheId =
      body.nicheId !== undefined
        ? typeof body.nicheId === "string"
          ? body.nicheId.trim()
          : ""
        : existing.nicheId;
    const targetBudget =
      body.targetBudget !== undefined
        ? Number(body.targetBudget)
        : Number(existing.targetBudget);
    const startDate =
      body.startDate !== undefined
        ? parseOptionalDate(body.startDate)
        : existing.startDate;
    const endDate =
      body.endDate !== undefined
        ? parseOptionalDate(body.endDate)
        : existing.endDate;
    const targetUrl =
      body.targetUrl !== undefined
        ? typeof body.targetUrl === "string" && body.targetUrl.trim()
          ? body.targetUrl.trim()
          : null
        : existing.targetUrl;
    const notes =
      body.notes !== undefined
        ? typeof body.notes === "string" && body.notes.trim()
          ? body.notes.trim()
          : null
        : existing.notes;

    if (name.length < 2 || name.length > 120) {
      return NextResponse.json(
        { error: "Pool name must be between 2 and 120 characters." },
        { status: 400 },
      );
    }

    if (!nicheId) {
      return NextResponse.json(
        { error: "Niche selection is required." },
        { status: 400 },
      );
    }

    if (
      !Number.isFinite(targetBudget) ||
      targetBudget <= 0 ||
      targetBudget > 1_000_000_000
    ) {
      return NextResponse.json(
        { error: "Target budget must be a positive amount." },
        { status: 400 },
      );
    }

    if (startDate === "invalid" || endDate === "invalid") {
      return NextResponse.json(
        { error: "Start or end date is invalid." },
        { status: 400 },
      );
    }

    if (startDate && endDate && endDate.getTime() < startDate.getTime()) {
      return NextResponse.json(
        { error: "End date must be on or after the start date." },
        { status: 400 },
      );
    }

    if (targetUrl && targetUrl.length > 500) {
      return NextResponse.json(
        { error: "Target URL must be at most 500 characters." },
        { status: 400 },
      );
    }

    if (notes && notes.length > 2000) {
      return NextResponse.json(
        { error: "Notes must be at most 2000 characters." },
        { status: 400 },
      );
    }

    if (nicheId !== existing.nicheId) {
      const niche = await prisma.niche.findUnique({
        where: { id: nicheId },
        select: { id: true },
      });
      if (!niche) {
        return NextResponse.json(
          { error: "Selected niche was not found." },
          { status: 404 },
        );
      }
    }

    const updated = await prisma.adPool.update({
      where: { id: existing.id },
      data: {
        name,
        nicheId,
        targetBudget: Math.round(targetBudget * 100) / 100,
        startDate,
        endDate,
        targetUrl,
        notes,
      },
      select: {
        id: true,
        name: true,
        nicheId: true,
        status: true,
        targetBudget: true,
        collectedAmount: true,
        startDate: true,
        endDate: true,
        targetUrl: true,
        notes: true,
        updatedAt: true,
        niche: {
          select: { id: true, name: true },
        },
      },
    });

    await logAdminAction({
      actorId: actor.id,
      action: ADMIN_AUDIT_ACTIONS.AD_POOL_UPDATED,
      targetType: ADMIN_AUDIT_TARGETS.AD_POOL,
      targetId: updated.id,
      metadata: {
        previous: {
          name: existing.name,
          nicheId: existing.nicheId,
          targetBudget: Number(existing.targetBudget),
          startDate: existing.startDate
            ? existing.startDate.toISOString()
            : null,
          endDate: existing.endDate ? existing.endDate.toISOString() : null,
          targetUrl: existing.targetUrl,
          notes: existing.notes,
        },
        next: {
          name: updated.name,
          nicheId: updated.nicheId,
          targetBudget: Number(updated.targetBudget),
          startDate: updated.startDate
            ? updated.startDate.toISOString()
            : null,
          endDate: updated.endDate ? updated.endDate.toISOString() : null,
          targetUrl: updated.targetUrl,
          notes: updated.notes,
        },
      },
      headers: req.headers,
    });

    revalidatePath("/admin/ad-pools");
    revalidatePath(`/admin/ad-pools/${updated.id}`);

    return NextResponse.json({
      pool: {
        id: updated.id,
        name: updated.name,
        niche: updated.niche,
        status: updated.status,
        targetBudget: Number(updated.targetBudget),
        collectedAmount: Number(updated.collectedAmount),
        startDate: updated.startDate ? updated.startDate.toISOString() : null,
        endDate: updated.endDate ? updated.endDate.toISOString() : null,
        targetUrl: updated.targetUrl,
        notes: updated.notes,
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
