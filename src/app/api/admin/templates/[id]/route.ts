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
  getManifestMetaForSlug,
  isValidTemplateSlug,
  isValidTemplateThumbnailUrl,
  normalizeTemplateSlug,
} from "@/src/lib/admin/templates-shared";
import {
  DEFAULT_TEMPLATE_ID,
  isRegisteredTemplate,
} from "@/src/templates/manifests";

export const dynamic = "force-dynamic";

async function countDistinctStoresUsingSlug(slug: string): Promise<number> {
  const [configs, themes] = await Promise.all([
    prisma.storeConfiguration.findMany({
      where: {
        OR: [{ templateId: slug }, { draftTemplateId: slug }],
      },
      select: { storeId: true },
    }),
    prisma.storeTheme.findMany({
      where: {
        templateSlug: slug,
        status: { in: ["PUBLISHED", "DRAFT"] },
      },
      select: { storeId: true },
    }),
  ]);
  const storeIds = new Set<string>();
  for (const cfg of configs) storeIds.add(cfg.storeId);
  for (const theme of themes) storeIds.add(theme.storeId);
  return storeIds.size;
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireAdmin(["SUPER_ADMIN"]);
    const { id } = await context.params;

    const existing = await prisma.template.findUnique({
      where: { id },
      include: { category: { select: { id: true, name: true } } },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Template not found." },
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

    const nextName =
      typeof body.name === "string" ? body.name.trim() : existing.name;
    if (nextName.length < 2 || nextName.length > 80) {
      return NextResponse.json(
        { error: "Template name must be between 2 and 80 characters." },
        { status: 400 },
      );
    }

    const nextSlug =
      typeof body.slug === "string"
        ? normalizeTemplateSlug(body.slug)
        : existing.slug;
    if (!isValidTemplateSlug(nextSlug)) {
      return NextResponse.json(
        {
          error:
            "Slug must be 2–64 lowercase letters, numbers, or single hyphens.",
        },
        { status: 400 },
      );
    }

    if (nextSlug !== existing.slug) {
      if (existing.slug === DEFAULT_TEMPLATE_ID) {
        return NextResponse.json(
          { error: "The default platform template slug cannot be changed." },
          { status: 400 },
        );
      }
      if (!isRegisteredTemplate(nextSlug)) {
        return NextResponse.json(
          {
            error: `Slug "${nextSlug}" is not registered in the code template registry.`,
          },
          { status: 400 },
        );
      }
      const inUseCount = await countDistinctStoresUsingSlug(existing.slug);
      if (inUseCount > 0) {
        return NextResponse.json(
          {
            error: `Cannot change slug while ${inUseCount} store${inUseCount === 1 ? "" : "s"} use this template. Edit the display name instead.`,
          },
          { status: 400 },
        );
      }
    }

    const nextThumbnail =
      body.thumbnail === undefined
        ? existing.thumbnail
        : typeof body.thumbnail === "string"
          ? body.thumbnail.trim() || null
          : null;
    if (nextThumbnail && !isValidTemplateThumbnailUrl(nextThumbnail)) {
      return NextResponse.json(
        {
          error:
            "Thumbnail must be a valid HTTP(S) URL or root-relative path.",
        },
        { status: 400 },
      );
    }

    let nextCategoryId = existing.categoryId;
    if (body.categoryId !== undefined) {
      nextCategoryId =
        typeof body.categoryId === "string"
          ? body.categoryId.trim() || null
          : null;
      if (nextCategoryId) {
        const catExists = await prisma.templateCategory.findUnique({
          where: { id: nextCategoryId },
          select: { id: true },
        });
        if (!catExists) {
          return NextResponse.json(
            { error: "Selected template category was not found." },
            { status: 400 },
          );
        }
      }
    }

    const nextIsActive =
      typeof body.isActive === "boolean" ? body.isActive : existing.isActive;
    const nextIsPro =
      typeof body.isPro === "boolean" ? body.isPro : existing.isPro;
    const nextIsNew =
      typeof body.isNew === "boolean" ? body.isNew : existing.isNew;

    if (nextIsActive && !isRegisteredTemplate(nextSlug)) {
      return NextResponse.json(
        {
          error: `Cannot activate "${nextSlug}" because its code bundle is missing from the template registry.`,
        },
        { status: 400 },
      );
    }

    if (!nextIsActive && existing.slug === DEFAULT_TEMPLATE_ID) {
      return NextResponse.json(
        {
          error:
            "The core default template must remain active as the platform fallback.",
        },
        { status: 400 },
      );
    }

    if (nextIsPro && existing.slug === DEFAULT_TEMPLATE_ID) {
      return NextResponse.json(
        {
          error:
            "The core default template must remain on the Free tier.",
        },
        { status: 400 },
      );
    }

    const updated = await prisma.template.update({
      where: { id },
      data: {
        name: nextName,
        slug: nextSlug,
        thumbnail: nextThumbnail,
        categoryId: nextCategoryId,
        isActive: nextIsActive,
        isPro: nextIsPro,
        isNew: nextIsNew,
      },
      include: {
        category: { select: { id: true, name: true } },
      },
    });

    const storesCount = await countDistinctStoresUsingSlug(updated.slug);

    invalidateTemplates({ source: "route" });
    revalidatePath("/admin/templates");
    revalidatePath("/dashboard/store-settings/store-appearance/templates");

    const auditLog = await logAdminAction({
      actorId: actor.id,
      action: ADMIN_AUDIT_ACTIONS.TEMPLATE_UPDATED,
      targetType: ADMIN_AUDIT_TARGETS.TEMPLATE,
      targetId: updated.id,
      metadata: {
        before: {
          name: existing.name,
          slug: existing.slug,
          categoryId: existing.categoryId,
          isActive: existing.isActive,
          isPro: existing.isPro,
          isNew: existing.isNew,
        },
        after: {
          name: updated.name,
          slug: updated.slug,
          categoryId: updated.categoryId,
          isActive: updated.isActive,
          isPro: updated.isPro,
          isNew: updated.isNew,
        },
      },
      headers: req.headers,
    });

    const manifestMeta = getManifestMetaForSlug(updated.slug);

    return NextResponse.json(
      {
        template: {
          id: updated.id,
          name: updated.name,
          slug: updated.slug,
          thumbnail: updated.thumbnail ?? null,
          isActive: updated.isActive,
          isPro: updated.isPro,
          isNew: updated.isNew,
          categoryId: updated.category?.id ?? updated.categoryId ?? null,
          categoryName: updated.category?.name ?? null,
          storesCount,
          ...manifestMeta,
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
        { error: "A template with this slug already exists." },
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

    const existing = await prisma.template.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        slug: true,
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Template not found." },
        { status: 404 },
      );
    }

    if (existing.slug === DEFAULT_TEMPLATE_ID) {
      return NextResponse.json(
        {
          error:
            "The core default template cannot be deleted or unpublished.",
        },
        { status: 400 },
      );
    }

    const activeStoreUsage = await countDistinctStoresUsingSlug(existing.slug);

    if (activeStoreUsage > 0) {
      return NextResponse.json(
        {
          error: `Cannot delete this template while ${activeStoreUsage} store${activeStoreUsage === 1 ? "" : "s"} use it. Deactivate it instead.`,
        },
        { status: 409 },
      );
    }

    await prisma.template.delete({ where: { id } });

    invalidateTemplates({ source: "route" });
    revalidatePath("/admin/templates");
    revalidatePath("/dashboard/store-settings/store-appearance/templates");

    const auditLog = await logAdminAction({
      actorId: actor.id,
      action: ADMIN_AUDIT_ACTIONS.TEMPLATE_DELETED,
      targetType: ADMIN_AUDIT_TARGETS.TEMPLATE,
      targetId: existing.id,
      metadata: {
        name: existing.name,
        slug: existing.slug,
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
