// src/app/api/jobs/abandon-orders/route.ts
//
// TTL maintenance sweep: marks stale unpaid online orders as abandoned (returning
// their reserved stock to the catalog) and purges expired/used password reset
// tokens. Triggered by the Vercel cron (vercel.json) and guarded by CRON_SECRET.

import { NextRequest, NextResponse } from "next/server";
import { abandonStaleOrders } from "@/src/lib/orders/order.service";
import {
  purgeExpiredPasswordResetTokens,
  safeCompareSecret,
} from "@/src/lib/auth/tokens";

function isAuthorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    // Allow unauthenticated cron trigger in local development only.
    return process.env.NODE_ENV !== "production";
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
  const [abandoned, purgedResetTokens] = await Promise.all([
    abandonStaleOrders(),
    purgeExpiredPasswordResetTokens(),
  ]);
  return { abandoned, purgedResetTokens, at: new Date().toISOString() };
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json(await runMaintenanceSweep());
}

export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json(await runMaintenanceSweep());
}
