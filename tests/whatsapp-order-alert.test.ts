import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  buildStoreOrderAlertPayload,
  formatOrderItemsSummary,
  isWhatsAppCloudEnabled,
  normalizeSellerNotifications,
  normalizeWhatsAppRecipient,
  resolveVendorAlertPhone,
  sanitizeWhatsAppParam,
  sendVendorOrderWhatsAppAlert,
  wantsNewOrderNotifications,
} from "@/src/lib/whatsapp/cloud-order-alert";
import {
  buildProductWhatsAppShareUrl,
  buildWhatsAppOrderPaymentMessage,
  buildWhatsAppShareUrl,
} from "@/src/lib/whatsapp";

const ENV_KEYS = [
  "PLATFORM_MODE",
  "WHATSAPP_CLOUD_ENABLED",
  "WHATSAPP_ACCESS_TOKEN",
  "WHATSAPP_PHONE_NUMBER_ID",
  "WHATSAPP_WABA_ID",
  "WHATSAPP_API_VERSION",
  "WHATSAPP_ORDER_TEMPLATE_NAME",
  "WHATSAPP_ORDER_TEMPLATE_LANG",
] as const;

const originalEnv: Record<string, string | undefined> = Object.fromEntries(
  ENV_KEYS.map((key) => [key, process.env[key]]),
);
const originalFetch = globalThis.fetch;

afterEach(() => {
  for (const key of ENV_KEYS) {
    const prev = originalEnv[key];
    if (prev === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = prev;
    }
  }
  globalThis.fetch = originalFetch;
});

describe("normalizeWhatsAppRecipient", () => {
  it("converts local Nigerian numbers starting with 0 to 234...", () => {
    assert.equal(normalizeWhatsAppRecipient("08031234567"), "2348031234567");
    assert.equal(normalizeWhatsAppRecipient("07012345678"), "2347012345678");
    assert.equal(normalizeWhatsAppRecipient("08123456789"), "2348123456789");
    assert.equal(normalizeWhatsAppRecipient("09098765432"), "2349098765432");
    assert.equal(normalizeWhatsAppRecipient("09151112222"), "2349151112222");
    assert.equal(normalizeWhatsAppRecipient("(0803) 123-4567"), "2348031234567");
  });

  it("strips formatting and leading + from international numbers", () => {
    assert.equal(normalizeWhatsAppRecipient("+234 803-123-4567"), "2348031234567");
    assert.equal(normalizeWhatsAppRecipient("2348031234567"), "2348031234567");
    assert.equal(normalizeWhatsAppRecipient("+1 (415) 555-2671"), "14155552671");
  });

  it("returns null for invalid, truncated, overlong, or empty inputs", () => {
    assert.equal(normalizeWhatsAppRecipient(null), null);
    assert.equal(normalizeWhatsAppRecipient(undefined), null);
    assert.equal(normalizeWhatsAppRecipient(""), null);
    assert.equal(normalizeWhatsAppRecipient("   "), null);
    assert.equal(normalizeWhatsAppRecipient("0803123456"), null); // 10 digits starting with 0
    assert.equal(normalizeWhatsAppRecipient("00000000000"), null);
    assert.equal(normalizeWhatsAppRecipient("12345"), null);
    assert.equal(normalizeWhatsAppRecipient("1234567890123456"), null); // 16 digits
    assert.equal(normalizeWhatsAppRecipient("+234-abc-123456"), null);
  });
});

describe("sanitizeWhatsAppParam", () => {
  it("replaces newlines and tabs with ', ', collapses whitespace, and avoids 4+ spaces", () => {
    const raw = "12 Allen Ave,\r\nIkeja\tLagos     Nigeria\n\nLandmark:  Shoprite";
    const cleaned = sanitizeWhatsAppParam(raw);

    assert.equal(
      cleaned,
      "12 Allen Ave, Ikeja, Lagos Nigeria, Landmark: Shoprite",
    );
    assert.equal(/[\r\n\t]/.test(cleaned), false);
    assert.equal(/ {4,}/.test(cleaned), false);
  });

  it("falls back to 'Not provided' for empty or whitespace/control-only strings", () => {
    assert.equal(sanitizeWhatsAppParam(""), "Not provided");
    assert.equal(sanitizeWhatsAppParam("   \n\t\r  "), "Not provided");
    assert.equal(sanitizeWhatsAppParam(null), "Not provided");
    assert.equal(sanitizeWhatsAppParam(undefined), "Not provided");
  });

  it("truncates cleanly to maxLength with ellipsis", () => {
    const longText = "A".repeat(200);
    const truncated = sanitizeWhatsAppParam(longText, 160);
    assert.equal(truncated.length, 160);
    assert.equal(truncated.endsWith("..."), true);
  });
});

describe("formatOrderItemsSummary", () => {
  it("formats up to 3 items with optional variant and appends (+N more) when >3 items", () => {
    const summary = formatOrderItemsSummary([
      { quantity: 2, name: "Silk Scarf", option: "Emerald" },
      { quantity: 1, name: "Linen Tote", option: null },
      { quantity: 3, name: "Beaded Bracelet", option: "Gold" },
      { quantity: 1, name: "Bucket Hat", option: "Black" },
      { quantity: 2, name: "Anklet", option: "" },
    ]);

    assert.equal(
      summary,
      "2x Silk Scarf (Emerald), 1x Linen Tote, 3x Beaded Bracelet (Gold) (+2 more)",
    );
    assert.equal(summary.length <= 180, true);
    assert.equal(/[\r\n\t]/.test(summary), false);
  });

  it("caps long multi-item summaries at 180 characters while keeping (+N more)", () => {
    const summary = formatOrderItemsSummary([
      {
        quantity: 1,
        name: "Handwoven Adire Bubu Gown With Detailed Embroidery Edition",
        option: "Indigo Blue",
      },
      {
        quantity: 2,
        name: "Luxury Leather Crossbody Messenger Bag Limited Run",
        option: "Chestnut",
      },
      {
        quantity: 1,
        name: "Artisanal Shea Butter Body Balm Jar",
        option: "250ml",
      },
      { quantity: 4, name: "Extra Item", option: "Small" },
    ]);

    assert.equal(summary.length <= 180, true);
    assert.equal(summary.endsWith("(+1 more)"), true);
  });
});

describe("buildStoreOrderAlertPayload", () => {
  it("builds exact 7-parameter body and dynamic URL button payload without double #", () => {
    const payload = buildStoreOrderAlertPayload({
      to: "08031234567",
      orderId: "cm9order123xyz",
      orderReference: "#SEX1733425200_123456",
      storeName: "Kemi\nStyles",
      totalAmount: "24500.00",
      currency: "NGN",
      paymentStatus: "paid",
      paymentMethod: "online",
      customerName: "Amina Bello",
      customerPhone: "08031234567",
      items: [
        { quantity: 2, name: "Adire Kimono", option: "Size M" },
        { quantity: 1, name: "Straw Hat", option: null },
      ],
      deliveryAddress: "14 Admiralty Way\nLekki Phase 1\tLagos",
      templateName: "store_new_order_alert",
      templateLang: "en",
    });

    assert.equal(payload.messaging_product, "whatsapp");
    assert.equal(payload.to, "2348031234567");
    assert.equal(payload.type, "template");
    assert.equal(payload.template.name, "store_new_order_alert");
    assert.equal(payload.template.language.code, "en");
    assert.equal(payload.template.components.length, 2);

    const [body, button] = payload.template.components;
    assert.equal(body.type, "body");
    assert.equal(body.parameters.length, 7);
    assert.deepEqual(
      body.parameters.map((p) => p.text),
      [
        "Kemi, Styles",
        "SEX1733425200_123456",
        "₦24,500",
        "Paid Online",
        "Amina Bello (+2348031234567)",
        "2x Adire Kimono (Size M), 1x Straw Hat",
        "14 Admiralty Way, Lekki Phase 1, Lagos",
      ],
    );

    for (const param of body.parameters) {
      assert.equal(/[\r\n\t]/.test(param.text), false);
      assert.equal(/ {4,}/.test(param.text), false);
      assert.equal(param.text.length > 0, true);
    }

    assert.equal(button.type, "button");
    assert.equal(button.sub_type, "url");
    assert.equal(button.index, "0");
    assert.deepEqual(button.parameters, [
      { type: "text", text: "cm9order123xyz" },
    ]);
  });

  it("uses fallbacks for missing store name, address, and POD payment status", () => {
    const payload = buildStoreOrderAlertPayload({
      to: "2348031234567",
      orderId: "ord_999",
      orderReference: null,
      storeName: "   ",
      totalAmount: 15500.5,
      paymentStatus: "pending",
      paymentMethod: "cash_on_delivery",
      customerName: "Chidi",
      customerPhone: null,
      items: [{ quantity: 1, name: "Sneakers" }],
      deliveryAddress: "",
    });

    const bodyTexts = payload.template.components[0].parameters.map(
      (p) => p.text,
    );
    assert.equal(bodyTexts[0], "your store");
    assert.equal(bodyTexts[1], "ord_999");
    assert.equal(bodyTexts[2], "₦15,500.50");
    assert.equal(bodyTexts[3], "Pay on Delivery");
    assert.equal(bodyTexts[4], "Chidi");
    assert.equal(bodyTexts[5], "1x Sneakers");
    assert.equal(bodyTexts[6], "Pickup / Not provided");
  });
});

describe("sendVendorOrderWhatsAppAlert", () => {
  it("skips cleanly without calling fetch when WHATSAPP_CLOUD_ENABLED is false", async () => {
    process.env.WHATSAPP_CLOUD_ENABLED = "false";
    process.env.WHATSAPP_ACCESS_TOKEN = "token_123";
    process.env.WHATSAPP_PHONE_NUMBER_ID = "1234567890";

    let fetchCalls = 0;
    globalThis.fetch = (async () => {
      fetchCalls++;
      return new Response("{}", { status: 200 });
    }) as typeof fetch;

    const result = await sendVendorOrderWhatsAppAlert({
      storeId: "store_1",
      vendorPhone: "08031234567",
      orderId: "order_1",
      storeName: "Test Store",
      totalAmount: 5000,
      items: [{ quantity: 1, name: "Item" }],
    });

    assert.equal(fetchCalls, 0);
    assert.deepEqual(result, {
      sent: false,
      skipped: true,
      reason: "whatsapp_cloud_disabled",
    });
  });

  it("skips cleanly without throwing when credentials are missing", async () => {
    process.env.WHATSAPP_CLOUD_ENABLED = "true";
    delete process.env.WHATSAPP_ACCESS_TOKEN;
    delete process.env.WHATSAPP_PHONE_NUMBER_ID;

    let fetchCalls = 0;
    globalThis.fetch = (async () => {
      fetchCalls++;
      return new Response("{}", { status: 200 });
    }) as typeof fetch;

    const result = await sendVendorOrderWhatsAppAlert({
      storeId: "store_1",
      vendorPhone: "08031234567",
      orderId: "order_1",
      storeName: "Test Store",
      totalAmount: 5000,
      items: [{ quantity: 1, name: "Item" }],
    });

    assert.equal(fetchCalls, 0);
    assert.deepEqual(result, {
      sent: false,
      skipped: true,
      reason: "missing_whatsapp_credentials",
    });
  });

  it("posts to Meta v22.0 endpoint when enabled and handles Meta errors without throwing", async () => {
    process.env.WHATSAPP_CLOUD_ENABLED = "true";
    process.env.WHATSAPP_ACCESS_TOKEN = "perm_token";
    process.env.WHATSAPP_PHONE_NUMBER_ID = "9988776655";
    process.env.WHATSAPP_API_VERSION = "v22.0";

    let requestedUrl = "";
    globalThis.fetch = (async (input) => {
      requestedUrl = String(input);
      return new Response(
        JSON.stringify({
          error: {
            message: "Template name does not exist in the translation",
            code: 132001,
          },
        }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }) as typeof fetch;

    const result = await sendVendorOrderWhatsAppAlert({
      storeId: "store_1",
      vendorPhone: "08031234567",
      orderId: "order_1",
      orderReference: "SEX123",
      storeName: "Test Store",
      totalAmount: 5000,
      paymentStatus: "paid",
      paymentMethod: "online",
      customerName: "Amina",
      customerPhone: "08031234567",
      items: [{ quantity: 1, name: "Item" }],
      deliveryAddress: "Lagos",
    });

    assert.equal(
      requestedUrl,
      "https://graph.facebook.com/v22.0/9988776655/messages",
    );
    assert.deepEqual(result, {
      sent: false,
      skipped: false,
      httpStatus: 400,
      metaErrorCode: 132001,
      metaErrorMessage: "Template name does not exist in the translation",
    });
  });
});

describe("existing wa.me buyer/share helpers", () => {
  it("preserves wa.me checkout and product share URL generation", () => {
    const msg = buildWhatsAppOrderPaymentMessage({
      storeName: "Kemi Styles",
      orderRef: "SEX123",
      totalFormatted: "₦10,000",
      paymentUrl: "https://kemi.sellexplore.shop/pay/ord1?token=abc",
      customerName: "Amina",
    });
    const shareUrl = buildWhatsAppShareUrl("08031234567", msg);
    assert.equal(shareUrl.startsWith("https://wa.me/2348031234567?text="), true);

    const productUrl = buildProductWhatsAppShareUrl({
      productName: "Adire Gown",
      storeName: "Kemi Styles",
      productUrl: "https://kemi.sellexplore.shop/p/adire-gown",
      priceFormatted: "₦15,000",
    });
    assert.equal(productUrl.startsWith("https://wa.me/?text="), true);
  });
});

describe("isWhatsAppCloudEnabled", () => {
  it("honors explicit true/false overrides and falls back to PLATFORM_MODE when unset", () => {
    process.env.WHATSAPP_CLOUD_ENABLED = "true";
    process.env.PLATFORM_MODE = "demo";
    assert.equal(isWhatsAppCloudEnabled(), true);

    process.env.WHATSAPP_CLOUD_ENABLED = "false";
    process.env.PLATFORM_MODE = "live";
    assert.equal(isWhatsAppCloudEnabled(), false);

    delete process.env.WHATSAPP_CLOUD_ENABLED;
    process.env.PLATFORM_MODE = "live";
    assert.equal(isWhatsAppCloudEnabled(), true);

    process.env.PLATFORM_MODE = "demo";
    assert.equal(isWhatsAppCloudEnabled(), false);
  });
});

describe("wantsNewOrderNotifications & normalizeSellerNotifications", () => {
  it("defaults new_order to enabled unless explicitly set to false", () => {
    assert.equal(wantsNewOrderNotifications({}), true);
    assert.equal(wantsNewOrderNotifications(null), true);
    assert.equal(wantsNewOrderNotifications(undefined), true);
    assert.equal(wantsNewOrderNotifications({ new_order: true }), true);
    assert.equal(wantsNewOrderNotifications({ new_order: false }), false);
  });

  it("normalizes seller notifications with default new_order=true and preserves opt-out", () => {
    assert.deepEqual(normalizeSellerNotifications({}), { new_order: true });
    assert.deepEqual(normalizeSellerNotifications(null), { new_order: true });
    assert.deepEqual(
      normalizeSellerNotifications({ low_stock: true }),
      { low_stock: true, new_order: true },
    );
    assert.deepEqual(
      normalizeSellerNotifications({ new_order: false, low_stock: true }),
      { new_order: false, low_stock: true },
    );
  });
});

describe("resolveVendorAlertPhone", () => {
  it("prefers storePhone, then socialLinks.whatsapp (raw or URL), then ownerPhone", () => {
    assert.equal(
      resolveVendorAlertPhone({
        storePhone: "08141772672",
        socialLinks: { whatsapp: "08031234567" },
        ownerPhone: "08099999999",
      }),
      "08141772672",
    );

    assert.equal(
      resolveVendorAlertPhone({
        storePhone: "  ",
        socialLinks: { whatsapp: "https://wa.me/2348031234567?text=hello" },
        ownerPhone: "08099999999",
      }),
      "2348031234567",
    );

    assert.equal(
      resolveVendorAlertPhone({
        storePhone: null,
        socialLinks: {
          whatsapp: "https://api.whatsapp.com/send?phone=2348031234567",
        },
        ownerPhone: "08099999999",
      }),
      "2348031234567",
    );

    assert.equal(
      resolveVendorAlertPhone({
        storePhone: null,
        socialLinks: { whatsapp: "08031234567" },
        ownerPhone: null,
      }),
      "08031234567",
    );

    assert.equal(
      resolveVendorAlertPhone({
        storePhone: null,
        socialLinks: {},
        ownerPhone: "08099999999",
      }),
      "08099999999",
    );

    assert.equal(
      resolveVendorAlertPhone({
        storePhone: null,
        socialLinks: null,
        ownerPhone: null,
      }),
      null,
    );
  });
});
