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

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireAdmin(["SUPER_ADMIN"]);
    const { id } = await context.params;

    if (!id || !id.trim()) {
      return NextResponse.json(
        { error: "Ad pool id is required." },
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
    const storeId =
      typeof body.storeId === "string" ? body.storeId.trim() : "";
    const contributionAmount = Number(body.contributionAmount ?? 0);

    if (!storeId) {
      return NextResponse.json(
        { error: "Store selection is required." },
        { status: 400 },
      );
    }

    if (
      !Number.isFinite(contributionAmount) ||
      contributionAmount < 0 ||
      contributionAmount > 1_000_000_000
    ) {
      return NextResponse.json(
        { error: "Contribution amount must be 0 or greater." },
        { status: 400 },
      );
    }

    const roundedContribution = Math.round(contributionAmount * 100) / 100;

    const result = await prisma.$transaction(async (tx) => {
      const [pool, store] = await Promise.all([
        tx.adPool.findUnique({
          where: { id },
          select: { id: true, name: true },
        }),
        tx.store.findUnique({
          where: { id: storeId },
          select: { id: true, store_name: true, slug: true },
        }),
      ]);

      if (!pool) {
        throw new RouteConflictError(404, "Ad pool not found.");
      }

      if (!store) {
        throw new RouteConflictError(404, "Store not found.");
      }

      const existing = await tx.adPoolParticipant.findUnique({
        where: {
          adPoolId_storeId: {
            adPoolId: pool.id,
            storeId: store.id,
          },
        },
        select: {
          id: true,
          status: true,
        },
      });

      if (existing && existing.status === AdPoolParticipantStatus.ACTIVE) {
        throw new RouteConflictError(
          409,
          "Store is already an active participant in this pool.",
        );
      }

      const participant = existing
        ? await tx.adPoolParticipant.update({
            where: { id: existing.id },
            data: {
              contributionAmount: roundedContribution,
              status: AdPoolParticipantStatus.ACTIVE,
              joinedAt: new Date(),
            },
            select: {
              id: true,
              storeId: true,
              contributionAmount: true,
              status: true,
              joinedAt: true,
            },
          })
        : await tx.adPoolParticipant.create({
            data: {
              adPoolId: pool.id,
              storeId: store.id,
              contributionAmount: roundedContribution,
              status: AdPoolParticipantStatus.ACTIVE,
            },
            select: {
              id: true,
              storeId: true,
              contributionAmount: true,
              status: true,
              joinedAt: true,
            },
          });

      const collectedAmount = await recalculateAdPoolCollectedAmountInTx(
        tx,
        pool.id,
      );

      return {
        pool,
        store,
        participant,
        collectedAmount,
        reactivated: Boolean(existing),
      };
    });

    await logAdminAction({
      actorId: actor.id,
      action: ADMIN_AUDIT_ACTIONS.AD_POOL_PARTICIPANT_ADDED,
      targetType: ADMIN_AUDIT_TARGETS.AD_POOL,
      targetId: result.pool.id,
      metadata: {
        poolName: result.pool.name,
        participantId: result.participant.id,
        storeId: result.store.id,
        storeName: result.store.store_name,
        storeSlug: result.store.slug,
        contributionAmount: Number(result.participant.contributionAmount),
        collectedAmount: result.collectedAmount,
        reactivated: result.reactivated,
      },
      headers: req.headers,
    });

    revalidatePath("/admin/ad-pools");
    revalidatePath(`/admin/ad-pools/${result.pool.id}`);

    return NextResponse.json(
      {
        participant: {
          id: result.participant.id,
          storeId: result.participant.storeId,
          contributionAmount: Number(result.participant.contributionAmount),
          status: result.participant.status,
          joinedAt: result.participant.joinedAt.toISOString(),
        },
        collectedAmount: result.collectedAmount,
      },
      { status: 201 },
    );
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
