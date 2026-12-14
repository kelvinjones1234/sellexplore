import {
  EMAIL_BRAND_TOKENS,
  buildTextFooter,
  escapeHtml,
  getSupportEmail,
  renderBaseEmailLayout,
  renderCalloutBox,
  renderDetailRows,
  safeUrl,
  sanitizeHeaderText,
  type RenderedEmailTemplate,
} from "./layout";

export interface VerifyEmailTemplateInput {
  recipientName: string;
  verifyUrl: string;
  expiresMinutes?: number;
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

function formatExpiryLabel(expiresMinutes: number): string {
  if (expiresMinutes >= 60 && expiresMinutes % 60 === 0) {
    const hours = expiresMinutes / 60;
    return `${hours} hour${hours === 1 ? "" : "s"}`;
  }
  return `${expiresMinutes} minute${expiresMinutes === 1 ? "" : "s"}`;
}

export function buildVerifyEmailTemplate(
  input: VerifyEmailTemplateInput,
): RenderedEmailTemplate {
  const expiresMinutes =
    typeof input.expiresMinutes === "number" && input.expiresMinutes > 0
      ? Math.floor(input.expiresMinutes)
      : 24 * 60;
  const expiresLabel = formatExpiryLabel(expiresMinutes);
  const footerNote = "You received this email because you signed up for Riff.";

  const bodyHtml = [
    `<p style="margin:0 0 12px 0;color:${EMAIL_BRAND_TOKENS.inkSecondary};font-size:15px;line-height:1.55;">Verify your email address to activate your Riff account and start setting up your store.</p>`,
    `<p style="margin:0;color:${EMAIL_BRAND_TOKENS.inkMuted};font-size:13px;line-height:1.55;">This link expires in <strong style="color:${EMAIL_BRAND_TOKENS.inkPrimary};">${escapeHtml(expiresLabel)}</strong>. If you didn&rsquo;t create a Riff account, you can ignore this email.</p>`,
  ].join("\n");

  const htmlContent = renderBaseEmailLayout({
    preheader: `Verify your email within ${expiresLabel} to activate your Riff account.`,
    heading: "Email Verification",
    bodyHtml,
    ctaLabel: "Verify email",
    ctaUrl: input.verifyUrl,
    showFallbackUrl: true,
    footerNote,
  });

  const validVerifyUrl = safeUrl(input.verifyUrl);
  const textContent = [
    "Verify your email address",
    "",
    "Verify your email address to activate your Riff account and start setting up your store.",
    `This link expires in ${expiresLabel}. If you didn't create a Riff account, you can ignore this email.`,
    ...(validVerifyUrl ? ["", "Verify email:", validVerifyUrl] : []),
    "",
    buildTextFooter(footerNote),
  ].join("\n");

  return {
    subject: "Riff Email verification",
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
  const rawStore = input.storeName?.trim() || "";
  const safeStore = rawStore ? escapeHtml(rawStore) : "";
  const subject = rawStore
    ? `Your Riff store is ready: ${sanitizeHeaderText(rawStore)}`
    : "Your Riff vendor account is ready";
  const heading = rawStore ? `${rawStore} is ready` : "Your Riff account is ready";
  const footerNote =
    "You received this email because you created a vendor account on Riff.";

  const bodyHtml = rawStore
    ? `<p style="margin:0;color:${EMAIL_BRAND_TOKENS.inkSecondary};font-size:15px;line-height:1.55;"><strong>${safeStore}</strong> is set up on Riff. Add your products and configure payout details from your dashboard.</p>`
    : `<p style="margin:0;color:${EMAIL_BRAND_TOKENS.inkSecondary};font-size:15px;line-height:1.55;">Your vendor account is active. Complete your store profile, add products, and configure payout details from your dashboard.</p>`;

  const htmlContent = renderBaseEmailLayout({
    preheader: rawStore
      ? `${rawStore} is set up on Riff. Open your dashboard to finish setup.`
      : "Your Riff vendor account is active. Open your dashboard to finish setup.",
    heading,
    badgeText: "Account Ready",
    badgeTone: "success",
    bodyHtml,
    detailRows: rawStore ? [{ label: "Store", value: rawStore }] : undefined,
    ctaLabel: "Open dashboard",
    ctaUrl: input.dashboardUrl,
    showFallbackUrl: false,
    footerNote,
  });

  const validDashboardUrl = safeUrl(input.dashboardUrl);
  const textContent = [
    heading,
    "",
    rawStore
      ? `${rawStore} is set up on Riff. Add your products and configure payout details from your dashboard.`
      : "Your vendor account is active. Complete your store profile, add products, and configure payout details from your dashboard.",
    ...(rawStore ? ["", `Store: ${rawStore}`] : []),
    ...(validDashboardUrl ? ["", "Open dashboard:", validDashboardUrl] : []),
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
  const safeMinutes = Math.max(1, Math.floor(input.expiresMinutes));
  const expiresLabel = formatExpiryLabel(safeMinutes);
  const footerNote =
    "You received this email because a password reset was requested for your Riff account.";

  const bodyHtml = [
    `<p style="margin:0 0 12px 0;color:${EMAIL_BRAND_TOKENS.inkSecondary};font-size:15px;line-height:1.55;">We received a request to reset your Riff account password. Use the button below to set a new one.</p>`,
    `<p style="margin:0;color:${EMAIL_BRAND_TOKENS.inkMuted};font-size:13px;line-height:1.55;">This link expires in <strong style="color:${EMAIL_BRAND_TOKENS.inkPrimary};">${escapeHtml(expiresLabel)}</strong>. If you didn&rsquo;t request this, ignore this email&mdash;your password won&rsquo;t change.</p>`,
  ].join("\n");

  const htmlContent = renderBaseEmailLayout({
    preheader: `Use this link within ${expiresLabel} to reset your Riff password.`,
    heading: "Reset your password",
    badgeText: "Password Reset",
    badgeTone: "warning",
    bodyHtml,
    ctaLabel: "Reset password",
    ctaUrl: input.resetUrl,
    showFallbackUrl: true,
    footerNote,
  });

  const validResetUrl = safeUrl(input.resetUrl);
  const textContent = [
    "Reset your password",
    "",
    "We received a request to reset your Riff account password.",
    `This link expires in ${expiresLabel}. If you didn't request this, ignore this email—your password won't change.`,
    ...(validResetUrl ? ["", "Reset password:", validResetUrl] : []),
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
  const rawEventTitle =
    sanitizeHeaderText(input.eventTitle) || "Account security update";
  const formattedOccurredAt = formatOccurredAt(input.occurredAt);
  const resolvedSupportEmail = getSupportEmail(input.supportEmail);
  const safeSupportEmail = escapeHtml(resolvedSupportEmail);
  const footerNote = "This is a mandatory security notice for your Riff account.";

  const detailsHtml = renderDetailRows([
    { label: "Event", value: rawEventTitle },
    { label: "Time", value: formattedOccurredAt },
  ]);

  const alertBox = renderCalloutBox({
    title: "Didn't recognize this activity?",
    tone: "danger",
    bodyHtml: `<p style="margin:0;color:${EMAIL_BRAND_TOKENS.inkSecondary};font-size:14px;line-height:1.5;">Reset your password immediately and contact <a href="mailto:${safeSupportEmail}" style="color:#C83232;font-weight:600;text-decoration:underline;word-break:break-all;">${safeSupportEmail}</a>.</p>`,
  });

  const bodyHtml = [
    `<p style="margin:0;color:${EMAIL_BRAND_TOKENS.inkSecondary};font-size:15px;line-height:1.55;">A sensitive security change occurred on your Riff account. If this was you, no action is needed.</p>`,
    detailsHtml,
    alertBox,
  ].join("\n");

  const htmlContent = renderBaseEmailLayout({
    preheader: `Security alert: ${rawEventTitle} (${formattedOccurredAt})`,
    heading: "Account security alert",
    badgeText: "Security Alert",
    badgeTone: "danger",
    bodyHtml,
    footerNote,
    supportEmail: resolvedSupportEmail,
  });

  const textContent = [
    "Account security alert",
    "",
    "A sensitive security change occurred on your Riff account. If this was you, no action is needed.",
    "",
    `Event: ${rawEventTitle}`,
    `Time: ${formattedOccurredAt}`,
    "",
    `Didn't recognize this activity? Reset your password immediately and contact ${resolvedSupportEmail}.`,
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
