import {
  buildTextFooter,
  escapeHtml,
  formatParagraphs,
  renderBaseEmailLayout,
  renderCalloutBox,
  sanitizeHeaderText,
  sanitizeUrl,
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
  const rawVendorName = input.vendorName.trim() || "Vendor";
  const rawReference = sanitizeHeaderText(input.reference) || "N/A";
  const formattedAmount = formatAmountNgn(input.amountNgn);
  const safeVendorName = escapeHtml(rawVendorName);
  const safeReference = escapeHtml(rawReference);
  const safeAmount = escapeHtml(formattedAmount);
  const trimmedReason = input.reason?.trim();
  const isPaid = input.status === "PAID";
  const footerNote =
    "You received this billing alert regarding payout activity on your Riff vendor account.";

  const summaryBox = isPaid
    ? renderCalloutBox({
        title: "Payout settled",
        tone: "neutral",
        bodyHtml: [
          `<p style="margin:0 0 4px 0;color:#1E293B;font-size:14px;line-height:1.55;"><strong>Amount:</strong> ${safeAmount}</p>`,
          `<p style="margin:0;color:#1E293B;font-size:14px;line-height:1.55;"><strong>Reference:</strong> ${safeReference}</p>`,
        ].join("\n"),
      })
    : renderCalloutBox({
        title: "Payout failed",
        tone: "danger",
        bodyHtml: [
          `<p style="margin:0 0 4px 0;color:#1E293B;font-size:14px;line-height:1.55;"><strong>Amount:</strong> ${safeAmount}</p>`,
          `<p style="margin:0 0 6px 0;color:#1E293B;font-size:14px;line-height:1.55;"><strong>Reference:</strong> ${safeReference}</p>`,
          trimmedReason
            ? formatParagraphs(trimmedReason)
            : `<p style="margin:0;color:#1E293B;font-size:14px;line-height:1.55;">Please review your bank payout details in the dashboard so we can retry your settlement.</p>`,
        ].join("\n"),
      });

  const leadTextHtml = isPaid
    ? `<p style="margin:0 0 14px 0;color:#334155;font-size:15px;line-height:1.6;">Your payout of <strong>${safeAmount}</strong> has been sent to your settlement account.</p>`
    : `<p style="margin:0 0 14px 0;color:#334155;font-size:15px;line-height:1.6;">We were unable to complete your payout of <strong>${safeAmount}</strong>. Please inspect your payout settings and retry.</p>`;

  const bodyHtml = [
    `<p style="margin:0 0 14px 0;color:#334155;font-size:15px;line-height:1.6;">Hi ${safeVendorName},</p>`,
    leadTextHtml,
    summaryBox,
  ].join("\n");

  const subject = isPaid
    ? `Payout sent: ${formattedAmount} (${rawReference})`
    : `Payout failed: ${formattedAmount} (${rawReference})`;

  const htmlContent = renderBaseEmailLayout({
    preheader: subject,
    heading: isPaid ? "Payout completed" : "Payout failed",
    badgeText: isPaid ? "Payout Paid" : "Payout Failed",
    badgeTone: isPaid ? "success" : "danger",
    bodyHtml,
    ctaLabel: isPaid ? "View Payouts" : "Fix Payout Settings",
    ctaUrl: input.dashboardUrl,
    footerNote,
  });

  const textLines = [
    `Hi ${rawVendorName},`,
    "",
    isPaid
      ? `Your payout of ${formattedAmount} has been sent to your settlement account.`
      : `We were unable to complete your payout of ${formattedAmount}.`,
    `Reference: ${rawReference}`,
  ];
  if (!isPaid && trimmedReason) {
    textLines.push(`Reason: ${trimmedReason}`);
  }
  const safeDashboardUrl = sanitizeUrl(input.dashboardUrl);
  if (safeDashboardUrl) {
    textLines.push(
      "",
      `${isPaid ? "View Payouts" : "Fix Payout Settings"}: ${safeDashboardUrl}`,
    );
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
  const rawVendorName = input.vendorName.trim() || "Vendor";
  const rawPlanName = sanitizeHeaderText(input.planName) || "Riff";
  const days = Math.floor(input.daysRemaining);
  const safeVendorName = escapeHtml(rawVendorName);
  const safePlanName = escapeHtml(rawPlanName);
  const isUrgent = days <= 1;
  const footerNote =
    "You received this billing notice because you manage an active subscription on Riff.";

  let subject: string;
  let timeframeCopy: string;
  let calloutTitle: string;

  if (days <= 0) {
    subject = `Action required: your ${rawPlanName} plan expires today / has expired`;
    timeframeCopy = `Your ${rawPlanName} subscription expires today or has expired. Renew now to prevent disruption to your storefront features.`;
    calloutTitle = "Subscription renewal required immediately";
  } else if (days === 1) {
    subject = `Reminder: your ${rawPlanName} plan expires in 1 day`;
    timeframeCopy = `Your ${rawPlanName} subscription expires in 1 day. Renew now to keep your storefront and vendor tools uninterrupted.`;
    calloutTitle = "Expires in 1 day";
  } else {
    subject = `Reminder: your ${rawPlanName} plan expires in ${days} days`;
    timeframeCopy = `Your ${rawPlanName} subscription expires in ${days} days. Renew ahead of time to keep your storefront running smoothly.`;
    calloutTitle = `Expires in ${days} days`;
  }

  const calloutHtml = renderCalloutBox({
    title: calloutTitle,
    tone: isUrgent ? "danger" : "warning",
    bodyHtml: `<p style="margin:0;color:#1E293B;font-size:14px;line-height:1.55;">Plan: <strong>${safePlanName}</strong></p>`,
  });

  const bodyHtml = [
    `<p style="margin:0 0 14px 0;color:#334155;font-size:15px;line-height:1.6;">Hi ${safeVendorName},</p>`,
    `<p style="margin:0 0 14px 0;color:#334155;font-size:15px;line-height:1.6;">${escapeHtml(timeframeCopy)}</p>`,
    calloutHtml,
  ].join("\n");

  const htmlContent = renderBaseEmailLayout({
    preheader: subject,
    heading: "Subscription renewal reminder",
    badgeText: isUrgent ? "Urgent Renewal" : "Plan Expiring",
    badgeTone: isUrgent ? "danger" : "warning",
    bodyHtml,
    ctaLabel: "Renew Subscription",
    ctaUrl: input.billingUrl,
    footerNote,
  });

  const safeBillingUrl = sanitizeUrl(input.billingUrl);
  const textContent = [
    `Hi ${rawVendorName},`,
    "",
    timeframeCopy,
    `Plan: ${rawPlanName}`,
    ...(safeBillingUrl ? ["", `Renew Subscription: ${safeBillingUrl}`] : []),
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
  const rawRecipientName = input.recipientName.trim() || "Team";
  const rawStoreName = sanitizeHeaderText(input.storeName) || "Store";
  const safeCount = Math.max(1, Math.floor(input.reportCount));
  const reportNoun = safeCount === 1 ? "report" : "reports";
  const safeRecipientName = escapeHtml(rawRecipientName);
  const safeStoreName = escapeHtml(rawStoreName);
  const footerNote =
    "You received this moderation alert because a store on Riff crossed a buyer-report threshold.";

  const alertBox = renderCalloutBox({
    title: `${safeCount} ${reportNoun} flagged for ${rawStoreName}`,
    tone: "danger",
    bodyHtml: `<p style="margin:0;color:#1E293B;font-size:14px;line-height:1.55;"><strong>Store:</strong> ${safeStoreName}<br /><strong>Active reports:</strong> ${safeCount}</p>`,
  });

  const bodyHtml = [
    `<p style="margin:0 0 14px 0;color:#334155;font-size:15px;line-height:1.6;">Hi ${safeRecipientName},</p>`,
    `<p style="margin:0 0 14px 0;color:#334155;font-size:15px;line-height:1.6;"><strong>${safeStoreName}</strong> has accumulated <strong>${safeCount} ${reportNoun}</strong> and requires prompt moderation review.</p>`,
    alertBox,
  ].join("\n");

  const subject = `Moderation alert: ${rawStoreName} (${safeCount} ${reportNoun})`;

  const htmlContent = renderBaseEmailLayout({
    preheader: `${rawStoreName} has ${safeCount} ${reportNoun} pending review.`,
    heading: "Moderation report alert",
    badgeText: "Moderation Alert",
    badgeTone: "danger",
    bodyHtml,
    ctaLabel: "Review Reports",
    ctaUrl: input.adminOrStoreUrl,
    footerNote,
  });

  const safeAdminOrStoreUrl = sanitizeUrl(input.adminOrStoreUrl);
  const textContent = [
    `Hi ${rawRecipientName},`,
    "",
    `${rawStoreName} has accumulated ${safeCount} ${reportNoun} and requires prompt moderation review.`,
    ...(safeAdminOrStoreUrl ? ["", `Review Reports: ${safeAdminOrStoreUrl}`] : []),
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
