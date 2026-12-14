// src/lib/prisma.ts
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import type { ConnectionOptions } from "tls";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  pgPool: Pool | undefined;
  pgSslWarned: boolean | undefined;
};

function isLocalDatabaseUrl(urlString?: string): boolean {
  if (!urlString) return false;
  try {
    const { hostname } = new URL(urlString);
    return /^(localhost|127\.0\.0\.1|0\.0\.0\.0)$/i.test(hostname);
  } catch {
    return false;
  }
}

function parsePoolMax(): number {
  const fallback = process.env.NODE_ENV === "production" ? 5 : 10;
  const raw = process.env.DATABASE_POOL_MAX;
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(50, parsed);
}

function resolveSslConfig(isLocalhost: boolean): false | ConnectionOptions | undefined {
  if (isLocalhost) return false;

  const caCert = process.env.DATABASE_CA_CERT;
  if (caCert && caCert.trim().length > 0) {
    return {
      ca: caCert.replace(/\\n/g, "\n"),
      rejectUnauthorized: process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== "false",
    };
  }

  const rejectFlag = process.env.DATABASE_SSL_REJECT_UNAUTHORIZED;
  if (rejectFlag === "true") {
    return { rejectUnauthorized: true };
  }

  if (
    process.env.NODE_ENV === "production" &&
    rejectFlag !== "false" &&
    !globalForPrisma.pgSslWarned
  ) {
    globalForPrisma.pgSslWarned = true;
    console.warn(
      "[prisma] DATABASE_CA_CERT and DATABASE_SSL_REJECT_UNAUTHORIZED are not set; falling back to rejectUnauthorized: false for remote PostgreSQL TLS.",
    );
  }

  return { rejectUnauthorized: false };
}

function getOrCreatePool(): Pool {
  if (globalForPrisma.pgPool) {
    return globalForPrisma.pgPool;
  }

  const isLocalhost = isLocalDatabaseUrl(process.env.DATABASE_URL);
  const ssl = resolveSslConfig(isLocalhost);

  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: parsePoolMax(),
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    statement_timeout: 15_000,
    idle_in_transaction_session_timeout: 30_000,
    ...(ssl ? { ssl } : {}),
  });

  pool.on("error", (err) => {
    console.error("[prisma] idle pg pool error:", err?.message ?? err);
  });

  globalForPrisma.pgPool = pool;
  return pool;
}

const pool = getOrCreatePool();

const cachedPrisma =
  globalForPrisma.prisma &&
  "adminAuditLog" in globalForPrisma.prisma &&
  "storeAnalyticsEvent" in globalForPrisma.prisma &&
  "storeAnalyticsDailyDedupe" in globalForPrisma.prisma &&
  "wholesaleResellerLink" in globalForPrisma.prisma &&
  "paymentWebhookEvent" in globalForPrisma.prisma &&
  "storeSubscription" in globalForPrisma.prisma &&
  "storePaystackSubaccount" in globalForPrisma.prisma &&
  "orderPaymentAttempt" in globalForPrisma.prisma &&
  "platformSettings" in globalForPrisma.prisma &&
  "planConfig" in globalForPrisma.prisma
    ? globalForPrisma.prisma
    : undefined;

const prisma =
  cachedPrisma ??
  (() => {
    const adapter = new PrismaPg(pool);
    return new PrismaClient({ adapter });
  })();

globalForPrisma.prisma = prisma;

/**
 * Attempts a non-blocking PostgreSQL session advisory lock on a dedicated pool
 * connection so overlapping cron / maintenance sweeps across instances are skipped.
 */
export async function withPgAdvisoryLock<T>(
  lockId: number,
  fn: () => Promise<T>,
): Promise<{ acquired: true; result: T } | { acquired: false }> {
  const client = await pool.connect();
  let acquired = false;
  try {
    const res = await client.query<{ locked: boolean }>(
      "SELECT pg_try_advisory_lock($1) AS locked",
      [lockId],
    );
    acquired = Boolean(res.rows[0]?.locked);
    if (!acquired) {
      return { acquired: false };
    }
    const result = await fn();
    return { acquired: true, result };
  } finally {
    if (acquired) {
      await client.query("SELECT pg_advisory_unlock($1)", [lockId]).catch(() => {});
    }
    client.release();
  }
}

export { prisma };
