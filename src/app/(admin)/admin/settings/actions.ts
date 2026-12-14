"use server";

// src/app/(admin)/admin/settings/actions.ts
//
// Server Actions for /admin/settings. Every action:
//   1. authorizes with `requireAdmin([...roles])` (DB-verified, fail-closed)
//   2. validates with the shared Zod schemas in src/lib/validations/admin-settings.ts
//   3. writes through src/lib/admin/platform-settings.service.ts, which runs
//      read-before → update → AdminAuditLog insert inside one prisma.$transaction
//   4. after commit: purges the "platform-settings" cache tag and revalidates
//      /admin/settings
//
// Role matrix (also documented in docs/ADMIN_SETTINGS.md):
//   SUPER_ADMIN → every action
//   MODERATOR   → updateModerationTrustAction, getAuditLogsAction (moderation only)

import type { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { requireAdmin, isAuthError, type AdminActor } from "@/src/lib/auth";
import { invalidateUserAuthCache } from "@/src/lib/auth/cache";
import { invalidatePlatformSettings } from "@/src/lib/cache/invalidate";
import {
  ADMIN_AUDIT_ACTIONS,
  resolveAdminRequestContext,
} from "@/src/lib/admin/audit";
import {
  isSettingsServiceError,
  isSettingsStorageMissing,
  querySettingsAuditLogs,
  toggleKillSwitch,
  updateAdminRole,
  updatePlanConfig,
  updatePlatformSettingsSection,
  type AdminRoleChangeDTO,
  type PlatformSettingsPatch,
  type SettingsAuditLogPage,
  type UpdateResult,
} from "@/src/lib/admin/platform-settings.service";
import type {
  PlanConfigDTO,
  PlatformSettingsDTO,
  SettingsSection,
} from "@/src/lib/platform-settings-shared";
import {
  adminRoleUpdateSchema,
  announcementBarSettingsSchema,
  auditLogQuerySchema,
  exploreWholesaleSchema,
  generalSettingsSchema,
  killSwitchSchema,
  moderationTrustSchema,
  paymentsSettingsSchema,
  planConfigUpdateSchema,
  toFieldErrors,
  type AdminRoleUpdateInput,
  type AdminSettingsActionResult,
  type AnnouncementBarSettingsInput,
  type AuditLogQueryInput,
  type ExploreWholesaleInput,
  type GeneralSettingsInput,
  type KillSwitchInput,
  type ModerationTrustInput,
  type PaymentsSettingsInput,
  type PlanConfigUpdateInput,
} from "@/src/lib/validations/admin-settings";

const SETTINGS_PATH = "/admin/settings";

type Failure = Extract<AdminSettingsActionResult<never>, { ok: false }>;

export interface SettingsMutationData {
  settings: PlatformSettingsDTO;
  changed: boolean;
  changedKeys: string[];
}

export interface PlanMutationData {
  plan: PlanConfigDTO;
  changed: boolean;
  changedKeys: string[];
}

export interface RoleMutationData {
  user: AdminRoleChangeDTO;
  changed: boolean;
}

// ─── Internal helpers (not exported: "use server" files may only export actions) ───

function toFailure(error: unknown, scope: string): Failure {
  if (isAuthError(error)) {
    return {
      ok: false,
      error: error.message,
      code: error.code === "UNAUTHENTICATED" ? "UNAUTHENTICATED" : "FORBIDDEN",
    };
  }
  if (isSettingsServiceError(error)) {
    return {
      ok: false,
      error: error.message,
      code: error.code,
      ...(error.fieldErrors ? { fieldErrors: error.fieldErrors } : {}),
    };
  }
  if (isSettingsStorageMissing(error)) {
    return {
      ok: false,
      error:
        "Settings storage is not initialized. Apply migrations (npx prisma migrate deploy) and run npm run settings:bootstrap.",
      code: "NOT_INITIALIZED",
    };
  }
  console.error(
    `[admin/settings] ${scope} failed:`,
    error instanceof Error ? error.message : "unknown error",
  );
  return { ok: false, error: "Something went wrong. Please try again.", code: "INTERNAL" };
}

function validate<S extends z.ZodType>(
  schema: S,
  input: unknown,
): { ok: true; data: z.output<S> } | Failure {
  const parsed = schema.safeParse(input);
  if (parsed.success) return { ok: true, data: parsed.data };
  return {
    ok: false,
    error: "Please fix the highlighted fields.",
    code: "VALIDATION",
    fieldErrors: toFieldErrors(parsed.error),
  };
}

function revalidateSettings(): void {
  invalidatePlatformSettings({ source: "action" });
  revalidatePath(SETTINGS_PATH);
  revalidatePath("/", "layout");
}

function settingsData(result: UpdateResult<PlatformSettingsDTO>): SettingsMutationData {
  return {
    settings: result.value,
    changed: result.changed,
    changedKeys: result.changedKeys,
  };
}

async function runSectionUpdate(
  actor: AdminActor,
  section: SettingsSection,
  patch: PlatformSettingsPatch,
  reason: string | null | undefined,
): Promise<AdminSettingsActionResult<SettingsMutationData>> {
  const request = await resolveAdminRequestContext();
  const result = await updatePlatformSettingsSection({
    actor,
    section,
    action: ADMIN_AUDIT_ACTIONS.PLATFORM_SETTINGS_UPDATED,
    patch,
    reason: reason ?? null,
    request,
  });
  if (result.changed) revalidateSettings();
  return { ok: true, data: settingsData(result) };
}

// ─── General ───

export async function updateGeneralSettingsAction(
  input: GeneralSettingsInput,
): Promise<AdminSettingsActionResult<SettingsMutationData>> {
  try {
    const actor = await requireAdmin(["SUPER_ADMIN"]);
    const parsed = validate(generalSettingsSchema, input);
    if (!parsed.ok) return parsed;
    const { reason, ...patch } = parsed.data;
    return await runSectionUpdate(actor, "general", patch, reason);
  } catch (error) {
    return toFailure(error, "updateGeneralSettingsAction");
  }
}

// ─── Announcement Bar ───

export async function updateAnnouncementBarAction(
  input: AnnouncementBarSettingsInput,
): Promise<AdminSettingsActionResult<SettingsMutationData>> {
  try {
    const actor = await requireAdmin(["SUPER_ADMIN"]);
    const parsed = validate(announcementBarSettingsSchema, input);
    if (!parsed.ok) return parsed;
    const {
      reason,
      announcementBarEnabled,
      announcementBarIntervalSec,
      announcementBarItems,
    } = parsed.data;

    return await runSectionUpdate(
      actor,
      "announcements",
      {
        announcementBarEnabled,
        announcementBarIntervalSec,
        announcementBarItems:
          announcementBarItems as unknown as Prisma.InputJsonValue,
      },
      reason,
    );
  } catch (error) {
    return toFailure(error, "updateAnnouncementBarAction");
  }
}

// ─── Kill switches ───

export async function toggleKillSwitchAction(
  input: KillSwitchInput,
): Promise<AdminSettingsActionResult<SettingsMutationData>> {
  try {
    const actor = await requireAdmin(["SUPER_ADMIN"]);
    const parsed = validate(killSwitchSchema, input);
    if (!parsed.ok) return parsed;

    const request = await resolveAdminRequestContext();
    const result = await toggleKillSwitch({
      actor,
      key: parsed.data.key,
      active: parsed.data.active,
      reason: parsed.data.reason,
      request,
    });
    if (result.changed) revalidateSettings();
    return { ok: true, data: settingsData(result) };
  } catch (error) {
    return toFailure(error, "toggleKillSwitchAction");
  }
}

// ─── Payments ───

export async function updatePaymentsSettingsAction(
  input: PaymentsSettingsInput,
): Promise<AdminSettingsActionResult<SettingsMutationData>> {
  try {
    const actor = await requireAdmin(["SUPER_ADMIN"]);
    const parsed = validate(paymentsSettingsSchema, input);
    if (!parsed.ok) return parsed;
    const { reason, ...patch } = parsed.data;
    return await runSectionUpdate(actor, "payments", patch, reason);
  } catch (error) {
    return toFailure(error, "updatePaymentsSettingsAction");
  }
}

// ─── Plans ───

export async function updatePlanConfigAction(
  input: PlanConfigUpdateInput,
): Promise<AdminSettingsActionResult<PlanMutationData>> {
  try {
    const actor = await requireAdmin(["SUPER_ADMIN"]);
    const parsed = validate(planConfigUpdateSchema, input);
    if (!parsed.ok) return parsed;

    const request = await resolveAdminRequestContext();
    const result = await updatePlanConfig({ actor, values: parsed.data, request });
    if (result.changed) revalidateSettings();
    return {
      ok: true,
      data: { plan: result.value, changed: result.changed, changedKeys: result.changedKeys },
    };
  } catch (error) {
    return toFailure(error, "updatePlanConfigAction");
  }
}

// ─── Explore & Wholesale ───

export async function updateExploreWholesaleAction(
  input: ExploreWholesaleInput,
): Promise<AdminSettingsActionResult<SettingsMutationData>> {
  try {
    const actor = await requireAdmin(["SUPER_ADMIN"]);
    const parsed = validate(exploreWholesaleSchema, input);
    if (!parsed.ok) return parsed;
    const { reason, ...patch } = parsed.data;
    return await runSectionUpdate(actor, "explore_wholesale", patch, reason);
  } catch (error) {
    return toFailure(error, "updateExploreWholesaleAction");
  }
}

// ─── Moderation & Trust (SUPER_ADMIN + MODERATOR) ───

export async function updateModerationTrustAction(
  input: ModerationTrustInput,
): Promise<AdminSettingsActionResult<SettingsMutationData>> {
  try {
    const actor = await requireAdmin(["SUPER_ADMIN", "MODERATOR"]);
    const parsed = validate(moderationTrustSchema, input);
    if (!parsed.ok) return parsed;
    const { reason, ...patch } = parsed.data;
    return await runSectionUpdate(actor, "moderation", patch, reason);
  } catch (error) {
    return toFailure(error, "updateModerationTrustAction");
  }
}

// ─── Admin roles ───

export async function updateAdminRoleAction(
  input: AdminRoleUpdateInput,
): Promise<AdminSettingsActionResult<RoleMutationData>> {
  try {
    const actor = await requireAdmin(["SUPER_ADMIN"]);
    const parsed = validate(adminRoleUpdateSchema, input);
    if (!parsed.ok) return parsed;

    const request = await resolveAdminRequestContext();
    const result = await updateAdminRole({ actor, values: parsed.data, request });

    if (result.changed) {
      invalidateUserAuthCache(result.value.id);
      revalidateSettings();
      revalidatePath("/admin/users");
      revalidatePath(`/admin/users/${result.value.id}`);
    }
    return { ok: true, data: { user: result.value, changed: result.changed } };
  } catch (error) {
    return toFailure(error, "updateAdminRoleAction");
  }
}

// ─── Settings audit history (read) ───

export async function getAuditLogsAction(
  input: AuditLogQueryInput = {},
): Promise<AdminSettingsActionResult<SettingsAuditLogPage>> {
  try {
    const actor = await requireAdmin(["SUPER_ADMIN", "MODERATOR"]);
    const parsed = validate(auditLogQuerySchema, input);
    if (!parsed.ok) return parsed;

    const restrictToSections: readonly SettingsSection[] | undefined =
      actor.role === "SUPER_ADMIN" ? undefined : ["moderation"];

    const page = await querySettingsAuditLogs(parsed.data, { restrictToSections });
    return { ok: true, data: page };
  } catch (error) {
    return toFailure(error, "getAuditLogsAction");
  }
}
