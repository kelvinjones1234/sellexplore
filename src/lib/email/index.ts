import type { EmailStatus, Prisma } from "@prisma/client";
import { prisma } from "@/src/lib/prisma";
import { brevoEmailProvider, getBrevoConfig } from "./providers/brevo";
import { canSendEmail, getDailyEmailUsage } from "./quota";
import type {
  BatchEmailItemResult,
  BatchEmailPayload,
  EmailCategory,
  EmailHealthStatus,
  EmailPayload,
  EmailPriority,
  EmailProvider,
  SendBatchEmailResult,
  SendEmailResult,
} from "./types";

const FORBIDDEN_METADATA_KEY_PATTERN =
  /token|otp|password|reset_?url|verify_?url|verification_?url|magic_?link|secret|api_?key|authorization/i;

function sanitizeErrorMessage(message?: string | null): string | null {
  if (!message) return null;
  return message
    .replace(/xkeysib-[A-Za-z0-9_-]+/gi, "[REDACTED_API_KEY]")
    .replace(/([?&](?:token|otp|code|key)=)[^&\s]+/gi, "$1[REDACTED]");
}

function sanitizeJsonValue(value: unknown, depth = 0): unknown {
  if (depth > 5 || value === undefined || typeof value === "function") {
    return undefined;
  }
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return value;
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (Array.isArray(value)) {
    return value
      .map((item) => sanitizeJsonValue(item, depth + 1))
      .filter((item) => item !== undefined);
  }
  if (typeof value === "object") {
    const cleaned: Record<string, unknown> = {};
    for (const [key, entryValue] of Object.entries(
      value as Record<string, unknown>
    )) {
      if (FORBIDDEN_METADATA_KEY_PATTERN.test(key)) {
        continue;
      }
      const sanitizedEntry = sanitizeJsonValue(entryValue, depth + 1);
      if (sanitizedEntry !== undefined) {
        cleaned[key] = sanitizedEntry;
      }
    }
    return cleaned;
  }
  return String(value);
}

export function sanitizeEmailMetadata(
  metadata?: Record<string, unknown>
): Prisma.InputJsonValue | undefined {
  if (!metadata) return undefined;
  const cleaned = sanitizeJsonValue(metadata);
  if (
    !cleaned ||
    typeof cleaned !== "object" ||
    Array.isArray(cleaned) ||
    Object.keys(cleaned).length === 0
  ) {
    return undefined;
  }
  return cleaned as Prisma.InputJsonValue;
}

interface LogEmailAttemptInput {
  category: EmailCategory;
  templateKey: string;
  priority: EmailPriority;
  recipientEmail: string;
  subject: string;
  status: EmailStatus;
  provider: string;
  providerMessageId?: string | null;
  errorMessage?: string | null;
  actorId?: string | null;
  metadata?: Record<string, unknown>;
}

async function persistEmailLog(
  input: LogEmailAttemptInput
): Promise<string | undefined> {
  try {
    const created = await prisma.emailLog.create({
      data: {
        category: input.category,
        templateKey: input.templateKey,
        priority: input.priority,
        recipientEmail: input.recipientEmail,
        subject: input.subject,
        status: input.status,
        provider: input.provider,
        providerMessageId: input.providerMessageId ?? null,
        errorMessage: sanitizeErrorMessage(input.errorMessage),
        actorId: input.actorId ?? null,
        metadata: sanitizeEmailMetadata(input.metadata),
      },
      select: { id: true },
    });
    return created.id;
  } catch (error) {
    console.error("[email] Failed to persist EmailLog:", error);
    return undefined;
  }
}

function isDevelopmentEnv(): boolean {
  return process.env.NODE_ENV === "development";
}

function logDevEmailPreview(payload: {
  to: string;
  subject: string;
  category: EmailCategory;
  templateKey: string;
  priority: EmailPriority;
  textContent: string;
}): void {
  const previewBody =
    payload.textContent.length > 300
      ? `${payload.textContent.slice(0, 300)}...`
      : payload.textContent;
  console.info(
    [
      "[email:dev-preview] BREVO_API_KEY is unset; skipping network delivery.",
      `  To: ${payload.to}`,
      `  Subject: ${payload.subject}`,
      `  Category/Template: ${payload.category} / ${payload.templateKey} (${payload.priority})`,
      `  Preview: ${previewBody.replace(/\s+/g, " ").trim()}`,
    ].join("\n")
  );
}

function isFreeGmailAddress(email: string | undefined): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return (
    normalized.endsWith("@gmail.com") || normalized.endsWith("@googlemail.com")
  );
}

const activeProvider: EmailProvider = brevoEmailProvider;

export async function sendTransactionalEmail(
  payload: EmailPayload,
  provider: EmailProvider = activeProvider
): Promise<SendEmailResult> {
  try {
    const recipientEmail = payload.to?.trim();
    if (!recipientEmail) {
      return { ok: false, error: "Recipient email address is required." };
    }

    const quota = await canSendEmail(payload.priority, 1);
    if (!quota.allowed) {
      const error = quota.reason ?? "Daily email quota exceeded.";
      const logId = await persistEmailLog({
        category: payload.category,
        templateKey: payload.templateKey,
        priority: payload.priority,
        recipientEmail,
        subject: payload.subject,
        status: "SKIPPED_QUOTA",
        provider: provider.name,
        errorMessage: error,
        actorId: payload.actorId,
        metadata: payload.metadata,
      });

      return {
        ok: false,
        skippedByQuota: true,
        error,
        logId,
      };
    }

    if (provider === activeProvider) {
      const config = getBrevoConfig();
      if (!config.apiKey) {
        if (isDevelopmentEnv()) {
          logDevEmailPreview({
            to: recipientEmail,
            subject: payload.subject,
            category: payload.category,
            templateKey: payload.templateKey,
            priority: payload.priority,
            textContent: payload.textContent,
          });
          const messageId = `dev-preview-${Date.now()}`;
          const logId = await persistEmailLog({
            category: payload.category,
            templateKey: payload.templateKey,
            priority: payload.priority,
            recipientEmail,
            subject: payload.subject,
            status: "SENT",
            provider: "dev-preview",
            providerMessageId: messageId,
            actorId: payload.actorId,
            metadata: payload.metadata,
          });

          return { ok: true, messageId, logId: logId ?? "" };
        }

        const error =
          "Email provider is not configured (missing BREVO_API_KEY).";
        const logId = await persistEmailLog({
          category: payload.category,
          templateKey: payload.templateKey,
          priority: payload.priority,
          recipientEmail,
          subject: payload.subject,
          status: "FAILED",
          provider: provider.name,
          errorMessage: error,
          actorId: payload.actorId,
          metadata: payload.metadata,
        });

        return { ok: false, error, logId };
      }

      if (!config.senderEmail) {
        const error =
          "Email sender is not configured (missing BREVO_SENDER_EMAIL).";
        const logId = await persistEmailLog({
          category: payload.category,
          templateKey: payload.templateKey,
          priority: payload.priority,
          recipientEmail,
          subject: payload.subject,
          status: "FAILED",
          provider: provider.name,
          errorMessage: error,
          actorId: payload.actorId,
          metadata: payload.metadata,
        });

        return { ok: false, error, logId };
      }
    }

    const providerResult = await provider.send({
      ...payload,
      to: recipientEmail,
    });

    if (!providerResult.ok) {
      const logId = await persistEmailLog({
        category: payload.category,
        templateKey: payload.templateKey,
        priority: payload.priority,
        recipientEmail,
        subject: payload.subject,
        status: "FAILED",
        provider: provider.name,
        errorMessage: providerResult.error,
        actorId: payload.actorId,
        metadata: payload.metadata,
      });

      return { ok: false, error: providerResult.error, logId };
    }

    const logId = await persistEmailLog({
      category: payload.category,
      templateKey: payload.templateKey,
      priority: payload.priority,
      recipientEmail,
      subject: payload.subject,
      status: "SENT",
      provider: provider.name,
      providerMessageId: providerResult.messageId,
      actorId: payload.actorId,
      metadata: payload.metadata,
    });

    return {
      ok: true,
      messageId: providerResult.messageId,
      logId: logId ?? "",
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unexpected email dispatch error";
    const logId = await persistEmailLog({
      category: payload.category,
      templateKey: payload.templateKey,
      priority: payload.priority,
      recipientEmail: payload.to || "unknown",
      subject: payload.subject,
      status: "FAILED",
      provider: provider.name,
      errorMessage: message,
      actorId: payload.actorId,
      metadata: payload.metadata,
    });

    return { ok: false, error: message, logId };
  }
}

export async function sendBatchTransactionalEmail(
  payload: BatchEmailPayload,
  provider: EmailProvider = activeProvider
): Promise<SendBatchEmailResult> {
  try {
    const validRecipients = payload.recipients
      .map((recipient) => ({
        ...recipient,
        email: recipient.email.trim(),
      }))
      .filter((recipient) => recipient.email.length > 0);

    if (validRecipients.length === 0) {
      return {
        ok: true,
        sentCount: 0,
        failedCount: 0,
        skippedByQuotaCount: 0,
        results: [],
      };
    }

    const quota = await canSendEmail(payload.priority, validRecipients.length);
    if (!quota.allowed) {
      const error = quota.reason ?? "Daily email quota exceeded.";
      const results: BatchEmailItemResult[] = [];

      for (const recipient of validRecipients) {
        const logId = await persistEmailLog({
          category: payload.category,
          templateKey: payload.templateKey,
          priority: payload.priority,
          recipientEmail: recipient.email,
          subject: recipient.subject,
          status: "SKIPPED_QUOTA",
          provider: provider.name,
          errorMessage: error,
          actorId: payload.actorId,
          metadata: payload.metadata,
        });
        results.push({
          email: recipient.email,
          result: { ok: false, skippedByQuota: true, error, logId },
        });
      }

      return {
        ok: false,
        sentCount: 0,
        failedCount: 0,
        skippedByQuotaCount: validRecipients.length,
        results,
        error,
      };
    }

    if (provider === activeProvider) {
      const config = getBrevoConfig();
      if (!config.apiKey) {
        if (isDevelopmentEnv()) {
          const results: BatchEmailItemResult[] = [];
          for (const recipient of validRecipients) {
            logDevEmailPreview({
              to: recipient.email,
              subject: recipient.subject,
              category: payload.category,
              templateKey: payload.templateKey,
              priority: payload.priority,
              textContent: recipient.textContent,
            });
            const messageId = `dev-preview-${Date.now()}-${results.length}`;
            const logId = await persistEmailLog({
              category: payload.category,
              templateKey: payload.templateKey,
              priority: payload.priority,
              recipientEmail: recipient.email,
              subject: recipient.subject,
              status: "SENT",
              provider: "dev-preview",
              providerMessageId: messageId,
              actorId: payload.actorId,
              metadata: payload.metadata,
            });
            results.push({
              email: recipient.email,
              result: { ok: true, messageId, logId: logId ?? "" },
            });
          }

          return {
            ok: true,
            sentCount: results.length,
            failedCount: 0,
            skippedByQuotaCount: 0,
            results,
          };
        }

        const error =
          "Email provider is not configured (missing BREVO_API_KEY).";
        const results: BatchEmailItemResult[] = [];
        for (const recipient of validRecipients) {
          const logId = await persistEmailLog({
            category: payload.category,
            templateKey: payload.templateKey,
            priority: payload.priority,
            recipientEmail: recipient.email,
            subject: recipient.subject,
            status: "FAILED",
            provider: provider.name,
            errorMessage: error,
            actorId: payload.actorId,
            metadata: payload.metadata,
          });
          results.push({
            email: recipient.email,
            result: { ok: false, error, logId },
          });
        }

        return {
          ok: false,
          sentCount: 0,
          failedCount: validRecipients.length,
          skippedByQuotaCount: 0,
          results,
          error,
        };
      }

      if (!config.senderEmail) {
        const error =
          "Email sender is not configured (missing BREVO_SENDER_EMAIL).";
        const results: BatchEmailItemResult[] = [];
        for (const recipient of validRecipients) {
          const logId = await persistEmailLog({
            category: payload.category,
            templateKey: payload.templateKey,
            priority: payload.priority,
            recipientEmail: recipient.email,
            subject: recipient.subject,
            status: "FAILED",
            provider: provider.name,
            errorMessage: error,
            actorId: payload.actorId,
            metadata: payload.metadata,
          });
          results.push({
            email: recipient.email,
            result: { ok: false, error, logId },
          });
        }

        return {
          ok: false,
          sentCount: 0,
          failedCount: validRecipients.length,
          skippedByQuotaCount: 0,
          results,
          error,
        };
      }
    }

    const providerResults = await provider.sendBatch({
      recipients: validRecipients,
      category: payload.category,
      templateKey: payload.templateKey,
      replyTo: payload.replyTo,
      tags: payload.tags,
    });

    const recipientByIndex = validRecipients;
    const results: BatchEmailItemResult[] = [];
    let sentCount = 0;
    let failedCount = 0;

    for (let index = 0; index < providerResults.length; index += 1) {
      const item = providerResults[index];
      const recipient = recipientByIndex[index];
      const subject = recipient?.subject ?? "";

      if (item.ok) {
        sentCount += 1;
        const logId = await persistEmailLog({
          category: payload.category,
          templateKey: payload.templateKey,
          priority: payload.priority,
          recipientEmail: item.email,
          subject,
          status: "SENT",
          provider: provider.name,
          providerMessageId: item.messageId,
          actorId: payload.actorId,
          metadata: payload.metadata,
        });
        results.push({
          email: item.email,
          result: { ok: true, messageId: item.messageId, logId: logId ?? "" },
        });
      } else {
        failedCount += 1;
        const logId = await persistEmailLog({
          category: payload.category,
          templateKey: payload.templateKey,
          priority: payload.priority,
          recipientEmail: item.email,
          subject,
          status: "FAILED",
          provider: provider.name,
          errorMessage: item.error,
          actorId: payload.actorId,
          metadata: payload.metadata,
        });
        results.push({
          email: item.email,
          result: { ok: false, error: item.error, logId },
        });
      }
    }

    return {
      ok: failedCount === 0,
      sentCount,
      failedCount,
      skippedByQuotaCount: 0,
      results,
    };
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Unexpected batch email dispatch error";
    return {
      ok: false,
      sentCount: 0,
      failedCount: payload.recipients.length,
      skippedByQuotaCount: 0,
      results: [],
      error: message,
    };
  }
}

export async function getEmailHealthStatus(): Promise<EmailHealthStatus> {
  const config = getBrevoConfig();
  const dailyUsage = await getDailyEmailUsage();

  return {
    provider: activeProvider.name,
    configured: Boolean(config.apiKey && config.senderEmail),
    senderConfigured: Boolean(config.senderEmail),
    usingFreeGmailDomain: isFreeGmailAddress(config.senderEmail),
    dailyUsage,
  };
}

export { canSendEmail, getDailyEmailUsage } from "./quota";
export { BrevoEmailProvider, brevoEmailProvider } from "./providers/brevo";
export type {
  BatchEmailItemResult,
  BatchEmailPayload,
  BatchEmailRecipient,
  DailyEmailUsage,
  EmailCategory,
  EmailHealthStatus,
  EmailPayload,
  EmailPriority,
  EmailProvider,
  EmailQuotaCheck,
  ProviderBatchItemResult,
  ProviderBatchSendInput,
  ProviderSendResult,
  SendBatchEmailResult,
  SendEmailResult,
} from "./types";
