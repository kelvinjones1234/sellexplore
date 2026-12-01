import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/src/lib/prisma";
import { handleAdminApiError, requireAdmin } from "@/src/lib/auth";
import { invalidateProduct } from "@/src/lib/cache/invalidate";
import {
  ADMIN_AUDIT_ACTIONS,
  ADMIN_AUDIT_TARGETS,
  logAdminAction,
} from "@/src/lib/admin/audit";

export const dynamic = "force-dynamic";

function parseFeaturedUntil(
  raw: unknown,
): { ok: true; date: Date | null } | { ok: false; error: string } {
  if (raw === undefined || raw === null || raw === "") {
    return { ok: true, date: null };
  }
  if (typeof raw !== "string") {
    return { ok: false, error: "Invalid featuredUntil timestamp." };
  }
  const trimmed = raw.trim();
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? `${trimmed}T23:59:59.999Z`
    : trimmed;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) {
    return { ok: false, error: "Invalid featuredUntil date." };
  }
  return { ok: true, date: parsed };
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
        { error: "Product id is required." },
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
      Array.isArray(rawBody) ||
      typeof (rawBody as { isFeatured?: unknown }).isFeatured !== "boolean"
    ) {
      return NextResponse.json(
        { error: "A boolean 'isFeatured' field is required." },
        { status: 400 },
      );
    }

    const body = rawBody as {
      isFeatured: boolean;
      featuredOrder?: number | null;
      featuredUntil?: string | null;
      exploreCategoryId?: string | null;
    };

    let featuredOrder: number | null = null;
    if (body.isFeatured && body.featuredOrder !== undefined && body.featuredOrder !== null) {
      if (
        typeof body.featuredOrder !== "number" ||
        !Number.isInteger(body.featuredOrder) ||
        body.featuredOrder < 0 ||
        body.featuredOrder > 10000
      ) {
        return NextResponse.json(
          { error: "featuredOrder must be an integer between 0 and 10000." },
          { status: 400 },
        );
      }
      featuredOrder = body.featuredOrder;
    }

    const parsedUntil = body.isFeatured
      ? parseFeaturedUntil(body.featuredUntil)
      : { ok: true as const, date: null };
    if (!parsedUntil.ok) {
      return NextResponse.json({ error: parsedUntil.error }, { status: 400 });
    }

    let exploreCategoryId: string | null | undefined = undefined;
    if (body.exploreCategoryId !== undefined) {
      if (body.exploreCategoryId === null || body.exploreCategoryId === "") {
        exploreCategoryId = null;
      } else if (typeof body.exploreCategoryId === "string") {
        const cat = await prisma.exploreCategory.findUnique({
          where: { id: body.exploreCategoryId.trim() },
          select: { id: true },
        });
        if (!cat) {
          return NextResponse.json(
            { error: "Selected Explore category does not exist." },
            { status: 400 },
          );
        }
        exploreCategoryId = cat.id;
      } else {
        return NextResponse.json(
          { error: "Invalid exploreCategoryId." },
          { status: 400 },
        );
      }
    }

    const product = await prisma.product.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        slug: true,
        storeId: true,
        adminUnlistedAt: true,
        availability: true,
        isFeatured: true,
        featuredOrder: true,
        featuredUntil: true,
        exploreCategoryId: true,
        store: { select: { slug: true, suspendedAt: true } },
      },
    });

    if (!product) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    if (body.isFeatured) {
      if (product.adminUnlistedAt) {
        return NextResponse.json(
          { error: "Cannot feature an admin-unlisted product. Relist it first." },
          { status: 400 },
        );
      }
      if (product.store.suspendedAt) {
        return NextResponse.json(
          { error: "Cannot feature a product belonging to a suspended store." },
          { status: 400 },
        );
      }
    }

    const updated = await prisma.product.update({
      where: { id: product.id },
      data: {
        isFeatured: body.isFeatured,
        adminFeatured: body.isFeatured,
        featuredOrder: body.isFeatured ? featuredOrder : null,
        featuredUntil: body.isFeatured ? parsedUntil.date : null,
        ...(exploreCategoryId !== undefined ? { exploreCategoryId } : {}),
      },
      select: {
        id: true,
        name: true,
        slug: true,
        isFeatured: true,
        featuredOrder: true,
        featuredUntil: true,
        exploreCategoryId: true,
      },
    });

    invalidateProduct(product.storeId, {
      productSlug: product.slug,
      affectsExplore: true,
      source: "route",
    });
    revalidatePath("/admin/overview");
    revalidatePath("/admin/products");
    revalidatePath("/admin/explore");
    revalidatePath("/explore", "layout");

    const auditLog = await logAdminAction({
      actorId: actor.id,
      action: body.isFeatured
        ? ADMIN_AUDIT_ACTIONS.PRODUCT_FEATURED
        : ADMIN_AUDIT_ACTIONS.PRODUCT_UNFEATURED,
      targetType: ADMIN_AUDIT_TARGETS.PRODUCT,
      targetId: product.id,
      metadata: {
        productName: product.name,
        slug: product.slug,
        storeId: product.storeId,
        storeSlug: product.store.slug,
        before: {
          isFeatured: product.isFeatured,
          featuredOrder: product.featuredOrder,
          featuredUntil: product.featuredUntil?.toISOString() ?? null,
          exploreCategoryId: product.exploreCategoryId,
        },
        after: {
          isFeatured: updated.isFeatured,
          featuredOrder: updated.featuredOrder,
          featuredUntil: updated.featuredUntil?.toISOString() ?? null,
          exploreCategoryId: updated.exploreCategoryId,
        },
      },
      headers: req.headers,
    });

    return NextResponse.json(
      {
        product: {
          id: updated.id,
          name: updated.name,
          slug: updated.slug,
          isFeatured: updated.isFeatured,
          featuredOrder: updated.featuredOrder,
          featuredUntil: updated.featuredUntil?.toISOString() ?? null,
          exploreCategoryId: updated.exploreCategoryId,
        },
        auditLogId: auditLog.id,
      },
      { status: 200 },
    );
  } catch (error) {
    return handleAdminApiError(error);
  }
}
