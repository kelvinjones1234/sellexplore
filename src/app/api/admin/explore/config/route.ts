import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/src/lib/prisma";
import { handleAdminApiError, requireAdmin } from "@/src/lib/auth";
import { invalidateExplore } from "@/src/lib/cache/invalidate";
import {
  ADMIN_AUDIT_ACTIONS,
  ADMIN_AUDIT_TARGETS,
  logAdminAction,
} from "@/src/lib/admin/audit";
import { getAdminExploreConfig } from "@/src/lib/admin/explore";
import { normalizeExploreConfig } from "@/src/lib/admin/explore-shared";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAdmin(["SUPER_ADMIN", "MODERATOR"]);
    const config = await getAdminExploreConfig();
    return NextResponse.json(
      { config },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function PATCH(req: NextRequest) {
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
    const before = await getAdminExploreConfig();

    const mergedRaw: Record<string, unknown> = {
      ...before,
      ...body,
    };
    const normalized = normalizeExploreConfig(mergedRaw);

    if (normalized.heroHeadline.length < 1 || normalized.heroHeadline.length > 120) {
      return NextResponse.json(
        { error: "Hero headline must be between 1 and 120 characters." },
        { status: 400 },
      );
    }

    if (normalized.seoTitle.length < 2 || normalized.seoTitle.length > 160) {
      return NextResponse.json(
        { error: "SEO title must be between 2 and 160 characters." },
        { status: 400 },
      );
    }

    // Keep per-section limits in sync with top-level config limits
    const syncedSections = {
      ...normalized.sections,
      hero: {
        ...normalized.sections.hero,
        limit: normalized.maxHeroProducts,
      },
      featured_stores: {
        ...normalized.sections.featured_stores,
        limit: normalized.maxFeaturedStores,
      },
      spotlight_products: {
        ...normalized.sections.spotlight_products,
        limit: normalized.maxSpotlightProducts,
      },
    };

    const dataPayload = {
      heroBadge: normalized.heroBadge,
      heroHeadline: normalized.heroHeadline,
      heroSubheadline: normalized.heroSubheadline,
      heroSearchPlaceholder: normalized.heroSearchPlaceholder,
      heroPrimaryCtaLabel: normalized.heroPrimaryCtaLabel,
      heroPrimaryCtaUrl: normalized.heroPrimaryCtaUrl,
      heroSecondaryCtaLabel: normalized.heroSecondaryCtaLabel,
      heroSecondaryCtaUrl: normalized.heroSecondaryCtaUrl,
      heroMediaUrl: normalized.heroMediaUrl,
      editorialCategorySlug: normalized.editorialCategorySlug,
      editorialSubtitle: normalized.editorialSubtitle,
      sellerCtaTitle: normalized.sellerCtaTitle,
      sellerCtaSubtitle: normalized.sellerCtaSubtitle,
      sellerCtaPrimaryLabel: normalized.sellerCtaPrimaryLabel,
      sellerCtaPrimaryUrl: normalized.sellerCtaPrimaryUrl,
      sellerCtaSecondaryLabel: normalized.sellerCtaSecondaryLabel,
      sellerCtaSecondaryUrl: normalized.sellerCtaSecondaryUrl,
      sectionOrder: normalized.sectionOrder as unknown as Prisma.InputJsonValue,
      sections: syncedSections as unknown as Prisma.InputJsonValue,
      maxHeroProducts: normalized.maxHeroProducts,
      maxFeaturedStores: normalized.maxFeaturedStores,
      maxSpotlightProducts: normalized.maxSpotlightProducts,
      autoBackfillStores: normalized.autoBackfillStores,
      autoBackfillProducts: normalized.autoBackfillProducts,
      hideEmptySections: normalized.hideEmptySections,
      seoTitle: normalized.seoTitle,
      seoDescription: normalized.seoDescription,
      seoOgImageUrl: normalized.seoOgImageUrl,
      updatedById: actor.id,
    };

    const saved = await prisma.exploreConfig.upsert({
      where: { id: "default" },
      update: dataPayload,
      create: {
        id: "default",
        ...dataPayload,
      },
    });

    const after = normalizeExploreConfig(
      saved as unknown as Record<string, unknown>,
    );

    invalidateExplore({ source: "route" });
    revalidatePath("/explore", "layout");
    revalidatePath("/explore");
    revalidatePath("/admin/explore");

    const auditLog = await logAdminAction({
      actorId: actor.id,
      action: ADMIN_AUDIT_ACTIONS.EXPLORE_CONFIG_UPDATED,
      targetType: ADMIN_AUDIT_TARGETS.EXPLORE_CONFIG,
      targetId: "default",
      metadata: {
        before,
        after,
      },
      headers: req.headers,
    });

    return NextResponse.json(
      { config: after, auditLogId: auditLog.id },
      { status: 200 },
    );
  } catch (error) {
    return handleAdminApiError(error);
  }
}
