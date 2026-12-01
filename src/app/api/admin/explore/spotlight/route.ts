import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/src/lib/prisma";
import { handleAdminApiError, requireAdmin } from "@/src/lib/auth";
import {
  invalidateExplore,
  invalidateProduct,
  invalidateStoreShell,
} from "@/src/lib/cache/invalidate";
import {
  ADMIN_AUDIT_ACTIONS,
  ADMIN_AUDIT_TARGETS,
  logAdminAction,
} from "@/src/lib/admin/audit";
import { getAdminSpotlightData } from "@/src/lib/admin/explore";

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

export async function GET() {
  try {
    await requireAdmin(["SUPER_ADMIN", "MODERATOR"]);
    const spotlight = await getAdminSpotlightData();
    return NextResponse.json(spotlight, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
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
    const target = body.target;

    if (target === "reorder") {
      const entity = body.entity;
      const orderedIds = Array.isArray(body.orderedIds)
        ? body.orderedIds.filter(
            (id): id is string => typeof id === "string" && id.trim().length > 0,
          )
        : [];

      if (
        (entity !== "product" && entity !== "store") ||
        orderedIds.length === 0
      ) {
        return NextResponse.json(
          { error: "entity ('product'|'store') and orderedIds are required." },
          { status: 400 },
        );
      }

      const uniqueIds = Array.from(new Set(orderedIds));

      if (entity === "product") {
        const products = await prisma.product.findMany({
          where: { id: { in: uniqueIds } },
          select: { id: true, slug: true, storeId: true },
        });
        if (products.length !== uniqueIds.length) {
          return NextResponse.json(
            { error: "One or more products not found." },
            { status: 404 },
          );
        }

        await prisma.$transaction(
          uniqueIds.map((id, idx) =>
            prisma.product.update({
              where: { id },
              data: { featuredOrder: idx },
            }),
          ),
        );

        for (const p of products) {
          invalidateProduct(p.storeId, {
            productSlug: p.slug,
            affectsExplore: true,
            source: "route",
          });
        }
        invalidateExplore({ source: "route" });
        revalidatePath("/explore", "layout");
        revalidatePath("/admin/explore");
        revalidatePath("/admin/products");

        await logAdminAction({
          actorId: actor.id,
          action: ADMIN_AUDIT_ACTIONS.PRODUCT_FEATURED,
          targetType: ADMIN_AUDIT_TARGETS.PRODUCT,
          targetId: null,
          metadata: { reorderedIds: uniqueIds },
          headers: req.headers,
        });

        return NextResponse.json({ ok: true }, { status: 200 });
      }

      const stores = await prisma.store.findMany({
        where: { id: { in: uniqueIds } },
        select: { id: true, slug: true },
      });
      if (stores.length !== uniqueIds.length) {
        return NextResponse.json(
          { error: "One or more stores not found." },
          { status: 404 },
        );
      }

      await prisma.$transaction(
        uniqueIds.map((id, idx) =>
          prisma.store.update({
            where: { id },
            data: { featuredOrder: idx },
          }),
        ),
      );

      for (const s of stores) {
        invalidateStoreShell(s.id, s.slug, {
          affectsExplore: true,
          source: "route",
        });
      }
      invalidateExplore({ source: "route" });
      revalidatePath("/explore", "layout");
      revalidatePath("/admin/explore");
      revalidatePath("/admin/stores");

      await logAdminAction({
        actorId: actor.id,
        action: ADMIN_AUDIT_ACTIONS.STORE_FEATURED,
        targetType: ADMIN_AUDIT_TARGETS.STORE,
        targetId: null,
        metadata: { reorderedIds: uniqueIds },
        headers: req.headers,
      });

      return NextResponse.json({ ok: true }, { status: 200 });
    }

    if (target === "product") {
      const id = typeof body.id === "string" ? body.id.trim() : "";
      const isFeatured = body.isFeatured;
      if (!id || typeof isFeatured !== "boolean") {
        return NextResponse.json(
          { error: "Product id and boolean isFeatured are required." },
          { status: 400 },
        );
      }

      const parsedUntil = isFeatured
        ? parseFeaturedUntil(body.featuredUntil)
        : { ok: true as const, date: null };
      if (!parsedUntil.ok) {
        return NextResponse.json({ error: parsedUntil.error }, { status: 400 });
      }

      let featuredOrder: number | null | undefined = undefined;
      if (body.featuredOrder !== undefined) {
        if (body.featuredOrder === null) {
          featuredOrder = null;
        } else if (
          typeof body.featuredOrder === "number" &&
          Number.isInteger(body.featuredOrder) &&
          body.featuredOrder >= 0
        ) {
          featuredOrder = body.featuredOrder;
        } else {
          return NextResponse.json(
            { error: "Invalid featuredOrder." },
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
          isFeatured: true,
          featuredOrder: true,
          featuredUntil: true,
          store: { select: { slug: true, suspendedAt: true } },
        },
      });

      if (!product) {
        return NextResponse.json({ error: "Product not found." }, { status: 404 });
      }

      if (isFeatured && (product.adminUnlistedAt || product.store.suspendedAt)) {
        return NextResponse.json(
          {
            error:
              "Cannot pin an admin-unlisted product or a product from a suspended store.",
          },
          { status: 400 },
        );
      }

      const nextOrder = isFeatured
        ? featuredOrder !== undefined
          ? featuredOrder
          : product.featuredOrder
        : null;

      const updated = await prisma.product.update({
        where: { id: product.id },
        data: {
          isFeatured,
          adminFeatured: isFeatured,
          featuredOrder: nextOrder,
          featuredUntil: isFeatured ? parsedUntil.date : null,
        },
        select: {
          id: true,
          isFeatured: true,
          featuredOrder: true,
          featuredUntil: true,
        },
      });

      invalidateProduct(product.storeId, {
        productSlug: product.slug,
        affectsExplore: true,
        source: "route",
      });
      invalidateExplore({ source: "route" });
      revalidatePath("/explore", "layout");
      revalidatePath("/admin/explore");
      revalidatePath("/admin/products");

      await logAdminAction({
        actorId: actor.id,
        action: isFeatured
          ? ADMIN_AUDIT_ACTIONS.PRODUCT_FEATURED
          : ADMIN_AUDIT_ACTIONS.PRODUCT_UNFEATURED,
        targetType: ADMIN_AUDIT_TARGETS.PRODUCT,
        targetId: product.id,
        metadata: {
          productName: product.name,
          slug: product.slug,
          before: {
            isFeatured: product.isFeatured,
            featuredOrder: product.featuredOrder,
            featuredUntil: product.featuredUntil?.toISOString() ?? null,
          },
          after: {
            isFeatured: updated.isFeatured,
            featuredOrder: updated.featuredOrder,
            featuredUntil: updated.featuredUntil?.toISOString() ?? null,
          },
        },
        headers: req.headers,
      });

      return NextResponse.json({ ok: true, product: updated }, { status: 200 });
    }

    if (target === "store") {
      const id = typeof body.id === "string" ? body.id.trim() : "";
      const isFeatured = body.isFeatured;
      if (!id || typeof isFeatured !== "boolean") {
        return NextResponse.json(
          { error: "Store id and boolean isFeatured are required." },
          { status: 400 },
        );
      }

      const parsedUntil = isFeatured
        ? parseFeaturedUntil(body.featuredUntil)
        : { ok: true as const, date: null };
      if (!parsedUntil.ok) {
        return NextResponse.json({ error: parsedUntil.error }, { status: 400 });
      }

      let featuredOrder: number | null | undefined = undefined;
      if (body.featuredOrder !== undefined) {
        if (body.featuredOrder === null) {
          featuredOrder = null;
        } else if (
          typeof body.featuredOrder === "number" &&
          Number.isInteger(body.featuredOrder) &&
          body.featuredOrder >= 0
        ) {
          featuredOrder = body.featuredOrder;
        } else {
          return NextResponse.json(
            { error: "Invalid featuredOrder." },
            { status: 400 },
          );
        }
      }

      const store = await prisma.store.findUnique({
        where: { id },
        select: {
          id: true,
          store_name: true,
          slug: true,
          suspendedAt: true,
          isFeatured: true,
          featuredOrder: true,
          featuredUntil: true,
        },
      });

      if (!store) {
        return NextResponse.json({ error: "Store not found." }, { status: 404 });
      }

      if (isFeatured && store.suspendedAt) {
        return NextResponse.json(
          { error: "Cannot pin a suspended store to Spotlight." },
          { status: 400 },
        );
      }

      const nextOrder = isFeatured
        ? featuredOrder !== undefined
          ? featuredOrder
          : store.featuredOrder
        : null;

      const updated = await prisma.store.update({
        where: { id: store.id },
        data: {
          isFeatured,
          adminFeatured: isFeatured,
          featuredOrder: nextOrder,
          featuredUntil: isFeatured ? parsedUntil.date : null,
        },
        select: {
          id: true,
          isFeatured: true,
          featuredOrder: true,
          featuredUntil: true,
        },
      });

      invalidateStoreShell(store.id, store.slug, {
        affectsExplore: true,
        source: "route",
      });
      invalidateExplore({ source: "route" });
      revalidatePath("/explore", "layout");
      revalidatePath("/admin/explore");
      revalidatePath("/admin/stores");

      await logAdminAction({
        actorId: actor.id,
        action: isFeatured
          ? ADMIN_AUDIT_ACTIONS.STORE_FEATURED
          : ADMIN_AUDIT_ACTIONS.STORE_UNFEATURED,
        targetType: ADMIN_AUDIT_TARGETS.STORE,
        targetId: store.id,
        metadata: {
          storeName: store.store_name,
          slug: store.slug,
          before: {
            isFeatured: store.isFeatured,
            featuredOrder: store.featuredOrder,
            featuredUntil: store.featuredUntil?.toISOString() ?? null,
          },
          after: {
            isFeatured: updated.isFeatured,
            featuredOrder: updated.featuredOrder,
            featuredUntil: updated.featuredUntil?.toISOString() ?? null,
          },
        },
        headers: req.headers,
      });

      return NextResponse.json({ ok: true, store: updated }, { status: 200 });
    }

    return NextResponse.json(
      { error: "Invalid target. Expected 'product', 'store', or 'reorder'." },
      { status: 400 },
    );
  } catch (error) {
    return handleAdminApiError(error);
  }
}
