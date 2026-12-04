import "dotenv/config";
import type { ConnectionOptions } from "tls";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

function isLocalDatabaseUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.hostname === "localhost" ||
      parsed.hostname === "127.0.0.1" ||
      parsed.hostname === "0.0.0.0"
    );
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
      rejectUnauthorized:
        process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== "false",
    };
  }
  if (process.env.DATABASE_SSL_REJECT_UNAUTHORIZED === "true") {
    return { rejectUnauthorized: true };
  }
  return { rejectUnauthorized: false };
}

function parseRetentionDays(argv: string[]): number {
  const daysArg = argv.find((arg) => arg.startsWith("--days="));
  if (!daysArg) return 90;
  const parsed = Number.parseInt(daysArg.slice("--days=".length), 10);
  if (!Number.isFinite(parsed)) return 90;
  return Math.max(7, Math.min(3650, parsed));
}

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  const retentionDays = parseRetentionDays(process.argv.slice(2));
  const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);

  const connectionString =
    process.env.DIRECT_URL?.trim() || process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error("DIRECT_URL or DATABASE_URL must be configured.");
  }

  const ssl = resolveSslConfig(isLocalDatabaseUrl(connectionString));
  const pool = new Pool({
    connectionString,
    max: 2,
    connectionTimeoutMillis: 10_000,
    ...(ssl ? { ssl } : {}),
  });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

  try {
    const eligibleCount = await prisma.storeAnalyticsEvent.count({
      where: { createdAt: { lt: cutoff } },
    });

    console.log(
      `[analytics:prune] Cutoff=${cutoff.toISOString()} (${retentionDays}d). Eligible raw events=${eligibleCount}.${dryRun ? " (DRY RUN)" : ""}`,
    );

    if (dryRun || eligibleCount === 0) {
      return;
    }

    let totalDeleted = 0;
    const batchSize = 5000;

    while (true) {
      const deleted = await prisma.$executeRaw`
        DELETE FROM "store_analytics_events"
        WHERE "id" IN (
          SELECT "id"
          FROM "store_analytics_events"
          WHERE "created_at" < ${cutoff}
          LIMIT ${batchSize}
        )
      `;
      if (!deleted || deleted <= 0) {
        break;
      }
      totalDeleted += deleted;
      console.log(
        `[analytics:prune] Deleted batch of ${deleted} rows (total=${totalDeleted}).`,
      );
      if (deleted < batchSize) {
        break;
      }
    }

    console.log(
      `[analytics:prune] Completed. Pruned ${totalDeleted} raw event(s); daily rollups preserved.`,
    );
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((err) => {
  console.error("[analytics:prune] Failed:", err);
  process.exit(1);
});
