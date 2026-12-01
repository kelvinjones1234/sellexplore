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
import {
  isValidExploreCategorySlug,
  listExploreCategories,
  normalizeExploreCategorySlug,
} from "@/src/lib/admin/explore";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAdmin(["SUPER_ADMIN", "MODERATOR"]);
    const categories = await listExploreCategories();
    return NextResponse.json(
      { categories },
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
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const rawSlug = typeof body.slug === "string" ? body.slug.trim() : "";
    const slug = normalizeExploreCategorySlug(rawSlug || name);
    const description =
      typeof body.description === "string"
        ? body.description.trim() || null
        : null;
    const icon =
      typeof body.icon === "string" ? body.icon.trim() || null : null;
    const imageUrl =
      typeof body.imageUrl === "string" ? body.imageUrl.trim() || null : null;
    const isActive =
      typeof body.isActive === "boolean" ? body.isActive : true;

    if (name.length < 2 || name.length > 80) {
      return NextResponse.json(
        { error: "Category name must be between 2 and 80 characters." },
        { status: 400 },
      );
    }

    if (!isValidExploreCategorySlug(slug)) {
      return NextResponse.json(
        {
          error:
            "Slug must be 2–64 lowercase letters, numbers, or single hyphens.",
        },
        { status: 400 },
      );
    }

    const agg = await prisma.exploreCategory.aggregate({
      _max: { sortOrder: true },
    });
    const nextSortOrder = (agg._max.sortOrder ?? -1) + 1;

    const created = await prisma.exploreCategory.create({
      data: {
        name,
        slug,
        description,
        icon,
        imageUrl,
        isActive,
        sortOrder: nextSortOrder,
      },
    });

    invalidateExplore({ source: "route" });
    revalidatePath("/explore", "layout");
    revalidatePath("/admin/explore");
    revalidatePath("/admin/products");

    const auditLog = await logAdminAction({
      actorId: actor.id,
      action: ADMIN_AUDIT_ACTIONS.EXPLORE_CATEGORY_CREATED,
      targetType: ADMIN_AUDIT_TARGETS.EXPLORE_CATEGORY,
      targetId: created.id,
      metadata: {
        name: created.name,
        slug: created.slug,
        description: created.description,
        icon: created.icon,
        imageUrl: created.imageUrl,
        isActive: created.isActive,
        sortOrder: created.sortOrder,
      },
      headers: req.headers,
    });

    return NextResponse.json(
      {
        category: {
          id: created.id,
          name: created.name,
          slug: created.slug,
          description: created.description,
          icon: created.icon,
          imageUrl: created.imageUrl ?? null,
          sortOrder: created.sortOrder,
          isActive: created.isActive,
          productsCount: 0,
          createdAt: created.createdAt.toISOString(),
          updatedAt: created.updatedAt.toISOString(),
        },
        auditLogId: auditLog.id,
      },
      { status: 201 },
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "An Explore category with this slug already exists." },
        { status: 409 },
      );
    }
    return handleAdminApiError(error);
  }
}
