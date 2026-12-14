// src/lib/platform-settings-bootstrap.ts
//
// Idempotent bootstrap for the PlatformSettings singleton + default PlanConfig
// rows. Uses `upsert` with an EMPTY `update` so existing admin-edited values are
// never overwritten. Accepts any PrismaClient so it can run from:
//   - the runtime reader (src/lib/platform-settings.ts) on first boot
//   - the CLI script (scripts/bootstrap-platform-settings.ts)
//
// Must remain free of Next.js imports so the Node strip-types script can load it.

import type { PlanConfig, PlatformSettings, PrismaClient } from "@prisma/client";
import {
  DEFAULT_PLAN_CONFIGS,
  DEFAULT_PLATFORM_SETTINGS,
  PLAN_TIERS,
  PLATFORM_SETTINGS_ID,
} from "./platform-settings-shared";

type BootstrapClient = Pick<PrismaClient, "platformSettings" | "planConfig">;

export async function ensurePlatformSettingsRow(
  client: BootstrapClient,
): Promise<PlatformSettings> {
  return client.platformSettings.upsert({
    where: { id: PLATFORM_SETTINGS_ID },
    update: {},
    create: {
      id: PLATFORM_SETTINGS_ID,
      ...DEFAULT_PLATFORM_SETTINGS,
      announcementBarItems: DEFAULT_PLATFORM_SETTINGS.announcementBarItems.map(
        (item) => ({ ...item }),
      ),
      reservedSlugs: [...DEFAULT_PLATFORM_SETTINGS.reservedSlugs],
      bannedKeywords: [...DEFAULT_PLATFORM_SETTINGS.bannedKeywords],
    },
  });
}

export async function ensurePlanConfigRows(
  client: BootstrapClient,
): Promise<PlanConfig[]> {
  const rows: PlanConfig[] = [];
  // Sequential on purpose: tiny, and avoids pool contention on cold start.
  for (const tier of PLAN_TIERS) {
    const defaults = DEFAULT_PLAN_CONFIGS[tier];
    rows.push(
      await client.planConfig.upsert({
        where: { tier },
        update: {},
        create: { ...defaults },
      }),
    );
  }
  return rows;
}

export async function bootstrapPlatformSettings(client: BootstrapClient): Promise<{
  settings: PlatformSettings;
  plans: PlanConfig[];
}> {
  const settings = await ensurePlatformSettingsRow(client);
  const plans = await ensurePlanConfigRows(client);
  return { settings, plans };
}
