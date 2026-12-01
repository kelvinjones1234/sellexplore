import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/src/lib/prisma";
import { handleAdminApiError, requireAdmin } from "@/src/lib/auth";
import { invalidateTemplates } from "@/src/lib/cache/invalidate";
import {
  ADMIN_AUDIT_ACTIONS,
  ADMIN_AUDIT_TARGETS,
  logAdminAction,
} from "@/src/lib/admin/audit";
import {
  isValidTemplateSlug,
  normalizeTemplateSlug,
} from "@/src/lib/admin/templates-shared";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireAdmin(["SUPER_ADMIN"]);
    const { id } = await context.params;

    const existing = await prisma.templateCategory.findUnique({
      where: { id },
      include: { _count: { select: { templates: true } } },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Template category not found." },
        { status: 404 },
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
    const name = typeof body.name === "string" ? body.name.trim() : existing.name;
    const rawSlug = typeof body.slug === "string" ? body.slug.trim() : existing.slug;
    const slug = normalizeTemplateSlug(rawSlug || name);
    const description =
      body.description === undefined
        ? existing.description
        : typeof body.description === "string"
          ? body.description.trim() || null
          : null;

    if (name.length < 2 || name.length > 60) {
      return NextResponse.json(
        { error: "Category name must be between 2 and 60 characters." },
        { status: 400 },
      );
    }

    if (!isValidTemplateSlug(slug)) {
      return NextResponse.json(
        {
          error:
            "Slug must be 2–64 lowercase letters, numbers, or single hyphens.",
        },
        { status: 400 },
      );
    }

    if (description && description.length > 240) {
      return NextResponse.json(
        { error: "Description must be 240 characters or fewer." },
        { status: 400 },
      );
    }

    const updated = await prisma.templateCategory.update({
      where: { id },
      data: {
        name,
        slug,
        description,
      },
      include: { _count: { select: { templates: true } } },
    });

    invalidateTemplates({ source: "route" });
    revalidatePath("/admin/templates");
    revalidatePath("/dashboard/store-settings/store-appearance/templates");

    const auditLog = await logAdminAction({
      actorId: actor.id,
      action: ADMIN_AUDIT_ACTIONS.TEMPLATE_CATEGORY_UPDATED,
      targetType: ADMIN_AUDIT_TARGETS.TEMPLATE_CATEGORY,
      targetId: updated.id,
      metadata: {
        before: { name: existing.name, slug: existing.slug },
        after: { name: updated.name, slug: updated.slug },
      },
      headers: req.headers,
    });

    return NextResponse.json(
      {
        category: {
          id: updated.id,
          name: updated.name,
          slug: updated.slug,
          description: updated.description ?? null,
          templatesCount: updated._count.templates,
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
        { error: "A template category with this name or slug already exists." },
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

    const existing = await prisma.templateCategory.findUnique({
      where: { id },
      include: { _count: { select: { templates: true } } },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Template category not found." },
        { status: 404 },
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.template.updateMany({
        where: { categoryId: id },
        data: { categoryId: null },
      });
      await tx.templateCategory.delete({
        where: { id },
      });
    });

    invalidateTemplates({ source: "route" });
    revalidatePath("/admin/templates");
    revalidatePath("/dashboard/store-settings/store-appearance/templates");

    const auditLog = await logAdminAction({
      actorId: actor.id,
      action: ADMIN_AUDIT_ACTIONS.TEMPLATE_CATEGORY_DELETED,
      targetType: ADMIN_AUDIT_TARGETS.TEMPLATE_CATEGORY,
      targetId: existing.id,
      metadata: {
        name: existing.name,
        slug: existing.slug,
        detachedTemplatesCount: existing._count.templates,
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
