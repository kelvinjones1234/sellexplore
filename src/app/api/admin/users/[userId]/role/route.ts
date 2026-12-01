import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/src/lib/prisma";
import {
  handleAdminApiError,
  isUserRole,
  requireAdmin,
} from "@/src/lib/auth";
import { invalidateUserAuthCache } from "@/src/lib/auth/cache";
import {
  ADMIN_AUDIT_ACTIONS,
  ADMIN_AUDIT_TARGETS,
  logAdminAction,
} from "@/src/lib/admin/audit";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ userId: string }> },
) {
  try {
    const actor = await requireAdmin(["SUPER_ADMIN"]);
    const { userId } = await context.params;

    if (!userId || !userId.trim()) {
      return NextResponse.json(
        { error: "Target userId is required." },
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
    const rawRole =
      typeof body.role === "string" ? body.role.trim().toUpperCase() : "";
    if (!isUserRole(rawRole)) {
      return NextResponse.json(
        { error: "Invalid role specified." },
        { status: 400 },
      );
    }

    const reason =
      typeof body.reason === "string" ? body.reason.trim().slice(0, 500) : null;

    if (userId === actor.id && rawRole !== "SUPER_ADMIN") {
      return NextResponse.json(
        { error: "You cannot demote your own SUPER_ADMIN account." },
        { status: 400 },
      );
    }

    const target = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
      },
    });

    if (!target) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    if (target.role === rawRole) {
      return NextResponse.json(
        {
          user: {
            id: target.id,
            name: target.name,
            email: target.email,
            role: target.role,
          },
          unchanged: true,
        },
        { status: 200 },
      );
    }

    const updated = await prisma.user.update({
      where: { id: target.id },
      data: { role: rawRole },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
      },
    });

    invalidateUserAuthCache(target.id);

    const auditLog = await logAdminAction({
      actorId: actor.id,
      action: ADMIN_AUDIT_ACTIONS.ROLE_UPDATED,
      targetType: ADMIN_AUDIT_TARGETS.USER,
      targetId: target.id,
      metadata: {
        targetEmail: target.email,
        targetName: target.name,
        before: { role: target.role },
        after: { role: updated.role },
        reason: reason || null,
      },
      headers: req.headers,
    });

    revalidatePath("/admin/users");
    revalidatePath(`/admin/users/${target.id}`);
    revalidatePath("/admin/overview");

    return NextResponse.json(
      {
        user: updated,
        auditLogId: auditLog.id,
      },
      { status: 200 },
    );
  } catch (error) {
    return handleAdminApiError(error);
  }
}
