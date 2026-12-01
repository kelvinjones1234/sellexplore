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
import { listAdminExploreBanners } from "@/src/lib/admin/explore";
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

export async function GET() {
  try {
    await requireAdmin(["SUPER_ADMIN", "MODERATOR"]);
    const banners = await listAdminExploreBanners();
    return NextResponse.json(
      { banners },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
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
    const caption =
      typeof body.caption === "string" ? body.caption.trim() : "";
    const subcaption =
      typeof body.subcaption === "string"
        ? body.subcaption.trim() || null
        : null;
    const ctaLabel =
      typeof body.ctaLabel === "string" ? body.ctaLabel.trim() || null : null;
    const link =
      typeof body.link === "string" ? body.link.trim() || null : null;
    const fileUrl =
      typeof body.file_url === "string" ? body.file_url.trim() : "";
    const placementRaw =
      typeof body.placement === "string"
        ? body.placement.trim().toUpperCase()
        : "MID_PAGE";
    const isActive =
      typeof body.is_active === "boolean" ? body.is_active : true;
    const startsAt = parseOptionalDate(body.startsAt);
    const endsAt = parseOptionalDate(body.endsAt);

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

    if (placement !== "TOP_BAR" && !fileUrl) {
      return NextResponse.json(
        { error: "Image URL is required for mid-page and category banners." },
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

    const agg = await prisma.exploreBanner.aggregate({
      _max: { order: true },
    });
    const nextOrder = (agg._max.order ?? -1) + 1;

    const created = await prisma.exploreBanner.create({
      data: {
        media_type: "image",
        file_url: fileUrl,
        caption,
        subcaption,
        ctaLabel,
        link,
        placement,
        order: nextOrder,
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
      action: ADMIN_AUDIT_ACTIONS.EXPLORE_BANNER_CREATED,
      targetType: ADMIN_AUDIT_TARGETS.EXPLORE_BANNER,
      targetId: created.id,
      metadata: {
        caption: created.caption,
        placement: created.placement,
        is_active: created.is_active,
        startsAt: created.startsAt ? created.startsAt.toISOString() : null,
        endsAt: created.endsAt ? created.endsAt.toISOString() : null,
      },
      headers: req.headers,
    });

    const nowMs = Date.now();
    return NextResponse.json(
      {
        banner: {
          id: created.id,
          media_type: created.media_type,
          file_url: created.file_url,
          caption: created.caption,
          subcaption: created.subcaption ?? null,
          ctaLabel: created.ctaLabel ?? null,
          link: created.link ?? null,
          placement: created.placement,
          order: created.order,
          is_active: created.is_active,
          startsAt: created.startsAt ? created.startsAt.toISOString() : null,
          endsAt: created.endsAt ? created.endsAt.toISOString() : null,
          scheduleStatus: computeBannerScheduleStatus(
            {
              is_active: created.is_active,
              startsAt: created.startsAt,
              endsAt: created.endsAt,
            },
            nowMs,
          ),
          caption_color: created.caption_color ?? null,
          subcaption_color: created.subcaption_color ?? null,
          button_color: created.button_color ?? null,
          text_color: created.text_color ?? null,
          createdAt: created.createdAt.toISOString(),
          updatedAt: created.updatedAt.toISOString(),
        },
        auditLogId: auditLog.id,
      },
      { status: 201 },
    );
  } catch (error) {
    return handleAdminApiError(error);
  }
}
