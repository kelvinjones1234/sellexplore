import type {
  BatchEmailRecipient,
  EmailCategory,
  EmailPayload,
  EmailProvider,
  ProviderBatchItemResult,
  ProviderBatchSendInput,
  ProviderSendResult,
} from "../types";

const BREVO_SMTP_ENDPOINT = "https://api.brevo.com/v3/smtp/email";
const REQUEST_TIMEOUT_MS = 10_000;
const MAX_RETRY_DELAY_MS = 2_000;
const DEFAULT_RETRY_DELAY_MS = 500;
const BREVO_BATCH_CHUNK_SIZE = 50;

export interface BrevoConfig {
  apiKey: string | undefined;
  senderEmail: string | undefined;
  senderName: string;
}

export function getBrevoConfig(): BrevoConfig {
  const apiKey = process.env.BREVO_API_KEY?.trim() || undefined;
  const senderEmail = process.env.BREVO_SENDER_EMAIL?.trim() || undefined;
  const senderName = process.env.BREVO_SENDER_NAME?.trim() || "Riff";

  return { apiKey, senderEmail, senderName };
}

function buildTags(
  category: EmailCategory,
  templateKey: string,
  extraTags?: string[]
): string[] {
  const baseTags = ["riff", category.toLowerCase(), templateKey];
  const merged = extraTags ? [...baseTags, ...extraTags] : baseTags;
  const seen = new Set<string>();
  const result: string[] = [];

  for (const tag of merged) {
    const cleaned = tag.trim();
    if (cleaned && !seen.has(cleaned)) {
      seen.add(cleaned);
      result.push(cleaned);
    }
  }

  return result;
}

function parseRetryDelayMs(response: Response): number {
  const resetHeader = response.headers.get("x-sib-ratelimit-reset");
  if (resetHeader) {
    const parsedSeconds = Number.parseFloat(resetHeader);
    if (Number.isFinite(parsedSeconds) && parsedSeconds > 0) {
      return Math.min(Math.ceil(parsedSeconds * 1000), MAX_RETRY_DELAY_MS);
    }
  }
  return DEFAULT_RETRY_DELAY_MS;
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || (status >= 500 && status < 600);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractBrevoError(body: unknown, status: number): string {
  if (body && typeof body === "object") {
    const record = body as Record<string, unknown>;
    const message =
      typeof record.message === "string" ? record.message.trim() : "";
    const code = typeof record.code === "string" ? record.code.trim() : "";
    if (message && code) {
      return `Brevo ${status} (${code}): ${message}`;
    }
    if (message) {
      return `Brevo ${status}: ${message}`;
    }
  }
  return `Brevo request failed with HTTP ${status}`;
}

async function parseJsonSafe(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

async function postToBrevo(
  apiKey: string,
  body: Record<string, unknown>
): Promise<
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; error: string; statusCode?: number }
> {
  let attempt = 0;

  while (attempt < 2) {
    attempt += 1;
    try {
      const response = await fetch(BREVO_SMTP_ENDPOINT, {
        method: "POST",
        headers: {
          accept: "application/json",
          "content-type": "application/json",
          "api-key": apiKey,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      const parsed = await parseJsonSafe(response);

      if (response.ok) {
        return {
          ok: true,
          data:
            parsed && typeof parsed === "object"
              ? (parsed as Record<string, unknown>)
              : {},
        };
      }

      if (attempt < 2 && isRetryableStatus(response.status)) {
        const delayMs = parseRetryDelayMs(response);
        await sleep(delayMs);
        continue;
      }

      return {
        ok: false,
        error: extractBrevoError(parsed, response.status),
        statusCode: response.status,
      };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unknown network error";
      return {
        ok: false,
        error: `Brevo network error: ${message}`,
      };
    }
  }

  return { ok: false, error: "Brevo request failed after retry" };
}

function chunkRecipients(
  recipients: BatchEmailRecipient[],
  size: number
): BatchEmailRecipient[][] {
  const chunks: BatchEmailRecipient[][] = [];
  for (let i = 0; i < recipients.length; i += size) {
    chunks.push(recipients.slice(i, i + size));
  }
  return chunks;
}

export class BrevoEmailProvider implements EmailProvider {
  public readonly name = "brevo";

  public async send(payload: EmailPayload): Promise<ProviderSendResult> {
    const config = getBrevoConfig();
    if (!config.apiKey) {
      return { ok: false, error: "BREVO_API_KEY is not configured" };
    }
    if (!config.senderEmail) {
      return { ok: false, error: "BREVO_SENDER_EMAIL is not configured" };
    }

    const toRecipient = payload.toName
      ? { email: payload.to, name: payload.toName }
      : { email: payload.to };

    const replyTo = payload.replyTo?.trim()
      ? { email: payload.replyTo.trim() }
      : { email: config.senderEmail, name: config.senderName };

    const requestBody: Record<string, unknown> = {
      sender: {
        name: config.senderName,
        email: config.senderEmail,
      },
      to: [toRecipient],
      replyTo,
      subject: payload.subject,
      htmlContent: payload.htmlContent,
      textContent: payload.textContent,
      tags: buildTags(payload.category, payload.templateKey, payload.tags),
    };

    const result = await postToBrevo(config.apiKey, requestBody);
    if (!result.ok) {
      return result;
    }

    const messageId =
      typeof result.data.messageId === "string" && result.data.messageId
        ? result.data.messageId
        : "brevo-accepted";

    return { ok: true, messageId };
  }

  public async sendBatch(
    input: ProviderBatchSendInput
  ): Promise<ProviderBatchItemResult[]> {
    if (input.recipients.length === 0) {
      return [];
    }

    const config = getBrevoConfig();
    if (!config.apiKey) {
      return input.recipients.map((recipient) => ({
        email: recipient.email,
        ok: false,
        error: "BREVO_API_KEY is not configured",
      }));
    }
    if (!config.senderEmail) {
      return input.recipients.map((recipient) => ({
        email: recipient.email,
        ok: false,
        error: "BREVO_SENDER_EMAIL is not configured",
      }));
    }

    const replyTo = input.replyTo?.trim()
      ? { email: input.replyTo.trim() }
      : { email: config.senderEmail, name: config.senderName };

    const tags = buildTags(input.category, input.templateKey, input.tags);
    const chunks = chunkRecipients(input.recipients, BREVO_BATCH_CHUNK_SIZE);
    const results: ProviderBatchItemResult[] = [];

    for (const chunk of chunks) {
      const fallback = chunk[0];
      const messageVersions = chunk.map((recipient) => ({
        to: [
          recipient.name
            ? { email: recipient.email, name: recipient.name }
            : { email: recipient.email },
        ],
        subject: recipient.subject,
        htmlContent: recipient.htmlContent,
        textContent: recipient.textContent,
      }));

      const requestBody: Record<string, unknown> = {
        sender: {
          name: config.senderName,
          email: config.senderEmail,
        },
        replyTo,
        subject: fallback.subject,
        htmlContent: fallback.htmlContent,
        textContent: fallback.textContent,
        tags,
        messageVersions,
      };

      const response = await postToBrevo(config.apiKey, requestBody);

      if (!response.ok) {
        for (const recipient of chunk) {
          results.push({
            email: recipient.email,
            ok: false,
            error: response.error,
            statusCode: response.statusCode,
          });
        }
        continue;
      }

      const rawMessageIds = Array.isArray(response.data.messageIds)
        ? response.data.messageIds.filter(
            (id): id is string => typeof id === "string" && id.length > 0
          )
        : [];
      const fallbackMessageId =
        typeof response.data.messageId === "string" && response.data.messageId
          ? response.data.messageId
          : rawMessageIds[0] || "brevo-batch-accepted";

      chunk.forEach((recipient, index) => {
        results.push({
          email: recipient.email,
          ok: true,
          messageId: rawMessageIds[index] || fallbackMessageId,
        });
      });
    }

    return results;
  }
}

export const brevoEmailProvider = new BrevoEmailProvider();
