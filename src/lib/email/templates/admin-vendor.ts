import type { EmailCategory } from "../types";
import {
  buildTextFooter,
  escapeHtml,
  formatParagraphs,
  renderBaseEmailLayout,
  renderCalloutBox,
  sanitizeHeaderText,
  sanitizeUrl,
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
  subjectPrefix: string;
  heading: string;
  summary: (safeStore: string) => string;
  summaryText: (rawStore: string) => string;
  ctaLabel: string;
  calloutTitle?: string;
}

const STATUS_CONFIG: Record<VendorStatusUpdateType, StatusCopyConfig> = {
  APPROVED: {
    category: "ADMIN_VENDOR",
    badgeText: "Store Verified",
    badgeTone: "success",
    subjectPrefix: "Store approved",
    heading: "Your store has been approved",
    summary: (safeStore) =>
      `Great news! Your store <strong>${safeStore}</strong> has been reviewed and approved on Riff. Your storefront and vendor tools are ready for customers.`,
    summaryText: (rawStore) =>
      `Great news! Your store "${rawStore}" has been reviewed and approved on Riff. Your storefront and vendor tools are ready for customers.`,
    ctaLabel: "Open Store Dashboard",
  },
  FLAGGED: {
    category: "MODERATION",
    badgeText: "Compliance Review",
    badgeTone: "danger",
    subjectPrefix: "Action required for",
    heading: "Your store has been flagged for review",
    summary: (safeStore) =>
      `Our trust and safety team has flagged <strong>${safeStore}</strong> for review. Please review the details below and take corrective action to avoid service interruption.`,
    summaryText: (rawStore) =>
      `Our trust and safety team has flagged "${rawStore}" for review. Please review the details below and take corrective action to avoid service interruption.`,
    ctaLabel: "Review Store Status",
    calloutTitle: "Flagged for review",
  },
  SUSPENDED: {
    category: "MODERATION",
    badgeText: "Store Suspended",
    badgeTone: "danger",
    subjectPrefix: "Store suspended",
    heading: "Your store has been suspended",
    summary: (safeStore) =>
      `Your store <strong>${safeStore}</strong> has been suspended due to a policy or compliance issue. Public storefront access is paused until this matter is resolved.`,
    summaryText: (rawStore) =>
      `Your store "${rawStore}" has been suspended due to a policy or compliance issue. Public storefront access is paused until this matter is resolved.`,
    ctaLabel: "View Store & Appeal",
    calloutTitle: "Suspension notice",
  },
  REINSTATED: {
    category: "ADMIN_VENDOR",
    badgeText: "Store Reinstated",
    badgeTone: "success",
    subjectPrefix: "Store reinstated",
    heading: "Your store has been reinstated",
    summary: (safeStore) =>
      `Your store <strong>${safeStore}</strong> has been reinstated on Riff. Public access and normal store operations have been restored.`,
    summaryText: (rawStore) =>
      `Your store "${rawStore}" has been reinstated on Riff. Public access and normal store operations have been restored.`,
    ctaLabel: "Go to Store Dashboard",
  },
};

export function buildVendorStatusTemplate(
  input: VendorStatusTemplateInput,
): RenderedEmailTemplate {
  const rawVendorName = input.vendorName.trim() || "Vendor";
  const rawStoreName = input.storeName.trim() || "your store";
  const safeVendorName = escapeHtml(rawVendorName);
  const safeStoreName = escapeHtml(rawStoreName);
  const trimmedReason = input.reason?.trim();
  const config = STATUS_CONFIG[input.status];
  const isDangerStatus = input.status === "FLAGGED" || input.status === "SUSPENDED";
  const footerNote =
    "You received this administrative notice because you manage a store on Riff.";

  let reasonBlockHtml = "";
  if (isDangerStatus) {
    const reasonContent = trimmedReason
      ? formatParagraphs(trimmedReason)
      : `<p style="margin:0;color:#1E293B;font-size:14px;line-height:1.55;">Please sign in to your vendor dashboard or reply to support for full details on this moderation decision.</p>`;

    reasonBlockHtml = renderCalloutBox({
      title: config.calloutTitle ?? "Notice",
      tone: "danger",
      bodyHtml: reasonContent,
    });
  } else if (trimmedReason) {
    reasonBlockHtml = renderCalloutBox({
      title: "Reviewer note",
      tone: "neutral",
      bodyHtml: formatParagraphs(trimmedReason),
    });
  }

  const bodyHtml = [
    `<p style="margin:0 0 14px 0;color:#334155;font-size:15px;line-height:1.6;">Hi ${safeVendorName},</p>`,
    `<p style="margin:0 0 14px 0;color:#334155;font-size:15px;line-height:1.6;">${config.summary(safeStoreName)}</p>`,
    reasonBlockHtml,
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
    ctaLabel: config.ctaLabel,
    ctaUrl: input.actionUrl,
    footerNote,
  });

  const textLines = [
    `Hi ${rawVendorName},`,
    "",
    config.summaryText(rawStoreName),
  ];
  if (trimmedReason) {
    textLines.push("", `Reason / Note:\n${trimmedReason}`);
  }
  const safeActionUrl = sanitizeUrl(input.actionUrl);
  if (safeActionUrl) {
    textLines.push("", `${config.ctaLabel}: ${safeActionUrl}`);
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
  const rawVendorName = input.vendorName.trim() || "Vendor";
  const rawStoreName = input.storeName?.trim();
  const cleanSubject = sanitizeHeaderText(input.subject) || "Official notice from Riff";
  const safeVendorName = escapeHtml(rawVendorName);
  const safeStoreName = rawStoreName ? escapeHtml(rawStoreName) : null;
  const formattedBody =
    formatParagraphs(input.messageBody) ||
    `<p style="margin:0 0 14px 0;color:#334155;font-size:15px;line-height:1.6;">Please check your Riff vendor dashboard for an important update.</p>`;
  const safeCtaUrl = input.ctaUrl ? sanitizeUrl(input.ctaUrl) : null;
  const hasCta = Boolean(input.ctaLabel?.trim() && safeCtaUrl);
  const footerNote =
    "You received this official notice from the Riff administration team regarding your vendor account.";

  const storeContextHtml = safeStoreName
    ? `<p style="margin:0 0 14px 0;color:#475569;font-size:13px;line-height:1.5;">Store: <strong style="color:#0F172A;">${safeStoreName}</strong></p>`
    : "";

  const bodyHtml = [
    `<p style="margin:0 0 14px 0;color:#334155;font-size:15px;line-height:1.6;">Hi ${safeVendorName},</p>`,
    storeContextHtml,
    formattedBody,
  ]
    .filter(Boolean)
    .join("\n");

  const htmlContent = renderBaseEmailLayout({
    preheader: cleanSubject,
    heading: cleanSubject,
    badgeText: "Official Notice",
    badgeTone: "info",
    bodyHtml,
    ctaLabel: hasCta ? input.ctaLabel?.trim() : undefined,
    ctaUrl: hasCta ? input.ctaUrl?.trim() : undefined,
    footerNote,
  });

  const textLines = [`Hi ${rawVendorName},`];
  if (rawStoreName) {
    textLines.push(`Store: ${rawStoreName}`);
  }
  textLines.push("", input.messageBody.trim());
  if (hasCta && input.ctaLabel && safeCtaUrl) {
    textLines.push("", `${input.ctaLabel.trim()}: ${safeCtaUrl}`);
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
