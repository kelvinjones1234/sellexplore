// src/lib/admin/platform-settings.service.ts
//
// SERVER-ONLY transactional write layer for /admin/settings.
//
// Every write follows the same atomic recipe inside `prisma.$transaction`:
//   1. ensure + row-lock the target (SELECT … FOR UPDATE) and read `beforeState`
//   2. diff against the validated input; no-op saves write nothing
//   3. apply the update and read `afterState`
//   4. insert an AdminAuditLog row (actorId, actorEmail, section, action,
//      reason, beforeState, afterState — limited to the changed keys)
// Cache invalidation happens in the Server Actions AFTER the commit.
//
// Callers MUST authorize (requireAdmin) and validate (Zod) before calling.

import { Prisma, type PlatformSettings, type Role } from "@prisma/client";
import { prisma } from "@/src/lib/prisma";
import type { AdminActor } from "@/src/lib/admin/auth";
import {
  ADMIN_AUDIT_ACTIONS,
  ADMIN_AUDIT_TARGETS,
  logAdminAction,
  type AdminRequestContext,
} from "@/src/lib/admin/audit";
import {
  ensurePlanConfigRows,
  ensurePlatformSettingsRow,
} from "@/src/lib/platform-settings-bootstrap";
import {
  PLATFORM_SETTINGS_ID,
  serializePlanConfig,
  serializePlatformSettings,
  type PlanConfigDTO,
  type PlatformSettingsDTO,
  type SettingsSection,
} from "@/src/lib/platform-settings-shared";
import {
  createAdminRoleUpdateSchema,
  toFieldErrors,
  type AdminSettingsErrorCode,
  type AdminSettingsFieldErrors,
  type AdminRoleUpdateValues,
  type AssignableRole,
  type AuditLogQueryValues,
  type KillSwitchKey,
  type PlanConfigUpdateValues,
} from "@/src/lib/validations/admin-settings";

type Tx = Prisma.TransactionClient;

const TX_OPTIONS = { maxWait: 5_000, timeout: 10_000 } as const;

export class SettingsServiceError extends Error {
  readonly code: AdminSettingsErrorCode;
  readonly fieldErrors?: AdminSettingsFieldErrors;

  constructor(
    code: AdminSettingsErrorCode,
    message: string,
    fieldErrors?: AdminSettingsFieldErrors,
  ) {
    super(message);
    this.name = "SettingsServiceError";
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

export function isSettingsServiceError(error: unknown): error is SettingsServiceError {
  return error instanceof SettingsServiceError;
}

// ─── Diff helpers ───

type EditablePlatformKey = Exclude<
  keyof PlatformSettings,
  "id" | "createdAt" | "updatedAt" | "updatedById"
>;
export type PlatformSettingsPatch = Partial<{
  [K in EditablePlatformKey]: Prisma.JsonValue extends PlatformSettings[K]
    ? Prisma.InputJsonValue
    : PlatformSettings[K];
}>;

function valuesEqual(a: unknown, b: unknown): boolean {
  if (
    Array.isArray(a) ||
    Array.isArray(b) ||
    (a !== null && typeof a === "object") ||
    (b !== null && typeof b === "object")
  ) {
    return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  }
  return a === b;
}

function diffKeys<T extends object, K extends keyof T = keyof T>(
  before: T,
  patch: Partial<Record<K, unknown>>,
): K[] {
  return (Object.keys(patch) as K[]).filter(
    (key) => patch[key] !== undefined && !valuesEqual(before[key], patch[key]),
  );
}

function pick<T extends object>(source: T, keys: (keyof T)[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of keys) out[key as string] = source[key];
  return out;
}

// ─── Locks ───

async function lockPlatformSettings(tx: Tx): Promise<PlatformSettings> {
  await ensurePlatformSettingsRow(tx);
  await tx.$queryRaw`SELECT "id" FROM "platform_settings" WHERE "id" = ${PLATFORM_SETTINGS_ID} FOR UPDATE`;
  const row = await tx.platformSettings.findUnique({ where: { id: PLATFORM_SETTINGS_ID } });
  if (!row) {
    throw new SettingsServiceError("NOT_INITIALIZED", "Platform settings row is missing.");
  }
  return row;
}

// ─── Platform settings sections ───

export interface UpdatePlatformSettingsInput {
  actor: AdminActor;
  section: SettingsSection;
  action: string;
  patch: PlatformSettingsPatch;
  reason?: string | null;
  request: AdminRequestContext;
  metadata?: Record<string, unknown>;
}

export interface UpdateResult<T> {
  changed: boolean;
  changedKeys: string[];
  value: T;
}

export async function updatePlatformSettingsSection(
  input: UpdatePlatformSettingsInput,
): Promise<UpdateResult<PlatformSettingsDTO>> {
  return prisma.$transaction(async (tx) => {
    const before = await lockPlatformSettings(tx);
    const changedKeys = diffKeys<PlatformSettings, EditablePlatformKey>(
      before,
      input.patch,
    );

    if (changedKeys.length === 0) {
      return { changed: false, changedKeys: [], value: serializePlatformSettings(before) };
    }

    const data: Prisma.PlatformSettingsUpdateInput = { updatedById: input.actor.id };
    for (const key of changedKeys) {
      (data as Record<string, unknown>)[key] = input.patch[key];
    }

    const after = await tx.platformSettings.update({
      where: { id: PLATFORM_SETTINGS_ID },
      data,
    });

    await logAdminAction({
      client: tx,
      actorId: input.actor.id,
      actorEmail: input.actor.email,
      action: input.action,
      targetType: ADMIN_AUDIT_TARGETS.PLATFORM_SETTINGS,
      targetId: PLATFORM_SETTINGS_ID,
      section: input.section,
      reason: input.reason ?? null,
      beforeState: pick(before, changedKeys),
      afterState: pick(after, changedKeys),
      metadata: { changedKeys, ...(input.metadata ?? {}) },
      ipAddress: input.request.ipAddress,
      userAgent: input.request.userAgent,
    });

    return {
      changed: true,
      changedKeys: changedKeys as string[],
      value: serializePlatformSettings(after),
    };
  }, TX_OPTIONS);
}

/** Maps a danger-phrased kill switch to the underlying PlatformSettings field. */
export function killSwitchToPatch(key: KillSwitchKey, active: boolean): PlatformSettingsPatch {
  switch (key) {
    case "maintenanceMode":
      return { maintenanceMode: active };
    case "pauseNewSignups":
      return { allowNewSignups: !active };
    case "disablePaystackCheckout":
      return { enablePaystackCheckout: !active };
  }
}

export async function toggleKillSwitch(input: {
  actor: AdminActor;
  key: KillSwitchKey;
  active: boolean;
  reason: string;
  request: AdminRequestContext;
}): Promise<UpdateResult<PlatformSettingsDTO>> {
  return updatePlatformSettingsSection({
    actor: input.actor,
    section: "kill_switches",
    action: ADMIN_AUDIT_ACTIONS.KILL_SWITCH_TOGGLED,
    patch: killSwitchToPatch(input.key, input.active),
    reason: input.reason,
    request: input.request,
    metadata: { killSwitch: input.key, active: input.active },
  });
}

// ─── Plan configs ───

export async function updatePlanConfig(input: {
  actor: AdminActor;
  values: PlanConfigUpdateValues;
  request: AdminRequestContext;
}): Promise<UpdateResult<PlanConfigDTO>> {
  const { tier, reason, ...patch } = input.values;

  return prisma.$transaction(async (tx) => {
    await ensurePlanConfigRows(tx);
    await tx.$queryRaw`SELECT "tier" FROM "plan_configs" WHERE "tier" = ${tier}::"StorePlan" FOR UPDATE`;
    const before = await tx.planConfig.findUnique({ where: { tier } });
    if (!before) {
      throw new SettingsServiceError("NOT_FOUND", `Plan ${tier} was not found.`);
    }

    const changedKeys = diffKeys(before, patch);
    if (changedKeys.length === 0) {
      return { changed: false, changedKeys: [], value: serializePlanConfig(before) };
    }

    const data: Prisma.PlanConfigUpdateInput = {};
    for (const key of changedKeys) {
      (data as Record<string, unknown>)[key] = patch[key as keyof typeof patch];
    }

    const after = await tx.planConfig.update({ where: { tier }, data });

    await logAdminAction({
      client: tx,
      actorId: input.actor.id,
      actorEmail: input.actor.email,
      action: ADMIN_AUDIT_ACTIONS.PLAN_CONFIG_UPDATED,
      targetType: ADMIN_AUDIT_TARGETS.PLAN_CONFIG,
      targetId: tier,
      section: "plans",
      reason: reason ?? null,
      beforeState: pick(before, changedKeys),
      afterState: pick(after, changedKeys),
      metadata: { tier, changedKeys },
      ipAddress: input.request.ipAddress,
      userAgent: input.request.userAgent,
    });

    return {
      changed: true,
      changedKeys: changedKeys as string[],
      value: serializePlanConfig(after),
    };
  }, TX_OPTIONS);
}

// ─── Admin roles ───

export interface AdminRoleChangeDTO {
  id: string;
  name: string;
  email: string;
  role: AssignableRole;
  previousRole: AssignableRole;
}

export async function updateAdminRole(input: {
  actor: AdminActor;
  values: AdminRoleUpdateValues;
  request: AdminRequestContext;
}): Promise<UpdateResult<AdminRoleChangeDTO>> {
  const { targetUserId, role, reason } = input.values;

  return prisma.$transaction(async (tx) => {
    // Lock every SUPER_ADMIN row so two concurrent demotions are serialized and
    // can never leave the platform with zero SUPER_ADMINs.
    const superAdmins = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "User" WHERE "role" = 'SUPER_ADMIN'::"Role" FOR UPDATE`;
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${targetUserId} FOR UPDATE`;

    const target = await tx.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, name: true, email: true, role: true },
    });
    if (!target) {
      throw new SettingsServiceError("NOT_FOUND", "User not found.", {
        targetUserId: ["User not found."],
      });
    }

    const guard = createAdminRoleUpdateSchema({
      actorId: input.actor.id,
      targetCurrentRole: target.role,
      superAdminCount: superAdmins.length,
    }).safeParse(input.values);
    if (!guard.success) {
      throw new SettingsServiceError(
        "CONFLICT",
        guard.error.issues[0]?.message ?? "Role change is not allowed.",
        toFieldErrors(guard.error),
      );
    }

    const previousRole = target.role;
    if (previousRole === role) {
      return {
        changed: false,
        changedKeys: [],
        value: { ...target, role, previousRole },
      };
    }

    const updated = await tx.user.update({
      where: { id: target.id },
      data: { role: role as Role },
      select: { id: true, name: true, email: true, role: true },
    });

    await logAdminAction({
      client: tx,
      actorId: input.actor.id,
      actorEmail: input.actor.email,
      action: ADMIN_AUDIT_ACTIONS.ROLE_UPDATED,
      targetType: ADMIN_AUDIT_TARGETS.USER,
      targetId: target.id,
      section: "admin_roles",
      reason,
      beforeState: { role: previousRole },
      afterState: { role: updated.role },
      metadata: { targetEmail: target.email, targetName: target.name },
      ipAddress: input.request.ipAddress,
      userAgent: input.request.userAgent,
    });

    return {
      changed: true,
      changedKeys: ["role"],
      value: { ...updated, previousRole },
    };
  }, TX_OPTIONS);
}

// ─── Settings audit log query ───

export interface SettingsAuditLogDTO {
  id: string;
  createdAt: string;
  section: SettingsSection | null;
  action: string;
  actorId: string;
  actorEmail: string | null;
  actorName: string | null;
  reason: string | null;
  beforeState: Record<string, unknown> | null;
  afterState: Record<string, unknown> | null;
  ipAddress: string | null;
}

export interface SettingsAuditLogPage {
  items: SettingsAuditLogDTO[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

function asJsonObject(value: Prisma.JsonValue | null): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

/**
 * Settings-scoped audit history: only rows with a non-null `section`.
 * `restrictToSections` lets callers narrow by role (e.g. MODERATOR).
 */
export async function querySettingsAuditLogs(
  query: AuditLogQueryValues,
  options: { restrictToSections?: readonly SettingsSection[] } = {},
): Promise<SettingsAuditLogPage> {
  const { page, pageSize } = query;
  const and: Prisma.AdminAuditLogWhereInput[] = [{ section: { not: null } }];

  if (options.restrictToSections) {
    and.push({ section: { in: [...options.restrictToSections] } });
  }
  if (query.section) {
    and.push({ section: query.section });
  }
  if (query.q) {
    const q = query.q;
    and.push({
      OR: [
        { action: { contains: q, mode: "insensitive" } },
        { reason: { contains: q, mode: "insensitive" } },
        { actorEmail: { contains: q, mode: "insensitive" } },
        { targetId: { contains: q, mode: "insensitive" } },
        { actor: { name: { contains: q, mode: "insensitive" } } },
        { actor: { email: { contains: q, mode: "insensitive" } } },
      ],
    });
  }

  const where: Prisma.AdminAuditLogWhereInput = { AND: and };

  const [total, rows] = await Promise.all([
    prisma.adminAuditLog.count({ where }),
    prisma.adminAuditLog.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        createdAt: true,
        section: true,
        action: true,
        actorId: true,
        actorEmail: true,
        reason: true,
        beforeState: true,
        afterState: true,
        ipAddress: true,
        actor: { select: { name: true, email: true } },
      },
    }),
  ]);

  return {
    items: rows.map((row) => ({
      id: row.id,
      createdAt: row.createdAt.toISOString(),
      section: (row.section as SettingsSection | null) ?? null,
      action: row.action,
      actorId: row.actorId,
      actorEmail: row.actorEmail ?? row.actor.email,
      actorName: row.actor.name,
      reason: row.reason,
      beforeState: asJsonObject(row.beforeState),
      afterState: asJsonObject(row.afterState),
      ipAddress: row.ipAddress,
    })),
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  };
}

// ─── Error classification ───

/** Prisma P2021/P2022 = table/column missing → migration not applied yet. */
export function isSettingsStorageMissing(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    (error.code === "P2021" || error.code === "P2022")
  );
}
