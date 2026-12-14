import {
  EMAIL_BRAND_TOKENS,
  buildTextFooter,
  escapeHtml,
  formatParagraphs,
  renderBaseEmailLayout,
  renderCalloutBox,
  renderDetailRows,
  safeUrl,
  sanitizeHeaderText,
  type RenderedEmailTemplate,
} from "./layout";

export interface PayoutStatusTemplateInput {
  vendorName: string;
  amountNgn: number;
  status: "PAID" | "FAILED";
  reference: string;
  reason?: string;
  dashboardUrl: string;
}

export interface PlanExpiryTemplateInput {
  vendorName: string;
  planName: string;
  daysRemaining: number;
  billingUrl: string;
}

export interface ModerationReportAlertTemplateInput {
  recipientName: string;
  storeName: string;
  reportCount: number;
  adminOrStoreUrl: string;
}

function formatAmountNgn(amountNgn: number): string {
  const safeAmount = Number.isFinite(amountNgn) ? amountNgn : 0;
  return `NGN ${safeAmount.toLocaleString("en-NG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function buildPayoutStatusTemplate(
  input: PayoutStatusTemplateInput,
): RenderedEmailTemplate {
  const rawReference = sanitizeHeaderText(input.reference) || "N/A";
  const formattedAmount = formatAmountNgn(input.amountNgn);
  const safeAmount = escapeHtml(formattedAmount);
  const trimmedReason = input.reason?.trim() || "";
  const isPaid = input.status === "PAID";
  const footerNote =
    "You received this billing alert regarding payout activity on your Riff vendor account.";

  const detailRows = [
    { label: "Amount", value: formattedAmount },
    { label: "Reference", value: rawReference },
    { label: "Status", value: isPaid ? "Paid" : "Failed" },
  ];

  const leadParagraph = isPaid
    ? `<p style="margin:0;color:${EMAIL_BRAND_TOKENS.inkSecondary};font-size:15px;line-height:1.55;">Your payout of <strong style="color:${EMAIL_BRAND_TOKENS.inkPrimary};">${safeAmount}</strong> has been sent to your settlement account.</p>`
    : `<p style="margin:0;color:${EMAIL_BRAND_TOKENS.inkSecondary};font-size:15px;line-height:1.55;">Your payout of <strong style="color:${EMAIL_BRAND_TOKENS.inkPrimary};">${safeAmount}</strong> failed. Review your payout details and retry.</p>`;

  const failedCallout = !isPaid
    ? renderCalloutBox({
        title: "Why this failed",
        tone: "danger",
        bodyHtml: trimmedReason
          ? formatParagraphs(trimmedReason)
          : `<p style="margin:0;color:${EMAIL_BRAND_TOKENS.inkSecondary};font-size:14px;line-height:1.5;">Check your bank payout details in the dashboard so we can retry settlement.</p>`,
      })
    : "";

  const bodyHtml = isPaid
    ? leadParagraph
    : [leadParagraph, renderDetailRows(detailRows), failedCallout].join("\n");

  const heading = isPaid ? "Payout sent" : "Payout failed";
  const ctaLabel = isPaid ? "View payouts" : "Update payout settings";
  const subject = isPaid
    ? `Payout sent: ${formattedAmount} (${rawReference})`
    : `Payout failed: ${formattedAmount} (${rawReference})`;

  const htmlContent = renderBaseEmailLayout({
    preheader: subject,
    heading,
    badgeText: isPaid ? "Payout Paid" : "Payout Failed",
    badgeTone: isPaid ? "success" : "danger",
    bodyHtml,
    detailRows: isPaid ? detailRows : undefined,
    ctaLabel,
    ctaUrl: input.dashboardUrl,
    showFallbackUrl: false,
    footerNote,
  });

  const validDashboardUrl = safeUrl(input.dashboardUrl);
  const textLines = [
    heading,
    "",
    isPaid
      ? `Your payout of ${formattedAmount} has been sent to your settlement account.`
      : `Your payout of ${formattedAmount} failed. Review your payout details and retry.`,
    "",
    `Amount: ${formattedAmount}`,
    `Reference: ${rawReference}`,
    `Status: ${isPaid ? "Paid" : "Failed"}`,
  ];
  if (!isPaid && trimmedReason) {
    textLines.push("", `Reason: ${trimmedReason}`);
  }
  if (validDashboardUrl) {
    textLines.push("", `${ctaLabel}:`, validDashboardUrl);
  }
  textLines.push("", buildTextFooter(footerNote));

  return {
    subject,
    htmlContent,
    textContent: textLines.join("\n"),
    category: "BILLING",
    templateKey: "payout_status",
    priority: "P1_HIGH",
  };
}

export function buildPlanExpiryTemplate(
  input: PlanExpiryTemplateInput,
): RenderedEmailTemplate {
  const rawPlanName = sanitizeHeaderText(input.planName) || "Riff";
  const days = Math.floor(input.daysRemaining);
  const isUrgent = days <= 1;
  const footerNote =
    "You received this billing notice because you manage an active subscription on Riff.";

  let subject: string;
  let heading: string;
  let summary: string;
  let expiryLabel: string;

  if (days <= 0) {
    subject = `Action required: ${rawPlanName} plan expired`;
    heading = "Subscription renewal required";
    summary = `Your ${rawPlanName} subscription expires today or has expired. Renew now to avoid storefront disruption.`;
    expiryLabel = "Today / expired";
  } else if (days === 1) {
    subject = `Reminder: ${rawPlanName} plan expires in 1 day`;
    heading = "Your plan expires in 1 day";
    summary = `Your ${rawPlanName} subscription expires in 1 day. Renew now to keep your storefront active.`;
    expiryLabel = "In 1 day";
  } else {
    subject = `Reminder: ${rawPlanName} plan expires in ${days} days`;
    heading = `Your plan expires in ${days} days`;
    summary = `Your ${rawPlanName} subscription expires in ${days} days. Renew ahead of time to avoid interruption.`;
    expiryLabel = `In ${days} days`;
  }

  const bodyHtml = `<p style="margin:0;color:${EMAIL_BRAND_TOKENS.inkSecondary};font-size:15px;line-height:1.55;">${escapeHtml(summary)}</p>`;

  const htmlContent = renderBaseEmailLayout({
    preheader: subject,
    heading,
    badgeText: isUrgent ? "Urgent Renewal" : "Plan Expiring",
    badgeTone: isUrgent ? "danger" : "warning",
    bodyHtml,
    detailRows: [
      { label: "Plan", value: rawPlanName },
      { label: "Renewal", value: expiryLabel },
    ],
    ctaLabel: "Renew subscription",
    ctaUrl: input.billingUrl,
    showFallbackUrl: false,
    footerNote,
  });

  const validBillingUrl = safeUrl(input.billingUrl);
  const textContent = [
    heading,
    "",
    summary,
    "",
    `Plan: ${rawPlanName}`,
    `Renewal: ${expiryLabel}`,
    ...(validBillingUrl ? ["", "Renew subscription:", validBillingUrl] : []),
    "",
    buildTextFooter(footerNote),
  ].join("\n");

  return {
    subject,
    htmlContent,
    textContent,
    category: "BILLING",
    templateKey: "plan_expiry_warning",
    priority: "P1_HIGH",
  };
}

export function buildModerationReportAlertTemplate(
  input: ModerationReportAlertTemplateInput,
): RenderedEmailTemplate {
  const rawStoreName = sanitizeHeaderText(input.storeName) || "Store";
  const safeCount = Math.max(1, Math.floor(input.reportCount));
  const reportNoun = safeCount === 1 ? "report" : "reports";
  const safeStoreName = escapeHtml(rawStoreName);
  const footerNote =
    "You received this moderation alert because a store on Riff crossed a buyer-report threshold.";

  const bodyHtml = `<p style="margin:0;color:${EMAIL_BRAND_TOKENS.inkSecondary};font-size:15px;line-height:1.55;"><strong>${safeStoreName}</strong> has reached ${safeCount} buyer ${reportNoun} and requires moderation review.</p>`;

  const subject = `Moderation alert: ${rawStoreName} (${safeCount} ${reportNoun})`;

  const htmlContent = renderBaseEmailLayout({
    preheader: `${rawStoreName} has ${safeCount} ${reportNoun} pending review.`,
    heading: "Moderation report alert",
    badgeText: "Moderation Alert",
    badgeTone: "danger",
    bodyHtml,
    detailRows: [
      { label: "Store", value: rawStoreName },
      { label: "Active reports", value: String(safeCount) },
    ],
    ctaLabel: "Review reports",
    ctaUrl: input.adminOrStoreUrl,
    showFallbackUrl: false,
    footerNote,
  });

  const validAdminOrStoreUrl = safeUrl(input.adminOrStoreUrl);
  const textContent = [
    "Moderation report alert",
    "",
    `${rawStoreName} has reached ${safeCount} buyer ${reportNoun} and requires moderation review.`,
    "",
    `Store: ${rawStoreName}`,
    `Active reports: ${safeCount}`,
    ...(validAdminOrStoreUrl ? ["", "Review reports:", validAdminOrStoreUrl] : []),
    "",
    buildTextFooter(footerNote),
  ].join("\n");

  return {
    subject,
    htmlContent,
    textContent,
    category: "MODERATION",
    templateKey: "moderation_report_alert",
    priority: "P1_HIGH",
  };
}
