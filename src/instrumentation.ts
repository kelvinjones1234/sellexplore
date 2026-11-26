// src/instrumentation.ts
//
// Deployment-agnostic scheduler for the order abandonment TTL sweep and expired
// password-reset token cleanup. Runs a setInterval inside the long-running
// Node.js server process, so the job works on Docker / bare metal / any
// self-hosted Next.js deployment without Vercel crons. On serverless platforms
// the interval is unreliable, but the sweep is ALSO triggered opportunistically
// by the seller orders page and manually via GET/POST /api/jobs/abandon-orders
// (guarded by CRON_SECRET when set).
//
// Tuning:
//   ABANDON_ORDERS_INTERVAL_MS  how often the sweep runs (default 1 hour)
//   ORDER_ABANDONMENT_HOURS     age at which an unpaid order is abandoned
//                               (default 24)
// Set ABANDON_ORDERS_INTERVAL_MS=0 to disable the in-process scheduler.

export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const envInterval = process.env.ABANDON_ORDERS_INTERVAL_MS;
  if (envInterval === "0") {
    return;
  }

  const [{ abandonStaleOrders }, { purgeExpiredPasswordResetTokens }] =
    await Promise.all([
      import("@/src/lib/orders/order.service"),
      import("@/src/lib/auth/tokens"),
    ]);

  const raw = Number(envInterval);
  if (Number.isFinite(raw) && raw <= 0 && envInterval !== undefined && envInterval !== "") {
    return;
  }
  const intervalMs = Number.isFinite(raw) && raw > 0 ? raw : 60 * 60 * 1000;

  let running = false;

  const run = async () => {
    if (running) return;
    running = true;
    try {
      const abandoned = await abandonStaleOrders();
      if (abandoned > 0) {
        console.log(`[abandon] abandoned ${abandoned} stale order(s)`);
      }
    } catch (error) {
      console.error("[abandon] sweep failed", error);
    }

    try {
      const purged = await purgeExpiredPasswordResetTokens();
      if (purged > 0) {
        console.log(
          `[auth-cleanup] purged ${purged} expired password reset token(s)`,
        );
      }
    } catch (error) {
      console.error("[auth-cleanup] token purge failed", error);
    } finally {
      running = false;
    }
  };

  // First sweep shortly after boot, then on the interval. unref() lets the
  // process exit cleanly on shutdown signals.
  const timer = setInterval(run, intervalMs);
  timer.unref?.();
  setTimeout(run, 60_000).unref?.();
}
