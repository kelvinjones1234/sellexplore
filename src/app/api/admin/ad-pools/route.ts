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
import {
  listAdminAdPools,
  listAdminNiches,
} from "@/src/lib/admin/ad-pools";

export const dynamic = "force-dynamic";

function parseOptionalDate(raw: unknown): Date | null | "invalid" {
  if (raw === undefined || raw === null || raw === "") return null;
  if (typeof raw !== "string") return "invalid";
  const d = new Date(raw.trim());
  if (Number.isNaN(d.getTime())) return "invalid";
  return d;
}

export async function GET(req: NextRequest) {
  try {
    await requireAdmin(["SUPER_ADMIN", "MODERATOR"]);

    const sp = req.nextUrl.searchParams;
    const [items, niches] = await Promise.all([
      listAdminAdPools({
        status: sp.get("status") ?? undefined,
        nicheId: sp.get("nicheId") ?? undefined,
        q: sp.get("q") ?? undefined,
      }),
      listAdminNiches(),
    ]);

    return NextResponse.json({ items, niches });
  } catch (error) {
    return handleAdminApiError(error);
  }
}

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
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const nicheId = typeof body.nicheId === "string" ? body.nicheId.trim() : "";
    const targetBudget = Number(body.targetBudget);
    const startDate = parseOptionalDate(body.startDate);
    const endDate = parseOptionalDate(body.endDate);
    const targetUrl =
      typeof body.targetUrl === "string" && body.targetUrl.trim()
        ? body.targetUrl.trim()
        : null;
    const notes =
      typeof body.notes === "string" && body.notes.trim()
        ? body.notes.trim()
        : null;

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

    const niche = await prisma.niche.findUnique({
      where: { id: nicheId },
      select: { id: true, name: true },
    });

    if (!niche) {
      return NextResponse.json(
        { error: "Selected niche was not found." },
        { status: 404 },
      );
    }

    const created = await prisma.adPool.create({
      data: {
        name,
        nicheId: niche.id,
        status: AdPoolStatus.DRAFT,
        targetBudget: Math.round(targetBudget * 100) / 100,
        collectedAmount: 0,
        startDate,
        endDate,
        targetUrl,
        notes,
      },
      select: {
        id: true,
        name: true,
        status: true,
        targetBudget: true,
        collectedAmount: true,
        startDate: true,
        endDate: true,
        targetUrl: true,
        notes: true,
        createdAt: true,
        updatedAt: true,
        niche: {
          select: { id: true, name: true },
        },
      },
    });

    await logAdminAction({
      actorId: actor.id,
      action: ADMIN_AUDIT_ACTIONS.AD_POOL_CREATED,
      targetType: ADMIN_AUDIT_TARGETS.AD_POOL,
      targetId: created.id,
      metadata: {
        name: created.name,
        nicheId: niche.id,
        nicheName: niche.name,
        targetBudget: Number(created.targetBudget),
        status: created.status,
      },
      headers: req.headers,
    });

    revalidatePath("/admin/ad-pools");

    return NextResponse.json(
      {
        pool: {
          id: created.id,
          name: created.name,
          niche: created.niche,
          status: created.status,
          targetBudget: Number(created.targetBudget),
          collectedAmount: Number(created.collectedAmount),
          activeParticipantsCount: 0,
          startDate: created.startDate ? created.startDate.toISOString() : null,
          endDate: created.endDate ? created.endDate.toISOString() : null,
          targetUrl: created.targetUrl,
          notes: created.notes,
          createdAt: created.createdAt.toISOString(),
          updatedAt: created.updatedAt.toISOString(),
        },
      },
      { status: 201 },
    );
  } catch (error) {
    return handleAdminApiError(error);
  }
}
