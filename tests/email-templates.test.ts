import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  buildPasswordResetTemplate,
  buildSecurityAlertTemplate,
  buildVerifyEmailTemplate,
  buildWelcomeVendorTemplate,
} from "@/src/lib/email/templates/auth";
import {
  buildAdminDirectNoticeTemplate,
  buildVendorStatusTemplate,
} from "@/src/lib/email/templates/admin-vendor";
import {
  buildModerationReportAlertTemplate,
  buildPayoutStatusTemplate,
  buildPlanExpiryTemplate,
} from "@/src/lib/email/templates/critical-alerts";
import {
  EMAIL_BRAND_TOKENS,
  formatParagraphs,
  safeUrl,
} from "@/src/lib/email/templates/layout";
import { buildInvoiceEmailHtml } from "@/src/lib/invoices/email";
import type { InvoiceData } from "@/src/lib/invoices/invoice.types";

function assertResponsiveEmailHygiene(html: string, label: string) {
  assert.match(html, /<!DOCTYPE html>/, `${label}: missing DOCTYPE`);
  assert.match(
    html,
    /name="viewport" content="width=device-width, initial-scale=1\.0"/,
    `${label}: missing viewport meta`,
  );
  assert.match(
    html,
    /name="x-apple-disable-message-reformatting"/,
    `${label}: missing Apple Mail reformatting meta`,
  );
  assert.match(
    html,
    /name="format-detection"/,
    `${label}: missing iOS format-detection meta`,
  );
  assert.match(
    html,
    /@media only screen and \(max-width: 600px\)/,
    `${label}: missing 600px responsive media query`,
  );
  assert.match(
    html,
    /@media only screen and \(max-width: 480px\)/,
    `${label}: missing 480px detail stacking media query`,
  );
  assert.match(
    html,
    /<!--\[if mso\]>/,
    `${label}: missing Outlook MSO wrapper`,
  );
  assert.doesNotMatch(
    html,
    /Bebas Neue/i,
    `${label}: should not load Bebas Neue`,
  );
  assert.match(
    html,
    new RegExp(EMAIL_BRAND_TOKENS.canvasBg, "i"),
    `${label}: missing canvas background token`,
  );
  assert.match(
    html,
    new RegExp(EMAIL_BRAND_TOKENS.cardBg, "i"),
    `${label}: missing card background token`,
  );
}

describe("Riff transactional email templates", () => {
  it("renders verify email with greeting, status pill, responsive shell, and fallback link", () => {
    const rendered = buildVerifyEmailTemplate({
      recipientName: "Adaeze Okafor",
      verifyUrl: "https://riff.shop/verify-email?token=abc123",
      expiresMinutes: 1440,
    });

    assertResponsiveEmailHygiene(rendered.htmlContent, "verify_email");
    assert.match(rendered.htmlContent, /Hi Adaeze,/);
    assert.match(rendered.htmlContent, /Verify Email/);
    assert.match(rendered.htmlContent, /24 hours/);
    assert.match(
      rendered.htmlContent,
      /https:\/\/riff\.shop\/verify-email\?token=abc123/,
    );
    assert.match(rendered.htmlContent, /logo-orange\.png/);
    assert.match(rendered.htmlContent, /width="47"/);
    assert.match(rendered.htmlContent, /height="36"/);
    assert.match(rendered.htmlContent, /alt="Riff"/);
    assert.match(rendered.textContent, /Hi Adaeze,/);
  });

  it("renders welcome vendor email with next-steps checklist and store detail", () => {
    const rendered = buildWelcomeVendorTemplate({
      recipientName: "Chidi Mensah",
      storeName: "Kano Leather Works",
      dashboardUrl: "https://riff.shop/dashboard",
    });

    assertResponsiveEmailHygiene(rendered.htmlContent, "welcome_vendor");
    assert.match(rendered.htmlContent, /Hi Chidi,/);
    assert.match(rendered.htmlContent, /Account Ready/);
    assert.match(rendered.htmlContent, /Kano Leather Works/);
    assert.match(rendered.htmlContent, /Next steps/);
    assert.match(rendered.htmlContent, /Add your first products/);
    assert.match(rendered.htmlContent, /Open dashboard/);
  });

  it("renders password reset and security alert templates safely", () => {
    const reset = buildPasswordResetTemplate({
      recipientName: "Tunde <script>alert(1)</script>",
      resetUrl: "https://riff.shop/reset?token=xyz",
      expiresMinutes: 30,
    });

    assertResponsiveEmailHygiene(reset.htmlContent, "password_reset");
    assert.doesNotMatch(reset.htmlContent, /<script>/);
    assert.match(reset.htmlContent, /Password Reset/);
    assert.match(reset.htmlContent, /30 minutes/);

    const alert = buildSecurityAlertTemplate({
      recipientName: "Tunde",
      eventTitle: "Password changed",
      occurredAt: new Date("2026-12-14T22:00:00Z"),
    });

    assertResponsiveEmailHygiene(alert.htmlContent, "security_alert");
    assert.match(alert.htmlContent, /Security Alert/);
    assert.match(alert.htmlContent, /Password changed/);
    assert.match(alert.htmlContent, /Didn&#39;t recognize this activity\?/);
  });

  it("renders vendor status variants and avoids duplicate greeting on admin notices", () => {
    for (const status of [
      "APPROVED",
      "FLAGGED",
      "SUSPENDED",
      "REINSTATED",
    ] as const) {
      const rendered = buildVendorStatusTemplate({
        vendorName: "Bola Ade",
        storeName: "Lagos Loom",
        status,
        reason: "Uploaded documentation verified.",
        actionUrl: "https://riff.shop/dashboard",
      });
      assertResponsiveEmailHygiene(rendered.htmlContent, `vendor_${status}`);
      assert.match(rendered.htmlContent, /Hi Bola,/);
      assert.match(rendered.htmlContent, /Lagos Loom/);
    }

    const withOwnGreeting = buildAdminDirectNoticeTemplate({
      vendorName: "Praise",
      subject: "Connectivity test",
      messageBody: "Hi Praise,\n\nEverything is connected.",
    });
    assertResponsiveEmailHygiene(
      withOwnGreeting.htmlContent,
      "admin_notice_own_greeting",
    );
    const greetingMatches =
      withOwnGreeting.htmlContent.match(/Hi Praise,/g) ?? [];
    assert.equal(
      greetingMatches.length,
      1,
      "should not duplicate greeting when messageBody already starts with one",
    );

    const withoutOwnGreeting = buildAdminDirectNoticeTemplate({
      vendorName: "Praise",
      storeName: "Studio Lagos",
      subject: "Payout schedule update",
      messageBody: "Settlements now clear every morning at 9am WAT.",
      ctaLabel: "Read update",
      ctaUrl: "https://riff.shop/dashboard",
    });
    assert.match(withoutOwnGreeting.htmlContent, /Hi Praise,/);
    assert.match(withoutOwnGreeting.htmlContent, /Read update/);
  });

  it("renders critical alert templates with metric heroes and sanitized URLs", () => {
    const payoutPaid = buildPayoutStatusTemplate({
      vendorName: "Ngozi",
      amountNgn: 185000,
      status: "PAID",
      reference: "PAY-20261214-8821",
      dashboardUrl: "https://riff.shop/dashboard/payments",
    });
    assertResponsiveEmailHygiene(payoutPaid.htmlContent, "payout_paid");
    assert.match(payoutPaid.htmlContent, /Payout Paid/);
    assert.match(payoutPaid.htmlContent, /NGN 185,000\.00/);
    assert.match(payoutPaid.htmlContent, /PAY-20261214-8821/);

    const payoutFailed = buildPayoutStatusTemplate({
      vendorName: "Ngozi",
      amountNgn: 42500,
      status: "FAILED",
      reference: "PAY-20261214-9902",
      reason: "Invalid bank account number.",
      dashboardUrl: "https://riff.shop/dashboard/payments",
    });
    assertResponsiveEmailHygiene(payoutFailed.htmlContent, "payout_failed");
    assert.match(payoutFailed.htmlContent, /Why this payout failed/);
    assert.match(payoutFailed.htmlContent, /Invalid bank account number\./);

    const expiry = buildPlanExpiryTemplate({
      vendorName: "Ngozi",
      planName: "Pro",
      daysRemaining: 1,
      billingUrl: "https://riff.shop/dashboard/billing",
    });
    assertResponsiveEmailHygiene(expiry.htmlContent, "plan_expiry");
    assert.match(expiry.htmlContent, /Urgent Renewal/);
    assert.match(expiry.htmlContent, /1 day left/);

    const moderation = buildModerationReportAlertTemplate({
      recipientName: "Admin",
      storeName: "Quick Mart",
      reportCount: 3,
      adminOrStoreUrl: "https://riff.shop/admin/stores/123",
    });
    assertResponsiveEmailHygiene(moderation.htmlContent, "moderation_alert");
    assert.match(moderation.htmlContent, /Moderation Alert/);
    assert.match(moderation.htmlContent, /Quick Mart/);
  });

  it("renders store-branded invoice email with line items, dual pill CTAs, and no Riff hardcoding", () => {
    const invoice: InvoiceData = {
      id: "inv_01",
      number: "INV-2026-0042",
      status: "issued",
      paymentStatus: "unpaid",
      currency: "NGN",
      subtotal: 45000,
      discount: 0,
      tax: 0,
      shippingFee: 3500,
      total: 48500,
      amountPaid: 0,
      amountDue: 48500,
      notes: null,
      issueDate: "2026-12-14T10:00:00.000Z",
      dueDate: "2026-12-21T10:00:00.000Z",
      emailSentAt: null,
      order: {
        id: "ord_99112233",
        reference: "ORD-8821",
        status: "pending",
        createdAt: "2026-12-14T10:00:00.000Z",
      },
      store: {
        name: "Atelier Eko",
        slug: "atelier-eko",
        logo: "https://cdn.example.com/atelier-eko.png",
        address: "12 Admiralty Way, Lekki",
        location: "Lagos",
        phone: "+2348000000000",
        email: "orders@ateliereko.ng",
        website: "https://ateliereko.ng",
      },
      customer: {
        name: "Seyi Balogun",
        phone: "+2348011111111",
        email: "seyi@example.com",
        address: "Victoria Island, Lagos",
      },
      delivery: { location: "Lagos Island", fee: 3500 },
      payment: { provider: null, reference: null, paidAt: null },
      items: [
        {
          id: "item_1",
          productId: "prod_1",
          name: "Handwoven Linen Overshirt",
          option: "Size L · Sand",
          quantity: 1,
          unitPrice: 32000,
          listPrice: 32000,
          lineDiscount: 0,
          lineTotal: 32000,
        },
        {
          id: "item_2",
          productId: "prod_2",
          name: "Terracotta Ceramic Mug",
          option: null,
          quantity: 2,
          unitPrice: 6500,
          listPrice: 6500,
          lineDiscount: 0,
          lineTotal: 13000,
        },
      ],
    };

    const html = buildInvoiceEmailHtml(
      invoice,
      "https://ateliereko.ng/invoices/inv_01?sig=abc",
      "https://ateliereko.ng/api/invoices/inv_01/pdf?sig=abc",
    );

    assertResponsiveEmailHygiene(html, "invoice_email");
    assert.match(html, /Atelier Eko/);
    assert.match(html, /Hi Seyi,/);
    assert.match(html, /INV-2026-0042/);
    assert.match(html, /Handwoven Linen Overshirt/);
    assert.match(html, /View invoice/);
    assert.match(html, /Download PDF/);
    assert.doesNotMatch(html, /riff<span/i);
    assert.doesNotMatch(html, /logo-orange\.png/i);
  });

  it("sanitizes unsafe URLs and strips trailing paragraph margin cleanly", () => {
    assert.equal(safeUrl("javascript:alert(1)"), "");
    assert.equal(safeUrl("data:text/html,hi"), "");
    assert.equal(safeUrl("https://riff.shop/ok"), "https://riff.shop/ok");

    const paragraphs = formatParagraphs("First paragraph.\n\nSecond paragraph.");
    assert.match(paragraphs, /margin:0 0 12px 0;.*First paragraph\./);
    assert.match(paragraphs, /margin:0 0 0 0;.*Second paragraph\./);
  });
});
