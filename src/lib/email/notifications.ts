import { sendBatchTransactionalEmail, sendTransactionalEmail } from "./index";
import {
  buildAdminDirectNoticeTemplate,
  buildVendorStatusTemplate,
  type AdminDirectNoticeTemplateInput,
  type VendorStatusTemplateInput,
} from "./templates/admin-vendor";
import {
  buildPasswordResetTemplate,
  buildSecurityAlertTemplate,
  buildVerifyEmailTemplate,
  buildWelcomeVendorTemplate,
  type PasswordResetTemplateInput,
  type SecurityAlertTemplateInput,
  type VerifyEmailTemplateInput,
  type WelcomeVendorTemplateInput,
} from "./templates/auth";
import {
  buildModerationReportAlertTemplate,
  buildPayoutStatusTemplate,
  buildPlanExpiryTemplate,
  type ModerationReportAlertTemplateInput,
  type PayoutStatusTemplateInput,
  type PlanExpiryTemplateInput,
} from "./templates/critical-alerts";
import type { RenderedEmailTemplate } from "./templates/layout";
import type {
  BatchEmailRecipient,
  EmailProvider,
  SendBatchEmailResult,
  SendEmailResult,
} from "./types";

export interface NotificationDispatchOptions {
  to: string;
  toName?: string;
  replyTo?: string;
  tags?: string[];
  actorId?: string;
  metadata?: Record<string, unknown>;
}

export interface AdminBroadcastRecipientInput {
  email: string;
  vendorName: string;
  storeName?: string;
}

export interface SendAdminBroadcastEmailInput {
  recipients: AdminBroadcastRecipientInput[];
  subject: string;
  messageBody: string;
  ctaLabel?: string;
  ctaUrl?: string;
  replyTo?: string;
  tags?: string[];
  actorId?: string;
  metadata?: Record<string, unknown>;
}

function dispatchTemplateEmail(
  options: NotificationDispatchOptions,
  rendered: RenderedEmailTemplate,
  provider?: EmailProvider,
): Promise<SendEmailResult> {
  return sendTransactionalEmail(
    {
      to: options.to,
      toName: options.toName,
      subject: rendered.subject,
      htmlContent: rendered.htmlContent,
      textContent: rendered.textContent,
      category: rendered.category,
      templateKey: rendered.templateKey,
      priority: rendered.priority,
      replyTo: options.replyTo,
      tags: options.tags,
      actorId: options.actorId,
      metadata: options.metadata,
    },
    provider,
  );
}

export function sendVerificationEmail(
  input: NotificationDispatchOptions & VerifyEmailTemplateInput,
  provider?: EmailProvider,
): Promise<SendEmailResult> {
  return dispatchTemplateEmail(
    input,
    buildVerifyEmailTemplate({
      recipientName: input.recipientName,
      verifyUrl: input.verifyUrl,
      expiresMinutes: input.expiresMinutes,
    }),
    provider,
  );
}

export function sendWelcomeEmail(
  input: NotificationDispatchOptions & WelcomeVendorTemplateInput,
  provider?: EmailProvider,
): Promise<SendEmailResult> {
  return dispatchTemplateEmail(
    input,
    buildWelcomeVendorTemplate({
      recipientName: input.recipientName,
      storeName: input.storeName,
      dashboardUrl: input.dashboardUrl,
    }),
    provider,
  );
}

export function sendPasswordResetEmail(
  input: NotificationDispatchOptions & PasswordResetTemplateInput,
  provider?: EmailProvider,
): Promise<SendEmailResult> {
  return dispatchTemplateEmail(
    input,
    buildPasswordResetTemplate({
      recipientName: input.recipientName,
      resetUrl: input.resetUrl,
      expiresMinutes: input.expiresMinutes,
    }),
    provider,
  );
}

export function sendSecurityAlertEmail(
  input: NotificationDispatchOptions & SecurityAlertTemplateInput,
  provider?: EmailProvider,
): Promise<SendEmailResult> {
  return dispatchTemplateEmail(
    input,
    buildSecurityAlertTemplate({
      recipientName: input.recipientName,
      eventTitle: input.eventTitle,
      occurredAt: input.occurredAt,
      supportEmail: input.supportEmail,
    }),
    provider,
  );
}

export function sendVendorStatusEmail(
  input: NotificationDispatchOptions & VendorStatusTemplateInput,
  provider?: EmailProvider,
): Promise<SendEmailResult> {
  return dispatchTemplateEmail(
    input,
    buildVendorStatusTemplate({
      vendorName: input.vendorName,
      storeName: input.storeName,
      status: input.status,
      reason: input.reason,
      actionUrl: input.actionUrl,
    }),
    provider,
  );
}

export function sendAdminNoticeEmail(
  input: NotificationDispatchOptions & AdminDirectNoticeTemplateInput,
  provider?: EmailProvider,
): Promise<SendEmailResult> {
  return dispatchTemplateEmail(
    input,
    buildAdminDirectNoticeTemplate({
      vendorName: input.vendorName,
      storeName: input.storeName,
      subject: input.subject,
      messageBody: input.messageBody,
      ctaLabel: input.ctaLabel,
      ctaUrl: input.ctaUrl,
    }),
    provider,
  );
}

export function sendAdminBroadcastEmail(
  input: SendAdminBroadcastEmailInput,
  provider?: EmailProvider,
): Promise<SendBatchEmailResult> {
  const recipients: BatchEmailRecipient[] = input.recipients.map((recipient) => {
    const rendered = buildAdminDirectNoticeTemplate({
      vendorName: recipient.vendorName,
      storeName: recipient.storeName,
      subject: input.subject,
      messageBody: input.messageBody,
      ctaLabel: input.ctaLabel,
      ctaUrl: input.ctaUrl,
    });

    return {
      email: recipient.email,
      name: recipient.vendorName,
      subject: rendered.subject,
      htmlContent: rendered.htmlContent,
      textContent: rendered.textContent,
    };
  });

  return sendBatchTransactionalEmail(
    {
      recipients,
      category: "ADMIN_VENDOR",
      templateKey: "admin_direct_notice",
      priority: "P2_NORMAL",
      replyTo: input.replyTo,
      tags: input.tags,
      actorId: input.actorId,
      metadata: input.metadata,
    },
    provider,
  );
}

export function sendPayoutStatusEmail(
  input: NotificationDispatchOptions & PayoutStatusTemplateInput,
  provider?: EmailProvider,
): Promise<SendEmailResult> {
  return dispatchTemplateEmail(
    input,
    buildPayoutStatusTemplate({
      vendorName: input.vendorName,
      amountNgn: input.amountNgn,
      status: input.status,
      reference: input.reference,
      reason: input.reason,
      dashboardUrl: input.dashboardUrl,
    }),
    provider,
  );
}

export function sendPlanExpiryEmail(
  input: NotificationDispatchOptions & PlanExpiryTemplateInput,
  provider?: EmailProvider,
): Promise<SendEmailResult> {
  return dispatchTemplateEmail(
    input,
    buildPlanExpiryTemplate({
      vendorName: input.vendorName,
      planName: input.planName,
      daysRemaining: input.daysRemaining,
      billingUrl: input.billingUrl,
    }),
    provider,
  );
}

export function sendModerationAlertEmail(
  input: NotificationDispatchOptions & ModerationReportAlertTemplateInput,
  provider?: EmailProvider,
): Promise<SendEmailResult> {
  return dispatchTemplateEmail(
    input,
    buildModerationReportAlertTemplate({
      recipientName: input.recipientName,
      storeName: input.storeName,
      reportCount: input.reportCount,
      adminOrStoreUrl: input.adminOrStoreUrl,
    }),
    provider,
  );
}
