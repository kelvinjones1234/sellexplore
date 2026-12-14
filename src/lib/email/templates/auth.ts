import {
  buildTextFooter,
  escapeHtml,
  getSupportEmail,
  renderBaseEmailLayout,
  renderCalloutBox,
  sanitizeHeaderText,
  sanitizeUrl,
  type RenderedEmailTemplate,
} from "./layout";

export interface VerifyEmailTemplateInput {
  recipientName: string;
  verifyUrl: string;
  expiresMinutes: number;
}

export interface WelcomeVendorTemplateInput {
  recipientName: string;
  storeName?: string;
  dashboardUrl: string;
}

export interface PasswordResetTemplateInput {
  recipientName: string;
  resetUrl: string;
  expiresMinutes: number;
}

export interface SecurityAlertTemplateInput {
  recipientName: string;
  eventTitle: string;
  occurredAt: string | Date;
  supportEmail?: string;
}

function formatOccurredAt(occurredAt: string | Date): string {
  if (occurredAt instanceof Date) {
    return Number.isNaN(occurredAt.getTime())
      ? "Recently"
      : occurredAt.toUTCString();
  }
  return occurredAt.trim() || "Recently";
}

export function buildVerifyEmailTemplate(
  input: VerifyEmailTemplateInput,
): RenderedEmailTemplate {
  const safeName = escapeHtml(input.recipientName.trim() || "there");
  const expiresLabel = `${input.expiresMinutes} minute${input.expiresMinutes === 1 ? "" : "s"}`;
  const footerNote =
    "You received this email because an email verification was requested for your Riff account.";

  const bodyHtml = [
    `<p style="margin:0 0 14px 0;color:#334155;font-size:15px;line-height:1.6;">Hi ${safeName},</p>`,
    `<p style="margin:0 0 14px 0;color:#334155;font-size:15px;line-height:1.6;">Please confirm your email address to complete your Riff account setup and keep your store secure.</p>`,
    `<p style="margin:0 0 8px 0;color:#475569;font-size:14px;line-height:1.6;">This verification link will expire in <strong>${escapeHtml(expiresLabel)}</strong>. If you did not create a Riff account, you can safely ignore this message.</p>`,
  ].join("\n");

  const htmlContent = renderBaseEmailLayout({
    preheader: `Verify your email address within ${expiresLabel}.`,
    heading: "Verify your email address",
    badgeText: "Verification",
    badgeTone: "info",
    bodyHtml,
    ctaLabel: "Verify Email Address",
    ctaUrl: input.verifyUrl,
    footerNote,
  });

  const safeVerifyUrl = sanitizeUrl(input.verifyUrl);
  const textContent = [
    `Hi ${input.recipientName.trim() || "there"},`,
    "",
    "Please confirm your email address to complete your Riff account setup and keep your store secure.",
    ...(safeVerifyUrl ? ["", `Verify your email: ${safeVerifyUrl}`] : []),
    `This link expires in ${expiresLabel}. If you did not create a Riff account, you can safely ignore this message.`,
    "",
    buildTextFooter(footerNote),
  ].join("\n");

  return {
    subject: "Verify your Riff email address",
    htmlContent,
    textContent,
    category: "AUTH",
    templateKey: "auth_verify_email",
    priority: "P0_CRITICAL",
  };
}

export function buildWelcomeVendorTemplate(
  input: WelcomeVendorTemplateInput,
): RenderedEmailTemplate {
  const rawName = input.recipientName.trim() || "there";
  const rawStore = input.storeName?.trim();
  const safeName = escapeHtml(rawName);
  const safeStore = rawStore ? escapeHtml(rawStore) : null;
  const subject = rawStore
    ? `Welcome to Riff, ${sanitizeHeaderText(rawStore)}!`
    : "Welcome to Riff!";
  const footerNote =
    "You received this email because you registered a vendor account on Riff.";

  const storeLineHtml = safeStore
    ? `<p style="margin:0 0 14px 0;color:#334155;font-size:15px;line-height:1.6;">Your store <strong>${safeStore}</strong> is ready for setup. Add your products, configure your payout details, and publish your storefront when you are ready.</p>`
    : `<p style="margin:0 0 14px 0;color:#334155;font-size:15px;line-height:1.6;">Your Riff vendor account is ready. Head to your dashboard to complete your store profile, add products, and configure your payout details.</p>`;

  const bodyHtml = [
    `<p style="margin:0 0 14px 0;color:#334155;font-size:15px;line-height:1.6;">Hi ${safeName},</p>`,
    `<p style="margin:0 0 14px 0;color:#334155;font-size:15px;line-height:1.6;">Welcome to Riff! We are glad to have you onboard.</p>`,
    storeLineHtml,
  ].join("\n");

  const htmlContent = renderBaseEmailLayout({
    preheader: rawStore
      ? `${rawStore} is ready on Riff. Open your dashboard to finish setup.`
      : "Your Riff vendor account is ready. Open your dashboard to finish setup.",
    heading: rawStore ? `Welcome to Riff, ${rawStore}` : "Welcome to Riff",
    badgeText: "Welcome",
    badgeTone: "success",
    bodyHtml,
    ctaLabel: "Go to Dashboard",
    ctaUrl: input.dashboardUrl,
    footerNote,
  });

  const storeLineText = rawStore
    ? `Your store "${rawStore}" is ready for setup. Add your products, configure your payout details, and publish your storefront when you are ready.`
    : "Your Riff vendor account is ready. Head to your dashboard to complete your store profile, add products, and configure your payout details.";

  const safeDashboardUrl = sanitizeUrl(input.dashboardUrl);
  const textContent = [
    `Hi ${rawName},`,
    "",
    "Welcome to Riff! We are glad to have you onboard.",
    storeLineText,
    ...(safeDashboardUrl ? ["", `Go to Dashboard: ${safeDashboardUrl}`] : []),
    "",
    buildTextFooter(footerNote),
  ].join("\n");

  return {
    subject,
    htmlContent,
    textContent,
    category: "AUTH",
    templateKey: "auth_welcome",
    priority: "P1_HIGH",
  };
}

export function buildPasswordResetTemplate(
  input: PasswordResetTemplateInput,
): RenderedEmailTemplate {
  const rawName = input.recipientName.trim() || "there";
  const safeName = escapeHtml(rawName);
  const expiresLabel = `${input.expiresMinutes} minute${input.expiresMinutes === 1 ? "" : "s"}`;
  const footerNote =
    "You received this email because a password reset was requested for your Riff account.";

  const warningBox = renderCalloutBox({
    title: "Did not request this?",
    tone: "danger",
    bodyHtml: `<p style="margin:0;color:#1E293B;font-size:14px;line-height:1.55;">If you did not request a password reset, ignore this email and do not share this link with anyone. Your current password remains unchanged.</p>`,
  });

  const bodyHtml = [
    `<p style="margin:0 0 14px 0;color:#334155;font-size:15px;line-height:1.6;">Hi ${safeName},</p>`,
    `<p style="margin:0 0 14px 0;color:#334155;font-size:15px;line-height:1.6;">We received a request to reset the password for your Riff account. Use the button below to choose a new password.</p>`,
    `<p style="margin:0 0 8px 0;color:#475569;font-size:14px;line-height:1.6;">This password reset link expires in <strong>${escapeHtml(expiresLabel)}</strong>.</p>`,
    warningBox,
  ].join("\n");

  const htmlContent = renderBaseEmailLayout({
    preheader: `Reset your Riff password. Link expires in ${expiresLabel}.`,
    heading: "Reset your password",
    badgeText: "Password Reset",
    badgeTone: "warning",
    bodyHtml,
    ctaLabel: "Reset Password",
    ctaUrl: input.resetUrl,
    footerNote,
  });

  const safeResetUrl = sanitizeUrl(input.resetUrl);
  const textContent = [
    `Hi ${rawName},`,
    "",
    "We received a request to reset the password for your Riff account.",
    ...(safeResetUrl ? [`Reset Password: ${safeResetUrl}`] : []),
    `This link expires in ${expiresLabel}.`,
    "",
    "If you did not request a password reset, ignore this email and do not share this link with anyone. Your current password remains unchanged.",
    "",
    buildTextFooter(footerNote),
  ].join("\n");

  return {
    subject: "Reset your Riff password",
    htmlContent,
    textContent,
    category: "AUTH",
    templateKey: "auth_password_reset",
    priority: "P0_CRITICAL",
  };
}

export function buildSecurityAlertTemplate(
  input: SecurityAlertTemplateInput,
): RenderedEmailTemplate {
  const rawName = input.recipientName.trim() || "there";
  const rawEventTitle = sanitizeHeaderText(input.eventTitle) || "Account security update";
  const formattedOccurredAt = formatOccurredAt(input.occurredAt);
  const resolvedSupportEmail = getSupportEmail(input.supportEmail);
  const safeName = escapeHtml(rawName);
  const safeEventTitle = escapeHtml(rawEventTitle);
  const safeOccurredAt = escapeHtml(formattedOccurredAt);
  const safeSupportEmail = escapeHtml(resolvedSupportEmail);
  const footerNote =
    "You received this mandatory security notice because a sensitive change occurred on your Riff account.";

  const alertBox = renderCalloutBox({
    title: rawEventTitle,
    tone: "danger",
    bodyHtml: [
      `<p style="margin:0 0 6px 0;color:#1E293B;font-size:14px;line-height:1.55;"><strong>Time:</strong> ${safeOccurredAt}</p>`,
      `<p style="margin:0;color:#1E293B;font-size:14px;line-height:1.55;">If you did not authorize this activity, reset your password immediately and contact <a href="mailto:${safeSupportEmail}" style="color:#DC2626;font-weight:600;text-decoration:underline;">${safeSupportEmail}</a>.</p>`,
    ].join("\n"),
  });

  const bodyHtml = [
    `<p style="margin:0 0 14px 0;color:#334155;font-size:15px;line-height:1.6;">Hi ${safeName},</p>`,
    `<p style="margin:0 0 14px 0;color:#334155;font-size:15px;line-height:1.6;">We are notifying you of an important security event on your Riff account: <strong>${safeEventTitle}</strong>.</p>`,
    alertBox,
    `<p style="margin:0;color:#475569;font-size:14px;line-height:1.6;">If this was you, no further action is needed.</p>`,
  ].join("\n");

  const htmlContent = renderBaseEmailLayout({
    preheader: `Security alert: ${rawEventTitle}`,
    heading: "Account security alert",
    badgeText: "Security Alert",
    badgeTone: "danger",
    bodyHtml,
    footerNote,
    supportEmail: resolvedSupportEmail,
  });

  const textContent = [
    `Hi ${rawName},`,
    "",
    `Security alert on your Riff account: ${rawEventTitle}`,
    `Time: ${formattedOccurredAt}`,
    "",
    `If you did not authorize this activity, reset your password immediately and contact ${resolvedSupportEmail}.`,
    "If this was you, no further action is needed.",
    "",
    buildTextFooter(footerNote, resolvedSupportEmail),
  ].join("\n");

  return {
    subject: `Security alert: ${rawEventTitle}`,
    htmlContent,
    textContent,
    category: "SECURITY",
    templateKey: "security_alert",
    priority: "P0_CRITICAL",
  };
}
