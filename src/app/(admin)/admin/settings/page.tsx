import React from "react";
import { requireAdminPage } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";
import {
  getPaymentEnvHealth,
  getPlanConfigs,
  getPlanConfigsUncached,
  getPlatformSettings,
  getPlatformSettingsUncached,
} from "@/src/lib/platform-settings";
import { querySettingsAuditLogs } from "@/src/lib/admin/platform-settings.service";
import {
  SETTINGS_TAB_KEYS,
  type SettingsTabKey,
} from "@/src/lib/platform-settings-shared";
import {
  AdminSettingsShell,
  type AdminRosterMember,
} from "./_components/AdminSettingsShell";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function parseTabParam(
  rawTab: string | string[] | undefined,
  isSuperAdmin: boolean,
): SettingsTabKey {
  if (!isSuperAdmin) return "moderation";
  const value = Array.isArray(rawTab) ? rawTab[0] : rawTab;
  if (value && (SETTINGS_TAB_KEYS as readonly string[]).includes(value)) {
    return value as SettingsTabKey;
  }
  return "general";
}

export default async function AdminSettingsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const actor = await requireAdminPage(["SUPER_ADMIN", "MODERATOR"]);
  const resolvedSearchParams = await searchParams;
  const isSuperAdmin = actor.role === "SUPER_ADMIN";
  const initialTab = parseTabParam(resolvedSearchParams.tab, isSuperAdmin);

  const [settings, plans, envHealth, adminRoster, initialAuditLogs] =
    await Promise.all([
      getPlatformSettingsUncached().catch(() => getPlatformSettings()),
      isSuperAdmin
        ? getPlanConfigsUncached().catch(() => getPlanConfigs())
        : Promise.resolve([]),
      isSuperAdmin
        ? Promise.resolve(getPaymentEnvHealth())
        : Promise.resolve(null),
      isSuperAdmin
        ? prisma.user
            .findMany({
              where: { role: { in: ["SUPER_ADMIN", "MODERATOR"] } },
              orderBy: [{ role: "desc" }, { createdAt: "asc" }],
              select: {
                id: true,
                name: true,
                email: true,
                role: true,
                createdAt: true,
              },
            })
            .then((rows): AdminRosterMember[] =>
              rows.map((row) => ({
                id: row.id,
                name: row.name,
                email: row.email,
                role: row.role,
                createdAt: row.createdAt.toISOString(),
              })),
            )
            .catch((): AdminRosterMember[] => [])
        : Promise.resolve<AdminRosterMember[]>([]),
      querySettingsAuditLogs(
        { page: 1, pageSize: 20 },
        { restrictToSections: isSuperAdmin ? undefined : ["moderation"] },
      ).catch(() => ({
        items: [],
        pagination: { page: 1, pageSize: 20, total: 0, totalPages: 1 },
      })),
    ]);

  return (
    <AdminSettingsShell
      actor={actor}
      initialTab={initialTab}
      initialSettings={settings}
      initialPlans={plans}
      envHealth={envHealth}
      adminRoster={adminRoster}
      initialAuditLogs={initialAuditLogs}
    />
  );
}
