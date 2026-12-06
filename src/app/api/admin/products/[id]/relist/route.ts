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
import { scheduleWholesaleProductSync } from "@/src/lib/wholesale/sync-scheduler";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireAdmin(["SUPER_ADMIN", "MODERATOR"]);
    const { id } = await context.params;

    if (!id || !id.trim()) {
      return NextResponse.json(
        { error: "Product id is required." },
        { status: 400 },
      );
    }

    const product = await prisma.product.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        slug: true,
        storeId: true,
        adminUnlistedAt: true,
        adminUnlistedReason: true,
        adminUnlistedById: true,
        store: { select: { slug: true } },
      },
    });

    if (!product) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    if (!product.adminUnlistedAt) {
      return NextResponse.json(
        {
          product: {
            id: product.id,
            name: product.name,
            slug: product.slug,
            adminUnlistedAt: null,
            adminUnlistedReason: null,
          },
          unchanged: true,
        },
        { status: 200 },
      );
    }

    const updated = await prisma.product.update({
      where: { id: product.id },
      data: {
        adminUnlistedAt: null,
        adminUnlistedReason: null,
        adminUnlistedById: null,
      },
      select: {
        id: true,
        name: true,
        slug: true,
        adminUnlistedAt: true,
        adminUnlistedReason: true,
      },
    });

    invalidateProduct(product.storeId, {
      productSlug: product.slug,
      affectsExplore: true,
      source: "route",
    });
    scheduleWholesaleProductSync(product.id, {
      includePriceSync: false,
      invalidationSource: "route",
    });
    revalidatePath("/admin/overview");
    revalidatePath("/admin/products");
    revalidatePath("/admin/explore");
    revalidatePath("/sitemap.xml");
    revalidatePath("/explore", "layout");
    revalidatePath("/dashboard/product", "layout");
    revalidatePath(`/${product.store.slug}`, "layout");
    revalidatePath(`/${product.store.slug}/p/${product.slug}`);

    const auditLog = await logAdminAction({
      actorId: actor.id,
      action: ADMIN_AUDIT_ACTIONS.PRODUCT_RELISTED,
      targetType: ADMIN_AUDIT_TARGETS.PRODUCT,
      targetId: product.id,
      metadata: {
        productName: product.name,
        slug: product.slug,
        storeId: product.storeId,
        storeSlug: product.store.slug,
        previousReason: product.adminUnlistedReason,
        previousUnlistedAt: product.adminUnlistedAt.toISOString(),
        previousUnlistedById: product.adminUnlistedById,
      },
      headers: req.headers,
    });

    return NextResponse.json(
      {
        product: {
          id: updated.id,
          name: updated.name,
          slug: updated.slug,
          adminUnlistedAt: null,
          adminUnlistedReason: null,
        },
        auditLogId: auditLog.id,
      },
      { status: 200 },
    );
  } catch (error) {
    return handleAdminApiError(error);
  }
}
