export type EmailCategory =
  | "AUTH"
  | "SECURITY"
  | "ADMIN_VENDOR"
  | "BILLING"
  | "MODERATION"
  | "SYSTEM";

export type EmailPriority = "P0_CRITICAL" | "P1_HIGH" | "P2_NORMAL";

export interface EmailPayload {
  to: string;
  toName?: string;
  subject: string;
  htmlContent: string;
  textContent: string;
  category: EmailCategory;
  templateKey: string;
  priority: EmailPriority;
  replyTo?: string;
  tags?: string[];
  actorId?: string;
  metadata?: Record<string, unknown>;
}

export interface BatchEmailRecipient {
  email: string;
  name?: string;
  subject: string;
  htmlContent: string;
  textContent: string;
}

export interface BatchEmailPayload {
  recipients: BatchEmailRecipient[];
  category: EmailCategory;
  templateKey: string;
  priority: EmailPriority;
  replyTo?: string;
  tags?: string[];
  actorId?: string;
  metadata?: Record<string, unknown>;
}

export type SendEmailResult =
  | { ok: true; messageId: string; logId: string }
  | { ok: false; skippedByQuota?: boolean; error: string; logId?: string };

export interface BatchEmailItemResult {
  email: string;
  result: SendEmailResult;
}

export interface SendBatchEmailResult {
  ok: boolean;
  sentCount: number;
  failedCount: number;
  skippedByQuotaCount: number;
  results: BatchEmailItemResult[];
  error?: string;
}

export type ProviderSendResult =
  | { ok: true; messageId: string }
  | { ok: false; error: string; statusCode?: number };

export interface ProviderBatchSendInput {
  recipients: BatchEmailRecipient[];
  category: EmailCategory;
  templateKey: string;
  replyTo?: string;
  tags?: string[];
}

export type ProviderBatchItemResult =
  | { email: string; ok: true; messageId: string }
  | { email: string; ok: false; error: string; statusCode?: number };

export interface EmailProvider {
  readonly name: string;
  send(payload: EmailPayload): Promise<ProviderSendResult>;
  sendBatch(input: ProviderBatchSendInput): Promise<ProviderBatchItemResult[]>;
}

export interface DailyEmailUsage {
  sentToday: number;
  dailyLimit: number;
  remaining: number;
  p0Reserve: number;
  nonCriticalRemaining: number;
}

export interface EmailQuotaCheck {
  allowed: boolean;
  reason?: string;
  usage: DailyEmailUsage;
}

export interface EmailHealthStatus {
  provider: string;
  configured: boolean;
  senderConfigured: boolean;
  usingFreeGmailDomain: boolean;
  dailyUsage: DailyEmailUsage;
}
