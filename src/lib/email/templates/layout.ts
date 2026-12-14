import type { EmailCategory, EmailPriority } from "../types";

export interface RenderedEmailTemplate {
  subject: string;
  htmlContent: string;
  textContent: string;
  category: EmailCategory;
  templateKey: string;
  priority: EmailPriority;
}

export type EmailBadgeTone = "neutral" | "info" | "success" | "warning" | "danger";

export type CalloutTone = "danger" | "warning" | "neutral";

export interface BaseEmailLayoutInput {
  preheader: string;
  heading: string;
  badgeText?: string;
  badgeTone?: EmailBadgeTone;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
  footerNote?: string;
  supportEmail?: string;
}

export interface CalloutBoxInput {
  title: string;
  bodyHtml: string;
  tone?: CalloutTone;
}

const BADGE_STYLES: Record<EmailBadgeTone, { bg: string; border: string; text: string }> = {
  neutral: { bg: "#F1F5F9", border: "#CBD5E1", text: "#334155" },
  info: { bg: "#EEF2FF", border: "#C7D2FE", text: "#130E30" },
  success: { bg: "#ECFDF5", border: "#A7F3D0", text: "#065F46" },
  warning: { bg: "#FFFBEB", border: "#FDE68A", text: "#92400E" },
  danger: { bg: "#FEF2F2", border: "#FECACA", text: "#DC2626" },
};

const CALLOUT_STYLES: Record<
  CalloutTone,
  { bg: string; border: string; accent: string; titleColor: string }
> = {
  danger: {
    bg: "#FEF2F2",
    border: "#FECACA",
    accent: "#DC2626",
    titleColor: "#DC2626",
  },
  warning: {
    bg: "#FFFBEB",
    border: "#FDE68A",
    accent: "#D97706",
    titleColor: "#92400E",
  },
  neutral: {
    bg: "#F8FAFC",
    border: "#E2E8F0",
    accent: "#475569",
    titleColor: "#0F172A",
  },
};

const HTML_ESCAPE_MAP: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => HTML_ESCAPE_MAP[char] ?? char);
}

export function sanitizeHeaderText(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

export function sanitizeUrl(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed || /[\u0000-\u001F\u007F]/.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function formatParagraphs(text: string): string {
  const normalized = text.replace(/\r\n?/g, "\n").trim();
  if (!normalized) return "";

  return normalized
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map(
      (block) =>
        `<p style="margin:0 0 14px 0;color:#334155;font-size:15px;line-height:1.6;">${escapeHtml(
          block,
        ).replace(/\n/g, "<br />")}</p>`,
    )
    .join("");
}

export function getSupportEmail(override?: string): string {
  const trimmedOverride = override?.trim();
  if (trimmedOverride) return trimmedOverride;
  return process.env.BREVO_SENDER_EMAIL?.trim() || "support@riff.ng";
}

export function renderCalloutBox({
  title,
  bodyHtml,
  tone = "neutral",
}: CalloutBoxInput): string {
  const palette = CALLOUT_STYLES[tone];
  return [
    `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:16px 0;border-collapse:collapse;">`,
    `  <tr>`,
    `    <td style="background-color:${palette.bg};border:1px solid ${palette.border};border-left:4px solid ${palette.accent};border-radius:6px;padding:14px 16px;">`,
    `      <p style="margin:0 0 6px 0;font-size:14px;font-weight:700;line-height:1.4;color:${palette.titleColor};">${escapeHtml(title)}</p>`,
    `      <div style="margin:0;font-size:14px;line-height:1.55;color:#1E293B;">${bodyHtml}</div>`,
    `    </td>`,
    `  </tr>`,
    `</table>`,
  ].join("\n");
}

export function buildTextFooter(footerNote: string, supportEmail?: string): string {
  const resolvedSupport = getSupportEmail(supportEmail);
  return ["---", footerNote.trim(), `Need help? Contact ${resolvedSupport}`].join("\n");
}

export function renderBaseEmailLayout(input: BaseEmailLayoutInput): string {
  const safePreheader = escapeHtml(input.preheader);
  const safeHeading = escapeHtml(input.heading);
  const safeBadge = input.badgeText?.trim() ? escapeHtml(input.badgeText.trim()) : "";
  const badgeStyle = BADGE_STYLES[input.badgeTone ?? "neutral"];
  const safeCtaLabel = input.ctaLabel?.trim() ? escapeHtml(input.ctaLabel.trim()) : "";
  const validCtaUrl = input.ctaUrl ? sanitizeUrl(input.ctaUrl) : null;
  const safeCtaUrl = validCtaUrl ? escapeHtml(validCtaUrl) : null;
  const resolvedSupportEmail = getSupportEmail(input.supportEmail);
  const safeSupportEmail = escapeHtml(resolvedSupportEmail);
  const safeFooterNote = escapeHtml(
    input.footerNote?.trim() ||
      "You received this transactional email regarding your Riff account.",
  );

  const badgeBlock = safeBadge
    ? `<div style="margin:0 0 12px 0;"><span style="display:inline-block;padding:4px 10px;border-radius:999px;background-color:${badgeStyle.bg};border:1px solid ${badgeStyle.border};color:${badgeStyle.text};font-size:12px;font-weight:700;letter-spacing:0.02em;text-transform:uppercase;">${safeBadge}</span></div>`
    : "";

  const ctaBlock =
    safeCtaLabel && safeCtaUrl
      ? [
          `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:22px 0 16px 0;">`,
          `  <tr>`,
          `    <td style="background-color:#130E30;border-radius:8px;">`,
          `      <a href="${safeCtaUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 22px;font-size:14px;font-weight:600;color:#FFFFFF;text-decoration:none;border-radius:8px;">${safeCtaLabel}</a>`,
          `    </td>`,
          `  </tr>`,
          `</table>`,
          `<p style="margin:0 0 14px 0;font-size:12px;line-height:1.5;color:#475569;word-break:break-all;">If the button does not work, copy and paste this link into your browser:<br /><a href="${safeCtaUrl}" target="_blank" rel="noopener noreferrer" style="color:#130E30;text-decoration:underline;">${safeCtaUrl}</a></p>`,
        ].join("\n")
      : "";

  return [
    `<!DOCTYPE html>`,
    `<html lang="en">`,
    `<head>`,
    `  <meta charset="utf-8" />`,
    `  <meta name="viewport" content="width=device-width, initial-scale=1.0" />`,
    `  <title>${safeHeading}</title>`,
    `</head>`,
    `<body style="margin:0;padding:0;background-color:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0F172A;">`,
    `  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${safePreheader}</div>`,
    `  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F8FAFC;padding:24px 12px;border-collapse:collapse;">`,
    `    <tr>`,
    `      <td align="center">`,
    `        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:#FFFFFF;border:1px solid #E2E8F0;border-radius:12px;overflow:hidden;border-collapse:separate;">`,
    `          <tr>`,
    `            <td style="background-color:#130E30;padding:18px 24px;">`,
    `              <span style="font-size:18px;font-weight:700;letter-spacing:-0.01em;color:#FFFFFF;">Riff</span>`,
    `            </td>`,
    `          </tr>`,
    `          <tr>`,
    `            <td style="padding:28px 24px 22px 24px;">`,
    `              ${badgeBlock}`,
    `              <h1 style="margin:0 0 16px 0;font-size:20px;font-weight:700;line-height:1.35;color:#0F172A;">${safeHeading}</h1>`,
    `              ${input.bodyHtml}`,
    `              ${ctaBlock}`,
    `            </td>`,
    `          </tr>`,
    `          <tr>`,
    `            <td style="background-color:#F8FAFC;border-top:1px solid #E2E8F0;padding:16px 24px;">`,
    `              <p style="margin:0 0 6px 0;font-size:12px;line-height:1.5;color:#64748B;">${safeFooterNote}</p>`,
    `              <p style="margin:0;font-size:12px;line-height:1.5;color:#475569;">Need help? Contact <a href="mailto:${safeSupportEmail}" style="color:#130E30;text-decoration:underline;">${safeSupportEmail}</a></p>`,
    `            </td>`,
    `          </tr>`,
    `        </table>`,
    `      </td>`,
    `    </tr>`,
    `  </table>`,
    `</body>`,
    `</html>`,
  ].join("\n");
}
