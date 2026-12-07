import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  buildCheckoutThemeTokens,
  CHECKOUT_DARK_FOREGROUND,
  CHECKOUT_LIGHT_FOREGROUND,
  CHECKOUT_UTILITY_SURFACE_TOKENS,
  DEFAULT_CHECKOUT_BRAND_COLOR,
  getContrastRatio,
  normalizeHexColor,
  resolveCheckoutBorderRadius,
  WCAG_AA_CONTRAST_RATIO,
} from "@/src/lib/checkout/theme-tokens";
import {
  CHECKOUT_FIELD_ORDER,
  normalizeNigerianPhone,
  parseNigerianPhone,
  validateCheckoutForm,
  validateField,
} from "@/src/lib/checkout/validation";
import {
  addCartItem,
  buildCartItemFromProduct,
  buildCartLineKey,
  calculateCartItemCount,
  calculateCartSubtotal,
  calculateCartSubtotalKobo,
  getCheckoutCartStorageKey,
  parseStoredCart,
  removeCartItem,
  resolveCheckoutUnitPrice,
  updateCartItemQty,
  type CheckoutCartItem,
} from "@/src/lib/checkout/cart-engine";
import {
  buildWhatsAppOrderFollowUpMessage,
  buildWhatsAppOrderMessage,
  composeCustomerDeliveryAddress,
  computeCheckoutTotalsKobo,
  deriveOrderConfirmationState,
  ORDER_POLL_MAX_ATTEMPTS,
} from "@/src/lib/checkout/order-confirmation-helpers";
import { decimalToMinorUnits } from "@/src/lib/bachs/money";
import { mapProduct } from "@/src/storefront-core/catalog";

const SOLID_SIX_DIGIT_HEX = /^#[0-9a-fA-F]{6}$/;

describe("buildCheckoutThemeTokens — brand color & WCAG contrast engine", () => {
  it("falls back to #130e30 when primaryColor is missing or invalid", () => {
    const invalidInputs = [
      undefined,
      null,
      "",
      "yellow",
      "rgb(255, 0, 0)",
      "#12",
      "#12345",
      "#12345678",
      "#GGGGGG",
      "130e30",
    ];

    for (const input of invalidInputs) {
      const tokens = buildCheckoutThemeTokens({ primaryColor: input });
      assert.equal(
        tokens["--co-brand"],
        DEFAULT_CHECKOUT_BRAND_COLOR,
        `expected fallback for input: ${String(input)}`,
      );
      assert.equal(tokens["--co-brand-fg"], CHECKOUT_LIGHT_FOREGROUND);
    }
  });

  it("expands valid 3-digit hex inputs into 6-digit solid hex", () => {
    assert.equal(normalizeHexColor("#fff"), "#ffffff");
    assert.equal(normalizeHexColor("#0F8"), "#00FF88");

    const tokens = buildCheckoutThemeTokens({ primaryColor: "#fff" });
    assert.equal(tokens["--co-brand"], "#ffffff");
    assert.equal(tokens["--co-brand-fg"], CHECKOUT_DARK_FOREGROUND);
  });

  it("flips --co-brand-fg to dark #130e30 for light brand colors with >= 4.5:1 contrast", () => {
    for (const lightHex of ["#FFE228", "#FFFFFF", "#A7F3D0"]) {
      const tokens = buildCheckoutThemeTokens({ primaryColor: lightHex });
      assert.equal(
        tokens["--co-brand-fg"],
        CHECKOUT_DARK_FOREGROUND,
        `expected dark fg on ${lightHex}`,
      );
      const ratio = getContrastRatio(
        tokens["--co-brand"],
        tokens["--co-brand-fg"],
      );
      assert.ok(
        ratio >= WCAG_AA_CONTRAST_RATIO,
        `expected >= 4.5:1 contrast on ${lightHex}, got ${ratio.toFixed(2)}`,
      );
    }
  });

  it("assigns white #FFFFFF --co-brand-fg for dark brand colors with >= 4.5:1 contrast", () => {
    for (const darkHex of ["#130e30", "#0F766E"]) {
      const tokens = buildCheckoutThemeTokens({ primaryColor: darkHex });
      assert.equal(
        tokens["--co-brand-fg"],
        CHECKOUT_LIGHT_FOREGROUND,
        `expected white fg on ${darkHex}`,
      );
      const ratio = getContrastRatio(
        tokens["--co-brand"],
        tokens["--co-brand-fg"],
      );
      assert.ok(
        ratio >= WCAG_AA_CONTRAST_RATIO,
        `expected >= 4.5:1 contrast on ${darkHex}, got ${ratio.toFixed(2)}`,
      );
    }
  });

  it("guarantees >= 4.5:1 contrast even for borderline mid-luminance hues", () => {
    const tokens = buildCheckoutThemeTokens({ primaryColor: "#E86A17" });
    const ratio = getContrastRatio(
      tokens["--co-brand"],
      tokens["--co-brand-fg"],
    );
    assert.ok(
      ratio >= WCAG_AA_CONTRAST_RATIO,
      `expected >= 4.5:1 contrast for mid-luminance hue, got ${ratio.toFixed(2)}`,
    );
  });

  it("computes solid darkened/lightened --co-brand-hover and --co-brand-border with zero alpha/rgba", () => {
    for (const hex of ["#130e30", "#0F766E", "#FFE228", "#FFFFFF", "#A7F3D0"]) {
      const tokens = buildCheckoutThemeTokens({ primaryColor: hex });
      assert.match(tokens["--co-brand-hover"], SOLID_SIX_DIGIT_HEX);
      assert.match(tokens["--co-brand-border"], SOLID_SIX_DIGIT_HEX);
      assert.match(tokens["--co-brand-surface"], SOLID_SIX_DIGIT_HEX);
      assert.match(tokens["--co-brand-ink"], SOLID_SIX_DIGIT_HEX);
      assert.match(tokens["--co-canvas"], SOLID_SIX_DIGIT_HEX);
      assert.equal(tokens["--co-brand-hover"].includes("rgba"), false);
      assert.equal(tokens["--co-brand-surface"].includes("rgba"), false);
      assert.notEqual(
        tokens["--co-brand-hover"].toLowerCase(),
        tokens["--co-brand"].toLowerCase(),
        `hover must visibly differ from base for ${hex}`,
      );
      const hoverRatio = getContrastRatio(
        tokens["--co-brand-hover"],
        tokens["--co-brand-fg"],
      );
      assert.ok(
        hoverRatio >= WCAG_AA_CONTRAST_RATIO,
        `hover contrast on ${hex} should remain >= 4.5:1, got ${hoverRatio.toFixed(2)}`,
      );
      const inkOnWhiteRatio = getContrastRatio(
        tokens["--co-brand-ink"],
        "#FFFFFF",
      );
      assert.ok(
        inkOnWhiteRatio >= WCAG_AA_CONTRAST_RATIO,
        `--co-brand-ink contrast on white for ${hex} should be >= 4.5:1, got ${inkOnWhiteRatio.toFixed(2)}`,
      );
    }

    // White primary gets a visible darkened border so buttons stay defined on white cards.
    const whiteTokens = buildCheckoutThemeTokens({ primaryColor: "#FFFFFF" });
    assert.notEqual(
      whiteTokens["--co-brand-border"].toLowerCase(),
      "#ffffff",
    );
  });

  it("resolves border radius safely and keeps utility surfaces theme-independent", () => {
    assert.equal(resolveCheckoutBorderRadius("sharp"), "4px");
    assert.equal(resolveCheckoutBorderRadius("soft"), "12px");
    assert.equal(resolveCheckoutBorderRadius("pill"), "24px");
    assert.equal(resolveCheckoutBorderRadius("16px"), "16px");
    assert.equal(resolveCheckoutBorderRadius("expression(alert(1))"), "12px");

    const yellowTokens = buildCheckoutThemeTokens({
      primaryColor: "#FFE228",
      accentColor: "#0F766E",
      borderRadius: "pill",
    });
    assert.equal(yellowTokens["--co-radius"], "24px");
    assert.equal(yellowTokens["--co-accent"], "#0F766E");
    assert.equal(yellowTokens["--co-accent-fg"], "#FFFFFF");

    // Solid utility surfaces stay invariant across vendor themes.
    assert.equal(yellowTokens["--co-surface"], CHECKOUT_UTILITY_SURFACE_TOKENS["--co-surface"]);
    assert.equal(yellowTokens["--co-surface-subtle"], "#F8FAFC");
    assert.equal(yellowTokens["--co-border"], "#E2E8F0");
    assert.equal(yellowTokens["--co-error"], "#DC2626");
    assert.equal(yellowTokens["--co-success"], "#047857");
  });
});

describe("checkout validation — Nigerian phone normalization & adaptive errors", () => {
  it("normalizes valid Nigerian local and international phone formats cleanly", () => {
    assert.equal(normalizeNigerianPhone("08031234567"), "+2348031234567");
    assert.equal(normalizeNigerianPhone("0803 123 4567"), "+2348031234567");
    assert.equal(normalizeNigerianPhone("+234 803-123-4567"), "+2348031234567");
    assert.equal(normalizeNigerianPhone("2349012345678"), "+2349012345678");
    assert.equal(normalizeNigerianPhone("+234 0812 345 6789"), "+2348123456789");

    const parsed = parseNigerianPhone("0701-555-8899");
    assert.equal(parsed.valid, true);
    assert.equal(parsed.e164, "+2347015558899");
    assert.equal(parsed.local, "07015558899");
    assert.equal(parsed.whatsapp, "2347015558899");
    assert.equal(parsed.error, null);
  });

  it("returns specific adaptive phone error messages explaining the exact fix", () => {
    const shortLocal = validateField("phone", "080312345");
    assert.ok(shortLocal?.includes("11 digits"), `got: ${shortLocal}`);

    const longLocal = validateField("phone", "080312345678");
    assert.ok(longLocal?.includes("11 digits"), `got: ${longLocal}`);

    const badPrefix = validateField("phone", "05512345678");
    assert.ok(badPrefix?.includes("070, 080, 081, 090, or 091"), `got: ${badPrefix}`);

    const shortIntl = validateField("phone", "+2348031234");
    assert.ok(shortIntl?.includes("10 digits after +234"), `got: ${shortIntl}`);

    const missingZero = validateField("phone", "8031234567");
    assert.ok(missingZero?.includes("leading 0"), `got: ${missingZero}`);

    const withLetters = validateField("phone", "0803abc4567");
    assert.ok(withLetters?.includes("digits only"), `got: ${withLetters}`);
  });

  it("returns adaptive errors for email (optional), address, and name", () => {
    // Optional fields accept blank values
    assert.equal(validateField("email", ""), null);
    assert.equal(validateField("email", undefined), null);
    assert.equal(validateField("deliveryNote", ""), null);

    // Email adaptive messages
    assert.ok(validateField("email", "ada@gmail")?.includes("domain"));
    assert.ok(validateField("email", "adagmail.com")?.includes("'@'"));
    assert.ok(validateField("email", "ada @gmail.com")?.includes("spaces"));
    assert.equal(validateField("email", "ada@sellexplore.com"), null);

    // Address adaptive messages
    assert.ok(validateField("address", "")?.includes("street address"));
    assert.ok(validateField("address", "No 5")?.includes("8 characters"));
    assert.ok(validateField("address", "VictoriaIsland")?.includes("landmark"));
    assert.equal(validateField("address", "14 Admiralty Way, Lekki Phase 1"), null);

    // Full name adaptive messages
    assert.ok(validateField("fullName", "Ada")?.includes("first and last name"));
    assert.equal(validateField("fullName", "Adaeze Okafor"), null);
  });

  it("reports field errors and deterministic firstInvalidField order for auto-scroll", () => {
    // Missing phone + address + city -> firstInvalidField must be "phone"
    const res1 = validateCheckoutForm({
      fullName: "Adaeze Okafor",
      phone: "0803123",
      email: "bad-email",
      address: "No 2",
      city: "",
      state: "Lagos",
    });

    assert.equal(res1.valid, false);
    assert.equal(res1.firstInvalidField, "phone");
    assert.ok(res1.errors.phone);
    assert.ok(res1.errors.email);
    assert.ok(res1.errors.address);
    assert.ok(res1.errors.city);
    assert.equal(res1.errors.fullName, undefined);
    assert.equal(res1.errors.state, undefined);

    // Fix phone -> next invalid in canonical order is "email"
    const res2 = validateCheckoutForm({
      fullName: "Adaeze Okafor",
      phone: "0803 123 4567",
      email: "bad-email",
      address: "No 2",
      city: "Ikeja",
      state: "Lagos",
    });
    assert.equal(res2.valid, false);
    assert.equal(res2.firstInvalidField, "email");

    // Verify canonical order starts with fullName -> phone -> email -> address -> city -> state -> deliveryNote
    assert.deepEqual([...CHECKOUT_FIELD_ORDER], [
      "fullName",
      "phone",
      "email",
      "address",
      "city",
      "state",
      "deliveryNote",
    ]);

    // Fully valid payload returns normalized E.164 phone and null firstInvalidField
    const validRes = validateCheckoutForm({
      fullName: "  Adaeze   Okafor ",
      phone: "0803 123 4567",
      email: " ADA@Example.COM ",
      address: "14 Admiralty Way, Lekki Phase 1",
      city: "Lagos",
      state: "Lagos",
      deliveryNote: "Call at the gate",
    });
    assert.equal(validRes.valid, true);
    assert.equal(validRes.firstInvalidField, null);
    assert.deepEqual(validRes.errors, {});
    assert.equal(validRes.normalized.fullName, "Adaeze Okafor");
    assert.equal(validRes.normalized.phone, "+2348031234567");
    assert.equal(validRes.normalized.email, "ada@example.com");
  });
});

describe("cart-engine — deduplication, stock clamping & exact Naira/kobo money math", () => {
  it("deduplicates items by product+variant line key while separating distinct variants", () => {
    const keyDefault = buildCartLineKey("prod_1");
    const keyRed = buildCartLineKey("prod_1", "opt-red", "Red");
    const keyBlue = buildCartLineKey("prod_1", "opt-blue", "Blue");

    assert.notEqual(keyDefault, keyRed);
    assert.notEqual(keyRed, keyBlue);

    let cart: CheckoutCartItem[] = [];

    const first = addCartItem(cart, {
      productId: "prod_1",
      name: "Adire Kimono",
      variantId: "opt-red",
      variantName: "Red",
      unitPrice: 18500,
      quantity: 1,
      maxStock: 5,
    });
    assert.equal(first.status, "added");
    assert.equal(first.warningMessage, null);
    cart = first.items;

    // Adding the same product + variant merges quantity into the existing line
    const second = addCartItem(cart, {
      productId: "prod_1",
      name: "Adire Kimono",
      variantId: "opt-red",
      variantName: "Red",
      unitPrice: 18500,
      quantity: 2,
      maxStock: 5,
    });
    assert.equal(second.status, "added");
    assert.equal(second.items.length, 1);
    assert.equal(second.items[0].quantity, 3);
    cart = second.items;

    // Adding a different variant creates a second distinct line item
    const third = addCartItem(cart, {
      productId: "prod_1",
      name: "Adire Kimono",
      variantId: "opt-blue",
      variantName: "Blue",
      unitPrice: 20000,
      quantity: 1,
      maxStock: 4,
    });
    assert.equal(third.items.length, 2);
    assert.equal(calculateCartItemCount(third.items), 4);
  });

  it("enforces strict stock cap clamping with 'Only X left in stock' warnings", () => {
    // Exceeding maxStock on initial add clamps to maxStock
    const initial = addCartItem([], {
      productId: "prod_2",
      name: "Leather Slides",
      unitPrice: 12000,
      quantity: 5,
      maxStock: 3,
    });
    assert.equal(initial.status, "clamped");
    assert.equal(initial.resultingQuantity, 3);
    assert.equal(initial.items[0].quantity, 3);
    assert.equal(initial.warningMessage, "Only 3 left in stock");

    // Trying to add another unit while already at maxStock stays clamped at 3
    const repeat = addCartItem(initial.items, {
      productId: "prod_2",
      name: "Leather Slides",
      unitPrice: 12000,
      quantity: 1,
      maxStock: 3,
    });
    assert.equal(repeat.status, "clamped");
    assert.equal(repeat.addedQuantity, 0);
    assert.equal(repeat.resultingQuantity, 3);
    assert.equal(repeat.warningMessage, "Only 3 left in stock");

    // Updating qty beyond maxStock clamps and warns
    const updateOver = updateCartItemQty(repeat.items, repeat.lineKey, 10);
    assert.equal(updateOver.status, "clamped");
    assert.equal(updateOver.resultingQuantity, 3);
    assert.equal(updateOver.warningMessage, "Only 3 left in stock");

    // Updating qty to 0 removes the item cleanly
    const removed = updateCartItemQty(updateOver.items, updateOver.lineKey, 0);
    assert.equal(removed.status, "removed");
    assert.equal(removed.items.length, 0);

    // Zero stock blocks adding entirely
    const soldOut = addCartItem([], {
      productId: "prod_3",
      name: "Sold Out Bag",
      unitPrice: 25000,
      quantity: 1,
      maxStock: 0,
    });
    assert.equal(soldOut.status, "out_of_stock");
    assert.equal(soldOut.items.length, 0);
    assert.equal(soldOut.warningMessage, "Out of stock");
  });

  it("computes exact Naira and kobo subtotals matching codebase money units without float drift", () => {
    // 1250.10 * 3 in naive JS float is 3750.2999999999997; kobo math must yield exact 3750.30
    let cart = addCartItem([], {
      productId: "prod_a",
      name: "Shea Butter",
      unitPrice: 1250.1,
      quantity: 3,
      maxStock: 10,
    }).items;

    cart = addCartItem(cart, {
      productId: "prod_b",
      name: "Black Soap",
      unitPrice: 4999.95,
      quantity: 2,
      maxStock: 10,
    }).items;

    const subtotalKobo = calculateCartSubtotalKobo(cart);
    const subtotalNaira = calculateCartSubtotal(cart);

    const expectedKobo =
      decimalToMinorUnits(1250.1) * 3 + decimalToMinorUnits(4999.95) * 2;
    assert.equal(subtotalKobo, expectedKobo);
    assert.equal(subtotalKobo, 1375020);
    assert.equal(subtotalNaira, 13750.2);

    // Removing a line recalculates subtotal cleanly
    const remaining = removeCartItem(cart, buildCartLineKey("prod_a"));
    assert.equal(calculateCartSubtotal(remaining), 9999.9);
  });

  it("resolves canonical variant pricing parity and isolates storeId storage keys", () => {
    const product = {
      id: "prod_dress",
      slug: "silk-dress",
      name: "Silk Dress",
      price: 35000,
      discount_price: 29500,
      quantity: 4,
      images: [
        { image: "https://cdn.example.com/a.jpg", is_thumbnail: false },
        { image: "https://cdn.example.com/thumb.jpg", is_thumbnail: true },
      ],
      options: [
        { id: "opt-s", name: "Small", price: 0 },
        { id: "opt-xl", name: "XL", price: 38000, image: "https://cdn.example.com/xl.jpg" },
      ],
    };

    // Variant price === 0 falls back to discounted price (29500)
    assert.equal(resolveCheckoutUnitPrice(product, product.options[0]), 29500);
    // Positive variant price overrides base/discount price (38000)
    assert.equal(resolveCheckoutUnitPrice(product, product.options[1]), 38000);

    const xlInput = buildCartItemFromProduct(product, product.options[1]);
    assert.equal(xlInput.unitPrice, 38000);
    assert.equal(xlInput.image, "https://cdn.example.com/xl.jpg");
    assert.equal(xlInput.maxStock, 4);

    // Store-scoped storage keys prevent cross-store cart bleed
    assert.notEqual(
      getCheckoutCartStorageKey("store_alpha"),
      getCheckoutCartStorageKey("store_beta"),
    );

    // Defensive storage deserialization clamps corrupted quantities and deduplicates
    const parsed = parseStoredCart(
      JSON.stringify([
        {
          productId: "prod_dress",
          name: "Silk Dress",
          variantId: "opt-s",
          variantName: "Small",
          unitPrice: 29500,
          quantity: 99,
          maxStock: 4,
        },
        {
          productId: "prod_zero",
          name: "Zero Stock",
          unitPrice: 1000,
          quantity: 1,
          maxStock: 0,
        },
      ]),
    );
    assert.equal(parsed.length, 1);
    assert.equal(parsed[0].quantity, 4);
  });
});

describe("order-confirmation-helpers — authoritative status, kobo totals & WhatsApp formatting", () => {
  it("never marks an online order confirmed unless server paymentStatus is paid", () => {
    assert.equal(
      deriveOrderConfirmationState({
        paymentMethod: "online",
        paymentStatus: "pending",
        status: "pending",
        attemptStatus: "PENDING",
        pollCount: 0,
      }),
      "confirming",
    );

    assert.equal(
      deriveOrderConfirmationState({
        paymentMethod: "online",
        paymentStatus: "paid",
        status: "processing",
        attemptStatus: "SUCCEEDED",
        pollCount: 3,
      }),
      "confirmed",
    );

    // Bounded 20s timeout transitions confirming -> incomplete
    assert.equal(
      deriveOrderConfirmationState({
        paymentMethod: "online",
        paymentStatus: "pending",
        status: "pending",
        attemptStatus: "PENDING",
        pollCount: ORDER_POLL_MAX_ATTEMPTS,
      }),
      "incomplete",
    );

    // Explicit failure / cancellation / abandoned transitions immediately to incomplete
    assert.equal(
      deriveOrderConfirmationState({
        paymentMethod: "online",
        paymentStatus: "pending",
        status: "pending",
        wasCancelled: true,
        pollCount: 0,
      }),
      "incomplete",
    );

    assert.equal(
      deriveOrderConfirmationState({
        paymentMethod: "online",
        paymentStatus: "failed",
        status: "pending",
        attemptStatus: "FAILED",
        pollCount: 1,
      }),
      "incomplete",
    );

    // Pay on delivery / WhatsApp orders confirm immediately unless cancelled/abandoned
    assert.equal(
      deriveOrderConfirmationState({
        paymentMethod: "cash_on_delivery",
        paymentStatus: "pending",
        status: "processing",
        pollCount: 0,
      }),
      "confirmed",
    );

    assert.equal(
      deriveOrderConfirmationState({
        paymentMethod: "cash_on_delivery",
        paymentStatus: "pending",
        status: "cancelled",
        pollCount: 0,
      }),
      "incomplete",
    );
  });

  it("computes exact kobo checkout totals with coupon discount and delivery fee", () => {
    const fixedCoupon = computeCheckoutTotalsKobo({
      subtotalKobo: 1500050,
      discountAmountNaira: 2000,
      deliveryFeeNaira: 1500,
    });
    assert.equal(fixedCoupon.subtotal, 15000.5);
    assert.equal(fixedCoupon.discount, 2000);
    assert.equal(fixedCoupon.deliveryFee, 1500);
    assert.equal(fixedCoupon.total, 14500.5);
    assert.equal(fixedCoupon.totalKobo, 1450050);

    // Percentage discount clamped and rounded identically to server prepareValidatedOrderData
    const pctCoupon = computeCheckoutTotalsKobo({
      subtotalKobo: 1000000,
      discountPercentage: 12.5,
      deliveryFeeNaira: 2500,
    });
    assert.equal(pctCoupon.discountKobo, 125000);
    assert.equal(pctCoupon.totalKobo, 1125000);
    assert.equal(pctCoupon.total, 11250);

    // Discount never exceeds subtotal
    const capped = computeCheckoutTotalsKobo({
      subtotalKobo: 500000,
      discountAmountNaira: 9000,
      deliveryFeeNaira: 1000,
    });
    assert.equal(capped.discountKobo, 500000);
    assert.equal(capped.totalKobo, 100000);
  });

  it("composes delivery address and builds pre-filled WhatsApp order messages", () => {
    const address = composeCustomerDeliveryAddress({
      address: "14 Admiralty Way, Lekki Phase 1",
      city: "Lekki",
      state: "Lagos",
    });
    assert.equal(address, "14 Admiralty Way, Lekki Phase 1, Lekki, Lagos");

    const message = buildWhatsAppOrderMessage({
      storeName: "Kola Atelier",
      orderRef: "SEX123456",
      items: [
        {
          name: "Adire Kimono",
          variantName: "Indigo / M",
          quantity: 2,
          unitPrice: 18500,
        },
      ],
      subtotal: 37000,
      discount: 2000,
      deliveryFee: 2500,
      total: 37500,
      deliveryAreaLabel: "Lekki Phase 1",
      customerName: "Adaeze Okafor",
      customerPhone: "+2348031234567",
      deliveryAddress: address,
      deliveryNote: "Call at the gate",
    });
    assert.ok(message.includes("#SEX123456"));
    assert.ok(message.includes("2x Adire Kimono (Indigo / M)"));
    assert.ok(message.includes("Total: ₦37,500"));
    assert.ok(message.includes("Note: Call at the gate"));

    const followUp = buildWhatsAppOrderFollowUpMessage({
      storeName: "Kola Atelier",
      orderRef: "SEX123456",
      totalFormatted: "₦37,500",
      mode: "retry_fallback",
    });
    assert.ok(followUp.includes("#SEX123456"));
    assert.ok(followUp.includes("complete payment via WhatsApp"));
  });

  it("preserves flattened ProductOption variants on UIProduct via mapProduct()", () => {
    const withOptions = mapProduct({
      id: "prod_var_1",
      slug: "adire-kaftan",
      name: "Adire Kaftan",
      description: null,
      price: "25000",
      discountPrice: null,
      quantity: 8,
      availability: true,
      featured: true,
      hotDeal: false,
      recent: true,
      categoryId: "cat_1",
      categoryName: "Dresses",
      image: "https://example.com/kaftan.jpg",
      options: [{ id: "opt_size", options: ["Small:25000", "Large:28000"] }],
      optionCount: 1,
      createdAt: "2026-01-01T00:00:00.000Z",
    });

    assert.equal(withOptions.options?.length, 2);
    assert.deepEqual(withOptions.options, [
      { id: "opt_size-Small", name: "Small", price: 25000 },
      { id: "opt_size-Large", name: "Large", price: 28000 },
    ]);

    const withoutOptions = mapProduct({
      id: "prod_plain_1",
      slug: "linen-tote",
      name: "Linen Tote",
      description: null,
      price: "9000",
      discountPrice: null,
      quantity: 5,
      availability: true,
      featured: false,
      hotDeal: false,
      recent: false,
      categoryId: "cat_2",
      categoryName: "Bags",
      image: null,
      optionCount: 0,
      createdAt: "2026-01-01T00:00:00.000Z",
    });

    assert.deepEqual(withoutOptions.options, []);
  });
});
