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
import { listAdminTemplateCategories } from "@/src/lib/admin/templates";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAdmin(["SUPER_ADMIN", "MODERATOR"]);
    const categories = await listAdminTemplateCategories();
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
    const slug = normalizeTemplateSlug(rawSlug || name);
    const description =
      typeof body.description === "string"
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

    const created = await prisma.templateCategory.create({
      data: {
        name,
        slug,
        description,
      },
    });

    invalidateTemplates({ source: "route" });
    revalidatePath("/admin/templates");
    revalidatePath("/dashboard/store-settings/store-appearance/templates");

    const auditLog = await logAdminAction({
      actorId: actor.id,
      action: ADMIN_AUDIT_ACTIONS.TEMPLATE_CATEGORY_CREATED,
      targetType: ADMIN_AUDIT_TARGETS.TEMPLATE_CATEGORY,
      targetId: created.id,
      metadata: {
        name: created.name,
        slug: created.slug,
        description: created.description,
      },
      headers: req.headers,
    });

    return NextResponse.json(
      {
        category: {
          id: created.id,
          name: created.name,
          slug: created.slug,
          description: created.description ?? null,
          templatesCount: 0,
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
        { error: "A template category with this name or slug already exists." },
        { status: 409 },
      );
    }
    return handleAdminApiError(error);
  }
}
