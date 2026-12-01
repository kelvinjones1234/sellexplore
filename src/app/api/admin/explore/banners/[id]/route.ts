import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { ExploreBannerPlacement } from "@prisma/client";
import { prisma } from "@/src/lib/prisma";
import { handleAdminApiError, requireAdmin } from "@/src/lib/auth";
import { invalidateExplore } from "@/src/lib/cache/invalidate";
import {
  ADMIN_AUDIT_ACTIONS,
  ADMIN_AUDIT_TARGETS,
  logAdminAction,
} from "@/src/lib/admin/audit";
import { computeBannerScheduleStatus } from "@/src/lib/admin/explore-shared";

export const dynamic = "force-dynamic";

const ALLOWED_PLACEMENTS = new Set<ExploreBannerPlacement>([
  "TOP_BAR",
  "MID_PAGE",
  "CATEGORY_HEADER",
]);

function parseOptionalDate(raw: unknown): Date | null | "invalid" {
  if (raw === undefined || raw === null || raw === "") return null;
  if (typeof raw !== "string") return "invalid";
  const d = new Date(raw.trim());
  if (Number.isNaN(d.getTime())) return "invalid";
  return d;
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
        { error: "Banner id is required." },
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

    const existing = await prisma.exploreBanner.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Explore banner not found." },
        { status: 404 },
      );
    }

    const body = rawBody as Record<string, unknown>;
    const caption =
      body.caption !== undefined
        ? typeof body.caption === "string"
          ? body.caption.trim()
          : ""
        : existing.caption;
    const subcaption =
      body.subcaption !== undefined
        ? typeof body.subcaption === "string"
          ? body.subcaption.trim() || null
          : null
        : existing.subcaption;
    const ctaLabel =
      body.ctaLabel !== undefined
        ? typeof body.ctaLabel === "string"
          ? body.ctaLabel.trim() || null
          : null
        : existing.ctaLabel;
    const link =
      body.link !== undefined
        ? typeof body.link === "string"
          ? body.link.trim() || null
          : null
        : existing.link;
    const fileUrl =
      body.file_url !== undefined
        ? typeof body.file_url === "string"
          ? body.file_url.trim()
          : ""
        : existing.file_url;
    const placementRaw =
      body.placement !== undefined
        ? typeof body.placement === "string"
          ? body.placement.trim().toUpperCase()
          : ""
        : existing.placement;
    const isActive =
      body.is_active !== undefined ? body.is_active : existing.is_active;
    const startsAt =
      body.startsAt !== undefined
        ? parseOptionalDate(body.startsAt)
        : existing.startsAt;
    const endsAt =
      body.endsAt !== undefined
        ? parseOptionalDate(body.endsAt)
        : existing.endsAt;

    if (caption.length < 2 || caption.length > 160) {
      return NextResponse.json(
        { error: "Banner title must be between 2 and 160 characters." },
        { status: 400 },
      );
    }

    if (!ALLOWED_PLACEMENTS.has(placementRaw as ExploreBannerPlacement)) {
      return NextResponse.json(
        { error: "Invalid banner placement." },
        { status: 400 },
      );
    }
    const placement = placementRaw as ExploreBannerPlacement;

    if (typeof isActive !== "boolean") {
      return NextResponse.json(
        { error: "is_active must be a boolean." },
        { status: 400 },
      );
    }

    if (startsAt === "invalid" || endsAt === "invalid") {
      return NextResponse.json(
        { error: "Start or end timestamp is invalid." },
        { status: 400 },
      );
    }

    if (startsAt && endsAt && endsAt.getTime() <= startsAt.getTime()) {
      return NextResponse.json(
        { error: "End time must be after start time." },
        { status: 400 },
      );
    }

    if (placement !== "TOP_BAR" && !fileUrl) {
      return NextResponse.json(
        { error: "Image URL is required for mid-page and category banners." },
        { status: 400 },
      );
    }

    const updated = await prisma.exploreBanner.update({
      where: { id: existing.id },
      data: {
        caption,
        subcaption,
        ctaLabel,
        link,
        file_url: fileUrl,
        placement,
        is_active: isActive,
        startsAt,
        endsAt,
      },
    });

    invalidateExplore({ source: "route" });
    revalidatePath("/explore", "layout");
    revalidatePath("/explore");
    revalidatePath("/admin/explore");

    const auditLog = await logAdminAction({
      actorId: actor.id,
      action: ADMIN_AUDIT_ACTIONS.EXPLORE_BANNER_UPDATED,
      targetType: ADMIN_AUDIT_TARGETS.EXPLORE_BANNER,
      targetId: updated.id,
      metadata: {
        before: {
          caption: existing.caption,
          placement: existing.placement,
          is_active: existing.is_active,
          startsAt: existing.startsAt ? existing.startsAt.toISOString() : null,
          endsAt: existing.endsAt ? existing.endsAt.toISOString() : null,
        },
        after: {
          caption: updated.caption,
          placement: updated.placement,
          is_active: updated.is_active,
          startsAt: updated.startsAt ? updated.startsAt.toISOString() : null,
          endsAt: updated.endsAt ? updated.endsAt.toISOString() : null,
        },
      },
      headers: req.headers,
    });

    const nowMs = Date.now();
    return NextResponse.json(
      {
        banner: {
          id: updated.id,
          media_type: updated.media_type,
          file_url: updated.file_url,
          caption: updated.caption,
          subcaption: updated.subcaption ?? null,
          ctaLabel: updated.ctaLabel ?? null,
          link: updated.link ?? null,
          placement: updated.placement,
          order: updated.order,
          is_active: updated.is_active,
          startsAt: updated.startsAt ? updated.startsAt.toISOString() : null,
          endsAt: updated.endsAt ? updated.endsAt.toISOString() : null,
          scheduleStatus: computeBannerScheduleStatus(
            {
              is_active: updated.is_active,
              startsAt: updated.startsAt,
              endsAt: updated.endsAt,
            },
            nowMs,
          ),
          caption_color: updated.caption_color ?? null,
          subcaption_color: updated.subcaption_color ?? null,
          button_color: updated.button_color ?? null,
          text_color: updated.text_color ?? null,
          createdAt: updated.createdAt.toISOString(),
          updatedAt: updated.updatedAt.toISOString(),
        },
        auditLogId: auditLog.id,
      },
      { status: 200 },
    );
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireAdmin(["SUPER_ADMIN"]);
    const { id } = await context.params;

    const existing = await prisma.exploreBanner.findUnique({
      where: { id },
      select: { id: true, caption: true, placement: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Explore banner not found." },
        { status: 404 },
      );
    }

    await prisma.exploreBanner.delete({ where: { id: existing.id } });

    invalidateExplore({ source: "route" });
    revalidatePath("/explore", "layout");
    revalidatePath("/explore");
    revalidatePath("/admin/explore");

    const auditLog = await logAdminAction({
      actorId: actor.id,
      action: ADMIN_AUDIT_ACTIONS.EXPLORE_BANNER_DELETED,
      targetType: ADMIN_AUDIT_TARGETS.EXPLORE_BANNER,
      targetId: existing.id,
      metadata: {
        caption: existing.caption,
        placement: existing.placement,
      },
      headers: req.headers,
    });

    return NextResponse.json(
      { deletedId: existing.id, auditLogId: auditLog.id },
      { status: 200 },
    );
  } catch (error) {
    return handleAdminApiError(error);
  }
}
