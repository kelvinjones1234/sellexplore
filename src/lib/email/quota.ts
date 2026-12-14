import { prisma } from "@/src/lib/prisma";
import type {
  DailyEmailUsage,
  EmailPriority,
  EmailQuotaCheck,
} from "./types";

const DEFAULT_DAILY_LIMIT = 300;
const DEFAULT_P0_RESERVE = 50;

function parsePositiveIntEnv(
  rawValue: string | undefined,
  fallback: number,
  allowZero = false
): number {
  if (!rawValue) return fallback;
  const parsed = Number.parseInt(rawValue.trim(), 10);
  if (!Number.isFinite(parsed)) return fallback;
  if (allowZero ? parsed < 0 : parsed <= 0) return fallback;
  return parsed;
}

export function getQuotaLimits(): { dailyLimit: number; p0Reserve: number } {
  const dailyLimit = parsePositiveIntEnv(
    process.env.EMAIL_DAILY_LIMIT,
    DEFAULT_DAILY_LIMIT,
    false
  );
  const rawReserve = parsePositiveIntEnv(
    process.env.EMAIL_P0_RESERVE,
    DEFAULT_P0_RESERVE,
    true
  );
  const p0Reserve = Math.min(rawReserve, dailyLimit);

  return { dailyLimit, p0Reserve };
}

function getStartOfUtcDay(now = new Date()): Date {
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
}

export async function getDailyEmailUsage(): Promise<DailyEmailUsage> {
  const { dailyLimit, p0Reserve } = getQuotaLimits();
  const startOfUtcDay = getStartOfUtcDay();

  const sentToday = await prisma.emailLog.count({
    where: {
      status: "SENT",
      createdAt: {
        gte: startOfUtcDay,
      },
    },
  });

  const remaining = Math.max(0, dailyLimit - sentToday);
  const nonCriticalLimit = Math.max(0, dailyLimit - p0Reserve);
  const nonCriticalRemaining = Math.max(0, nonCriticalLimit - sentToday);

  return {
    sentToday,
    dailyLimit,
    remaining,
    p0Reserve,
    nonCriticalRemaining,
  };
}

export async function canSendEmail(
  priority: EmailPriority,
  count = 1
): Promise<EmailQuotaCheck> {
  const usage = await getDailyEmailUsage();
  const requestedCount = Math.max(0, Math.floor(count));

  if (requestedCount === 0) {
    return { allowed: true, usage };
  }

  if (priority === "P0_CRITICAL") {
    if (usage.sentToday + requestedCount > usage.dailyLimit) {
      return {
        allowed: false,
        reason: `Daily email limit reached (${usage.sentToday}/${usage.dailyLimit} sent today).`,
        usage,
      };
    }
    return { allowed: true, usage };
  }

  const nonCriticalLimit = Math.max(0, usage.dailyLimit - usage.p0Reserve);
  if (usage.sentToday + requestedCount > nonCriticalLimit) {
    return {
      allowed: false,
      reason: `Non-critical email quota exhausted (${usage.sentToday}/${nonCriticalLimit}; last ${usage.p0Reserve} emails/day reserved for P0_CRITICAL).`,
      usage,
    };
  }

  return { allowed: true, usage };
}
