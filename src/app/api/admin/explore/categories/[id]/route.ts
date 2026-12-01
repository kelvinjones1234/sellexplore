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
  normalizeExploreCategorySlug,
} from "@/src/lib/admin/explore";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireAdmin(["SUPER_ADMIN"]);
    const { id } = await context.params;

    if (!id || !id.trim()) {
      return NextResponse.json(
        { error: "Category id is required." },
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

    const existing = await prisma.exploreCategory.findUnique({
      where: { id },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Explore category not found." },
        { status: 404 },
      );
    }

    const body = rawBody as Record<string, unknown>;
    const updateData: Prisma.ExploreCategoryUpdateInput = {};

    if (body.name !== undefined) {
      const name = typeof body.name === "string" ? body.name.trim() : "";
      if (name.length < 2 || name.length > 80) {
        return NextResponse.json(
          { error: "Category name must be between 2 and 80 characters." },
          { status: 400 },
        );
      }
      updateData.name = name;
    }

    if (body.slug !== undefined) {
      const slug =
        typeof body.slug === "string"
          ? normalizeExploreCategorySlug(body.slug)
          : "";
      if (!isValidExploreCategorySlug(slug)) {
        return NextResponse.json(
          {
            error:
              "Slug must be 2–64 lowercase letters, numbers, or single hyphens.",
          },
          { status: 400 },
        );
      }
      updateData.slug = slug;
    }

    if (body.description !== undefined) {
      updateData.description =
        typeof body.description === "string"
          ? body.description.trim() || null
          : null;
    }

    if (body.icon !== undefined) {
      updateData.icon =
        typeof body.icon === "string" ? body.icon.trim() || null : null;
    }

    if (body.imageUrl !== undefined) {
      updateData.imageUrl =
        typeof body.imageUrl === "string"
          ? body.imageUrl.trim() || null
          : null;
    }

    if (body.isActive !== undefined) {
      if (typeof body.isActive !== "boolean") {
        return NextResponse.json(
          { error: "isActive must be a boolean." },
          { status: 400 },
        );
      }
      updateData.isActive = body.isActive;
    }

    const updated = await prisma.exploreCategory.update({
      where: { id: existing.id },
      data: updateData,
      include: { _count: { select: { products: true } } },
    });

    invalidateExplore({ source: "route" });
    revalidatePath("/explore", "layout");
    revalidatePath("/admin/explore");
    revalidatePath("/admin/products");

    const auditLog = await logAdminAction({
      actorId: actor.id,
      action: ADMIN_AUDIT_ACTIONS.EXPLORE_CATEGORY_UPDATED,
      targetType: ADMIN_AUDIT_TARGETS.EXPLORE_CATEGORY,
      targetId: updated.id,
      metadata: {
        before: {
          name: existing.name,
          slug: existing.slug,
          description: existing.description,
          icon: existing.icon,
          imageUrl: existing.imageUrl,
          isActive: existing.isActive,
        },
        after: {
          name: updated.name,
          slug: updated.slug,
          description: updated.description,
          icon: updated.icon,
          imageUrl: updated.imageUrl,
          isActive: updated.isActive,
        },
      },
      headers: req.headers,
    });

    return NextResponse.json(
      {
        category: {
          id: updated.id,
          name: updated.name,
          slug: updated.slug,
          description: updated.description,
          icon: updated.icon,
          imageUrl: updated.imageUrl ?? null,
          sortOrder: updated.sortOrder,
          isActive: updated.isActive,
          productsCount: updated._count.products,
          createdAt: updated.createdAt.toISOString(),
          updatedAt: updated.updatedAt.toISOString(),
        },
        auditLogId: auditLog.id,
      },
      { status: 200 },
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

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireAdmin(["SUPER_ADMIN"]);
    const { id } = await context.params;

    const existing = await prisma.exploreCategory.findUnique({
      where: { id },
      select: { id: true, name: true, slug: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Explore category not found." },
        { status: 404 },
      );
    }

    await prisma.exploreCategory.delete({ where: { id: existing.id } });

    invalidateExplore({ source: "route" });
    revalidatePath("/explore", "layout");
    revalidatePath("/admin/explore");
    revalidatePath("/admin/products");

    const auditLog = await logAdminAction({
      actorId: actor.id,
      action: ADMIN_AUDIT_ACTIONS.EXPLORE_CATEGORY_DELETED,
      targetType: ADMIN_AUDIT_TARGETS.EXPLORE_CATEGORY,
      targetId: existing.id,
      metadata: {
        name: existing.name,
        slug: existing.slug,
      },
      headers: req.headers,
    });

    return NextResponse.json(
      { deleted: true, auditLogId: auditLog.id },
      { status: 200 },
    );
  } catch (error) {
    return handleAdminApiError(error);
  }
}
