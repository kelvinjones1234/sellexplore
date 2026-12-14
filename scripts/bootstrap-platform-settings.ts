// scripts/bootstrap-platform-settings.ts
//
// Idempotently ensures the PlatformSettings singleton (id "global") and the
// default FREE / GROW / PRO PlanConfig rows exist. Existing rows are NEVER
// overwritten (upsert with empty update).
//
// Usage:
//   npm run settings:bootstrap
//
// Requires the 20261211230000_add_platform_settings_plan_configs_audit_ext
// migration to be applied first (`npx prisma migrate deploy`).

import "dotenv/config";
import type { ConnectionOptions } from "tls";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { bootstrapPlatformSettings } from "@/src/lib/platform-settings-bootstrap";

function isLocalDatabaseUrl(urlString?: string): boolean {
  if (!urlString) return false;
  try {
    const { hostname } = new URL(urlString);
    return /^(localhost|127\.0\.0\.1|0\.0\.0\.0)$/i.test(hostname);
  } catch {
    return false;
  }
}

function resolveSslConfig(isLocalhost: boolean): false | ConnectionOptions {
  if (isLocalhost) return false;
  const caCert = process.env.DATABASE_CA_CERT;
  if (caCert && caCert.trim().length > 0) {
    return {
      ca: caCert.replace(/\\n/g, "\n"),
      rejectUnauthorized: process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== "false",
    };
  }
  if (process.env.DATABASE_SSL_REJECT_UNAUTHORIZED === "true") {
    return { rejectUnauthorized: true };
  }
  return { rejectUnauthorized: false };
}

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set.");
  }

  const ssl = resolveSslConfig(isLocalDatabaseUrl(connectionString));
  const pool = new Pool({ connectionString, max: 1, ...(ssl ? { ssl } : {}) });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

  try {
    const { settings, plans } = await bootstrapPlatformSettings(prisma);
    console.log(
      `[settings:bootstrap] PlatformSettings "${settings.id}" ready (updatedAt ${settings.updatedAt.toISOString()}).`,
    );
    for (const plan of plans) {
      console.log(
        `[settings:bootstrap] PlanConfig ${plan.tier} ready (${plan.displayName}, active=${plan.isActive}).`,
      );
    }
  } finally {
    await prisma.$disconnect();
    await pool.end().catch(() => {});
  }
}

main().catch((error: unknown) => {
  console.error(
    "[settings:bootstrap] failed:",
    error instanceof Error ? error.message : error,
  );
  process.exitCode = 1;
});
