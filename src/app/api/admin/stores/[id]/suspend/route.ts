import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/src/lib/prisma";
import { handleAdminApiError, requireAdmin } from "@/src/lib/auth";
import { getAppBaseUrl } from "@/src/lib/auth/config";
import { invalidateStoreShell } from "@/src/lib/cache/invalidate";
import { sendVendorStatusEmail } from "@/src/lib/email/notifications";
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
        { error: "Suspension reason must be between 3 and 500 characters." },
        { status: 400 },
      );
    }

    const store = await prisma.store.findUnique({
      where: { id },
      select: {
        id: true,
        store_name: true,
        slug: true,
        contactEmail: true,
        suspendedAt: true,
        suspendedReason: true,
        maintenanceMode: true,
        isVerified: true,
        owner: { select: { name: true, email: true } },
      },
    });

    if (!store) {
      return NextResponse.json({ error: "Store not found." }, { status: 404 });
    }

    const now = new Date();
    const updated = await prisma.store.update({
      where: { id: store.id },
      data: {
        suspendedAt: now,
        suspendedReason: reason,
        suspendedById: actor.id,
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
      action: ADMIN_AUDIT_ACTIONS.STORE_SUSPENDED,
      targetType: ADMIN_AUDIT_TARGETS.STORE,
      targetId: store.id,
      metadata: {
        storeName: store.store_name,
        slug: store.slug,
        reason,
        previousState: {
          suspendedAt: store.suspendedAt?.toISOString() ?? null,
          suspendedReason: store.suspendedReason,
          maintenanceMode: store.maintenanceMode,
          isVerified: store.isVerified,
        },
      },
      headers: req.headers,
    });

    const recipientEmail = store.owner.email?.trim() || store.contactEmail?.trim();
    if (recipientEmail) {
      try {
        const emailResult = await sendVendorStatusEmail({
          to: recipientEmail,
          toName: store.owner.name,
          vendorName: store.owner.name,
          storeName: store.store_name,
          status: "SUSPENDED",
          reason,
          actionUrl: `${getAppBaseUrl()}/dashboard`,
          actorId: actor.id,
          metadata: { storeId: store.id, action: "STORE_SUSPENDED" },
        });
        if (!emailResult.ok) {
          console.error(
            "[admin/stores/suspend] status email failed:",
            emailResult.error,
          );
        }
      } catch (emailErr: unknown) {
        console.error(
          "[admin/stores/suspend] status email error:",
          emailErr instanceof Error ? emailErr.message : "unknown",
        );
      }
    }

    return NextResponse.json(
      {
        store: {
          id: updated.id,
          storeName: updated.store_name,
          slug: updated.slug,
          suspendedAt: updated.suspendedAt?.toISOString() ?? null,
          suspendedReason: updated.suspendedReason,
        },
        auditLogId: auditLog.id,
      },
      { status: 200 },
    );
  } catch (error) {
    return handleAdminApiError(error);
  }
}
