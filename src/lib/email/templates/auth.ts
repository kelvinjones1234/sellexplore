import {
  EMAIL_BRAND_TOKENS,
  EMAIL_FONT_STACK,
  buildTextFooter,
  escapeHtml,
  extractGreetingName,
  getSupportEmail,
  renderBaseEmailLayout,
  renderCalloutBox,
  renderGreeting,
  renderStepsList,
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
  const firstName = extractGreetingName(input.recipientName);
  const footerNote = "You received this email because you signed up for Riff.";

  const bodyHtml = [
    renderGreeting(input.recipientName),
    `<p style="margin:0;font-family:${EMAIL_FONT_STACK};color:${EMAIL_BRAND_TOKENS.inkSecondary};font-size:15px;line-height:1.6;">Confirm your email address to activate your Riff account and start setting up your store.</p>`,
  ]
    .filter(Boolean)
    .join("\n");

  const securityNoteHtml = renderCalloutBox({
    title: `Link expires in ${expiresLabel}`,
    tone: "neutral",
    bodyHtml: `<p style="margin:0;font-family:${EMAIL_FONT_STACK};color:${EMAIL_BRAND_TOKENS.inkSecondary};font-size:13px;line-height:1.55;">If you didn&rsquo;t create a Riff account, you can safely ignore this email.</p>`,
  });

  const htmlContent = renderBaseEmailLayout({
    preheader: `Verify your email within ${expiresLabel} to activate your Riff account.`,
    heading: "Verify your email address",
    badgeText: "Verify Email",
    badgeTone: "info",
    bodyHtml,
    afterDetailsHtml: securityNoteHtml,
    ctaLabel: "Verify email address",
    ctaUrl: input.verifyUrl,
    showFallbackUrl: true,
    footerNote,
  });

  const validVerifyUrl = safeUrl(input.verifyUrl);
  const textContent = [
    "Verify your email address",
    "",
    ...(firstName ? [`Hi ${firstName},`, ""] : []),
    "Confirm your email address to activate your Riff account and start setting up your store.",
    `This link expires in ${expiresLabel}. If you didn't create a Riff account, you can safely ignore this email.`,
    ...(validVerifyUrl ? ["", "Verify email address:", validVerifyUrl] : []),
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
  const rawStore = input.storeName?.trim() || "";
  const safeStore = rawStore ? escapeHtml(rawStore) : "";
  const firstName = extractGreetingName(input.recipientName);
  const subject = rawStore
    ? `Welcome to Riff — ${sanitizeHeaderText(rawStore)} is ready`
    : "Welcome to Riff — your vendor account is ready";
  const heading = rawStore
    ? `${rawStore} is ready to sell`
    : "Your Riff account is ready";
  const footerNote =
    "You received this email because you created a vendor account on Riff.";

  const leadCopy = rawStore
    ? `<p style="margin:0;font-family:${EMAIL_FONT_STACK};color:${EMAIL_BRAND_TOKENS.inkSecondary};font-size:15px;line-height:1.6;"><strong style="color:${EMAIL_BRAND_TOKENS.inkPrimary};font-weight:600;">${safeStore}</strong> is live on Riff. Finish these quick steps from your dashboard to start taking orders.</p>`
    : `<p style="margin:0;font-family:${EMAIL_FONT_STACK};color:${EMAIL_BRAND_TOKENS.inkSecondary};font-size:15px;line-height:1.6;">Your vendor account is active. Finish these quick steps from your dashboard to launch your storefront.</p>`;

  const bodyHtml = [renderGreeting(input.recipientName), leadCopy]
    .filter(Boolean)
    .join("\n");

  const checklistHtml = renderStepsList("Next steps", [
    {
      title: "Add your first products",
      description: "Upload clean photos, prices, and stock details to populate your store.",
    },
    {
      title: "Connect payout details",
      description: "Set up your settlement bank account so earnings reach you automatically.",
    },
    {
      title: "Share your storefront link",
      description: "Drop your store link in your bio, WhatsApp status, and customer chats.",
    },
  ]);

  const htmlContent = renderBaseEmailLayout({
    preheader: rawStore
      ? `${rawStore} is live on Riff. Open your dashboard to add products and start selling.`
      : "Your Riff vendor account is active. Open your dashboard to finish setup.",
    heading,
    badgeText: "Account Ready",
    badgeTone: "success",
    bodyHtml,
    detailRows: rawStore ? [{ label: "Store", value: rawStore }] : undefined,
    afterDetailsHtml: checklistHtml,
    ctaLabel: "Open dashboard",
    ctaUrl: input.dashboardUrl,
    showFallbackUrl: false,
    footerNote,
  });

  const validDashboardUrl = safeUrl(input.dashboardUrl);
  const textContent = [
    heading,
    "",
    ...(firstName ? [`Hi ${firstName},`, ""] : []),
    rawStore
      ? `${rawStore} is live on Riff. Finish these quick steps from your dashboard to start taking orders:`
      : "Your vendor account is active. Finish these quick steps from your dashboard to launch your storefront:",
    "",
    "1. Add your first products — upload clean photos, prices, and stock details.",
    "2. Connect payout details — set up your settlement bank account.",
    "3. Share your storefront link — drop your link in your bio and customer chats.",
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
  const firstName = extractGreetingName(input.recipientName);
  const footerNote =
    "You received this email because a password reset was requested for your Riff account.";

  const bodyHtml = [
    renderGreeting(input.recipientName),
    `<p style="margin:0;font-family:${EMAIL_FONT_STACK};color:${EMAIL_BRAND_TOKENS.inkSecondary};font-size:15px;line-height:1.6;">We received a request to reset your Riff account password. Use the button below to choose a new one.</p>`,
  ]
    .filter(Boolean)
    .join("\n");

  const securityBox = renderCalloutBox({
    title: `Expires in ${expiresLabel}`,
    tone: "warning",
    bodyHtml: `<p style="margin:0;font-family:${EMAIL_FONT_STACK};color:${EMAIL_BRAND_TOKENS.inkSecondary};font-size:13px;line-height:1.55;">If you didn&rsquo;t request a password reset, you can safely ignore this email&mdash;your current password won&rsquo;t change.</p>`,
  });

  const htmlContent = renderBaseEmailLayout({
    preheader: `Use this link within ${expiresLabel} to reset your Riff password.`,
    heading: "Reset your password",
    badgeText: "Password Reset",
    badgeTone: "warning",
    bodyHtml,
    afterDetailsHtml: securityBox,
    ctaLabel: "Reset password",
    ctaUrl: input.resetUrl,
    showFallbackUrl: true,
    footerNote,
  });

  const validResetUrl = safeUrl(input.resetUrl);
  const textContent = [
    "Reset your password",
    "",
    ...(firstName ? [`Hi ${firstName},`, ""] : []),
    "We received a request to reset your Riff account password.",
    `This link expires in ${expiresLabel}. If you didn't request this, ignore this email—your current password won't change.`,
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
  const firstName = extractGreetingName(input.recipientName);
  const footerNote = "This is a mandatory security notice for your Riff account.";

  const alertBox = renderCalloutBox({
    title: "Didn't recognize this activity?",
    tone: "danger",
    bodyHtml: `<p style="margin:0;font-family:${EMAIL_FONT_STACK};color:${EMAIL_BRAND_TOKENS.inkSecondary};font-size:14px;line-height:1.55;">Reset your password immediately and contact <a href="mailto:${safeSupportEmail}" style="color:${EMAIL_BRAND_TOKENS.dangerText};font-weight:600;text-decoration:underline;word-break:break-all;">${safeSupportEmail}</a> so we can help secure your account.</p>`,
  });

  const bodyHtml = [
    renderGreeting(input.recipientName),
    `<p style="margin:0;font-family:${EMAIL_FONT_STACK};color:${EMAIL_BRAND_TOKENS.inkSecondary};font-size:15px;line-height:1.6;">A security change occurred on your Riff account. If this was you, no further action is needed.</p>`,
  ]
    .filter(Boolean)
    .join("\n");

  const htmlContent = renderBaseEmailLayout({
    preheader: `Security alert: ${rawEventTitle} (${formattedOccurredAt})`,
    heading: "Account security alert",
    badgeText: "Security Alert",
    badgeTone: "danger",
    bodyHtml,
    detailRows: [
      { label: "Event", value: rawEventTitle },
      { label: "Time", value: formattedOccurredAt },
    ],
    afterDetailsHtml: alertBox,
    footerNote,
    supportEmail: resolvedSupportEmail,
  });

  const textContent = [
    "Account security alert",
    "",
    ...(firstName ? [`Hi ${firstName},`, ""] : []),
    "A security change occurred on your Riff account. If this was you, no further action is needed.",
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
