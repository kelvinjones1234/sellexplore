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

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireAdmin(["SUPER_ADMIN", "MODERATOR"]);
    const { id } = await context.params;

    if (!id || !id.trim()) {
      return NextResponse.json(
        { error: "Store id is required." },
        { status: 400 },
      );
    }

    const store = await prisma.store.findUnique({
      where: { id },
      select: {
        id: true,
        store_name: true,
        slug: true,
        suspendedAt: true,
        suspendedReason: true,
        suspendedById: true,
      },
    });

    if (!store) {
      return NextResponse.json({ error: "Store not found." }, { status: 404 });
    }

    if (!store.suspendedAt) {
      return NextResponse.json(
        {
          store: {
            id: store.id,
            storeName: store.store_name,
            slug: store.slug,
            suspendedAt: null,
            suspendedReason: null,
          },
          unchanged: true,
        },
        { status: 200 },
      );
    }

    const updated = await prisma.store.update({
      where: { id: store.id },
      data: {
        suspendedAt: null,
        suspendedReason: null,
        suspendedById: null,
      },
      select: {
        id: true,
        store_name: true,
        slug: true,
        suspendedAt: true,
        suspendedReason: true,
      },
    });

    invalidateStoreShell(store.id, store.slug, {
      affectsExplore: true,
      source: "route",
    });
    revalidatePath("/admin/overview");
    revalidatePath("/admin/stores");
    revalidatePath(`/admin/stores/${store.id}`);
    revalidatePath("/sitemap.xml");
    revalidatePath("/explore", "layout");
    revalidatePath("/dashboard", "layout");
    revalidatePath(`/${store.slug}`, "layout");

    const auditLog = await logAdminAction({
      actorId: actor.id,
      action: ADMIN_AUDIT_ACTIONS.STORE_UNSUSPENDED,
      targetType: ADMIN_AUDIT_TARGETS.STORE,
      targetId: store.id,
      metadata: {
        storeName: store.store_name,
        slug: store.slug,
        previousReason: store.suspendedReason,
        previousSuspendedAt: store.suspendedAt.toISOString(),
        previousSuspendedById: store.suspendedById,
      },
      headers: req.headers,
    });

    return NextResponse.json(
      {
        store: {
          id: updated.id,
          storeName: updated.store_name,
          slug: updated.slug,
          suspendedAt: null,
          suspendedReason: null,
        },
        auditLogId: auditLog.id,
      },
      { status: 200 },
    );
  } catch (error) {
    return handleAdminApiError(error);
  }
}
