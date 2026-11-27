import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { AdPoolParticipantStatus } from "@prisma/client";
import { prisma } from "@/src/lib/prisma";
import { handleAdminApiError, requireAdmin } from "@/src/lib/auth";
import {
  ADMIN_AUDIT_ACTIONS,
  ADMIN_AUDIT_TARGETS,
  logAdminAction,
} from "@/src/lib/admin/audit";
import { recalculateAdPoolCollectedAmountInTx } from "@/src/lib/admin/ad-pools";

export const dynamic = "force-dynamic";

class RouteConflictError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string; participantId: string }> },
) {
  try {
    const actor = await requireAdmin(["SUPER_ADMIN"]);
    const { id, participantId } = await context.params;

    if (!id || !participantId) {
      return NextResponse.json(
        { error: "Pool id and participant id are required." },
        { status: 400 },
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.adPoolParticipant.findFirst({
        where: {
          id: participantId,
          adPoolId: id,
        },
        select: {
          id: true,
          status: true,
          contributionAmount: true,
          adPool: {
            select: { id: true, name: true },
          },
          store: {
            select: { id: true, store_name: true, slug: true },
          },
        },
      });

      if (!existing) {
        throw new RouteConflictError(404, "Participant record not found.");
      }

      if (existing.status === AdPoolParticipantStatus.REMOVED) {
        throw new RouteConflictError(400, "Participant is already removed.");
      }

      await tx.adPoolParticipant.update({
        where: { id: existing.id },
        data: { status: AdPoolParticipantStatus.REMOVED },
      });

      const collectedAmount = await recalculateAdPoolCollectedAmountInTx(
        tx,
        existing.adPool.id,
      );

      return {
        existing,
        collectedAmount,
      };
    });

    await logAdminAction({
      actorId: actor.id,
      action: ADMIN_AUDIT_ACTIONS.AD_POOL_PARTICIPANT_REMOVED,
      targetType: ADMIN_AUDIT_TARGETS.AD_POOL,
      targetId: result.existing.adPool.id,
      metadata: {
        poolName: result.existing.adPool.name,
        participantId: result.existing.id,
        storeId: result.existing.store.id,
        storeName: result.existing.store.store_name,
        storeSlug: result.existing.store.slug,
        contributionAmount: Number(result.existing.contributionAmount),
        collectedAmount: result.collectedAmount,
      },
      headers: req.headers,
    });

    revalidatePath("/admin/ad-pools");
    revalidatePath(`/admin/ad-pools/${result.existing.adPool.id}`);

    return NextResponse.json({
      participantId: result.existing.id,
      status: AdPoolParticipantStatus.REMOVED,
      collectedAmount: result.collectedAmount,
    });
  } catch (error) {
    if (error instanceof RouteConflictError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    return handleAdminApiError(error);
  }
}
