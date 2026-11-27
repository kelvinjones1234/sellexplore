import {
  AdPoolParticipantStatus,
  AdPoolStatus,
  Prisma,
} from "@prisma/client";
import { prisma } from "@/src/lib/prisma";
import type { AdminAuditLogDTO } from "@/src/lib/admin/audit";
import type { UserRole } from "@/src/lib/auth/roles";
import {
  parseAdPoolStatusFilter,
  type AdminAdPoolDetailDTO,
  type AdminAdPoolListItem,
  type AdminAdPoolStoreCandidate,
  type AdminNicheOption,
} from "@/src/lib/admin/ad-pools-shared";

export async function recalculateAdPoolCollectedAmountInTx(
  tx: Prisma.TransactionClient,
  adPoolId: string,
): Promise<number> {
  const aggregate = await tx.adPoolParticipant.aggregate({
    where: {
      adPoolId,
      status: AdPoolParticipantStatus.ACTIVE,
    },
    _sum: {
      contributionAmount: true,
    },
  });

  const total = Number(aggregate._sum.contributionAmount ?? 0);

  await tx.adPool.update({
    where: { id: adPoolId },
    data: { collectedAmount: total },
  });

  return total;
}

export async function listAdminNiches(): Promise<AdminNicheOption[]> {
  const niches = await prisma.niche.findMany({
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      _count: {
        select: { stores: true },
      },
    },
  });

  return niches.map((niche) => ({
    id: niche.id,
    name: niche.name,
    storeCount: niche._count.stores,
  }));
}

export interface ListAdminAdPoolsParams {
  status?: string;
  nicheId?: string;
  q?: string;
}

export async function listAdminAdPools(
  params: ListAdminAdPoolsParams = {},
): Promise<AdminAdPoolListItem[]> {
  const statusFilter = parseAdPoolStatusFilter(params.status);
  const nicheId = params.nicheId?.trim();
  const q = params.q?.trim();

  const where: Prisma.AdPoolWhereInput = {};

  if (statusFilter !== "all") {
    where.status = statusFilter as AdPoolStatus;
  }

  if (nicheId && nicheId !== "all") {
    where.nicheId = nicheId;
  }

  if (q) {
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { niche: { name: { contains: q, mode: "insensitive" } } },
    ];
  }

  const rows = await prisma.adPool.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: {
      id: true,
      name: true,
      status: true,
      targetBudget: true,
      collectedAmount: true,
      startDate: true,
      endDate: true,
      targetUrl: true,
      notes: true,
      createdAt: true,
      updatedAt: true,
      niche: {
        select: { id: true, name: true },
      },
      _count: {
        select: {
          participants: {
            where: { status: AdPoolParticipantStatus.ACTIVE },
          },
        },
      },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    niche: row.niche,
    status: row.status,
    targetBudget: Number(row.targetBudget),
    collectedAmount: Number(row.collectedAmount),
    activeParticipantsCount: row._count.participants,
    startDate: row.startDate ? row.startDate.toISOString() : null,
    endDate: row.endDate ? row.endDate.toISOString() : null,
    targetUrl: row.targetUrl,
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));
}

export async function getAdminAdPoolDetail(
  poolId: string,
): Promise<AdminAdPoolDetailDTO | null> {
  if (!poolId || !poolId.trim()) return null;

  const [pool, auditRows] = await Promise.all([
    prisma.adPool.findUnique({
      where: { id: poolId },
      select: {
        id: true,
        name: true,
        nicheId: true,
        status: true,
        targetBudget: true,
        collectedAmount: true,
        startDate: true,
        endDate: true,
        targetUrl: true,
        notes: true,
        createdAt: true,
        updatedAt: true,
        niche: {
          select: { id: true, name: true },
        },
        participants: {
          orderBy: [{ status: "asc" }, { joinedAt: "desc" }],
          select: {
            id: true,
            storeId: true,
            contributionAmount: true,
            status: true,
            joinedAt: true,
            store: {
              select: {
                id: true,
                store_name: true,
                slug: true,
                plan: true,
                nicheId: true,
                niche: {
                  select: { name: true },
                },
              },
            },
          },
        },
      },
    }),
    prisma.adminAuditLog.findMany({
      where: {
        targetType: "AD_POOL",
        targetId: poolId,
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 25,
      select: {
        id: true,
        actorId: true,
        action: true,
        targetType: true,
        targetId: true,
        metadata: true,
        ipAddress: true,
        userAgent: true,
        createdAt: true,
        actor: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
      },
    }),
  ]);

  if (!pool) return null;

  const activeStoreIds = pool.participants
    .filter((p) => p.status === AdPoolParticipantStatus.ACTIVE)
    .map((p) => p.storeId);

  const candidateStores = await prisma.store.findMany({
    where: {
      id: activeStoreIds.length > 0 ? { notIn: activeStoreIds } : undefined,
      suspendedAt: null,
    },
    orderBy: [{ store_name: "asc" }],
    select: {
      id: true,
      store_name: true,
      slug: true,
      plan: true,
      nicheId: true,
      suspendedAt: true,
      niche: {
        select: { name: true },
      },
    },
  });

  const planWeight: Record<"PRO" | "GROW" | "FREE", number> = {
    PRO: 3,
    GROW: 2,
    FREE: 1,
  };

  const eligibleStores: AdminAdPoolStoreCandidate[] = candidateStores
    .map((store) => ({
      id: store.id,
      storeName: store.store_name,
      slug: store.slug,
      plan: store.plan,
      nicheId: store.nicheId,
      nicheName: store.niche.name,
      isSameNiche: store.nicheId === pool.nicheId,
      isSuspended: store.suspendedAt !== null,
    }))
    .sort((a, b) => {
      if (a.isSameNiche !== b.isSameNiche) return a.isSameNiche ? -1 : 1;
      const planDiff = planWeight[b.plan] - planWeight[a.plan];
      if (planDiff !== 0) return planDiff;
      return a.storeName.localeCompare(b.storeName);
    });

  const activeCount = pool.participants.filter(
    (p) => p.status === AdPoolParticipantStatus.ACTIVE,
  ).length;

  const auditLogs: AdminAuditLogDTO[] = auditRows.map((row) => ({
    id: row.id,
    actorId: row.actorId,
    actor: {
      id: row.actor.id,
      name: row.actor.name,
      email: row.actor.email,
      role: row.actor.role as UserRole,
    },
    action: row.action,
    targetType: row.targetType,
    targetId: row.targetId,
    metadata: (row.metadata as Record<string, unknown> | null) ?? {},
    ipAddress: row.ipAddress ?? null,
    userAgent: row.userAgent ?? null,
    createdAt: row.createdAt.toISOString(),
  }));

  return {
    pool: {
      id: pool.id,
      name: pool.name,
      niche: pool.niche,
      status: pool.status,
      targetBudget: Number(pool.targetBudget),
      collectedAmount: Number(pool.collectedAmount),
      activeParticipantsCount: activeCount,
      startDate: pool.startDate ? pool.startDate.toISOString() : null,
      endDate: pool.endDate ? pool.endDate.toISOString() : null,
      targetUrl: pool.targetUrl,
      notes: pool.notes,
      createdAt: pool.createdAt.toISOString(),
      updatedAt: pool.updatedAt.toISOString(),
    },
    participants: pool.participants.map((p) => ({
      id: p.id,
      storeId: p.storeId,
      storeName: p.store.store_name,
      storeSlug: p.store.slug,
      storePlan: p.store.plan,
      storeNicheId: p.store.nicheId,
      storeNicheName: p.store.niche.name,
      contributionAmount: Number(p.contributionAmount),
      status: p.status,
      joinedAt: p.joinedAt.toISOString(),
    })),
    eligibleStores,
    auditLogs,
  };
}
