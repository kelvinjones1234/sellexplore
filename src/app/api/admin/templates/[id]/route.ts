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
  isValidTemplateThumbnailUrl,
  normalizeTemplateSlug,
  parseTemplateBrandDefaultsPayload,
  parseTemplateDefaultSectionsPayload,
} from "@/src/lib/admin/templates-shared";
import {
  normalizeBrandDefaults,
  normalizeDefaultSections,
} from "@/src/lib/templates/resolve-template";
import {
  DEFAULT_TEMPLATE_ID,
  getTemplateManifest,
  isRegisteredTemplate,
} from "@/src/templates/manifests";

export const dynamic = "force-dynamic";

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
      const inUseCount = await prisma.storeConfiguration.count({
        where: {
          OR: [
            { templateId: existing.slug },
            { draftTemplateId: existing.slug },
          ],
        },
      });
      if (inUseCount > 0) {
        return NextResponse.json(
          {
            error: `Cannot rename slug while ${inUseCount} store${inUseCount === 1 ? "" : "s"} use this template. Edit the display name instead.`,
          },
          { status: 400 },
        );
      }
    }

    const nextDescription =
      body.description === undefined
        ? existing.description
        : typeof body.description === "string"
          ? body.description.trim() || null
          : null;
    if (nextDescription && nextDescription.length > 280) {
      return NextResponse.json(
        { error: "Description must be 280 characters or fewer." },
        { status: 400 },
      );
    }

    const nextThumbnail =
      body.thumbnail === undefined
        ? existing.thumbnail
        : typeof body.thumbnail === "string"
          ? body.thumbnail.trim() || null
          : null;
    if (nextThumbnail && !isValidTemplateThumbnailUrl(nextThumbnail)) {
      return NextResponse.json(
        { error: "Thumbnail must be a valid HTTP(S) URL or root-relative path." },
        { status: 400 },
      );
    }

    const nextBaseTemplateSlug =
      typeof body.baseTemplateSlug === "string" && body.baseTemplateSlug.trim()
        ? body.baseTemplateSlug.trim()
        : existing.baseTemplateSlug;
    if (!isRegisteredTemplate(nextBaseTemplateSlug)) {
      return NextResponse.json(
        { error: "Selected base layout engine is not registered." },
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

    if (!nextIsActive && existing.slug === DEFAULT_TEMPLATE_ID) {
      const otherActiveCount = await prisma.template.count({
        where: {
          id: { not: existing.id },
          isActive: true,
        },
      });
      if (otherActiveCount === 0) {
        return NextResponse.json(
          {
            error:
              "Cannot deactivate the default template when no other active template is available.",
          },
          { status: 400 },
        );
      }
    }

    const baseManifest = getTemplateManifest(nextBaseTemplateSlug);
    const allowedHomeIds = baseManifest.homeSections.map((sec) => sec.id);

    let nextBrandDefaults = normalizeBrandDefaults(
      existing.brandDefaults,
      baseManifest.brandDefaults,
    );
    if (body.brandDefaults !== undefined) {
      const parsedBrand = parseTemplateBrandDefaultsPayload(
        body.brandDefaults,
        nextBaseTemplateSlug,
      );
      if (!parsedBrand.ok) {
        return NextResponse.json({ error: parsedBrand.error }, { status: 400 });
      }
      nextBrandDefaults = parsedBrand.value;
    }

    let nextDefaultSections = normalizeDefaultSections(
      existing.defaultSections,
      baseManifest.defaultSections,
      allowedHomeIds,
    );
    if (body.defaultSections !== undefined) {
      const parsedSections = parseTemplateDefaultSectionsPayload(
        body.defaultSections,
        nextBaseTemplateSlug,
      );
      if (!parsedSections.ok) {
        return NextResponse.json(
          { error: parsedSections.error },
          { status: 400 },
        );
      }
      nextDefaultSections = parsedSections.value;
    }

    const updated = await prisma.template.update({
      where: { id },
      data: {
        name: nextName,
        slug: nextSlug,
        description: nextDescription,
        baseTemplateSlug: nextBaseTemplateSlug,
        thumbnail: nextThumbnail,
        categoryId: nextCategoryId,
        isActive: nextIsActive,
        isPro: nextIsPro,
        isNew: nextIsNew,
        brandDefaults: nextBrandDefaults as unknown as Prisma.InputJsonValue,
        defaultSections:
          nextDefaultSections as unknown as Prisma.InputJsonValue,
      },
      include: {
        category: { select: { id: true, name: true } },
      },
    });

    const storesCount = await prisma.storeConfiguration.count({
      where: {
        OR: [{ templateId: updated.slug }, { draftTemplateId: updated.slug }],
      },
    });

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
          baseTemplateSlug: existing.baseTemplateSlug,
          categoryId: existing.categoryId,
          isActive: existing.isActive,
          isPro: existing.isPro,
          isNew: existing.isNew,
        },
        after: {
          name: updated.name,
          slug: updated.slug,
          baseTemplateSlug: updated.baseTemplateSlug,
          categoryId: updated.categoryId,
          isActive: updated.isActive,
          isPro: updated.isPro,
          isNew: updated.isNew,
        },
      },
      headers: req.headers,
    });

    return NextResponse.json(
      {
        template: {
          id: updated.id,
          name: updated.name,
          slug: updated.slug,
          description: updated.description ?? null,
          baseTemplateSlug: updated.baseTemplateSlug,
          baseTemplateName: baseManifest.name,
          thumbnail: updated.thumbnail ?? null,
          isActive: updated.isActive,
          isPro: updated.isPro,
          isNew: updated.isNew,
          categoryId: updated.category?.id ?? updated.categoryId ?? null,
          categoryName: updated.category?.name ?? null,
          brandDefaults: nextBrandDefaults,
          defaultSections: nextDefaultSections,
          storesCount,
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
        baseTemplateSlug: true,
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
        { error: "The core default template cannot be deleted." },
        { status: 400 },
      );
    }

    const activeStoreUsage = await prisma.storeConfiguration.count({
      where: {
        OR: [{ templateId: existing.slug }, { draftTemplateId: existing.slug }],
      },
    });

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
        baseTemplateSlug: existing.baseTemplateSlug,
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
