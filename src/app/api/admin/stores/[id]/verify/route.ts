import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/src/lib/prisma";
import { handleAdminApiError, requireAdmin } from "@/src/lib/auth";
import { invalidateStoreShell } from "@/src/lib/cache/invalidate";
import {
  ADMIN_AUDIT_ACTIONS,
  ADMIN_AUDIT_TARGETS,
  logAdminAction,
} from "@/src/lib/admin/audit";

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
        { error: "Store id is required." },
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
      typeof (rawBody as { verified?: unknown }).verified !== "boolean"
    ) {
      return NextResponse.json(
        { error: "A boolean 'verified' field is required." },
        { status: 400 },
      );
    }

    const verified = (rawBody as { verified: boolean }).verified;

    const store = await prisma.store.findUnique({
      where: { id },
      select: {
        id: true,
        store_name: true,
        slug: true,
        isVerified: true,
        verifiedAt: true,
      },
    });

    if (!store) {
      return NextResponse.json({ error: "Store not found." }, { status: 404 });
    }

    if (store.isVerified === verified) {
      return NextResponse.json(
        {
          store: {
            id: store.id,
            storeName: store.store_name,
            slug: store.slug,
            isVerified: store.isVerified,
            verifiedAt: store.verifiedAt?.toISOString() ?? null,
          },
          unchanged: true,
        },
        { status: 200 },
      );
    }

    const updated = await prisma.store.update({
      where: { id: store.id },
      data: {
        isVerified: verified,
        verifiedAt: verified ? new Date() : null,
      },
      select: {
        id: true,
        store_name: true,
        slug: true,
        isVerified: true,
        verifiedAt: true,
      },
    });

    invalidateStoreShell(store.id, store.slug, {
      affectsExplore: true,
      source: "route",
    });
    revalidatePath("/admin/overview");
    revalidatePath("/admin/stores");
    revalidatePath(`/admin/stores/${store.id}`);
    revalidatePath("/explore", "layout");
    revalidatePath(`/${store.slug}`, "layout");

    const auditLog = await logAdminAction({
      actorId: actor.id,
      action: verified
        ? ADMIN_AUDIT_ACTIONS.STORE_VERIFIED
        : ADMIN_AUDIT_ACTIONS.STORE_UNVERIFIED,
      targetType: ADMIN_AUDIT_TARGETS.STORE,
      targetId: store.id,
      metadata: {
        storeName: store.store_name,
        slug: store.slug,
        before: { isVerified: store.isVerified },
        after: { isVerified: updated.isVerified },
      },
      headers: req.headers,
    });

    return NextResponse.json(
      {
        store: {
          id: updated.id,
          storeName: updated.store_name,
          slug: updated.slug,
          isVerified: updated.isVerified,
          verifiedAt: updated.verifiedAt?.toISOString() ?? null,
        },
        auditLogId: auditLog.id,
      },
      { status: 200 },
    );
  } catch (error) {
    return handleAdminApiError(error);
  }
}
