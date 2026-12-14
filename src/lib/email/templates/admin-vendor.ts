import type { EmailCategory } from "../types";
import {
  EMAIL_BRAND_TOKENS,
  EMAIL_FONT_STACK,
  buildTextFooter,
  escapeHtml,
  extractGreetingName,
  formatParagraphs,
  renderBaseEmailLayout,
  renderCalloutBox,
  renderGreeting,
  safeUrl,
  sanitizeHeaderText,
  type CalloutTone,
  type EmailBadgeTone,
  type RenderedEmailTemplate,
} from "./layout";

export type VendorStatusUpdateType =
  | "APPROVED"
  | "FLAGGED"
  | "SUSPENDED"
  | "REINSTATED";

export interface VendorStatusTemplateInput {
  vendorName: string;
  storeName: string;
  status: VendorStatusUpdateType;
  reason?: string;
  actionUrl: string;
}

export interface AdminDirectNoticeTemplateInput {
  vendorName: string;
  storeName?: string;
  subject: string;
  messageBody: string;
  ctaLabel?: string;
  ctaUrl?: string;
}

interface StatusCopyConfig {
  category: EmailCategory;
  badgeText: string;
  badgeTone: EmailBadgeTone;
  statusLabel: string;
  subjectPrefix: string;
  heading: string;
  summary: (safeStore: string) => string;
  summaryText: (rawStore: string) => string;
  ctaLabel: string;
  calloutTitle?: string;
  calloutTone?: CalloutTone;
}

const STATUS_CONFIG: Record<VendorStatusUpdateType, StatusCopyConfig> = {
  APPROVED: {
    category: "ADMIN_VENDOR",
    badgeText: "Store Approved",
    badgeTone: "success",
    statusLabel: "Approved",
    subjectPrefix: "Store approved",
    heading: "Your store is approved",
    summary: (safeStore) =>
      `<strong style="color:${EMAIL_BRAND_TOKENS.inkPrimary};font-weight:600;">${safeStore}</strong> has been approved on Riff. Your storefront and vendor tools are active.`,
    summaryText: (rawStore) =>
      `"${rawStore}" has been approved on Riff. Your storefront and vendor tools are active.`,
    ctaLabel: "Open store dashboard",
  },
  FLAGGED: {
    category: "MODERATION",
    badgeText: "Compliance Review",
    badgeTone: "warning",
    statusLabel: "Flagged for review",
    subjectPrefix: "Action required",
    heading: "Your store is flagged for review",
    summary: (safeStore) =>
      `<strong style="color:${EMAIL_BRAND_TOKENS.inkPrimary};font-weight:600;">${safeStore}</strong> has been flagged for compliance review. Review the details below and take action to avoid service interruption.`,
    summaryText: (rawStore) =>
      `"${rawStore}" has been flagged for compliance review. Review the details below and take action to avoid service interruption.`,
    ctaLabel: "Review store status",
    calloutTitle: "Review details",
    calloutTone: "warning",
  },
  SUSPENDED: {
    category: "MODERATION",
    badgeText: "Store Suspended",
    badgeTone: "danger",
    statusLabel: "Suspended",
    subjectPrefix: "Store suspended",
    heading: "Your store has been suspended",
    summary: (safeStore) =>
      `<strong style="color:${EMAIL_BRAND_TOKENS.inkPrimary};font-weight:600;">${safeStore}</strong> has been suspended due to a policy or compliance issue. Public storefront access is paused until resolved.`,
    summaryText: (rawStore) =>
      `"${rawStore}" has been suspended due to a policy or compliance issue. Public storefront access is paused until resolved.`,
    ctaLabel: "View store & appeal",
    calloutTitle: "Suspension details",
    calloutTone: "danger",
  },
  REINSTATED: {
    category: "ADMIN_VENDOR",
    badgeText: "Store Reinstated",
    badgeTone: "success",
    statusLabel: "Reinstated",
    subjectPrefix: "Store reinstated",
    heading: "Your store has been reinstated",
    summary: (safeStore) =>
      `<strong style="color:${EMAIL_BRAND_TOKENS.inkPrimary};font-weight:600;">${safeStore}</strong> has been reinstated on Riff. Public storefront access and store operations are restored.`,
    summaryText: (rawStore) =>
      `"${rawStore}" has been reinstated on Riff. Public storefront access and store operations are restored.`,
    ctaLabel: "Open store dashboard",
  },
};

export function buildVendorStatusTemplate(
  input: VendorStatusTemplateInput,
): RenderedEmailTemplate {
  const rawStoreName = input.storeName.trim() || "your store";
  const safeStoreName = escapeHtml(rawStoreName);
  const trimmedReason = input.reason?.trim() || "";
  const firstName = extractGreetingName(input.vendorName);
  const config = STATUS_CONFIG[input.status];
  const isDangerStatus =
    input.status === "FLAGGED" || input.status === "SUSPENDED";
  const footerNote =
    "You received this administrative notice because you manage a store on Riff.";

  const detailRows = [
    { label: "Store", value: rawStoreName },
    { label: "Status", value: config.statusLabel },
  ];

  let calloutHtml = "";
  if (isDangerStatus) {
    const reasonContent = trimmedReason
      ? formatParagraphs(trimmedReason)
      : `<p style="margin:0;font-family:${EMAIL_FONT_STACK};color:${EMAIL_BRAND_TOKENS.inkSecondary};font-size:14px;line-height:1.55;">Sign in to your vendor dashboard or contact support for details on this review.</p>`;

    calloutHtml = renderCalloutBox({
      title: config.calloutTitle ?? "Notice",
      tone: config.calloutTone ?? "danger",
      bodyHtml: reasonContent,
    });
  } else if (trimmedReason) {
    calloutHtml = renderCalloutBox({
      title: "Reviewer note",
      tone: "neutral",
      bodyHtml: formatParagraphs(trimmedReason),
    });
  }

  const bodyHtml = [
    renderGreeting(input.vendorName),
    `<p style="margin:0;font-family:${EMAIL_FONT_STACK};color:${EMAIL_BRAND_TOKENS.inkSecondary};font-size:15px;line-height:1.6;">${config.summary(safeStoreName)}</p>`,
  ]
    .filter(Boolean)
    .join("\n");

  const subject = `${config.subjectPrefix}: ${sanitizeHeaderText(rawStoreName)}`;

  const htmlContent = renderBaseEmailLayout({
    preheader: `${config.heading} — ${rawStoreName}`,
    heading: config.heading,
    badgeText: config.badgeText,
    badgeTone: config.badgeTone,
    bodyHtml,
    detailRows,
    afterDetailsHtml: calloutHtml || undefined,
    ctaLabel: config.ctaLabel,
    ctaUrl: input.actionUrl,
    showFallbackUrl: false,
    footerNote,
  });

  const validActionUrl = safeUrl(input.actionUrl);
  const textLines = [
    config.heading,
    "",
    ...(firstName ? [`Hi ${firstName},`, ""] : []),
    config.summaryText(rawStoreName),
    "",
    `Store: ${rawStoreName}`,
    `Status: ${config.statusLabel}`,
  ];
  if (trimmedReason) {
    textLines.push("", `Note:\n${trimmedReason}`);
  }
  if (validActionUrl) {
    textLines.push("", `${config.ctaLabel}:`, validActionUrl);
  }
  textLines.push("", buildTextFooter(footerNote));

  return {
    subject,
    htmlContent,
    textContent: textLines.join("\n"),
    category: config.category,
    templateKey: "vendor_status_update",
    priority: "P1_HIGH",
  };
}

export function buildAdminDirectNoticeTemplate(
  input: AdminDirectNoticeTemplateInput,
): RenderedEmailTemplate {
  const rawStoreName = input.storeName?.trim() || "";
  const cleanSubject =
    sanitizeHeaderText(input.subject) || "Official notice from Riff";
  const trimmedBody = input.messageBody.trim();
  const hasLeadingGreeting = /^(hi|hello|hey|dear|greetings)\b/i.test(
    trimmedBody,
  );
  const firstName = extractGreetingName(input.vendorName);
  const greetingHtml = hasLeadingGreeting
    ? ""
    : renderGreeting(input.vendorName);

  const formattedBody =
    formatParagraphs(trimmedBody) ||
    `<p style="margin:0;font-family:${EMAIL_FONT_STACK};color:${EMAIL_BRAND_TOKENS.inkSecondary};font-size:15px;line-height:1.6;">Check your Riff vendor dashboard for an update regarding your account.</p>`;

  const bodyHtml = [greetingHtml, formattedBody].filter(Boolean).join("\n");

  const validCtaUrl = input.ctaUrl ? safeUrl(input.ctaUrl) : "";
  const trimmedCtaLabel = input.ctaLabel?.trim() || "";
  const hasCta = Boolean(trimmedCtaLabel && validCtaUrl);
  const footerNote =
    "You received this official notice from the Riff team regarding your vendor account.";

  const htmlContent = renderBaseEmailLayout({
    preheader: cleanSubject,
    heading: cleanSubject,
    badgeText: "Official Notice",
    badgeTone: "info",
    bodyHtml,
    detailRows: rawStoreName
      ? [{ label: "Store", value: rawStoreName }]
      : undefined,
    ctaLabel: hasCta ? trimmedCtaLabel : undefined,
    ctaUrl: hasCta ? validCtaUrl : undefined,
    showFallbackUrl: false,
    footerNote,
  });

  const textLines = [cleanSubject];
  if (!hasLeadingGreeting && firstName) {
    textLines.push("", `Hi ${firstName},`);
  }
  if (trimmedBody) {
    textLines.push("", trimmedBody);
  }
  if (rawStoreName) {
    textLines.push("", `Store: ${rawStoreName}`);
  }
  if (hasCta) {
    textLines.push("", `${trimmedCtaLabel}:`, validCtaUrl);
  }
  textLines.push("", buildTextFooter(footerNote));

  return {
    subject: cleanSubject,
    htmlContent,
    textContent: textLines.join("\n"),
    category: "ADMIN_VENDOR",
    templateKey: "admin_direct_notice",
    priority: "P2_NORMAL",
  };
}
