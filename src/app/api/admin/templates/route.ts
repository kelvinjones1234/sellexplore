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
import { queryAdminTemplates } from "@/src/lib/admin/templates";
import {
  DEFAULT_TEMPLATE_THUMBNAIL,
  resolveTemplateThumbnail,
} from "@/src/lib/template-thumbnail";
import {
  DEFAULT_TEMPLATE_ID,
  getTemplateManifest,
  isRegisteredTemplate,
} from "@/src/templates/manifests";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await requireAdmin(["SUPER_ADMIN"]);
    const sp = req.nextUrl.searchParams;
    const pageRaw = Number(sp.get("page") || "1");
    const pageSizeRaw = Number(sp.get("pageSize") || "20");

    const result = await queryAdminTemplates({
      page: Number.isFinite(pageRaw) ? pageRaw : 1,
      pageSize: Number.isFinite(pageSizeRaw) ? pageSizeRaw : 20,
      q: sp.get("q") || "",
      status: sp.get("status") || "all",
      tier: sp.get("tier") || "all",
      categoryId: sp.get("categoryId") || "all",
    });

    return NextResponse.json(result, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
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
    const rawName = typeof body.name === "string" ? body.name.trim() : "";
    const rawSlug = typeof body.slug === "string" ? body.slug.trim() : "";
    const slug = normalizeTemplateSlug(rawSlug || rawName);

    if (!isValidTemplateSlug(slug)) {
      return NextResponse.json(
        {
          error:
            "Slug must be 2–64 lowercase letters, numbers, or single hyphens.",
        },
        { status: 400 },
      );
    }

    if (!isRegisteredTemplate(slug)) {
      return NextResponse.json(
        {
          error: `Slug "${slug}" is not registered in the code template registry. Scaffold it first with npm run new:template ${slug}.`,
        },
        { status: 400 },
      );
    }

    const codeManifest = getTemplateManifest(slug);
    const name = rawName || codeManifest.name;
    const providedThumbnail =
      typeof body.thumbnail === "string" ? body.thumbnail.trim() : "";
    const thumbnail =
      providedThumbnail ||
      codeManifest.previewImage?.trim() ||
      DEFAULT_TEMPLATE_THUMBNAIL;
    const rawCategoryId =
      typeof body.categoryId === "string" ? body.categoryId.trim() || null : null;
    const isActive =
      typeof body.isActive === "boolean" ? body.isActive : true;
    const isPro =
      typeof body.isPro === "boolean"
        ? body.isPro
        : codeManifest.accessTier === "pro";
    const isNew = typeof body.isNew === "boolean" ? body.isNew : true;

    if (name.length < 2 || name.length > 80) {
      return NextResponse.json(
        { error: "Template name must be between 2 and 80 characters." },
        { status: 400 },
      );
    }

    if (slug === DEFAULT_TEMPLATE_ID && (!isActive || isPro)) {
      return NextResponse.json(
        {
          error:
            "The core default template must remain active on the Free tier.",
        },
        { status: 400 },
      );
    }

    if (thumbnail && !isValidTemplateThumbnailUrl(thumbnail)) {
      return NextResponse.json(
        {
          error:
            "Thumbnail must be a valid HTTP(S) URL or root-relative path.",
        },
        { status: 400 },
      );
    }

    if (rawCategoryId) {
      const catExists = await prisma.templateCategory.findUnique({
        where: { id: rawCategoryId },
        select: { id: true },
      });
      if (!catExists) {
        return NextResponse.json(
          { error: "Selected template category was not found." },
          { status: 400 },
        );
      }
    }

    const created = await prisma.template.create({
      data: {
        name,
        slug,
        thumbnail,
        categoryId: rawCategoryId,
        isActive,
        isPro,
        isNew,
      },
      include: {
        category: { select: { id: true, name: true } },
      },
    });

    invalidateTemplates({ source: "route" });
    revalidatePath("/admin/templates");
    revalidatePath("/dashboard/store-settings/store-appearance/templates");

    const auditLog = await logAdminAction({
      actorId: actor.id,
      action: ADMIN_AUDIT_ACTIONS.TEMPLATE_CREATED,
      targetType: ADMIN_AUDIT_TARGETS.TEMPLATE,
      targetId: created.id,
      metadata: {
        name: created.name,
        slug: created.slug,
        categoryId: created.categoryId,
        isActive: created.isActive,
        isPro: created.isPro,
        isNew: created.isNew,
      },
      headers: req.headers,
    });

    const manifestMeta = getManifestMetaForSlug(created.slug);

    return NextResponse.json(
      {
        template: {
          id: created.id,
          name: created.name,
          slug: created.slug,
          thumbnail: resolveTemplateThumbnail(created.thumbnail),
          isActive: created.isActive,
          isPro: created.isPro,
          isNew: created.isNew,
          categoryId: created.category?.id ?? created.categoryId ?? null,
          categoryName: created.category?.name ?? null,
          storesCount: 0,
          ...manifestMeta,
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
        { error: "A template with this slug is already in the catalog." },
        { status: 409 },
      );
    }
    return handleAdminApiError(error);
  }
}
