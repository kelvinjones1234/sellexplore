import type { EmailCategory, EmailPriority } from "../types";
import { RIFF_BRAND_ASSETS } from "../../brand/logo";
import { SITE_URL } from "../../seo/config";

export interface RenderedEmailTemplate {
  subject: string;
  htmlContent: string;
  textContent: string;
  category: EmailCategory;
  templateKey: string;
  priority: EmailPriority;
}

export type EmailBadgeTone =
  | "neutral"
  | "info"
  | "success"
  | "warning"
  | "danger";

export type CalloutTone = "danger" | "warning" | "neutral" | "success" | "info";

export interface EmailDetailRow {
  label: string;
  value: string;
}

export interface EmailFeature {
  icon: string;
  label: string;
}

export interface EmailMetricHero {
  label: string;
  value: string;
  caption?: string;
  tone?: EmailBadgeTone;
}

export interface EmailStepItem {
  title: string;
  description: string;
}

export interface BaseEmailLayoutInput {
  preheader: string;
  heading: string;
  badgeText?: string;
  badgeTone?: EmailBadgeTone;
  metricHero?: EmailMetricHero;
  bodyHtml: string;
  detailRows?: EmailDetailRow[];
  afterDetailsHtml?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  secondaryCtaLabel?: string;
  secondaryCtaUrl?: string;
  showFallbackUrl?: boolean;
  footerNote?: string;
  supportEmail?: string;
  heroImageUrl?: string;
  heroImageAlt?: string;
  featuresTitle?: string;
  features?: EmailFeature[];
  promo?: { title: string; body: string };
}

export interface CalloutBoxInput {
  title: string;
  bodyHtml: string;
  tone?: CalloutTone;
}

export const EMAIL_FONT_STACK =
  "-apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

export const EMAIL_BRAND_TOKENS = {
  canvasBg: "#F2F4F5",
  cardBg: "#FFFFFF",
  surfaceSubtle: "#F8F9FA",
  surfaceInset: "#ECEFF1",
  border: "#EBEBEB",
  borderStrong: "#DCDAD8",
  inkPrimary: "#0F0E0D",
  inkSecondary: "#332F2D",
  inkTertiary: "#6E6A68",
  inkMuted: "#6E6A68",
  brandPrimary: "#BC5633",
  brandHover: "#A34828",
  brandSoft: "#FAF0EC",
  brandBorder: "#EBCBC0",
  brandOnPrimary: "#FFFFFF",
  dangerText: "#B91C1C",
  cardRadius: "20px",
  innerRadius: "12px",
  pillRadius: "9999px",
} as const;

export const EMAIL_BADGE_STYLES: Record<
  EmailBadgeTone,
  { bg: string; border: string; text: string; dot: string }
> = {
  neutral: {
    bg: "#F2F4F5",
    border: "#E2E4E6",
    text: "#332F2D",
    dot: "#6E6A68",
  },
  info: {
    bg: "#FAF0EC",
    border: "#EBCBC0",
    text: "#9A4224",
    dot: "#BC5633",
  },
  success: {
    bg: "#EEF8F3",
    border: "#C3DFD2",
    text: "#16794F",
    dot: "#16794F",
  },
  warning: {
    bg: "#FEF9EC",
    border: "#F3DFB0",
    text: "#854D0E",
    dot: "#B45309",
  },
  danger: {
    bg: "#FEF2F2",
    border: "#F2C8C8",
    text: "#B91C1C",
    dot: "#C83232",
  },
};

const CALLOUT_STYLES: Record<
  CalloutTone,
  { bg: string; border: string; dot: string; titleColor: string }
> = {
  danger: {
    bg: "#FEF2F2",
    border: "#F2C8C8",
    dot: "#C83232",
    titleColor: "#B91C1C",
  },
  warning: {
    bg: "#FEF9EC",
    border: "#F3DFB0",
    dot: "#B45309",
    titleColor: "#854D0E",
  },
  success: {
    bg: "#EEF8F3",
    border: "#C3DFD2",
    dot: "#16794F",
    titleColor: "#16794F",
  },
  info: {
    bg: "#FAF0EC",
    border: "#EBCBC0",
    dot: "#BC5633",
    titleColor: "#9A4224",
  },
  neutral: {
    bg: "#F8F9FA",
    border: "#EBEBEB",
    dot: "#6E6A68",
    titleColor: "#0F0E0D",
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

export function safeUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed || /[\u0000-\u001F\u007F]/.test(trimmed)) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return "";
  } catch {
    return "";
  }
}

export function sanitizeUrl(url: string): string | null {
  const validated = safeUrl(url);
  return validated || null;
}

export function extractGreetingName(name?: string | null): string {
  const cleaned = sanitizeHeaderText(name ?? "");
  if (!cleaned) return "";
  // Keep greeting friendly and concise (first name or short store/person name)
  const firstToken = cleaned.split(/\s+/)[0] ?? "";
  return firstToken.length > 0 && firstToken.length <= 40 ? firstToken : "";
}

export function renderGreeting(name?: string | null): string {
  const firstName = extractGreetingName(name);
  if (!firstName) return "";
  return `<p style="margin:0 0 12px 0;font-family:${EMAIL_FONT_STACK};font-size:15px;font-weight:500;line-height:1.5;color:${EMAIL_BRAND_TOKENS.inkPrimary};">Hi ${escapeHtml(firstName)},</p>`;
}

export function formatParagraphs(text: string): string {
  const normalized = text.replace(/\r\n?/g, "\n").trim();
  if (!normalized) return "";

  const blocks = normalized
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  return blocks
    .map((block, index) => {
      const marginBottom = index < blocks.length - 1 ? "12px" : "0";
      return `<p style="margin:0 0 ${marginBottom} 0;font-family:${EMAIL_FONT_STACK};color:${EMAIL_BRAND_TOKENS.inkSecondary};font-size:15px;line-height:1.6;">${escapeHtml(
        block,
      ).replace(/\n/g, "<br />")}</p>`;
    })
    .join("\n");
}

export function renderBadgePill(
  text: string,
  tone: EmailBadgeTone = "neutral",
): string {
  const cleaned = text.trim();
  if (!cleaned) return "";
  const palette = EMAIL_BADGE_STYLES[tone];
  return `<span style="display:inline-block;padding:5px 11px;border-radius:${EMAIL_BRAND_TOKENS.pillRadius};background-color:${palette.bg};border:1px solid ${palette.border};font-family:${EMAIL_FONT_STACK};font-size:11px;font-weight:600;line-height:1.2;letter-spacing:0.03em;text-transform:uppercase;white-space:nowrap;color:${palette.text};"><span style="display:inline-block;width:6px;height:6px;border-radius:9999px;background-color:${palette.dot};vertical-align:middle;position:relative;top:-1px;margin-right:6px;"></span><span style="vertical-align:middle;">${escapeHtml(cleaned)}</span></span>`;
}

function renderDetailRowsInner(rows: EmailDetailRow[]): string {
  const cleaned = rows
    .map((row) => ({
      label: row.label.trim(),
      value: row.value.trim(),
    }))
    .filter((row) => row.label.length > 0 || row.value.length > 0);

  if (cleaned.length === 0) return "";

  return cleaned
    .map((row, index) => {
      const borderStyle =
        index < cleaned.length - 1
          ? `border-bottom:1px solid ${EMAIL_BRAND_TOKENS.border};`
          : "";

      return [
        `  <tr>`,
        `    <td style="padding:0 18px;">`,
        `      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse;">`,
        `        <tr>`,
        `          <td class="detail-label" style="padding:11px 12px 11px 0;${borderStyle}font-family:${EMAIL_FONT_STACK};font-size:13px;font-weight:500;line-height:1.4;color:${EMAIL_BRAND_TOKENS.inkTertiary};vertical-align:top;width:36%;">${escapeHtml(row.label)}</td>`,
        `          <td class="detail-value" align="right" style="padding:11px 0 11px 12px;${borderStyle}font-family:${EMAIL_FONT_STACK};font-size:14px;font-weight:600;line-height:1.4;color:${EMAIL_BRAND_TOKENS.inkPrimary};font-variant-numeric:tabular-nums;vertical-align:top;word-break:break-word;">${escapeHtml(row.value)}</td>`,
        `        </tr>`,
        `      </table>`,
        `    </td>`,
        `  </tr>`,
      ].join("\n");
    })
    .join("\n");
}

export function renderSummaryCard(
  metric: EmailMetricHero,
  detailRows?: EmailDetailRow[],
): string {
  const palette = metric.tone ? EMAIL_BADGE_STYLES[metric.tone] : null;
  const captionHtml = metric.caption?.trim()
    ? `<p style="margin:6px 0 0 0;font-family:${EMAIL_FONT_STACK};font-size:13px;font-weight:500;line-height:1.4;color:${palette ? palette.text : EMAIL_BRAND_TOKENS.inkTertiary};">${escapeHtml(metric.caption.trim())}</p>`
    : "";

  const innerRows =
    detailRows && detailRows.length > 0
      ? renderDetailRowsInner(detailRows)
      : "";

  const heroDivider = innerRows
    ? `border-bottom:1px solid ${EMAIL_BRAND_TOKENS.border};`
    : "";

  return [
    `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:20px 0 0 0;background-color:${EMAIL_BRAND_TOKENS.surfaceSubtle};border:1px solid ${EMAIL_BRAND_TOKENS.border};border-radius:${EMAIL_BRAND_TOKENS.innerRadius};border-collapse:separate;">`,
    `  <tr>`,
    `    <td class="email-metric-cell" style="padding:18px 18px;${heroDivider}">`,
    `      <p style="margin:0 0 6px 0;font-family:${EMAIL_FONT_STACK};font-size:11px;font-weight:600;line-height:1.25;letter-spacing:0.05em;text-transform:uppercase;color:${EMAIL_BRAND_TOKENS.inkTertiary};">${escapeHtml(metric.label)}</p>`,
    `      <p class="email-metric-value" style="margin:0;font-family:${EMAIL_FONT_STACK};font-size:28px;font-weight:600;line-height:1.15;letter-spacing:-0.03em;color:${EMAIL_BRAND_TOKENS.inkPrimary};font-variant-numeric:tabular-nums;">${escapeHtml(metric.value)}</p>`,
    captionHtml ? `      ${captionHtml}` : "",
    `    </td>`,
    `  </tr>`,
    innerRows,
    `</table>`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function renderMetricHero(metric: EmailMetricHero): string {
  return renderSummaryCard(metric);
}

export function renderDetailRows(
  rows: Array<{ label: string; value: string }>,
): string {
  const renderedRows = renderDetailRowsInner(rows);
  if (!renderedRows) return "";

  return [
    `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:20px 0 0 0;background-color:${EMAIL_BRAND_TOKENS.surfaceSubtle};border:1px solid ${EMAIL_BRAND_TOKENS.border};border-radius:${EMAIL_BRAND_TOKENS.innerRadius};border-collapse:separate;">`,
    renderedRows,
    `</table>`,
  ].join("\n");
}

export function renderStepsList(
  title: string,
  steps: EmailStepItem[],
): string {
  if (steps.length === 0) return "";

  const itemsHtml = steps
    .map((step, index) => {
      const paddingBottom = index < steps.length - 1 ? "14px" : "0";
      return [
        `  <tr>`,
        `    <td width="30" valign="top" style="padding:0 10px ${paddingBottom} 0;">`,
        `      <div style="width:22px;height:22px;border-radius:9999px;background-color:${EMAIL_BRAND_TOKENS.brandSoft};border:1px solid ${EMAIL_BRAND_TOKENS.brandBorder};font-family:${EMAIL_FONT_STACK};font-size:11px;font-weight:600;line-height:22px;text-align:center;color:${EMAIL_BRAND_TOKENS.brandPrimary};font-variant-numeric:tabular-nums;">${index + 1}</div>`,
        `    </td>`,
        `    <td valign="top" style="padding:1px 0 ${paddingBottom} 0;">`,
        `      <p style="margin:0 0 2px 0;font-family:${EMAIL_FONT_STACK};font-size:14px;font-weight:600;line-height:1.35;color:${EMAIL_BRAND_TOKENS.inkPrimary};">${escapeHtml(step.title)}</p>`,
        `      <p style="margin:0;font-family:${EMAIL_FONT_STACK};font-size:13px;font-weight:400;line-height:1.45;color:${EMAIL_BRAND_TOKENS.inkTertiary};">${escapeHtml(step.description)}</p>`,
        `    </td>`,
        `  </tr>`,
      ].join("\n");
    })
    .join("\n");

  return [
    `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:20px 0 0 0;background-color:${EMAIL_BRAND_TOKENS.surfaceSubtle};border:1px solid ${EMAIL_BRAND_TOKENS.border};border-radius:${EMAIL_BRAND_TOKENS.innerRadius};border-collapse:separate;">`,
    `  <tr>`,
    `    <td style="padding:16px 18px;">`,
    title.trim()
      ? `      <p style="margin:0 0 14px 0;font-family:${EMAIL_FONT_STACK};font-size:11px;font-weight:600;line-height:1.25;letter-spacing:0.05em;text-transform:uppercase;color:${EMAIL_BRAND_TOKENS.inkTertiary};">${escapeHtml(title.trim())}</p>`
      : "",
    `      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse;">`,
    itemsHtml,
    `      </table>`,
    `    </td>`,
    `  </tr>`,
    `</table>`,
  ]
    .filter(Boolean)
    .join("\n");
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
    `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:20px 0 0 0;border-collapse:separate;">`,
    `  <tr>`,
    `    <td style="background-color:${palette.bg};border:1px solid ${palette.border};border-radius:${EMAIL_BRAND_TOKENS.innerRadius};padding:14px 16px;">`,
    `      <p style="margin:0 0 6px 0;font-family:${EMAIL_FONT_STACK};font-size:13px;font-weight:600;line-height:1.35;color:${palette.titleColor};"><span style="display:inline-block;width:6px;height:6px;border-radius:9999px;background-color:${palette.dot};vertical-align:middle;position:relative;top:-1px;margin-right:7px;"></span><span style="vertical-align:middle;">${escapeHtml(title)}</span></p>`,
    `      <div style="margin:0;font-family:${EMAIL_FONT_STACK};font-size:14px;line-height:1.55;color:${EMAIL_BRAND_TOKENS.inkSecondary};">${bodyHtml}</div>`,
    `    </td>`,
    `  </tr>`,
    `</table>`,
  ].join("\n");
}

export function buildTextFooter(
  footerNote: string,
  supportEmail?: string,
): string {
  const resolvedSupport = getSupportEmail(supportEmail);
  return [
    "---",
    footerNote.trim(),
    `Need help? Contact ${resolvedSupport}`,
  ].join("\n");
}

export function renderEmailHead(title: string): string {
  return [
    `<head>`,
    `  <meta charset="utf-8" />`,
    `  <meta http-equiv="x-ua-compatible" content="ie=edge" />`,
    `  <meta name="viewport" content="width=device-width, initial-scale=1.0" />`,
    `  <meta name="x-apple-disable-message-reformatting" />`,
    `  <meta name="format-detection" content="telephone=no, date=no, address=no, email=no, url=no" />`,
    `  <meta name="color-scheme" content="light only" />`,
    `  <meta name="supported-color-schemes" content="light only" />`,
    `  <title>${escapeHtml(title)}</title>`,
    `  <!--[if mso]>`,
    `  <noscript>`,
    `    <xml>`,
    `      <o:OfficeDocumentSettings>`,
    `        <o:PixelsPerInch>96</o:PixelsPerInch>`,
    `      </o:OfficeDocumentSettings>`,
    `    </xml>`,
    `  </noscript>`,
    `  <![endif]-->`,
    `  <style type="text/css">`,
    `    :root { color-scheme: light only; supported-color-schemes: light only; }`,
    `    body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }`,
    `    table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }`,
    `    img { -ms-interpolation-mode: bicubic; border: 0; outline: none; text-decoration: none; }`,
    `    a[x-apple-data-detectors] { color: inherit !important; text-decoration: none !important; font-size: inherit !important; font-family: inherit !important; font-weight: inherit !important; line-height: inherit !important; }`,
    `    u + #body a { color: inherit; text-decoration: none; font-size: inherit; font-family: inherit; font-weight: inherit; line-height: inherit; }`,
    `    #MessageViewBody a { color: inherit; text-decoration: none; font-size: inherit; font-family: inherit; font-weight: inherit; line-height: inherit; }`,
    `    .email-btn-primary:hover { background-color: ${EMAIL_BRAND_TOKENS.brandHover} !important; }`,
    `    .email-btn-secondary:hover { background-color: ${EMAIL_BRAND_TOKENS.surfaceSubtle} !important; }`,
    `    @media only screen and (max-width: 600px) {`,
    `      .email-outer-pad { padding: 14px 10px 28px 10px !important; }`,
    `      .email-card { border-radius: 16px !important; }`,
    `      .email-header-pad { padding: 18px 20px !important; }`,
    `      .email-body-pad { padding: 24px 20px 26px 20px !important; }`,
    `      .email-heading { font-size: 20px !important; line-height: 1.28 !important; }`,
    `      .email-metric-cell { padding: 16px !important; }`,
    `      .email-metric-value { font-size: 24px !important; }`,
    `      .email-cta-table { width: 100% !important; }`,
    `      .email-cta-cell { display: block !important; width: 100% !important; }`,
    `      .email-cta-spacer { display: block !important; width: 100% !important; height: 10px !important; }`,
    `      .email-btn-primary, .email-btn-secondary { display: block !important; width: 100% !important; text-align: center !important; box-sizing: border-box !important; }`,
    `      .mobile-stack { display: block !important; width: 100% !important; box-sizing: border-box !important; }`,
    `    }`,
    `    @media only screen and (max-width: 480px) {`,
    `      .detail-label { display: block !important; width: 100% !important; padding: 9px 0 2px 0 !important; border-bottom: none !important; text-align: left !important; }`,
    `      .detail-value { display: block !important; width: 100% !important; padding: 0 0 9px 0 !important; text-align: left !important; }`,
    `    }`,
    `  </style>`,
    `</head>`,
  ].join("\n");
}

export function renderPreheader(preheader: string): string {
  const safePreheader = escapeHtml(preheader);
  const spacer = "&#847;&zwnj;&nbsp;".repeat(28);
  return `<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;color:${EMAIL_BRAND_TOKENS.canvasBg};mso-hide:all;">${safePreheader}${spacer}</div>`;
}

export function renderActionButtons(options: {
  primaryLabel?: string;
  primaryUrl?: string;
  secondaryLabel?: string;
  secondaryUrl?: string;
}): string {
  const safePrimaryLabel = options.primaryLabel?.trim()
    ? escapeHtml(options.primaryLabel.trim())
    : "";
  const validPrimaryUrl = options.primaryUrl ? safeUrl(options.primaryUrl) : "";
  const safePrimaryUrl = validPrimaryUrl ? escapeHtml(validPrimaryUrl) : "";

  const safeSecondaryLabel = options.secondaryLabel?.trim()
    ? escapeHtml(options.secondaryLabel.trim())
    : "";
  const validSecondaryUrl = options.secondaryUrl
    ? safeUrl(options.secondaryUrl)
    : "";
  const safeSecondaryUrl = validSecondaryUrl
    ? escapeHtml(validSecondaryUrl)
    : "";

  const hasPrimary = Boolean(safePrimaryLabel && safePrimaryUrl);
  const hasSecondary = Boolean(safeSecondaryLabel && safeSecondaryUrl);

  if (!hasPrimary && !hasSecondary) return "";

  const vmlWidth = Math.min(
    320,
    Math.max(180, (options.primaryLabel?.trim().length ?? 0) * 9 + 56),
  );

  const primaryCell = hasPrimary
    ? [
        `    <td class="email-cta-cell" align="center" style="border-radius:${EMAIL_BRAND_TOKENS.pillRadius};">`,
        `      <!--[if mso]>`,
        `      <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${safePrimaryUrl}" style="height:46px;v-text-anchor:middle;width:${vmlWidth}px;" arcsize="50%" strokecolor="${EMAIL_BRAND_TOKENS.brandPrimary}" fillcolor="${EMAIL_BRAND_TOKENS.brandPrimary}">`,
        `        <w:anchorlock/>`,
        `        <center style="color:${EMAIL_BRAND_TOKENS.brandOnPrimary};font-family:Helvetica,Arial,sans-serif;font-size:14px;font-weight:bold;">${safePrimaryLabel}</center>`,
        `      </v:roundrect>`,
        `      <![endif]-->`,
        `      <!--[if !mso]><!-->`,
        `      <a href="${safePrimaryUrl}" target="_blank" rel="noopener noreferrer" class="email-btn-primary" style="display:inline-block;padding:13px 26px;min-height:46px;box-sizing:border-box;font-family:${EMAIL_FONT_STACK};font-size:14px;font-weight:600;line-height:20px;letter-spacing:-0.01em;color:${EMAIL_BRAND_TOKENS.brandOnPrimary};text-decoration:none;border-radius:${EMAIL_BRAND_TOKENS.pillRadius};background-color:${EMAIL_BRAND_TOKENS.brandPrimary};border:1px solid ${EMAIL_BRAND_TOKENS.brandPrimary};">${safePrimaryLabel}</a>`,
        `      <!--<![endif]-->`,
        `    </td>`,
      ].join("\n")
    : "";

  const spacerCell =
    hasPrimary && hasSecondary
      ? `    <td class="email-cta-spacer" width="10" style="width:10px;font-size:0;line-height:0;">&nbsp;</td>`
      : "";

  const secondaryCell = hasSecondary
    ? [
        `    <td class="email-cta-cell" align="center" style="border-radius:${EMAIL_BRAND_TOKENS.pillRadius};">`,
        `      <a href="${safeSecondaryUrl}" target="_blank" rel="noopener noreferrer" class="email-btn-secondary" style="display:inline-block;padding:13px 22px;min-height:46px;box-sizing:border-box;font-family:${EMAIL_FONT_STACK};font-size:14px;font-weight:500;line-height:20px;letter-spacing:-0.01em;color:${EMAIL_BRAND_TOKENS.inkPrimary};text-decoration:none;border-radius:${EMAIL_BRAND_TOKENS.pillRadius};background-color:${EMAIL_BRAND_TOKENS.cardBg};border:1px solid ${EMAIL_BRAND_TOKENS.borderStrong};">${safeSecondaryLabel}</a>`,
        `    </td>`,
      ].join("\n")
    : "";

  return [
    `<table role="presentation" class="email-cta-table" cellspacing="0" cellpadding="0" border="0" style="margin:24px 0 0 0;border-collapse:separate;">`,
    `  <tr>`,
    primaryCell,
    spacerCell,
    secondaryCell,
    `  </tr>`,
    `</table>`,
  ]
    .filter(Boolean)
    .join("\n");
}

function renderFeatures(title: string, features: EmailFeature[]): string {
  if (features.length === 0) return "";

  const cell = (feature?: EmailFeature) =>
    feature
      ? `<td class="mobile-stack" width="50%" valign="top" style="padding:4px;"><div style="padding:14px 16px;background-color:${EMAIL_BRAND_TOKENS.surfaceSubtle};border:1px solid ${EMAIL_BRAND_TOKENS.border};border-radius:${EMAIL_BRAND_TOKENS.innerRadius};"><div style="font-size:18px;line-height:1;padding-bottom:8px;">${escapeHtml(feature.icon)}</div><div style="font-family:${EMAIL_FONT_STACK};font-size:13px;font-weight:600;line-height:1.35;color:${EMAIL_BRAND_TOKENS.inkPrimary};">${escapeHtml(feature.label)}</div></div></td>`
      : `<td class="mobile-stack" width="50%" style="padding:4px;"></td>`;

  const rows: string[] = [];
  for (let i = 0; i < features.length; i += 2) {
    rows.push(`<tr>${cell(features[i])}${cell(features[i + 1])}</tr>`);
  }

  const heading = title
    ? `<p style="margin:0 0 10px 0;font-family:${EMAIL_FONT_STACK};font-size:11px;font-weight:600;line-height:1.25;letter-spacing:0.05em;text-transform:uppercase;color:${EMAIL_BRAND_TOKENS.inkTertiary};">${escapeHtml(title)}</p>`
    : "";

  return [
    `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:14px 0 0 0;background-color:${EMAIL_BRAND_TOKENS.cardBg};border:1px solid ${EMAIL_BRAND_TOKENS.border};border-radius:${EMAIL_BRAND_TOKENS.cardRadius};border-collapse:separate;">`,
    `  <tr>`,
    `    <td class="email-body-pad" style="padding:20px 24px;">`,
    heading,
    `      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse;">${rows.join("")}</table>`,
    `    </td>`,
    `  </tr>`,
    `</table>`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function renderBaseEmailLayout(input: BaseEmailLayoutInput): string {
  const safeHeading = escapeHtml(input.heading);
  const validCtaUrl = input.ctaUrl ? safeUrl(input.ctaUrl) : "";
  const safeCtaUrl = validCtaUrl ? escapeHtml(validCtaUrl) : "";
  const resolvedSupportEmail = getSupportEmail(input.supportEmail);
  const safeSupportEmail = escapeHtml(resolvedSupportEmail);
  const safeFooterNote = escapeHtml(
    input.footerNote?.trim() ||
      "You received this transactional email regarding your Riff account.",
  );
  const showFallback = input.showFallbackUrl !== false;

  const badgeHtml = input.badgeText?.trim()
    ? renderBadgePill(input.badgeText, input.badgeTone ?? "neutral")
    : "";

  const safeHeroUrl = input.heroImageUrl
    ? escapeHtml(safeUrl(input.heroImageUrl))
    : "";
  const heroImageBlock = safeHeroUrl
    ? `<div style="margin:20px 0 0 0;"><img src="${safeHeroUrl}" width="496" alt="${escapeHtml(input.heroImageAlt ?? "")}" style="display:block;width:100%;max-width:496px;height:auto;border:1px solid rgba(0,0,0,0.1);border-radius:${EMAIL_BRAND_TOKENS.innerRadius};" /></div>`
    : "";

  const summaryOrDetailsBlock = input.metricHero
    ? renderSummaryCard(input.metricHero, input.detailRows)
    : input.detailRows && input.detailRows.length > 0
      ? renderDetailRows(input.detailRows)
      : "";

  const afterDetailsBlock = input.afterDetailsHtml?.trim() || "";

  const ctaBlock = renderActionButtons({
    primaryLabel: input.ctaLabel,
    primaryUrl: input.ctaUrl,
    secondaryLabel: input.secondaryCtaLabel,
    secondaryUrl: input.secondaryCtaUrl,
  });

  const fallbackBlock =
    showFallback && safeCtaUrl
      ? [
          `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:20px 0 0 0;border-collapse:collapse;">`,
          `  <tr>`,
          `    <td style="padding-top:16px;border-top:1px solid ${EMAIL_BRAND_TOKENS.border};">`,
          `      <p style="margin:0 0 4px 0;font-family:${EMAIL_FONT_STACK};font-size:12px;font-weight:500;line-height:1.45;color:${EMAIL_BRAND_TOKENS.inkTertiary};">Button not working? Copy and paste this link into your browser:</p>`,
          `      <p style="margin:0;font-family:${EMAIL_FONT_STACK};font-size:12px;line-height:1.5;word-break:break-all;"><a href="${safeCtaUrl}" target="_blank" rel="noopener noreferrer" style="color:${EMAIL_BRAND_TOKENS.brandPrimary};text-decoration:underline;word-break:break-all;">${safeCtaUrl}</a></p>`,
          `    </td>`,
          `  </tr>`,
          `</table>`,
        ].join("\n")
      : "";

  const featuresBlock = renderFeatures(
    input.featuresTitle?.trim() ?? "",
    input.features ?? [],
  );

  const promoBlock = input.promo
    ? [
        `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:14px 0 0 0;border-collapse:separate;">`,
        `  <tr>`,
        `    <td bgcolor="${EMAIL_BRAND_TOKENS.brandSoft}" style="padding:20px 24px;border:1px solid ${EMAIL_BRAND_TOKENS.brandBorder};border-radius:${EMAIL_BRAND_TOKENS.cardRadius};">`,
        `      <p style="margin:0 0 6px 0;font-family:${EMAIL_FONT_STACK};font-size:15px;font-weight:600;line-height:1.3;letter-spacing:-0.02em;color:${EMAIL_BRAND_TOKENS.inkPrimary};">${escapeHtml(input.promo.title)}</p>`,
        `      <p style="margin:0;font-family:${EMAIL_FONT_STACK};font-size:13px;line-height:1.55;color:${EMAIL_BRAND_TOKENS.inkSecondary};">${escapeHtml(input.promo.body)}</p>`,
        `    </td>`,
        `  </tr>`,
        `</table>`,
      ].join("\n")
    : "";

  const currentYear = new Date().getUTCFullYear();

  return [
    `<!DOCTYPE html>`,
    `<html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">`,
    renderEmailHead(input.heading),
    `<body id="body" style="margin:0;padding:0;background-color:${EMAIL_BRAND_TOKENS.canvasBg};font-family:${EMAIL_FONT_STACK};color:${EMAIL_BRAND_TOKENS.inkSecondary};-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;">`,
    `  ${renderPreheader(input.preheader)}`,
    `  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${EMAIL_BRAND_TOKENS.canvasBg}" style="background-color:${EMAIL_BRAND_TOKENS.canvasBg};border-collapse:collapse;">`,
    `    <tr>`,
    `      <td align="center" class="email-outer-pad" style="padding:32px 16px 40px 16px;">`,
    `        <!--[if mso]>`,
    `        <table role="presentation" align="center" width="560" cellspacing="0" cellpadding="0" border="0" style="width:560px;"><tr><td>`,
    `        <![endif]-->`,
    `        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;margin:0 auto;border-collapse:separate;">`,
    `          <tr>`,
    `            <td>`,
    `              <table role="presentation" class="email-card" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${EMAIL_BRAND_TOKENS.cardBg}" style="background-color:${EMAIL_BRAND_TOKENS.cardBg};border:1px solid ${EMAIL_BRAND_TOKENS.border};border-radius:${EMAIL_BRAND_TOKENS.cardRadius};box-shadow:0 1px 2px rgba(15,14,13,0.04),0 4px 16px rgba(15,14,13,0.03);overflow:hidden;border-collapse:separate;">`,
    `                <tr>`,
    `                  <td class="email-header-pad" style="padding:20px 32px;border-bottom:1px solid ${EMAIL_BRAND_TOKENS.border};">`,
    `                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse;">`,
    `                      <tr>`,
    `                        <td align="left" valign="middle">`,
    `                          <a href="${escapeHtml(SITE_URL)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;text-decoration:none;"><img src="${escapeHtml(`${SITE_URL}${RIFF_BRAND_ASSETS.logoOrangePng}`)}" width="47" height="36" alt="Riff" style="display:block;width:47px;height:36px;border:0;outline:none;text-decoration:none;font-family:${EMAIL_FONT_STACK};font-size:20px;font-weight:600;color:${EMAIL_BRAND_TOKENS.brandPrimary};" /></a>`,
    `                        </td>`,
    badgeHtml
      ? `                        <td align="right" valign="middle">${badgeHtml}</td>`
      : "",
    `                      </tr>`,
    `                    </table>`,
    `                  </td>`,
    `                </tr>`,
    `                <tr>`,
    `                  <td class="email-body-pad" style="padding:28px 32px 32px 32px;">`,
    `                    <h1 class="email-heading" style="margin:0 0 16px 0;font-family:${EMAIL_FONT_STACK};font-size:22px;font-weight:600;line-height:1.25;letter-spacing:-0.03em;color:${EMAIL_BRAND_TOKENS.inkPrimary};">${safeHeading}</h1>`,
    `                    ${input.bodyHtml}`,
    heroImageBlock ? `                    ${heroImageBlock}` : "",
    summaryOrDetailsBlock ? `                    ${summaryOrDetailsBlock}` : "",
    afterDetailsBlock ? `                    ${afterDetailsBlock}` : "",
    ctaBlock ? `                    ${ctaBlock}` : "",
    fallbackBlock ? `                    ${fallbackBlock}` : "",
    `                  </td>`,
    `                </tr>`,
    `              </table>`,
    featuresBlock,
    promoBlock,
    `            </td>`,
    `          </tr>`,
    `        </table>`,
    `        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;margin:0 auto;border-collapse:collapse;">`,
    `          <tr>`,
    `            <td style="padding:20px 8px 0 8px;">`,
    `              <p style="margin:0 0 6px 0;font-family:${EMAIL_FONT_STACK};font-size:12px;line-height:1.55;color:${EMAIL_BRAND_TOKENS.inkTertiary};">${safeFooterNote}</p>`,
    `              <p style="margin:0;font-family:${EMAIL_FONT_STACK};font-size:12px;line-height:1.55;color:${EMAIL_BRAND_TOKENS.inkTertiary};">Need help? <a href="mailto:${safeSupportEmail}" style="color:${EMAIL_BRAND_TOKENS.brandPrimary};font-weight:500;text-decoration:underline;">${safeSupportEmail}</a> &middot; &copy; ${currentYear} Riff</p>`,
    `            </td>`,
    `          </tr>`,
    `        </table>`,
    `        <!--[if mso]>`,
    `        </td></tr></table>`,
    `        <![endif]-->`,
    `      </td>`,
    `    </tr>`,
    `  </table>`,
    `</body>`,
    `</html>`,
  ]
    .filter((line) => line !== "")
    .join("\n");
}
