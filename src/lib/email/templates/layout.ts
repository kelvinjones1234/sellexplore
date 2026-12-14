import type { EmailCategory, EmailPriority } from "../types";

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

export type CalloutTone = "danger" | "warning" | "neutral";

export interface EmailDetailRow {
  label: string;
  value: string;
}

export interface BaseEmailLayoutInput {
  preheader: string;
  heading: string;
  badgeText?: string;
  badgeTone?: EmailBadgeTone;
  bodyHtml: string;
  detailRows?: EmailDetailRow[];
  ctaLabel?: string;
  ctaUrl?: string;
  showFallbackUrl?: boolean;
  footerNote?: string;
  supportEmail?: string;
  heroImageUrl?: string;
  heroImageAlt?: string;
  featuresTitle?: string;
  features?: EmailFeature[];
  promo?: { title: string; body: string };
}

export interface EmailFeature {
  icon: string;
  label: string;
}

export interface CalloutBoxInput {
  title: string;
  bodyHtml: string;
  tone?: CalloutTone;
}

export const EMAIL_FONT_STACK =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

const EMAIL_DISPLAY_FONT_STACK = `'Bebas Neue', 'Arial Narrow', ${EMAIL_FONT_STACK}`;

export const EMAIL_BRAND_TOKENS = {
  canvasBg: "#F2F4F5",
  cardBg: "#FFFFFF",
  surfaceSubtle: "#F8F9FA",
  border: "#EBEBEB",
  inkPrimary: "#000000",
  inkSecondary: "#332F2D",
  inkMuted: "#787574",
  brandPrimary: "#BC5633",
  brandOnPrimary: "#FFFFFF",
  cardRadius: "20px",
  innerRadius: "12px",
  pillRadius: "9999px",
} as const;

const BADGE_STYLES: Record<
  EmailBadgeTone,
  { bg: string; border: string; text: string }
> = {
  neutral: { bg: "#F2F4F5", border: "#EBEBEB", text: "#332F2D" },
  info: { bg: "#FAF0EC", border: "#EBCBC0", text: "#9A4D33" },
  success: { bg: "#EEF8F3", border: "#C3DFD2", text: "#16794F" },
  warning: { bg: "#FEF9EC", border: "#F3DFB0", text: "#854D0E" },
  danger: { bg: "#FEF2F2", border: "#F2C8C8", text: "#C83232" },
};

const CALLOUT_STYLES: Record<
  CalloutTone,
  { bg: string; border: string; accent: string; titleColor: string }
> = {
  danger: {
    bg: "#FEF2F2",
    border: "#F2C8C8",
    accent: "#C83232",
    titleColor: "#C83232",
  },
  warning: {
    bg: "#FEF9EC",
    border: "#F3DFB0",
    accent: "#854D0E",
    titleColor: "#854D0E",
  },
  neutral: {
    bg: "#F8F9FA",
    border: "#EBEBEB",
    accent: "#BC5633",
    titleColor: "#000000",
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

export function formatParagraphs(text: string): string {
  const normalized = text.replace(/\r\n?/g, "\n").trim();
  if (!normalized) return "";

  return normalized
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map(
      (block) =>
        `<p style="margin:0 0 14px 0;color:${EMAIL_BRAND_TOKENS.inkSecondary};font-size:15px;line-height:1.55;">${escapeHtml(
          block,
        ).replace(/\n/g, "<br />")}</p>`,
    )
    .join("");
}

export function renderDetailRows(
  rows: Array<{ label: string; value: string }>,
): string {
  const cleaned = rows
    .map((row) => ({
      label: row.label.trim(),
      value: row.value.trim(),
    }))
    .filter((row) => row.label.length > 0 || row.value.length > 0);

  if (cleaned.length === 0) return "";

  const renderedRows = cleaned
    .map((row, index) => {
      const borderStyle =
        index < cleaned.length - 1
          ? `border-bottom:1px solid ${EMAIL_BRAND_TOKENS.border};`
          : "";

      return [
        `  <tr>`,
        `    <td style="padding:10px 14px;${borderStyle}font-size:13px;font-weight:500;line-height:1.4;color:${EMAIL_BRAND_TOKENS.inkMuted};vertical-align:top;white-space:nowrap;">${escapeHtml(row.label)}</td>`,
        `    <td align="right" style="padding:10px 14px;${borderStyle}font-size:14px;font-weight:600;line-height:1.4;color:${EMAIL_BRAND_TOKENS.inkPrimary};font-variant-numeric:tabular-nums;vertical-align:top;word-break:break-word;">${escapeHtml(row.value)}</td>`,
        `  </tr>`,
      ].join("\n");
    })
    .join("\n");

  return [
    `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:18px 0;background-color:${EMAIL_BRAND_TOKENS.surfaceSubtle};border-radius:${EMAIL_BRAND_TOKENS.innerRadius};border-collapse:separate;">`,
    renderedRows,
    `</table>`,
  ].join("\n");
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
    `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:18px 0;border-collapse:separate;">`,
    `  <tr>`,
    `    <td style="background-color:${palette.bg};border:1px solid ${palette.border};border-left:3px solid ${palette.accent};border-radius:${EMAIL_BRAND_TOKENS.innerRadius};padding:14px 16px;">`,
    `      <p style="margin:0 0 6px 0;font-size:13px;font-weight:600;line-height:1.35;color:${palette.titleColor};">${escapeHtml(title)}</p>`,
    `      <div style="margin:0;font-size:14px;line-height:1.5;color:${EMAIL_BRAND_TOKENS.inkSecondary};">${bodyHtml}</div>`,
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

function renderCard(content: string): string {
  return [
    `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:16px 0 0 0;background-color:${EMAIL_BRAND_TOKENS.cardBg};border:1px solid ${EMAIL_BRAND_TOKENS.border};border-radius:${EMAIL_BRAND_TOKENS.cardRadius};border-collapse:separate;">`,
    `  <tr><td style="padding:24px;">${content}</td></tr>`,
    `</table>`,
  ].join("\n");
}

function renderFeatures(title: string, features: EmailFeature[]): string {
  if (features.length === 0) return "";

  const cell = (feature?: EmailFeature) =>
    feature
      ? `<td width="50%" valign="top" bgcolor="${EMAIL_BRAND_TOKENS.canvasBg}" style="padding:16px;border-radius:${EMAIL_BRAND_TOKENS.innerRadius};"><div style="font-size:24px;line-height:1;padding-bottom:12px;">${escapeHtml(feature.icon)}</div><div style="font-size:13px;font-weight:600;color:${EMAIL_BRAND_TOKENS.inkPrimary};">${escapeHtml(feature.label)}</div></td>`
      : `<td width="50%"></td>`;

  const rows: string[] = [];
  for (let i = 0; i < features.length; i += 2) {
    rows.push(`<tr>${cell(features[i])}${cell(features[i + 1])}</tr>`);
  }

  const heading = title
    ? `<h2 style="margin:0 0 8px 0;font-family:${EMAIL_DISPLAY_FONT_STACK};font-size:26px;font-weight:400;line-height:1.1;text-transform:uppercase;text-align:center;color:${EMAIL_BRAND_TOKENS.inkPrimary};">${escapeHtml(title)}</h2>`
    : "";

  return renderCard(
    `${heading}<table role="presentation" width="100%" cellspacing="8" cellpadding="0" border="0" style="border-collapse:separate;">${rows.join("")}</table>`,
  );
}

export function renderBaseEmailLayout(input: BaseEmailLayoutInput): string {
  const safePreheader = escapeHtml(input.preheader);
  const safeHeading = escapeHtml(input.heading);
  const safeCtaLabel = input.ctaLabel?.trim()
    ? escapeHtml(input.ctaLabel.trim())
    : "";
  const validCtaUrl = input.ctaUrl ? safeUrl(input.ctaUrl) : "";
  const safeCtaUrl = validCtaUrl ? escapeHtml(validCtaUrl) : "";
  const resolvedSupportEmail = getSupportEmail(input.supportEmail);
  const safeSupportEmail = escapeHtml(resolvedSupportEmail);
  const safeFooterNote = escapeHtml(
    input.footerNote?.trim() ||
      "You received this transactional email regarding your Riff account.",
  );
  const showFallback = input.showFallbackUrl !== false;

  const safeHeroUrl = input.heroImageUrl
    ? escapeHtml(safeUrl(input.heroImageUrl))
    : "";
  const heroImageBlock = safeHeroUrl
    ? `<img src="${safeHeroUrl}" width="512" alt="${escapeHtml(input.heroImageAlt ?? "")}" style="display:block;width:100%;max-width:512px;height:auto;margin:22px auto 0 auto;border:0;border-radius:${EMAIL_BRAND_TOKENS.innerRadius};" />`
    : "";
  const featuresBlock = renderFeatures(
    input.featuresTitle?.trim() ?? "",
    input.features ?? [],
  );
  const promoBlock = input.promo
    ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:16px 0 0 0;border-collapse:separate;"><tr><td bgcolor="${EMAIL_BRAND_TOKENS.brandPrimary}" style="padding:24px;border-radius:${EMAIL_BRAND_TOKENS.cardRadius};color:${EMAIL_BRAND_TOKENS.brandOnPrimary};"><h2 style="margin:0 0 10px 0;font-family:${EMAIL_DISPLAY_FONT_STACK};font-size:30px;font-weight:400;line-height:1.05;text-transform:uppercase;">${escapeHtml(input.promo.title)}</h2><p style="margin:0;font-size:13px;line-height:1.6;">${escapeHtml(input.promo.body)}</p></td></tr></table>`
    : "";

  const detailsBlock =
    input.detailRows && input.detailRows.length > 0
      ? renderDetailRows(input.detailRows)
      : "";

  const fallbackBlock =
    showFallback && safeCtaUrl
      ? `<p style="margin:0;text-align:center;font-size:12px;line-height:1.5;color:${EMAIL_BRAND_TOKENS.inkMuted};word-break:break-all;">If the button doesn&rsquo;t open, paste this link into your browser:<br /><a href="${safeCtaUrl}" target="_blank" rel="noopener noreferrer" style="color:${EMAIL_BRAND_TOKENS.brandPrimary};text-decoration:underline;word-break:break-all;">${safeCtaUrl}</a></p>`
      : "";

  const ctaBlock =
    safeCtaLabel && safeCtaUrl
      ? [
          `<table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="margin:24px auto ${fallbackBlock ? "14px" : "4px"} auto;border-collapse:separate;">`,
          `  <tr>`,
          `    <td align="center" bgcolor="${EMAIL_BRAND_TOKENS.brandPrimary}" style="background-color:${EMAIL_BRAND_TOKENS.brandPrimary};border-radius:${EMAIL_BRAND_TOKENS.pillRadius};">`,
          `      <a href="${safeCtaUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 22px;min-height:44px;box-sizing:border-box;font-family:${EMAIL_FONT_STACK};font-size:14px;font-weight:600;line-height:20px;color:${EMAIL_BRAND_TOKENS.brandOnPrimary};text-decoration:none;border-radius:${EMAIL_BRAND_TOKENS.pillRadius};background-color:${EMAIL_BRAND_TOKENS.brandPrimary};">${safeCtaLabel}</a>`,
          `    </td>`,
          `  </tr>`,
          `</table>`,
          fallbackBlock,
        ]
          .filter(Boolean)
          .join("\n")
      : "";

  return [
    `<!DOCTYPE html>`,
    `<html lang="en">`,
    `<head>`,
    `  <meta charset="utf-8" />`,
    `  <meta name="viewport" content="width=device-width, initial-scale=1.0" />`,
    `  <title>${safeHeading}</title>`,
    `  <link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&amp;display=swap" rel="stylesheet" />`,
    `</head>`,
    `<body style="margin:0;padding:0;background-color:${EMAIL_BRAND_TOKENS.canvasBg};font-family:${EMAIL_FONT_STACK};color:${EMAIL_BRAND_TOKENS.inkSecondary};-webkit-font-smoothing:antialiased;">`,
    `  <div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;color:${EMAIL_BRAND_TOKENS.canvasBg};mso-hide:all;">${safePreheader}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</div>`,
    `  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${EMAIL_BRAND_TOKENS.canvasBg}" style="background-color:${EMAIL_BRAND_TOKENS.canvasBg};border-collapse:collapse;">`,
    `    <tr>`,
    `      <td align="center" style="padding:28px 12px 36px 12px;">`,
    `        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;border-collapse:separate;">`,
    `          <tr>`,
    `            <td align="center" bgcolor="${EMAIL_BRAND_TOKENS.brandPrimary}" style="padding:24px 24px 30px 24px;background-color:${EMAIL_BRAND_TOKENS.brandPrimary};border-radius:${EMAIL_BRAND_TOKENS.cardRadius};">`,
    `              <h1 style="margin:0;font-family:${EMAIL_DISPLAY_FONT_STACK};font-size:44px;font-weight:400;line-height:1.05;text-transform:uppercase;color:${EMAIL_BRAND_TOKENS.brandOnPrimary};">${safeHeading}</h1>`,
    `              ${heroImageBlock}`,
    `            </td>`,
    `          </tr>`,
    `          <tr>`,
    `            <td>`,
    renderCard([input.bodyHtml, detailsBlock, ctaBlock].join("\n")),
    featuresBlock,
    promoBlock,
    `            </td>`,
    `          </tr>`,
    `        </table>`,
    `        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;border-collapse:collapse;">`,
    `          <tr>`,
    `            <td style="padding:24px 8px 0 8px;">`,
    `              <div style="margin:0 0 8px 0;font-size:34px;font-weight:700;letter-spacing:-0.05em;color:${EMAIL_BRAND_TOKENS.brandPrimary};">riff.</div>`,
    `              <p style="margin:0;font-family:${EMAIL_FONT_STACK};font-size:12px;line-height:1.5;color:${EMAIL_BRAND_TOKENS.inkMuted};">${safeFooterNote} Need help? <a href="mailto:${safeSupportEmail}" style="color:${EMAIL_BRAND_TOKENS.brandPrimary};text-decoration:underline;">${safeSupportEmail}</a></p>`,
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
