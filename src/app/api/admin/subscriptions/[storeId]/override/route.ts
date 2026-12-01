import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { StorePlan, StorePlanStatus } from "@prisma/client";
import { prisma } from "@/src/lib/prisma";
import { handleAdminApiError, requireAdmin } from "@/src/lib/auth";
import { invalidateStoreShell } from "@/src/lib/cache/invalidate";
import {
  ADMIN_AUDIT_ACTIONS,
  ADMIN_AUDIT_TARGETS,
  logAdminAction,
} from "@/src/lib/admin/audit";

export const dynamic = "force-dynamic";

const ALLOWED_PLANS = new Set<StorePlan>(["FREE", "GROW", "PRO"]);

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ storeId: string }> },
) {
  try {
    const actor = await requireAdmin(["SUPER_ADMIN"]);
    const { storeId } = await context.params;

    if (!storeId || !storeId.trim()) {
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
    const planRaw =
      typeof body.plan === "string" ? body.plan.trim().toUpperCase() : "";
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";
    const noExpiry = body.noExpiry === true;

    if (!ALLOWED_PLANS.has(planRaw as StorePlan)) {
      return NextResponse.json(
        { error: "Invalid plan tier. Must be FREE, GROW, or PRO." },
        { status: 400 },
      );
    }
    const targetPlan = planRaw as StorePlan;

    if (reason.length < 3 || reason.length > 500) {
      return NextResponse.json(
        { error: "Override reason must be between 3 and 500 characters." },
        { status: 400 },
      );
    }

    const now = new Date();
    let nextExpiresAt: Date | null = null;

    if (targetPlan !== StorePlan.FREE && !noExpiry) {
      if (typeof body.expiresAt === "string" && body.expiresAt.trim()) {
        const parsed = new Date(body.expiresAt.trim());
        if (Number.isNaN(parsed.getTime()) || parsed.getTime() <= now.getTime()) {
          return NextResponse.json(
            { error: "Expiry date must be a valid future date." },
            { status: 400 },
          );
        }
        nextExpiresAt = parsed;
      } else if (body.durationDays !== undefined && body.durationDays !== null) {
        const days = Number(body.durationDays);
        if (!Number.isInteger(days) || days < 1 || days > 3650) {
          return NextResponse.json(
            { error: "Duration days must be a whole number between 1 and 3650." },
            { status: 400 },
          );
        }
        nextExpiresAt = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
      } else {
        return NextResponse.json(
          { error: "Expiry date or duration is required for paid plan overrides." },
          { status: 400 },
        );
      }
    }

    const store = await prisma.store.findUnique({
      where: { id: storeId },
      select: {
        id: true,
        store_name: true,
        slug: true,
        plan: true,
        planStatus: true,
        planExpiresAt: true,
      },
    });

    if (!store) {
      return NextResponse.json({ error: "Store not found." }, { status: 404 });
    }

    const previous = {
      plan: store.plan,
      planStatus: store.planStatus,
      planExpiresAt: store.planExpiresAt
        ? store.planExpiresAt.toISOString()
        : null,
    };

    const updated = await prisma.store.update({
      where: { id: store.id },
      data: {
        plan: targetPlan,
        planStatus: StorePlanStatus.MANUAL_OVERRIDE,
        planExpiresAt: nextExpiresAt,
        planUpdatedAt: now,
      },
      select: {
        id: true,
        plan: true,
        planStatus: true,
        planExpiresAt: true,
        planUpdatedAt: true,
      },
    });

    await logAdminAction({
      actorId: actor.id,
      action: ADMIN_AUDIT_ACTIONS.SUBSCRIPTION_OVERRIDDEN,
      targetType: ADMIN_AUDIT_TARGETS.SUBSCRIPTION,
      targetId: store.id,
      metadata: {
        storeId: store.id,
        storeName: store.store_name,
        slug: store.slug,
        reason,
        previous,
        next: {
          plan: updated.plan,
          planStatus: updated.planStatus,
          planExpiresAt: updated.planExpiresAt
            ? updated.planExpiresAt.toISOString()
            : null,
        },
      },
      headers: req.headers,
    });

    invalidateStoreShell(store.id, store.slug, {
      affectsExplore: true,
      source: "route",
    });
    revalidatePath("/dashboard/subscription");
    revalidatePath("/admin/overview");
    revalidatePath("/admin/subscriptions");
    revalidatePath("/admin/stores");
    revalidatePath(`/admin/stores/${store.id}`);

    return NextResponse.json({
      subscription: {
        storeId: updated.id,
        plan: updated.plan,
        planStatus: updated.planStatus,
        planExpiresAt: updated.planExpiresAt
          ? updated.planExpiresAt.toISOString()
          : null,
        planUpdatedAt: updated.planUpdatedAt
          ? updated.planUpdatedAt.toISOString()
          : null,
      },
    });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
