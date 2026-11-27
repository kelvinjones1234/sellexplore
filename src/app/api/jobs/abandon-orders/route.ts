// src/app/api/jobs/abandon-orders/route.ts
//
// TTL maintenance sweep: marks stale unpaid orders as abandoned (returning
// their reserved stock to the catalog) and purges expired/used password reset
// tokens. Triggered by the cron endpoint and guarded by CRON_SECRET + advisory lock.

import { NextRequest, NextResponse } from "next/server";
import { withPgAdvisoryLock } from "@/src/lib/prisma";
import { abandonStaleOrders } from "@/src/lib/orders/order.service";
import {
  purgeExpiredPasswordResetTokens,
  safeCompareSecret,
} from "@/src/lib/auth/tokens";

const MAINTENANCE_LOCK_ID = 74829104;

function isAuthorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return (
      process.env.NODE_ENV !== "production" &&
      process.env.ALLOW_UNAUTHENTICATED_DEV_CRON === "true"
    );
  }

  const bearer = req.headers
    .get("authorization")
    ?.replace(/^Bearer\s+/i, "")
    .trim();
  const cronHeader = req.headers.get("x-cron-secret")?.trim();

  return (
    safeCompareSecret(secret, bearer) || safeCompareSecret(secret, cronHeader)
  );
}

async function runMaintenanceSweep() {
  const locked = await withPgAdvisoryLock(MAINTENANCE_LOCK_ID, async () => {
    const [abandoned, purgedResetTokens] = await Promise.all([
      abandonStaleOrders({ source: "route" }),
      purgeExpiredPasswordResetTokens(),
    ]);
    return { abandoned, purgedResetTokens, at: new Date().toISOString() };
  });

  if (!locked.acquired) {
    return {
      skipped: true,
      reason: "Another maintenance sweep is already running",
      at: new Date().toISOString(),
    };
  }

  return locked.result;
}

async function handleSweep(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const summary = await runMaintenanceSweep();
    return NextResponse.json(summary, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error(
      "[cron] maintenance sweep failed:",
      error instanceof Error ? error.message : "unknown",
    );
    return NextResponse.json(
      { error: "Maintenance sweep failed" },
      { status: 500 },
    );
  }
}

export async function GET(req: NextRequest) {
  return handleSweep(req);
}

export async function POST(req: NextRequest) {
  return handleSweep(req);
}
