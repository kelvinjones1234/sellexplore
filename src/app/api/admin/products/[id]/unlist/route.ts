import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/src/lib/prisma";
import { handleAdminApiError, requireAdmin } from "@/src/lib/auth";
import { getAppBaseUrl } from "@/src/lib/auth/config";
import { invalidateProduct } from "@/src/lib/cache/invalidate";
import { sendVendorStatusEmail } from "@/src/lib/email/notifications";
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
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";

    if (reason.length < 3 || reason.length > 500) {
      return NextResponse.json(
        { error: "Unlist reason must be between 3 and 500 characters." },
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
        availability: true,
        isFeatured: true,
        featuredOrder: true,
        featuredUntil: true,
        adminUnlistedAt: true,
        adminUnlistedReason: true,
        store: {
          select: {
            slug: true,
            store_name: true,
            contactEmail: true,
            owner: { select: { name: true, email: true } },
          },
        },
      },
    });

    if (!product) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    const now = new Date();
    const updated = await prisma.product.update({
      where: { id: product.id },
      data: {
        adminUnlistedAt: now,
        adminUnlistedReason: reason,
        adminUnlistedById: actor.id,
        isFeatured: false,
        adminFeatured: false,
        featuredOrder: null,
        featuredUntil: null,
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
      action: ADMIN_AUDIT_ACTIONS.PRODUCT_UNLISTED,
      targetType: ADMIN_AUDIT_TARGETS.PRODUCT,
      targetId: product.id,
      metadata: {
        productName: product.name,
        slug: product.slug,
        storeId: product.storeId,
        storeSlug: product.store.slug,
        reason,
        previousState: {
          availability: product.availability,
          isFeatured: product.isFeatured,
          featuredOrder: product.featuredOrder,
          featuredUntil: product.featuredUntil?.toISOString() ?? null,
          adminUnlistedAt: product.adminUnlistedAt?.toISOString() ?? null,
          adminUnlistedReason: product.adminUnlistedReason,
        },
      },
      headers: req.headers,
    });

    const recipientEmail =
      product.store.owner.email?.trim() || product.store.contactEmail?.trim();
    if (recipientEmail) {
      try {
        const emailResult = await sendVendorStatusEmail({
          to: recipientEmail,
          toName: product.store.owner.name,
          vendorName: product.store.owner.name,
          storeName: product.store.store_name,
          status: "FLAGGED",
          reason: `Product "${product.name}" was unlisted by moderation: ${reason}`,
          actionUrl: `${getAppBaseUrl()}/dashboard/product`,
          actorId: actor.id,
          metadata: {
            storeId: product.storeId,
            productId: product.id,
            action: "PRODUCT_UNLISTED",
          },
        });
        if (!emailResult.ok) {
          console.error(
            "[admin/products/unlist] status email failed:",
            emailResult.error,
          );
        }
      } catch (emailErr: unknown) {
        console.error(
          "[admin/products/unlist] status email error:",
          emailErr instanceof Error ? emailErr.message : "unknown",
        );
      }
    }

    return NextResponse.json(
      {
        product: {
          id: updated.id,
          name: updated.name,
          slug: updated.slug,
          adminUnlistedAt: updated.adminUnlistedAt?.toISOString() ?? null,
          adminUnlistedReason: updated.adminUnlistedReason,
        },
        auditLogId: auditLog.id,
      },
      { status: 200 },
    );
  } catch (error) {
    return handleAdminApiError(error);
  }
}
