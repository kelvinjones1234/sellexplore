"use server";

import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { requireAdmin } from "@/src/lib/auth";
import { canSendEmail, getEmailHealthStatus } from "@/src/lib/email";
import {
  sendAdminBroadcastEmail,
  sendAdminNoticeEmail,
} from "@/src/lib/email/notifications";
import type { EmailCategory, EmailHealthStatus } from "@/src/lib/email/types";
import { prisma } from "@/src/lib/prisma";

export type VendorSegment =
  | "ALL_VENDORS"
  | "ACTIVE_VENDORS"
  | "FLAGGED_VENDORS";

export interface AdminVendorOption {
  id: string;
  email: string;
  vendorName: string;
  storeName: string;
  status: "ACTIVE" | "FLAGGED" | "SUSPENDED";
  isFlagged: boolean;
}

export interface SerializedEmailLog {
  id: string;
  category: EmailCategory;
  templateKey: string;
  priority: string;
  recipientEmail: string;
  subject: string;
  status: "SENT" | "FAILED" | "SKIPPED_QUOTA";
  provider: string;
  providerMessageId: string | null;
  errorMessage: string | null;
  actorId: string | null;
  createdAt: string;
}

export type EmailLogsPageResult =
  | {
      ok: true;
      logs: SerializedEmailLog[];
      total: number;
      page: number;
      pageSize: number;
      totalPages: number;
      health: EmailHealthStatus;
    }
  | { ok: false; error: string };

export interface SendVendorNotificationResult {
  ok: boolean;
  quotaExceeded?: boolean;
  sentCount?: number;
  failedCount?: number;
  skippedByQuotaCount?: number;
  error?: string;
  health?: EmailHealthStatus;
}

export interface SendTestEmailResult {
  ok: boolean;
  recipientEmail?: string;
  messageId?: string;
  error?: string;
  health?: EmailHealthStatus;
}

function isValidHttpsUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

const sendVendorNotificationSchema = z
  .object({
    mode: z.enum(["SINGLE", "SEGMENT"]),
    vendorStoreId: z.string().trim().optional(),
    segment: z
      .enum(["ALL_VENDORS", "ACTIVE_VENDORS", "FLAGGED_VENDORS"])
      .optional(),
    subject: z
      .string()
      .trim()
      .min(3, "Subject must be at least 3 characters.")
      .max(140, "Subject must be 140 characters or fewer."),
    messageBody: z
      .string()
      .trim()
      .min(10, "Message must be at least 10 characters.")
      .max(4000, "Message must be 4,000 characters or fewer."),
    ctaLabel: z
      .string()
      .trim()
      .max(60, "Button label must be 60 characters or fewer.")
      .optional()
      .or(z.literal("")),
    ctaUrl: z
      .string()
      .trim()
      .optional()
      .or(z.literal(""))
      .refine((val) => !val || isValidHttpsUrl(val), {
        message: "CTA URL must be a valid https:// address.",
      }),
  })
  .superRefine((data, ctx) => {
    if (data.mode === "SINGLE" && !data.vendorStoreId) {
      ctx.addIssue({
        code: "custom",
        path: ["vendorStoreId"],
        message: "Select a vendor store to send a single notice.",
      });
    }
    if (data.mode === "SEGMENT" && !data.segment) {
      ctx.addIssue({
        code: "custom",
        path: ["segment"],
        message: "Select a vendor segment.",
      });
    }
    if (data.ctaUrl && !data.ctaLabel) {
      ctx.addIssue({
        code: "custom",
        path: ["ctaLabel"],
        message: "Provide a button label when adding a CTA link.",
      });
    }
    if (data.ctaLabel && !data.ctaUrl) {
      ctx.addIssue({
        code: "custom",
        path: ["ctaUrl"],
        message: "Provide a valid https:// URL when adding a CTA button.",
      });
    }
  });

const getEmailLogsSchema = z.object({
  category: z
    .enum([
      "ALL",
      "AUTH",
      "SECURITY",
      "ADMIN_VENDOR",
      "BILLING",
      "MODERATION",
      "SYSTEM",
    ])
    .default("ALL"),
  status: z.enum(["ALL", "SENT", "FAILED", "SKIPPED_QUOTA"]).default("ALL"),
  search: z.string().trim().max(200).default(""),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(50).default(25),
});

function buildSegmentWhere(segment: VendorSegment): Prisma.StoreWhereInput {
  if (segment === "ACTIVE_VENDORS") {
    return { suspendedAt: null };
  }
  if (segment === "FLAGGED_VENDORS") {
    return {
      OR: [
        { suspendedAt: { not: null } },
        { products: { some: { adminUnlistedAt: { not: null } } } },
      ],
    };
  }
  return {};
}

export async function sendVendorNotificationAction(
  rawInput: unknown,
): Promise<SendVendorNotificationResult> {
  const actor = await requireAdmin(["SUPER_ADMIN", "MODERATOR"]);

  const parsed = sendVendorNotificationSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message || "Invalid notification payload.",
    };
  }

  const data = parsed.data;
  const ctaLabel = data.ctaLabel?.trim() || undefined;
  const ctaUrl = data.ctaUrl?.trim() || undefined;

  if (data.mode === "SINGLE") {
    const store = await prisma.store.findUnique({
      where: { id: data.vendorStoreId },
      select: {
        id: true,
        store_name: true,
        contactEmail: true,
        owner: { select: { name: true, email: true } },
      },
    });

    const email =
      store?.owner.email?.trim() || store?.contactEmail?.trim() || "";
    if (!store || !email) {
      return {
        ok: false,
        error: "Selected vendor has no valid email address.",
      };
    }

    const quotaCheck = await canSendEmail("P2_NORMAL", 1);
    if (!quotaCheck.allowed) {
      return {
        ok: false,
        quotaExceeded: true,
        error:
          quotaCheck.reason ??
          `Insufficient non-critical daily quota: ${quotaCheck.usage.nonCriticalRemaining} remaining for 1 recipient (${quotaCheck.usage.p0Reserve}/day reserved for P0 Auth & Security).`,
        health: await getEmailHealthStatus(),
      };
    }

    const vendorName = store.owner.name?.trim() || store.store_name;
    const res = await sendAdminNoticeEmail({
      to: email,
      toName: vendorName,
      vendorName,
      storeName: store.store_name,
      subject: data.subject,
      messageBody: data.messageBody,
      ctaLabel,
      ctaUrl,
      actorId: actor.id,
      metadata: {
        source: "admin_notifications_console",
        mode: "SINGLE",
        storeId: store.id,
      },
    });

    return {
      ok: res.ok,
      sentCount: res.ok ? 1 : 0,
      failedCount: res.ok ? 0 : 1,
      skippedByQuotaCount: !res.ok && res.skippedByQuota ? 1 : 0,
      error: res.ok ? undefined : res.error,
      health: await getEmailHealthStatus(),
    };
  }

  const segment = data.segment!;
  const stores = await prisma.store.findMany({
    where: buildSegmentWhere(segment),
    select: {
      id: true,
      store_name: true,
      contactEmail: true,
      owner: { select: { name: true, email: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const uniqueRecipients = new Map<
    string,
    { email: string; vendorName: string; storeName: string }
  >();

  for (const store of stores) {
    const email = store.owner.email?.trim() || store.contactEmail?.trim() || "";
    if (!email) continue;
    const key = email.toLowerCase();
    if (!uniqueRecipients.has(key)) {
      uniqueRecipients.set(key, {
        email,
        vendorName: store.owner.name?.trim() || store.store_name,
        storeName: store.store_name,
      });
    }
  }

  const recipients = Array.from(uniqueRecipients.values());
  if (recipients.length === 0) {
    return {
      ok: false,
      error: "No eligible vendors with email addresses matched this segment.",
    };
  }

  const quotaCheck = await canSendEmail("P2_NORMAL", recipients.length);
  if (!quotaCheck.allowed) {
    return {
      ok: false,
      quotaExceeded: true,
      error:
        quotaCheck.reason ??
        `Insufficient non-critical daily quota: ${quotaCheck.usage.nonCriticalRemaining} remaining for ${recipients.length} recipient(s) (${quotaCheck.usage.p0Reserve}/day reserved for P0 Auth & Security).`,
      health: await getEmailHealthStatus(),
    };
  }

  const res = await sendAdminBroadcastEmail({
    recipients,
    subject: data.subject,
    messageBody: data.messageBody,
    ctaLabel,
    ctaUrl,
    actorId: actor.id,
    metadata: {
      source: "admin_notifications_console",
      mode: "SEGMENT",
      segment,
      recipientCount: recipients.length,
    },
  });

  return {
    ok: res.ok,
    sentCount: res.sentCount,
    failedCount: res.failedCount,
    skippedByQuotaCount: res.skippedByQuotaCount,
    error: res.error,
    health: await getEmailHealthStatus(),
  };
}

export async function sendTestEmailAction(): Promise<SendTestEmailResult> {
  const actor = await requireAdmin(["SUPER_ADMIN", "MODERATOR"]);

  const res = await sendAdminNoticeEmail({
    to: actor.email,
    toName: actor.name,
    vendorName: actor.name,
    subject: "Riff Brevo Email Connectivity Test",
    messageBody: `Hi ${actor.name},\n\nThis is a transactional email connectivity test sent from the Riff Admin Notifications console at ${new Date().toUTCString()}.\n\nIf you received this message, Brevo API delivery is operational.`,
    actorId: actor.id,
    metadata: { source: "admin_test_email" },
  });

  return {
    ok: res.ok,
    recipientEmail: actor.email,
    messageId: res.ok ? res.messageId : undefined,
    error: res.ok ? undefined : res.error,
    health: await getEmailHealthStatus(),
  };
}

export async function getEmailLogsAction(
  rawInput?: unknown,
): Promise<EmailLogsPageResult> {
  await requireAdmin(["SUPER_ADMIN", "MODERATOR"]);

  const parsed = getEmailLogsSchema.safeParse(rawInput ?? {});
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message || "Invalid email log query.",
    };
  }

  const { category, status, search, page, pageSize } = parsed.data;
  const where: Prisma.EmailLogWhereInput = {};

  if (category !== "ALL") {
    where.category = category;
  }
  if (status !== "ALL") {
    where.status = status;
  }
  if (search) {
    where.recipientEmail = { contains: search, mode: "insensitive" };
  }

  const [rows, total, health] = await Promise.all([
    prisma.emailLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.emailLog.count({ where }),
    getEmailHealthStatus(),
  ]);

  const logs: SerializedEmailLog[] = rows.map((row) => ({
    id: row.id,
    category: row.category,
    templateKey: row.templateKey,
    priority: row.priority,
    recipientEmail: row.recipientEmail,
    subject: row.subject,
    status: row.status,
    provider: row.provider,
    providerMessageId: row.providerMessageId,
    errorMessage: row.errorMessage,
    actorId: row.actorId,
    createdAt: row.createdAt.toISOString(),
  }));

  return {
    ok: true,
    logs,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    health,
  };
}
