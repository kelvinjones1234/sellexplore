import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  MAX_FIXED_MARKUP,
  MAX_PERCENT_MARKUP,
  MAX_WHOLESALE_PRICE,
  WholesalePricingError,
  computeResellerPrice,
  previewResellerPricing,
  resolveWholesaleBasePrice,
  validateMarkupConfig,
} from "@/src/lib/wholesale/pricing";
import {
  buildWholesalerOrderWhatsAppMessage,
  buildWholesalerOrderWhatsAppUrl,
  normalizeWhatsAppPhone,
  validateCloneEligibility,
} from "@/src/lib/wholesale/validation";
import {
  FREE_MAX_CLONED_PRODUCTS,
  WHOLESALE_LOCKED_FEATURES,
  WHOLESALE_UPGRADE_URL,
  WHOLESALER_NOT_APPROVED_CODE,
  computeAllowedCloneCount,
  enforceResellerSyncFlags,
  evaluateWholesaleResellerAccess,
  evaluateWholesalerAccess,
  getWholesaleResellerAccess,
  getWholesaleWholesalerAccess,
  hasActiveWholesaleLiveSyncPlan,
  requireApprovedWholesalerStore,
} from "@/src/lib/wholesale/access";
import {
  bulkUpdateWholesaleStockForStore,
  updateProductWholesaleConfigForStore,
  updateResellerLinkStatusForStore,
  updateWholesalerSettingsForStore,
  type WholesalerServiceDbClient,
} from "@/src/lib/wholesale/wholesaler.service";
import { evaluatePublicWholesalerAvailability } from "@/src/lib/wholesale/public-catalog";
import {
  canDeleteStorageObjectUrl,
  collectImageUrlsByIds,
  partitionImageUrlsByRemainingReferences,
  safeDeleteUnreferencedStorageUrls,
  type StorageSafetyDbClient,
} from "@/src/lib/wholesale/storage-safety";
import {
  cloneWholesaleCatalog,
  type CloneServiceDbClient,
} from "@/src/lib/wholesale/clone.service";
import {
  computeClonedProductSyncUpdate,
  recalculateResellerLinkPrices,
  syncClonedProductsForSource,
  syncResellerLinkCatalog,
  syncWholesaleOrderStockChange,
  type SyncServiceDbClient,
} from "@/src/lib/wholesale/sync.service";
import {
  buildClonePageUrl,
  buildWholesalerCatalogShareMessage,
  formatRelativeSyncTime,
} from "@/src/lib/wholesale/format";

describe("wholesale pricing engine", () => {
  it("computes FIXED markup across roundTo 0, 100, 500, and 1000", () => {
    assert.equal(computeResellerPrice(5000, "FIXED", 1250, 0), 6250);
    assert.equal(computeResellerPrice(5000, "FIXED", 1250, 100), 6300);
    assert.equal(computeResellerPrice(5000, "FIXED", 1250, 500), 6500);
    assert.equal(computeResellerPrice(5000, "FIXED", 1250, 1000), 7000);

    // Exact multiples remain unchanged when ceiling rounding
    assert.equal(computeResellerPrice(5000, "FIXED", 1000, 100), 6000);
    assert.equal(computeResellerPrice(5000, "FIXED", 1000, 500), 6000);
    assert.equal(computeResellerPrice(5000, "FIXED", 1000, 1000), 6000);
  });

  it("computes PERCENT markup without binary float rounding drift", () => {
    // Classic IEEE-754 drift case: 2000 * 1.10 === 2200.0000000000005 in JS floats
    assert.equal(computeResellerPrice(2000, "PERCENT", 10, 0), 2200);
    assert.equal(computeResellerPrice(2000, "PERCENT", 10, 100), 2200);

    // Non-exact percentages + ceiling rounding
    assert.equal(computeResellerPrice(4300, "PERCENT", 15, 0), 4945);
    assert.equal(computeResellerPrice(4300, "PERCENT", 15, 100), 5000);
    assert.equal(computeResellerPrice(4300, "PERCENT", 15, 500), 5000);
    assert.equal(computeResellerPrice(4300, "PERCENT", 15, 1000), 5000);

    // Fractional percentage
    assert.equal(computeResellerPrice(1000, "PERCENT", 12.5, 0), 1125);
    assert.equal(computeResellerPrice(1000, "PERCENT", 33.33, 0), 1333.3);
    assert.equal(computeResellerPrice(1000, "PERCENT", 33.33, 500), 1500);
  });

  it("preserves zero prices and accepts numeric strings and Decimal-like inputs", () => {
    assert.equal(computeResellerPrice(0, "FIXED", 0, 1000), 0);
    assert.equal(computeResellerPrice(0, "PERCENT", 25, 1000), 0);

    const decimalLike = { toString: () => "12500.50" };
    assert.equal(computeResellerPrice(decimalLike, "FIXED", "500.25", 0), 13000.75);
    assert.equal(computeResellerPrice(decimalLike, "FIXED", "500.25", 100), 13100);
  });

  it("resolves wholesale base price with fallback to regular price", () => {
    assert.equal(resolveWholesaleBasePrice(15000, 12000), 12000);
    assert.equal(resolveWholesaleBasePrice("15000.00", null), 15000);
    assert.equal(resolveWholesaleBasePrice(15000, undefined), 15000);
    assert.equal(resolveWholesaleBasePrice(15000, "   "), 15000);
    assert.equal(
      resolveWholesaleBasePrice({ toString: () => "9000" }, { toString: () => "7500" }),
      7500,
    );
  });

  it("rejects negative, non-finite, unsupported roundTo, and out-of-range inputs", () => {
    assert.throws(
      () => computeResellerPrice(-100, "FIXED", 500, 0),
      (err: unknown) =>
        err instanceof WholesalePricingError && err.code === "INVALID_BASE_PRICE",
    );
    assert.throws(
      () => computeResellerPrice(1000, "FIXED", -50, 0),
      (err: unknown) =>
        err instanceof WholesalePricingError && err.code === "INVALID_MARKUP_VALUE",
    );
    assert.throws(
      () => computeResellerPrice(Number.NaN, "FIXED", 100, 0),
      (err: unknown) =>
        err instanceof WholesalePricingError && err.code === "INVALID_BASE_PRICE",
    );
    assert.throws(
      () => computeResellerPrice(1000, "PERCENT", Number.POSITIVE_INFINITY, 0),
      (err: unknown) =>
        err instanceof WholesalePricingError && err.code === "INVALID_MARKUP_VALUE",
    );
    assert.throws(
      () =>
        computeResellerPrice(
          1000,
          "UNKNOWN" as "FIXED",
          100,
          0,
        ),
      (err: unknown) =>
        err instanceof WholesalePricingError && err.code === "INVALID_MARKUP_TYPE",
    );
    assert.throws(
      () =>
        computeResellerPrice(
          1000,
          "FIXED",
          100,
          250 as 0,
        ),
      (err: unknown) =>
        err instanceof WholesalePricingError && err.code === "INVALID_ROUND_TO",
    );
    assert.throws(
      () => computeResellerPrice(1000, "FIXED", MAX_FIXED_MARKUP + 1, 0),
      (err: unknown) =>
        err instanceof WholesalePricingError && err.code === "INVALID_MARKUP_VALUE",
    );
    assert.throws(
      () => computeResellerPrice(1000, "PERCENT", MAX_PERCENT_MARKUP + 1, 0),
      (err: unknown) =>
        err instanceof WholesalePricingError && err.code === "INVALID_MARKUP_VALUE",
    );
    assert.throws(
      () => computeResellerPrice(MAX_WHOLESALE_PRICE, "FIXED", 1, 0),
      (err: unknown) =>
        err instanceof WholesalePricingError && err.code === "PRICE_EXCEEDS_MAX",
    );
    // Rounding pushes over MAX_WHOLESALE_PRICE
    assert.throws(
      () => computeResellerPrice(99_999_999, "FIXED", 0, 100),
      (err: unknown) =>
        err instanceof WholesalePricingError && err.code === "PRICE_EXCEEDS_MAX",
    );
  });

  it("validates markup configs and returns complete preview breakdowns", () => {
    assert.deepEqual(
      validateMarkupConfig({ markupType: "PERCENT", markupValue: 20, roundTo: 500 }),
      { valid: true, markupType: "PERCENT", markupValue: 20, roundTo: 500 },
    );

    const invalid = validateMarkupConfig({
      markupType: "FIXED",
      markupValue: -10,
      roundTo: 0,
    });
    assert.equal(invalid.valid, false);
    if (!invalid.valid) {
      assert.equal(invalid.code, "INVALID_MARKUP_VALUE");
    }

    assert.deepEqual(
      previewResellerPricing({
        basePrice: 8000,
        markupType: "PERCENT",
        markupValue: 25,
        roundTo: 500,
      }),
      {
        basePrice: 8000,
        rawPrice: 10000,
        retailPrice: 10000,
        profit: 2000,
        marginPercent: 20,
      },
    );
  });
});

describe("wholesale clone eligibility validation", () => {
  const validWholesaler = {
    id: "store-wholesaler",
    isApprovedWholesaler: true,
    isWholesaleSource: true,
    suspendedAt: null,
    maintenanceMode: false,
    isActive: true,
    wholesaleCode: null,
  };

  const validProduct = {
    id: "prod-1",
    allowResellerClone: true,
    sourceProductId: null,
    adminUnlistedAt: null,
  };

  it("allows cloning from an eligible open wholesaler and original product", () => {
    const result = validateCloneEligibility({
      wholesalerStore: validWholesaler,
      resellerStoreId: "store-reseller",
      product: validProduct,
    });
    assert.deepEqual(result, { eligible: true });
  });

  it("blocks self-cloning when wholesalerStoreId equals resellerStoreId", () => {
    const result = validateCloneEligibility({
      wholesalerStore: validWholesaler,
      resellerStoreId: "store-wholesaler",
      product: validProduct,
    });
    assert.equal(result.eligible, false);
    if (!result.eligible) {
      assert.equal(result.code, "SELF_CLONE_NOT_ALLOWED");
    }
  });

  it("blocks suspended or inactive wholesaler stores", () => {
    const suspended = validateCloneEligibility({
      wholesalerStore: { ...validWholesaler, suspendedAt: new Date("2026-01-01") },
      resellerStoreId: "store-reseller",
    });
    assert.equal(suspended.eligible, false);
    if (!suspended.eligible) {
      assert.equal(suspended.code, "WHOLESALER_SUSPENDED");
    }

    const maintenance = validateCloneEligibility({
      wholesalerStore: { ...validWholesaler, maintenanceMode: true },
      resellerStoreId: "store-reseller",
    });
    assert.equal(maintenance.eligible, false);
    if (!maintenance.eligible) {
      assert.equal(maintenance.code, "WHOLESALER_INACTIVE");
    }

    const inactive = validateCloneEligibility({
      wholesalerStore: { ...validWholesaler, isActive: false },
      resellerStoreId: "store-reseller",
    });
    assert.equal(inactive.eligible, false);
    if (!inactive.eligible) {
      assert.equal(inactive.code, "WHOLESALER_INACTIVE");
    }
  });

  it("blocks unapproved stores even when isWholesaleSource = true", () => {
    const result = validateCloneEligibility({
      wholesalerStore: {
        ...validWholesaler,
        isApprovedWholesaler: false,
        isWholesaleSource: true,
      },
      resellerStoreId: "store-reseller",
      product: validProduct,
    });
    assert.equal(result.eligible, false);
    if (!result.eligible) {
      assert.equal(result.code, "WHOLESALER_NOT_APPROVED");
    }
  });

  it("blocks stores with isWholesaleSource = false", () => {
    const result = validateCloneEligibility({
      wholesalerStore: { ...validWholesaler, isWholesaleSource: false },
      resellerStoreId: "store-reseller",
    });
    assert.equal(result.eligible, false);
    if (!result.eligible) {
      assert.equal(result.code, "WHOLESALE_DISABLED");
    }
  });

  it("enforces wholesaleCode when configured (case-insensitive & trimmed)", () => {
    const gatedStore = { ...validWholesaler, wholesaleCode: "VIP-2026" };

    const missing = validateCloneEligibility({
      wholesalerStore: gatedStore,
      resellerStoreId: "store-reseller",
      providedWholesaleCode: "",
    });
    assert.equal(missing.eligible, false);
    if (!missing.eligible) {
      assert.equal(missing.code, "INVALID_WHOLESALE_CODE");
    }

    const wrong = validateCloneEligibility({
      wholesalerStore: gatedStore,
      resellerStoreId: "store-reseller",
      providedWholesaleCode: "WRONG",
    });
    assert.equal(wrong.eligible, false);
    if (!wrong.eligible) {
      assert.equal(wrong.code, "INVALID_WHOLESALE_CODE");
    }

    const matching = validateCloneEligibility({
      wholesalerStore: gatedStore,
      resellerStoreId: "store-reseller",
      providedWholesaleCode: "  vip-2026 ",
    });
    assert.deepEqual(matching, { eligible: true });
  });

  it("blocks paused and revoked existing links", () => {
    const paused = validateCloneEligibility({
      wholesalerStore: validWholesaler,
      resellerStoreId: "store-reseller",
      existingLinkStatus: "PAUSED",
    });
    assert.equal(paused.eligible, false);
    if (!paused.eligible) {
      assert.equal(paused.code, "LINK_PAUSED");
    }

    const revoked = validateCloneEligibility({
      wholesalerStore: validWholesaler,
      resellerStoreId: "store-reseller",
      existingLinkStatus: "REVOKED",
    });
    assert.equal(revoked.eligible, false);
    if (!revoked.eligible) {
      assert.equal(revoked.code, "LINK_REVOKED");
    }
  });

  it("blocks daisy-chain cloning, unlisted products, and allowResellerClone = false", () => {
    const daisyChain = validateCloneEligibility({
      wholesalerStore: validWholesaler,
      resellerStoreId: "store-reseller",
      product: { ...validProduct, sourceProductId: "orig-prod-99" },
    });
    assert.equal(daisyChain.eligible, false);
    if (!daisyChain.eligible) {
      assert.equal(daisyChain.code, "DAISY_CHAIN_NOT_ALLOWED");
    }

    const unlisted = validateCloneEligibility({
      wholesalerStore: validWholesaler,
      resellerStoreId: "store-reseller",
      product: { ...validProduct, adminUnlistedAt: new Date() },
    });
    assert.equal(unlisted.eligible, false);
    if (!unlisted.eligible) {
      assert.equal(unlisted.code, "PRODUCT_UNLISTED");
    }

    const disabled = validateCloneEligibility({
      wholesalerStore: validWholesaler,
      resellerStoreId: "store-reseller",
      product: { ...validProduct, allowResellerClone: false },
    });
    assert.equal(disabled.eligible, false);
    if (!disabled.eligible) {
      assert.equal(disabled.code, "PRODUCT_CLONE_DISABLED");
    }
  });
});

describe("wholesaler WhatsApp order formatter", () => {
  it("normalizes Nigerian and international phone numbers for wa.me", () => {
    assert.equal(normalizeWhatsAppPhone("0803 123 4567"), "2348031234567");
    assert.equal(normalizeWhatsAppPhone("+234-803-123-4567"), "2348031234567");
    assert.equal(normalizeWhatsAppPhone(""), "");
  });

  it("builds wholesale-only message & URL and never leaks retail price, markup, or profit", () => {
    // Attach extra retail fields at runtime to prove strict projection
    const itemWithExtraRetailFields = {
      productTitle: "Adire Silk Gown",
      variant: "Emerald / M",
      quantity: 2,
      wholesaleUnitCost: 12000,
      retailPrice: 18500,
      customerPrice: 18500,
      profit: 6500,
      markup: 50,
    } as {
      productTitle: string;
      variant: string;
      quantity: number;
      wholesaleUnitCost: number;
    };

    const url = buildWholesalerOrderWhatsAppUrl({
      wholesalerPhone: "08031234567",
      wholesalerStoreName: "Lagos Textile Hub",
      resellerStoreName: "Amina Boutique",
      orderReference: "ORD-1042",
      items: [
        itemWithExtraRetailFields,
        {
          productTitle: "Leather Mule",
          variant: null,
          quantity: 1,
          wholesaleUnitCost: 8500,
        },
      ],
    });

    assert.equal(url.startsWith("https://wa.me/2348031234567?text="), true);

    const parsed = new URL(url);
    const decodedText = parsed.searchParams.get("text") ?? "";

    assert.match(decodedText, /Hello Lagos Textile Hub,/);
    assert.match(decodedText, /Wholesale order request from Amina Boutique \(#ORD-1042\):/);
    assert.match(
      decodedText,
      /- 2x Adire Silk Gown \(Emerald \/ M\) - NGN 12,000 each \(NGN 24,000\)/,
    );
    assert.match(decodedText, /- 1x Leather Mule - NGN 8,500 each \(NGN 8,500\)/);
    assert.match(decodedText, /Wholesale Total: NGN 32,500/);

    // Verify retail/markup/profit values & keywords are completely absent
    const lower = decodedText.toLowerCase();
    for (const forbidden of [
      "retail",
      "profit",
      "markup",
      "margin",
      "18500",
      "18,500",
      "6500",
      "6,500",
    ]) {
      assert.equal(lower.includes(forbidden), false, `Found forbidden token: ${forbidden}`);
    }
  });

  it("rejects empty items or invalid quantities/costs", () => {
    assert.throws(
      () => buildWholesalerOrderWhatsAppMessage({ items: [] }),
      RangeError,
    );
    assert.throws(
      () =>
        buildWholesalerOrderWhatsAppMessage({
          items: [
            {
              productTitle: "Silk Scarf",
              quantity: 0,
              wholesaleUnitCost: 2000,
            },
          ],
        }),
      RangeError,
    );
    assert.throws(
      () =>
        buildWholesalerOrderWhatsAppMessage({
          items: [
            {
              productTitle: "Silk Scarf",
              quantity: 1,
              wholesaleUnitCost: -500,
            },
          ],
        }),
      RangeError,
    );
  });
});

describe("wholesale server-side plan gating", () => {
  const futureDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  const soonDate = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
  const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000);

  it("caps FREE resellers at 5 active cloned products and locks live sync", () => {
    const access = evaluateWholesaleResellerAccess({
      store: { plan: "FREE", planStatus: "ACTIVE", planExpiresAt: null },
      currentClonedCount: 3,
    });

    assert.equal(access.planTier, "FREE");
    assert.equal(access.maxClonedProducts, FREE_MAX_CLONED_PRODUCTS);
    assert.equal(access.currentClonedCount, 3);
    assert.equal(access.remainingClonedSlots, 2);
    assert.equal(access.canAutoSync, false);
    assert.equal(access.canAutoSyncStock, false);
    assert.equal(access.canAutoSyncPrice, false);
    assert.equal(access.canCloneMore, true);
    assert.equal(access.upgradeUrl, WHOLESALE_UPGRADE_URL);
    assert.deepEqual(access.lockedFeatures, [...WHOLESALE_LOCKED_FEATURES]);

    assert.deepEqual(
      enforceResellerSyncFlags(access, {
        autoSyncStock: true,
        autoSyncPrice: true,
      }),
      { autoSyncStock: false, autoSyncPrice: false, clamped: true },
    );

    assert.deepEqual(computeAllowedCloneCount(access, 4), {
      allowed: false,
      allowedNewCount: 2,
      remainingSlots: 2,
      exceededBy: 2,
    });

    const maxed = evaluateWholesaleResellerAccess({
      store: { plan: "FREE", planStatus: "ACTIVE", planExpiresAt: null },
      currentClonedCount: 5,
    });
    assert.equal(maxed.canCloneMore, false);
    assert.equal(maxed.remainingClonedSlots, 0);
  });

  it("grants unlimited clones to GROW & PRO, restricts live sync to PRO, and downgrades expired/canceled plans", () => {
    const growActive = evaluateWholesaleResellerAccess({
      store: { plan: "GROW", planStatus: "ACTIVE", planExpiresAt: futureDate },
      currentClonedCount: 120,
    });
    assert.equal(growActive.planTier, "GROW");
    assert.equal(growActive.maxClonedProducts, null);
    assert.equal(growActive.remainingClonedSlots, null);
    assert.equal(growActive.canCloneMore, true);
    assert.equal(growActive.canAutoSync, false);
    assert.equal(growActive.canAutoSyncStock, false);
    assert.equal(growActive.canAutoSyncPrice, false);
    assert.deepEqual(growActive.lockedFeatures, [
      "AUTO_SYNC_STOCK",
      "AUTO_SYNC_PRICE",
    ]);
    assert.deepEqual(
      enforceResellerSyncFlags(growActive, {
        autoSyncStock: true,
        autoSyncPrice: true,
      }),
      { autoSyncStock: false, autoSyncPrice: false, clamped: true },
    );
    assert.equal(
      hasActiveWholesaleLiveSyncPlan({
        plan: "GROW",
        planStatus: "ACTIVE",
        planExpiresAt: soonDate,
      }),
      false,
    );
    assert.equal(
      hasActiveWholesaleLiveSyncPlan({
        plan: "GROW",
        planStatus: "MANUAL_OVERRIDE",
        planExpiresAt: futureDate,
      }),
      false,
    );

    const active = evaluateWholesaleResellerAccess({
      store: { plan: "PRO", planStatus: "ACTIVE", planExpiresAt: futureDate },
      currentClonedCount: 120,
    });
    assert.equal(active.planTier, "PRO");
    assert.equal(active.maxClonedProducts, null);
    assert.equal(active.remainingClonedSlots, null);
    assert.equal(active.canAutoSync, true);
    assert.equal(active.canAutoSyncStock, true);
    assert.equal(active.canAutoSyncPrice, true);
    assert.deepEqual(active.lockedFeatures, []);
    assert.deepEqual(
      enforceResellerSyncFlags(active, {
        autoSyncStock: true,
        autoSyncPrice: false,
      }),
      { autoSyncStock: true, autoSyncPrice: false, clamped: false },
    );

    assert.equal(
      hasActiveWholesaleLiveSyncPlan({
        plan: "PRO",
        planStatus: "ACTIVE",
        planExpiresAt: soonDate,
      }),
      true,
    );
    assert.equal(
      hasActiveWholesaleLiveSyncPlan({
        plan: "PRO",
        planStatus: "MANUAL_OVERRIDE",
        planExpiresAt: futureDate,
      }),
      true,
    );

    // Expired, canceled, and past-due GROW/PRO must downgrade to FREE caps
    for (const bad of [
      { plan: "PRO" as const, planStatus: "ACTIVE", planExpiresAt: pastDate },
      { plan: "GROW" as const, planStatus: "CANCELED", planExpiresAt: futureDate },
      { plan: "PRO" as const, planStatus: "PAST_DUE", planExpiresAt: futureDate },
    ]) {
      const access = evaluateWholesaleResellerAccess({
        store: bad,
        currentClonedCount: 5,
      });
      assert.equal(access.planTier, "FREE");
      assert.equal(access.canAutoSync, false);
      assert.equal(access.maxClonedProducts, 5);
      assert.equal(access.canCloneMore, false);
    }
  });

  it("gates wholesaler controls strictly on isApprovedWholesaler across all plans including FREE", () => {
    for (const plan of ["FREE", "GROW", "PRO"] as const) {
      assert.deepEqual(
        evaluateWholesalerAccess({ plan, isApprovedWholesaler: false }),
        {
          planTier: plan,
          isApprovedWholesaler: false,
          canEnableWholesaleSource: false,
          canSetWholesalePrice: false,
          canShareCloneLink: false,
          canManageResellers: false,
          maxResellers: null,
          maxWholesaleProducts: null,
        },
      );

      assert.deepEqual(
        evaluateWholesalerAccess({ plan, isApprovedWholesaler: true }),
        {
          planTier: plan,
          isApprovedWholesaler: true,
          canEnableWholesaleSource: true,
          canSetWholesalePrice: true,
          canShareCloneLink: true,
          canManageResellers: true,
          maxResellers: null,
          maxWholesaleProducts: null,
        },
      );
    }

    // Reseller access remains open even when isApprovedWholesaler is false
    const unapprovedReseller = evaluateWholesaleResellerAccess({
      store: {
        plan: "FREE",
        planStatus: "ACTIVE",
        planExpiresAt: null,
        isApprovedWholesaler: false,
      },
      currentClonedCount: 1,
    });
    assert.equal(unapprovedReseller.isApprovedWholesaler, false);
    assert.equal(unapprovedReseller.canCloneMore, true);
    assert.equal(unapprovedReseller.remainingClonedSlots, 4);
  });
});

describe("shared-image cloud storage deletion safety", () => {
  function createMockImageDb(
    rows: Array<{ id: string; productId: string; url: string }>,
  ): StorageSafetyDbClient {
    return {
      image: {
        async findMany({ where }) {
          const urlIn = where.url?.in;
          const idIn = where.id && "in" in where.id ? where.id.in : undefined;
          const idNotIn =
            where.id && "notIn" in where.id ? where.id.notIn : undefined;
          const prodEq =
            typeof where.productId === "string" ? where.productId : undefined;
          const prodIn =
            where.productId &&
            typeof where.productId === "object" &&
            "in" in where.productId
              ? where.productId.in
              : undefined;
          const prodNotIn =
            where.productId &&
            typeof where.productId === "object" &&
            "notIn" in where.productId
              ? where.productId.notIn
              : undefined;
          return rows
            .filter((r) => !urlIn || urlIn.includes(r.url))
            .filter((r) => !idIn || idIn.includes(r.id))
            .filter((r) => !idNotIn || !idNotIn.includes(r.id))
            .filter((r) => !prodEq || r.productId === prodEq)
            .filter((r) => !prodIn || prodIn.includes(r.productId))
            .filter((r) => !prodNotIn || !prodNotIn.includes(r.productId))
            .map((r) => ({ url: r.url }));
        },
      },
    };
  }

  it("never deletes a storage URL still referenced by another Image row", async () => {
    const sharedUrl = "https://cdn.example.com/store-a/shared-gown.webp";
    const orphanUrl = "https://cdn.example.com/store-b/orphan-shoe.webp";

    // Simulate post-delete state: cloned product's Image rows were removed,
    // wholesaler's Image row for `sharedUrl` still exists, `orphanUrl` has 0 rows.
    const db = createMockImageDb([
      { id: "img-source-1", productId: "prod-source-1", url: sharedUrl },
    ]);

    const partitioned = await partitionImageUrlsByRemainingReferences(db, [
      sharedUrl,
      orphanUrl,
      sharedUrl,
    ]);
    assert.deepEqual(partitioned, {
      deletableUrls: [orphanUrl],
      retainedUrls: [sharedUrl],
    });

    assert.equal(await canDeleteStorageObjectUrl(db, sharedUrl), false);
    assert.equal(await canDeleteStorageObjectUrl(db, orphanUrl), true);

    const deletedCalls: string[] = [];
    const result = await safeDeleteUnreferencedStorageUrls(
      db,
      [sharedUrl, orphanUrl],
      {
        deleteObject: async (url) => {
          deletedCalls.push(url);
        },
      },
    );

    assert.deepEqual(deletedCalls, [orphanUrl]);
    assert.deepEqual(result.deletedUrls, [orphanUrl]);
    assert.deepEqual(result.retainedUrls, [sharedUrl]);
    assert.deepEqual(result.failedUrls, []);
  });

  it("respects excludeProductIds / excludeImageIds when checking pre-delete refs", async () => {
    const sharedUrl = "https://cdn.example.com/shared.webp";
    const uniqueUrl = "https://cdn.example.com/unique.webp";
    const db = createMockImageDb([
      { id: "img-1", productId: "prod-clone", url: sharedUrl },
      { id: "img-2", productId: "prod-source", url: sharedUrl },
      { id: "img-3", productId: "prod-clone", url: uniqueUrl },
    ]);

    const res = await partitionImageUrlsByRemainingReferences(
      db,
      [sharedUrl, uniqueUrl],
      { excludeProductIds: ["prod-clone"] },
    );
    assert.deepEqual(res, {
      deletableUrls: [uniqueUrl],
      retainedUrls: [sharedUrl],
    });
  });

  it("scopes collectImageUrlsByIds to the requested productId", async () => {
    const db = createMockImageDb([
      {
        id: "img-1",
        productId: "prod-clone",
        url: "https://cdn.example.com/clone.webp",
      },
      {
        id: "img-2",
        productId: "prod-other",
        url: "https://cdn.example.com/other.webp",
      },
    ]);

    const urls = await collectImageUrlsByIds(db, ["img-1", "img-2"], {
      productId: "prod-clone",
    });
    assert.deepEqual(urls, ["https://cdn.example.com/clone.webp"]);
  });
});

interface InMemoryWholesaleStore {
  id: string;
  slug: string;
  store_name: string;
  plan: "FREE" | "GROW" | "PRO";
  planStatus: string;
  planExpiresAt: Date | null;
  isApprovedWholesaler?: boolean;
  isWholesaleSource: boolean;
  suspendedAt: Date | null;
  maintenanceMode: boolean;
  wholesaleCode: string | null;
  wholesaleNote?: string | null;
}

interface InMemoryCategory {
  id: string;
  storeId: string;
  name: string;
  slug: string;
  description: string | null;
  image: string | null;
}

interface InMemoryProduct {
  id: string;
  storeId: string;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  wholesalePrice: number | null;
  quantity: number;
  availability: boolean;
  extraInfo: string | null;
  allowResellerClone: boolean;
  sourceProductId: string | null;
  sourceStoreId: string | null;
  adminUnlistedAt: Date | null;
  exploreCategoryId: string | null;
  categoryId: string;
  syncStock: boolean;
  syncPrice: boolean;
  markupTypeOverride: "FIXED" | "PERCENT" | null;
  markupValueOverride: number | null;
  lastSyncedAt: Date | null;
  createdAt: Date;
  images: Array<{ url: string; isThumbnail: boolean; order: number }>;
  options: Array<{ options: string[]; asTemplate: boolean; templateName: string | null; note: string | null }>;
}

interface InMemoryLink {
  id: string;
  wholesalerStoreId: string;
  resellerStoreId: string;
  markupType: "FIXED" | "PERCENT";
  markupValue: number;
  roundTo: number;
  autoSyncStock: boolean;
  autoSyncPrice: boolean;
  status: "ACTIVE" | "PAUSED" | "REVOKED";
  lastSyncedAt: Date | null;
}

function createInMemoryWholesaleDb(seed: {
  stores: InMemoryWholesaleStore[];
  categories?: InMemoryCategory[];
  products: InMemoryProduct[];
  links?: InMemoryLink[];
}) {
  const stores = [...seed.stores];
  const categories = [...(seed.categories ?? [])];
  const products = [...seed.products];
  const links = [...(seed.links ?? [])];
  let idSeq = 1;

  const db: SyncServiceDbClient = {
    store: {
      async findUnique({ where }) {
        const s = stores.find((item) => item.id === where.id);
        return s
          ? {
              plan: s.plan,
              planStatus: s.planStatus,
              planExpiresAt: s.planExpiresAt,
              isApprovedWholesaler: s.isApprovedWholesaler ?? false,
            }
          : null;
      },
      async findFirst({ where }) {
        const w = where as { id?: string; slug?: string };
        const s = stores.find((item) =>
          w.id ? item.id === w.id : w.slug ? item.slug === w.slug : false,
        );
        return s
          ? {
              ...s,
              isApprovedWholesaler: s.isApprovedWholesaler ?? false,
            }
          : null;
      },
    },
    wholesaleResellerLink: {
      async findUnique({ where }) {
        const key = where.wholesalerStoreId_resellerStoreId;
        const found = links.find(
          (l) =>
            l.wholesalerStoreId === key.wholesalerStoreId &&
            l.resellerStoreId === key.resellerStoreId,
        );
        return found ? { id: found.id, status: found.status } : null;
      },
      async findFirst({ where }) {
        const w = where as { id?: string; resellerStoreId?: string };
        const found = links.find(
          (l) =>
            (!w.id || l.id === w.id) &&
            (!w.resellerStoreId || l.resellerStoreId === w.resellerStoreId),
        );
        if (!found) return null;
        const ws = stores.find((s) => s.id === found.wholesalerStoreId);
        return {
          ...found,
          wholesalerStore: ws
            ? { ...ws, isApprovedWholesaler: ws.isApprovedWholesaler ?? false }
            : null,
        };
      },
      async findMany({ where }) {
        const w = where as {
          resellerStoreId?: { in?: string[] };
          wholesalerStoreId?: { in?: string[] };
        };
        return links
          .filter(
            (l) =>
              !w.resellerStoreId?.in ||
              w.resellerStoreId.in.includes(l.resellerStoreId),
          )
          .filter(
            (l) =>
              !w.wholesalerStoreId?.in ||
              w.wholesalerStoreId.in.includes(l.wholesalerStoreId),
          )
          .map((l) => ({ ...l }));
      },
      async upsert({ where, create, update }) {
        const key = where.wholesalerStoreId_resellerStoreId;
        const existing = links.find(
          (l) =>
            l.wholesalerStoreId === key.wholesalerStoreId &&
            l.resellerStoreId === key.resellerStoreId,
        );
        if (existing) {
          Object.assign(existing, update);
          return { id: existing.id };
        }
        const created: InMemoryLink = {
          id: `link-${idSeq++}`,
          ...create,
        };
        links.push(created);
        return { id: created.id };
      },
      async update({ where, data }) {
        const w = where as { id: string };
        const found = links.find((l) => l.id === w.id);
        if (!found) throw new Error("Link not found");
        Object.assign(found, data);
        return { ...found };
      },
      async updateMany({ where, data }) {
        const w = where as { id?: string | { in?: string[] }; resellerStoreId?: string };
        let count = 0;
        for (const l of links) {
          const idMatch =
            typeof w.id === "string"
              ? l.id === w.id
              : w.id?.in
                ? w.id.in.includes(l.id)
                : true;
          const resMatch =
            !w.resellerStoreId || l.resellerStoreId === w.resellerStoreId;
          if (idMatch && resMatch) {
            Object.assign(l, data);
            count += 1;
          }
        }
        return { count };
      },
    },
    productCategory: {
      async findMany({ where }) {
        return categories
          .filter((c) => c.storeId === where.storeId)
          .map((c) => ({ id: c.id, name: c.name, slug: c.slug }));
      },
      async create({ data }) {
        const dup = categories.find(
          (c) =>
            c.storeId === data.storeId &&
            (c.slug === data.slug ||
              c.name.toLowerCase() === data.name.toLowerCase()),
        );
        if (dup) {
          const err = new Error("Unique constraint") as Error & { code: string };
          err.code = "P2002";
          throw err;
        }
        const created: InMemoryCategory = {
          id: `cat-${idSeq++}`,
          storeId: data.storeId,
          name: data.name,
          slug: data.slug,
          description: data.description,
          image: data.image,
        };
        categories.push(created);
        return { id: created.id, name: created.name, slug: created.slug };
      },
    },
    product: {
      async count({ where }) {
        return products.filter(
          (p) =>
            p.storeId === where.storeId &&
            (where.sourceProductId?.not === null
              ? p.sourceProductId !== null
              : true),
        ).length;
      },
      async findUnique({ where }) {
        const w = where as { id: string };
        const p = products.find((item) => item.id === w.id);
        if (!p) return null;
        const st = stores.find((s) => s.id === p.storeId);
        return {
          ...p,
          store: st
            ? { ...st, isApprovedWholesaler: st.isApprovedWholesaler ?? false }
            : null,
        };
      },
      async findMany(args) {
        const w = (args.where ?? {}) as {
          id?: { in?: string[] };
          storeId?: string;
          allowResellerClone?: boolean;
          sourceProductId?: string | null | { in?: string[]; not?: null };
          sourceStoreId?: string;
          adminUnlistedAt?: null;
        };
        return products
          .filter((p) => !w.storeId || p.storeId === w.storeId)
          .filter((p) => !w.id?.in || w.id.in.includes(p.id))
          .filter(
            (p) =>
              w.allowResellerClone === undefined ||
              p.allowResellerClone === w.allowResellerClone,
          )
          .filter((p) => {
            if (w.sourceProductId === undefined) return true;
            if (w.sourceProductId === null) return p.sourceProductId === null;
            if (typeof w.sourceProductId === "string") {
              return p.sourceProductId === w.sourceProductId;
            }
            if (w.sourceProductId.not === null) {
              return p.sourceProductId !== null;
            }
            if (w.sourceProductId.in) {
              return (
                p.sourceProductId !== null &&
                w.sourceProductId.in.includes(p.sourceProductId)
              );
            }
            return true;
          })
          .filter((p) => !w.sourceStoreId || p.sourceStoreId === w.sourceStoreId)
          .filter((p) =>
            w.adminUnlistedAt === null ? p.adminUnlistedAt === null : true,
          )
          .map((p) => {
            const cat = categories.find((c) => c.id === p.categoryId) ?? null;
            const st = stores.find((s) => s.id === p.storeId) ?? null;
            const src = p.sourceProductId
              ? products.find((sp) => sp.id === p.sourceProductId) ?? null
              : null;
            return {
              ...p,
              category: cat,
              store: st,
              sourceProduct: src,
            };
          });
      },
      async create(args) {
        const d = args.data as Record<string, unknown>;
        const storeId = d.storeId as string;
        const sourceProductId = (d.sourceProductId as string | null) ?? null;
        if (
          sourceProductId !== null &&
          products.some(
            (p) =>
              p.storeId === storeId && p.sourceProductId === sourceProductId,
          )
        ) {
          const err = new Error("Duplicate clone") as Error & { code: string };
          err.code = "P2002";
          throw err;
        }
        const imgCreate =
          (d.images as { create?: Array<{ url: string; isThumbnail: boolean; order: number }> } | undefined)
            ?.create ?? [];
        const optCreate =
          (d.options as { create?: Array<{ options: string[]; asTemplate: boolean; templateName: string | null; note: string | null }> } | undefined)
            ?.create ?? [];

        const created: InMemoryProduct = {
          id: `clone-${idSeq++}`,
          storeId,
          name: d.name as string,
          slug: d.slug as string,
          description: (d.description as string | null) ?? null,
          price: Number(d.price),
          wholesalePrice:
            d.wholesalePrice != null ? Number(d.wholesalePrice) : null,
          quantity: Number(d.quantity),
          availability: Boolean(d.availability),
          extraInfo: (d.extraInfo as string | null) ?? null,
          allowResellerClone: Boolean(d.allowResellerClone),
          sourceProductId,
          sourceStoreId: (d.sourceStoreId as string | null) ?? null,
          adminUnlistedAt: null,
          exploreCategoryId: (d.exploreCategoryId as string | null) ?? null,
          categoryId: d.categoryId as string,
          syncStock: Boolean(d.syncStock),
          syncPrice: Boolean(d.syncPrice),
          markupTypeOverride:
            (d.markupTypeOverride as "FIXED" | "PERCENT" | null) ?? null,
          markupValueOverride:
            d.markupValueOverride != null ? Number(d.markupValueOverride) : null,
          lastSyncedAt: (d.lastSyncedAt as Date | null) ?? null,
          createdAt: new Date(),
          images: imgCreate,
          options: optCreate,
        };
        products.push(created);
        return { id: created.id, slug: created.slug };
      },
      async update(args) {
        const w = args.where as { id: string };
        const d = args.data as Record<string, unknown>;
        const found = products.find((p) => p.id === w.id);
        if (!found) throw new Error("Product not found");
        Object.assign(found, d);
        return { id: found.id, slug: found.slug };
      },
      async updateMany({ where, data }) {
        const w = where as { id?: string; storeId?: string };
        const d = data as Record<string, unknown>;
        let count = 0;
        for (const p of products) {
          if (
            (!w.id || p.id === w.id) &&
            (!w.storeId || p.storeId === w.storeId)
          ) {
            Object.assign(p, d);
            count += 1;
          }
        }
        return { count };
      },
    },
    productSlugHistory: {
      async findMany() {
        return [];
      },
    },
  };

  return { db, stores, categories, products, links };
}

function makeSourceProduct(
  index: number,
  overrides: Partial<InMemoryProduct> = {},
): InMemoryProduct {
  return {
    id: `src-${index}`,
    storeId: "wholesaler-1",
    name: `Wholesale Item ${index}`,
    slug: `wholesale-item-${index}`,
    description: `Desc ${index}`,
    price: 10_000,
    wholesalePrice: 8_000,
    quantity: 12,
    availability: true,
    extraInfo: null,
    allowResellerClone: true,
    sourceProductId: null,
    sourceStoreId: null,
    adminUnlistedAt: null,
    exploreCategoryId: null,
    categoryId: "wcat-1",
    syncStock: true,
    syncPrice: false,
    markupTypeOverride: null,
    markupValueOverride: null,
    lastSyncedAt: null,
    createdAt: new Date(1_700_000_000_000 + index * 1000),
    images: [
      {
        url: `https://cdn.example.com/wholesaler/item-${index}.webp`,
        isThumbnail: true,
        order: 0,
      },
    ],
    options: [
      {
        options: ["M:8000", "L:8500"],
        asTemplate: false,
        templateName: null,
        note: "Standard sizing",
      },
    ],
    ...overrides,
  };
}

describe("idempotent chunked wholesale catalog clone service", () => {
  it("rejects unauthenticated callers", async () => {
    const res = await cloneWholesaleCatalog(
      {
        wholesalerStoreSlug: "wholesaler-hub",
        markupType: "FIXED",
        markupValue: 1000,
      },
      {
        requireAuthStore: async () => ({
          success: false,
          error: "Unauthorized",
          code: "UNAUTHENTICATED",
        }),
      },
    );
    assert.equal(res.success, false);
    if (!res.success) {
      assert.equal(res.code, "UNAUTHENTICATED");
    }
  });

  it("enforces Free 5-product cap, locks autoSync flags, reuses Image URLs, maps categories, and deduplicates repeat clones", async () => {
    const sourceProducts = Array.from({ length: 8 }, (_, idx) =>
      makeSourceProduct(idx + 1),
    );
    const { db, categories, products, links } = createInMemoryWholesaleDb({
      stores: [
        {
          id: "wholesaler-1",
          slug: "wholesaler-hub",
          store_name: "Wholesaler Hub",
          plan: "FREE",
          planStatus: "ACTIVE",
          planExpiresAt: null,
          isApprovedWholesaler: true,
          isWholesaleSource: true,
          suspendedAt: null,
          maintenanceMode: false,
          wholesaleCode: "VIP-1",
        },
        {
          id: "reseller-free",
          slug: "amina-shop",
          store_name: "Amina Shop",
          plan: "FREE",
          planStatus: "ACTIVE",
          planExpiresAt: null,
          isWholesaleSource: false,
          suspendedAt: null,
          maintenanceMode: false,
          wholesaleCode: null,
        },
      ],
      categories: [
        {
          id: "wcat-1",
          storeId: "wholesaler-1",
          name: "Silk Dresses",
          slug: "silk-dresses",
          description: "Wholesale silk",
          image: null,
        },
      ],
      products: sourceProducts,
    });

    const invalidationCalls: string[] = [];
    const first = await cloneWholesaleCatalog(
      {
        wholesalerStoreSlug: "wholesaler-hub",
        wholesaleCode: "vip-1",
        markupType: "FIXED",
        markupValue: 1500,
        roundTo: 500,
        autoSyncStock: true,
        autoSyncPrice: true,
      },
      {
        db,
        requireAuthStore: async () => ({
          success: true,
          user: { id: "user-1" },
          store: { id: "reseller-free", slug: "amina-shop" },
        }),
        assertStoreNotSuspended: async () => {},
        checkRateLimit: () => ({ allowed: true, remaining: 9, retryAfterSeconds: 0 }),
        makeUniqueProductSlug: async (_client, _storeId, name, opts) => {
          const base = name.toLowerCase().replace(/\s+/g, "-");
          opts?.reservedInBatch?.add(base);
          return base;
        },
        invalidateProduct: (storeId) => invalidationCalls.push(`prod:${storeId}`),
        invalidateCategories: (storeId) => invalidationCalls.push(`cat:${storeId}`),
      },
    );

    assert.equal(first.success, true);
    if (!first.success) return;

    assert.equal(first.clonedCount, 5);
    assert.equal(first.skippedPlanLimitCount, 3);
    assert.equal(first.limitReached, true);
    assert.equal(first.createdCategoryCount, 1);
    assert.equal(first.access.planTier, "FREE");
    assert.equal(first.access.currentClonedCount, 5);
    assert.equal(first.access.remainingClonedSlots, 0);

    // Link & cloned products must have autoSync locked off for FREE tier
    assert.equal(links[0]?.autoSyncStock, false);
    assert.equal(links[0]?.autoSyncPrice, false);

    const clonedInStore = products.filter((p) => p.storeId === "reseller-free");
    assert.equal(clonedInStore.length, 5);
    assert.equal(clonedInStore[0]?.price, 9500); // 8000 wholesale + 1500 = 9500
    assert.equal(clonedInStore[0]?.allowResellerClone, false);
    assert.equal(clonedInStore[0]?.syncStock, false);
    assert.equal(clonedInStore[0]?.syncPrice, false);
    assert.equal(
      clonedInStore[0]?.images[0]?.url,
      sourceProducts[0]?.images[0]?.url,
    );
    assert.deepEqual(clonedInStore[0]?.options[0]?.options, ["M:8000", "L:8500"]);
    assert.equal(
      categories.some(
        (c) => c.storeId === "reseller-free" && c.slug === "silk-dresses",
      ),
      true,
    );
    assert.deepEqual(invalidationCalls, [
      "cat:reseller-free",
      "prod:reseller-free",
    ]);

    // Second clone attempt targeting the already-cloned products deduplicates cleanly
    const repeat = await cloneWholesaleCatalog(
      {
        wholesalerStoreId: "wholesaler-1",
        wholesaleCode: "VIP-1",
        productIds: ["src-1", "src-2", "src-3"],
        markupType: "FIXED",
        markupValue: 1500,
        roundTo: 500,
      },
      {
        db,
        requireAuthStore: async () => ({
          success: true,
          user: { id: "user-1" },
          store: { id: "reseller-free", slug: "amina-shop" },
        }),
        assertStoreNotSuspended: async () => {},
        checkRateLimit: () => ({ allowed: true, remaining: 8, retryAfterSeconds: 0 }),
        invalidateProduct: () => {},
        invalidateCategories: () => {},
      },
    );

    assert.equal(repeat.success, true);
    if (repeat.success) {
      assert.equal(repeat.clonedCount, 0);
      assert.equal(repeat.skippedExistingCount, 3);
      assert.equal(
        products.filter((p) => p.storeId === "reseller-free").length,
        5,
      );
    }

    // Trying to pull new product #6 on FREE plan must be blocked with FREE_CLONE_LIMIT_REACHED
    const blocked = await cloneWholesaleCatalog(
      {
        wholesalerStoreId: "wholesaler-1",
        wholesaleCode: "VIP-1",
        productIds: ["src-6"],
        markupType: "FIXED",
        markupValue: 1500,
      },
      {
        db,
        requireAuthStore: async () => ({
          success: true,
          user: { id: "user-1" },
          store: { id: "reseller-free", slug: "amina-shop" },
        }),
        assertStoreNotSuspended: async () => {},
        checkRateLimit: () => ({ allowed: true, remaining: 7, retryAfterSeconds: 0 }),
      },
    );

    assert.equal(blocked.success, false);
    if (!blocked.success) {
      assert.equal(blocked.code, "FREE_CLONE_LIMIT_REACHED");
      assert.equal(blocked.requiresUpgrade, true);
      assert.equal(blocked.upgradeUrl, WHOLESALE_UPGRADE_URL);
    }
  });

  it("clones >20 products in bounded chunks for GROW/PRO resellers and refreshes existing items on demand", async () => {
    const sourceProducts = Array.from({ length: 23 }, (_, idx) =>
      makeSourceProduct(idx + 1),
    );
    const { db, products, links } = createInMemoryWholesaleDb({
      stores: [
        {
          id: "wholesaler-1",
          slug: "wholesaler-hub",
          store_name: "Wholesaler Hub",
          plan: "FREE",
          planStatus: "ACTIVE",
          planExpiresAt: null,
          isApprovedWholesaler: true,
          isWholesaleSource: true,
          suspendedAt: null,
          maintenanceMode: false,
          wholesaleCode: null,
        },
        {
          id: "reseller-grow",
          slug: "grow-shop",
          store_name: "Grow Shop",
          plan: "PRO",
          planStatus: "ACTIVE",
          planExpiresAt: new Date(Date.now() + 30 * 86_400_000),
          isWholesaleSource: false,
          suspendedAt: null,
          maintenanceMode: false,
          wholesaleCode: null,
        },
      ],
      categories: [
        {
          id: "wcat-1",
          storeId: "wholesaler-1",
          name: "Apparel",
          slug: "apparel",
          description: null,
          image: null,
        },
      ],
      products: sourceProducts,
    });

    const slugGen = async (
      _client: CloneServiceDbClient,
      _storeId: string,
      name: string,
      opts?: { reservedInBatch?: Set<string> },
    ) => {
      const slug = name.toLowerCase().replace(/\s+/g, "-");
      opts?.reservedInBatch?.add(slug);
      return slug;
    };

    const res = await cloneWholesaleCatalog(
      {
        wholesalerStoreId: "wholesaler-1",
        markupType: "PERCENT",
        markupValue: 25,
        roundTo: 100,
        autoSyncStock: true,
        autoSyncPrice: true,
        chunkSize: 10,
      },
      {
        db,
        requireAuthStore: async () => ({
          success: true,
          user: { id: "user-2" },
          store: { id: "reseller-grow", slug: "grow-shop" },
        }),
        assertStoreNotSuspended: async () => {},
        checkRateLimit: () => ({ allowed: true, remaining: 9, retryAfterSeconds: 0 }),
        makeUniqueProductSlug: slugGen,
        invalidateProduct: () => {},
        invalidateCategories: () => {},
      },
    );

    assert.equal(res.success, true);
    if (!res.success) return;
    assert.equal(res.clonedCount, 23);
    assert.equal(res.limitReached, false);
    assert.equal(links[0]?.autoSyncStock, true);
    assert.equal(links[0]?.autoSyncPrice, true);

    // Mutate wholesaler stock & price, then refreshExisting without duplicating
    sourceProducts[0]!.quantity = 4;
    sourceProducts[0]!.wholesalePrice = 10_000;

    const refreshed = await cloneWholesaleCatalog(
      {
        wholesalerStoreId: "wholesaler-1",
        markupType: "PERCENT",
        markupValue: 25,
        roundTo: 100,
        autoSyncStock: true,
        autoSyncPrice: true,
        refreshExisting: true,
      },
      {
        db,
        requireAuthStore: async () => ({
          success: true,
          user: { id: "user-2" },
          store: { id: "reseller-grow", slug: "grow-shop" },
        }),
        assertStoreNotSuspended: async () => {},
        checkRateLimit: () => ({ allowed: true, remaining: 8, retryAfterSeconds: 0 }),
        makeUniqueProductSlug: slugGen,
        invalidateProduct: () => {},
        invalidateCategories: () => {},
      },
    );

    assert.equal(refreshed.success, true);
    if (!refreshed.success) return;
    assert.equal(refreshed.clonedCount, 0);
    assert.equal(refreshed.refreshedCount, 23);
    assert.equal(products.filter((p) => p.storeId === "reseller-grow").length, 23);
    const updatedFirst = products.find(
      (p) => p.storeId === "reseller-grow" && p.sourceProductId === "src-1",
    );
    assert.equal(updatedFirst?.quantity, 4);
    assert.equal(updatedFirst?.price, 12500);
  });
});

describe("live wholesale stock & price sync engine", () => {
  it("propagates stock & price to active GROW/PRO clones, skips FREE/PAUSED/REVOKED, and marks unavailable/deleted sources out of stock", async () => {
    const future = new Date(Date.now() + 30 * 86_400_000);
    const { db, products, links } = createInMemoryWholesaleDb({
      stores: [
        {
          id: "wholesaler-1",
          slug: "wholesaler-hub",
          store_name: "Wholesaler Hub",
          plan: "FREE",
          planStatus: "ACTIVE",
          planExpiresAt: null,
          isApprovedWholesaler: true,
          isWholesaleSource: true,
          suspendedAt: null,
          maintenanceMode: false,
          wholesaleCode: null,
        },
        {
          id: "reseller-pro",
          slug: "pro-shop",
          store_name: "Pro Shop",
          plan: "PRO",
          planStatus: "ACTIVE",
          planExpiresAt: future,
          isWholesaleSource: false,
          suspendedAt: null,
          maintenanceMode: false,
          wholesaleCode: null,
        },
        {
          id: "reseller-grow-paused",
          slug: "paused-shop",
          store_name: "Paused Shop",
          plan: "GROW",
          planStatus: "ACTIVE",
          planExpiresAt: future,
          isWholesaleSource: false,
          suspendedAt: null,
          maintenanceMode: false,
          wholesaleCode: null,
        },
        {
          id: "reseller-free",
          slug: "free-shop",
          store_name: "Free Shop",
          plan: "FREE",
          planStatus: "ACTIVE",
          planExpiresAt: null,
          isWholesaleSource: false,
          suspendedAt: null,
          maintenanceMode: false,
          wholesaleCode: null,
        },
      ],
      products: [
        makeSourceProduct(1, { price: 15_000, wholesalePrice: 12_000, quantity: 3 }),
        {
          ...makeSourceProduct(1),
          id: "clone-pro",
          storeId: "reseller-pro",
          slug: "clone-pro-1",
          price: 10_000,
          quantity: 10,
          allowResellerClone: false,
          sourceProductId: "src-1",
          sourceStoreId: "wholesaler-1",
          syncStock: true,
          syncPrice: true,
        },
        {
          ...makeSourceProduct(1),
          id: "clone-paused",
          storeId: "reseller-grow-paused",
          slug: "clone-paused-1",
          price: 10_000,
          quantity: 10,
          allowResellerClone: false,
          sourceProductId: "src-1",
          sourceStoreId: "wholesaler-1",
          syncStock: true,
          syncPrice: true,
        },
        {
          ...makeSourceProduct(1),
          id: "clone-free",
          storeId: "reseller-free",
          slug: "clone-free-1",
          price: 10_000,
          quantity: 10,
          allowResellerClone: false,
          sourceProductId: "src-1",
          sourceStoreId: "wholesaler-1",
          syncStock: true,
          syncPrice: true,
        },
      ],
      links: [
        {
          id: "link-pro",
          wholesalerStoreId: "wholesaler-1",
          resellerStoreId: "reseller-pro",
          markupType: "FIXED",
          markupValue: 2_500,
          roundTo: 500,
          autoSyncStock: true,
          autoSyncPrice: true,
          status: "ACTIVE",
          lastSyncedAt: null,
        },
        {
          id: "link-paused",
          wholesalerStoreId: "wholesaler-1",
          resellerStoreId: "reseller-grow-paused",
          markupType: "FIXED",
          markupValue: 2_500,
          roundTo: 500,
          autoSyncStock: true,
          autoSyncPrice: true,
          status: "PAUSED",
          lastSyncedAt: null,
        },
        {
          id: "link-free",
          wholesalerStoreId: "wholesaler-1",
          resellerStoreId: "reseller-free",
          markupType: "FIXED",
          markupValue: 2_500,
          roundTo: 500,
          autoSyncStock: true,
          autoSyncPrice: true,
          status: "ACTIVE",
          lastSyncedAt: null,
        },
      ],
    });

    const invalidatedStores: string[] = [];
    const syncRes = await syncClonedProductsForSource("src-1", {
      db,
      includePriceSync: true,
      invalidateProduct: (storeId) => invalidatedStores.push(storeId),
    });

    assert.equal(syncRes.syncedCount, 1);
    assert.equal(syncRes.skippedCount, 2);
    assert.deepEqual(syncRes.affectedStoreIds, ["reseller-pro"]);
    assert.deepEqual(invalidatedStores, ["reseller-pro"]);

    const proClone = products.find((p) => p.id === "clone-pro")!;
    const pausedClone = products.find((p) => p.id === "clone-paused")!;
    const freeClone = products.find((p) => p.id === "clone-free")!;

    // 12,000 + 2,500 = 14,500; quantity updated to 3
    assert.equal(proClone.quantity, 3);
    assert.equal(proClone.availability, true);
    assert.equal(proClone.price, 14_500);
    assert.notEqual(links[0]?.lastSyncedAt, null);

    // Paused & FREE clones remain untouched
    assert.equal(pausedClone.quantity, 10);
    assert.equal(pausedClone.price, 10_000);
    assert.equal(freeClone.quantity, 10);
    assert.equal(freeClone.price, 10_000);

    // Order stock change on wholesale store propagates stock (without changing price)
    products[0]!.quantity = 1;
    products[0]!.wholesalePrice = 20_000;
    const orderSync = await syncWholesaleOrderStockChange("wholesaler-1", ["src-1"], {
      db,
      invalidateProduct: () => {},
    });
    assert.equal(orderSync.skippedNotWholesale, false);
    assert.equal(orderSync.totalSyncedCount, 1);
    assert.equal(proClone.quantity, 1);
    assert.equal(proClone.price, 14_500);

    // Disabling allowResellerClone marks clone out-of-stock/unavailable without deleting it
    products[0]!.allowResellerClone = false;
    await syncClonedProductsForSource("src-1", {
      db,
      invalidateProduct: () => {},
    });
    assert.equal(proClone.quantity, 0);
    assert.equal(proClone.availability, false);
    assert.ok(products.some((p) => p.id === "clone-pro"));

    // Source deletion fallback marks clone out-of-stock/unavailable even after sourceProductId becomes null
    proClone.quantity = 5;
    proClone.availability = true;
    proClone.sourceProductId = null;
    const deletedSync = await syncClonedProductsForSource("src-1", {
      db,
      sourceDeleted: true,
      sourceStoreId: "wholesaler-1",
      affectedCloneIds: ["clone-pro"],
      invalidateProduct: () => {},
    });
    assert.equal(deletedSync.syncedCount, 1);
    assert.equal(proClone.quantity, 0);
    assert.equal(proClone.availability, false);
  });

  it("respects per-product markup overrides in computeClonedProductSyncUpdate and bulk recalculation", async () => {
    const future = new Date(Date.now() + 30 * 86_400_000);
    const decision = computeClonedProductSyncUpdate({
      source: {
        id: "src-1",
        storeId: "wholesaler-1",
        price: 10_000,
        wholesalePrice: 9_000,
        quantity: 7,
        availability: true,
        allowResellerClone: true,
        adminUnlistedAt: null,
        store: {
          id: "wholesaler-1",
          isApprovedWholesaler: true,
          isWholesaleSource: true,
          suspendedAt: null,
          maintenanceMode: false,
        },
      },
      clone: {
        price: 10_000,
        quantity: 2,
        availability: true,
        syncStock: true,
        syncPrice: true,
        markupTypeOverride: "PERCENT",
        markupValueOverride: 50,
      },
      link: {
        id: "link-1",
        wholesalerStoreId: "wholesaler-1",
        resellerStoreId: "reseller-1",
        markupType: "FIXED",
        markupValue: 1_000,
        roundTo: 500,
        autoSyncStock: true,
        autoSyncPrice: true,
        status: "ACTIVE",
      },
      resellerStore: {
        plan: "PRO",
        planStatus: "ACTIVE",
        planExpiresAt: future,
      },
      includePriceSync: true,
    });

    assert.equal(decision.shouldUpdate, true);
    assert.equal(decision.data?.quantity, 7);
    assert.equal(decision.data?.price, 13_500); // 9000 * 1.5 = 13500

    // Bulk recalculate honors per-product override unless forced
    const { db, products } = createInMemoryWholesaleDb({
      stores: [
        {
          id: "wholesaler-1",
          slug: "wholesaler-hub",
          store_name: "Wholesaler Hub",
          plan: "FREE",
          planStatus: "ACTIVE",
          planExpiresAt: null,
          isApprovedWholesaler: true,
          isWholesaleSource: true,
          suspendedAt: null,
          maintenanceMode: false,
          wholesaleCode: null,
        },
        {
          id: "reseller-pro",
          slug: "pro-shop",
          store_name: "Pro Shop",
          plan: "PRO",
          planStatus: "ACTIVE",
          planExpiresAt: future,
          isWholesaleSource: false,
          suspendedAt: null,
          maintenanceMode: false,
          wholesaleCode: null,
        },
      ],
      products: [
        makeSourceProduct(1, { wholesalePrice: 8_000 }),
        makeSourceProduct(2, { wholesalePrice: 10_000 }),
        {
          ...makeSourceProduct(1),
          id: "clone-1",
          storeId: "reseller-pro",
          slug: "clone-1",
          price: 9_000,
          sourceProductId: "src-1",
          sourceStoreId: "wholesaler-1",
          markupTypeOverride: "FIXED",
          markupValueOverride: 5_000,
        },
        {
          ...makeSourceProduct(2),
          id: "clone-2",
          storeId: "reseller-pro",
          slug: "clone-2",
          price: 11_000,
          sourceProductId: "src-2",
          sourceStoreId: "wholesaler-1",
        },
      ],
      links: [
        {
          id: "link-1",
          wholesalerStoreId: "wholesaler-1",
          resellerStoreId: "reseller-pro",
          markupType: "FIXED",
          markupValue: 1_000,
          roundTo: 0,
          autoSyncStock: true,
          autoSyncPrice: true,
          status: "ACTIVE",
          lastSyncedAt: null,
        },
      ],
    });

    const recalc = await recalculateResellerLinkPrices(
      "reseller-pro",
      "link-1",
      {
        markupType: "PERCENT",
        markupValue: 20,
        roundTo: 500,
      },
      { db, invalidateProduct: () => {} },
    );
    assert.equal(recalc.success, true);
    const c1 = products.find((p) => p.id === "clone-1")!;
    const c2 = products.find((p) => p.id === "clone-2")!;
    // clone-1 kept override FIXED 5000: 8000 + 5000 = 13000
    assert.equal(c1.price, 13_000);
    // clone-2 used link PERCENT 20%: 10000 * 1.2 = 12000
    assert.equal(c2.price, 12_000);
  });

  it("skips REVOKED links and marks archived or admin-unlisted sources out of stock without deleting clones", async () => {
    const future = new Date(Date.now() + 30 * 86_400_000);
    const { db, products } = createInMemoryWholesaleDb({
      stores: [
        {
          id: "wholesaler-1",
          slug: "wholesaler-hub",
          store_name: "Wholesaler Hub",
          plan: "FREE",
          planStatus: "ACTIVE",
          planExpiresAt: null,
          isApprovedWholesaler: true,
          isWholesaleSource: true,
          suspendedAt: null,
          maintenanceMode: false,
          wholesaleCode: null,
        },
        {
          id: "reseller-pro",
          slug: "pro-shop",
          store_name: "Pro Shop",
          plan: "PRO",
          planStatus: "ACTIVE",
          planExpiresAt: future,
          isWholesaleSource: false,
          suspendedAt: null,
          maintenanceMode: false,
          wholesaleCode: null,
        },
        {
          id: "reseller-revoked",
          slug: "revoked-shop",
          store_name: "Revoked Shop",
          plan: "PRO",
          planStatus: "ACTIVE",
          planExpiresAt: future,
          isWholesaleSource: false,
          suspendedAt: null,
          maintenanceMode: false,
          wholesaleCode: null,
        },
      ],
      products: [
        makeSourceProduct(1, { quantity: 8, availability: true }),
        {
          ...makeSourceProduct(1),
          id: "clone-pro",
          storeId: "reseller-pro",
          slug: "clone-pro-1",
          quantity: 8,
          availability: true,
          sourceProductId: "src-1",
          sourceStoreId: "wholesaler-1",
          syncStock: true,
          syncPrice: false,
        },
        {
          ...makeSourceProduct(1),
          id: "clone-revoked",
          storeId: "reseller-revoked",
          slug: "clone-revoked-1",
          quantity: 8,
          availability: true,
          sourceProductId: "src-1",
          sourceStoreId: "wholesaler-1",
          syncStock: true,
          syncPrice: false,
        },
      ],
      links: [
        {
          id: "link-pro",
          wholesalerStoreId: "wholesaler-1",
          resellerStoreId: "reseller-pro",
          markupType: "FIXED",
          markupValue: 1_000,
          roundTo: 0,
          autoSyncStock: true,
          autoSyncPrice: false,
          status: "ACTIVE",
          lastSyncedAt: null,
        },
        {
          id: "link-revoked",
          wholesalerStoreId: "wholesaler-1",
          resellerStoreId: "reseller-revoked",
          markupType: "FIXED",
          markupValue: 1_000,
          roundTo: 0,
          autoSyncStock: true,
          autoSyncPrice: false,
          status: "REVOKED",
          lastSyncedAt: null,
        },
      ],
    });

    // Source archived (availability = false)
    products[0]!.availability = false;
    const archiveSync = await syncClonedProductsForSource("src-1", {
      db,
      invalidateProduct: () => {},
    });
    assert.equal(archiveSync.syncedCount, 1);
    assert.equal(archiveSync.skippedCount, 1);

    const proClone = products.find((p) => p.id === "clone-pro")!;
    const revokedClone = products.find((p) => p.id === "clone-revoked")!;
    assert.equal(proClone.quantity, 0);
    assert.equal(proClone.availability, false);
    assert.equal(revokedClone.quantity, 8);
    assert.equal(revokedClone.availability, true);

    // Restore source availability, then admin-unlist it
    products[0]!.availability = true;
    await syncClonedProductsForSource("src-1", {
      db,
      invalidateProduct: () => {},
    });
    assert.equal(proClone.quantity, 8);
    assert.equal(proClone.availability, true);

    products[0]!.adminUnlistedAt = new Date();
    await syncClonedProductsForSource("src-1", {
      db,
      invalidateProduct: () => {},
    });
    assert.equal(proClone.quantity, 0);
    assert.equal(proClone.availability, false);
    assert.ok(products.some((p) => p.id === "clone-pro"));
  });

  it("syncResellerLinkCatalog refreshes existing clones, pulls new products within tier caps, and clamps downgraded FREE auto-sync flags", async () => {
    const future = new Date(Date.now() + 30 * 86_400_000);
    const slugGen = async (
      _client: CloneServiceDbClient,
      _storeId: string,
      name: string,
      opts?: { reservedInBatch?: Set<string> },
    ) => {
      const slug = name.toLowerCase().replace(/\s+/g, "-");
      opts?.reservedInBatch?.add(slug);
      return slug;
    };

    // 1. GROW reseller pulls newly added products + refreshes existing + marks disallowed source OOS
    const growEnv = createInMemoryWholesaleDb({
      stores: [
        {
          id: "wholesaler-1",
          slug: "wholesaler-hub",
          store_name: "Wholesaler Hub",
          plan: "FREE",
          planStatus: "ACTIVE",
          planExpiresAt: null,
          isApprovedWholesaler: true,
          isWholesaleSource: true,
          suspendedAt: null,
          maintenanceMode: false,
          wholesaleCode: null,
        },
        {
          id: "reseller-grow",
          slug: "grow-shop",
          store_name: "Grow Shop",
          plan: "PRO",
          planStatus: "ACTIVE",
          planExpiresAt: future,
          isWholesaleSource: false,
          suspendedAt: null,
          maintenanceMode: false,
          wholesaleCode: null,
        },
      ],
      categories: [
        {
          id: "wcat-1",
          storeId: "wholesaler-1",
          name: "Apparel",
          slug: "apparel",
          description: null,
          image: null,
        },
      ],
      products: [
        makeSourceProduct(1, { quantity: 15, wholesalePrice: 9_000 }),
        makeSourceProduct(2, { allowResellerClone: false }),
        makeSourceProduct(3, { quantity: 6, wholesalePrice: 7_000 }),
        {
          ...makeSourceProduct(1),
          id: "clone-grow-1",
          storeId: "reseller-grow",
          slug: "wholesale-item-1",
          price: 9_000,
          quantity: 2,
          sourceProductId: "src-1",
          sourceStoreId: "wholesaler-1",
          syncStock: true,
          syncPrice: true,
        },
        {
          ...makeSourceProduct(2),
          id: "clone-grow-2",
          storeId: "reseller-grow",
          slug: "wholesale-item-2",
          price: 9_000,
          quantity: 5,
          sourceProductId: "src-2",
          sourceStoreId: "wholesaler-1",
          syncStock: true,
          syncPrice: true,
        },
      ],
      links: [
        {
          id: "link-grow",
          wholesalerStoreId: "wholesaler-1",
          resellerStoreId: "reseller-grow",
          markupType: "FIXED",
          markupValue: 1_000,
          roundTo: 0,
          autoSyncStock: true,
          autoSyncPrice: true,
          status: "ACTIVE",
          lastSyncedAt: null,
        },
      ],
    });

    const growResult = await syncResellerLinkCatalog(
      "reseller-grow",
      "link-grow",
      {
        db: growEnv.db,
        invalidateProduct: () => {},
        cloneDeps: {
          makeUniqueProductSlug: slugGen,
          invalidateCategories: () => {},
        },
      },
    );
    assert.equal(growResult.success, true);
    if (growResult.success) {
      assert.equal(growResult.syncedExistingCount, 2);
      assert.equal(growResult.pulledNewCount, 1);
      assert.equal(growResult.markedUnavailableCount, 1);
      assert.equal(growResult.limitReached, false);
    }
    const growClone1 = growEnv.products.find((p) => p.id === "clone-grow-1")!;
    const growClone2 = growEnv.products.find((p) => p.id === "clone-grow-2")!;
    const growClone3 = growEnv.products.find((p) => p.sourceProductId === "src-3");
    assert.equal(growClone1.quantity, 15);
    assert.equal(growClone1.price, 10_000);
    assert.equal(growClone2.quantity, 0);
    assert.equal(growClone2.availability, false);
    assert.ok(growClone3);
    assert.equal(growClone3?.price, 8_000);

    // 2. Downgraded FREE reseller with stale autoSyncPrice: true has auto-sync clamped off & capped at 5 total
    const freeEnv = createInMemoryWholesaleDb({
      stores: [
        {
          id: "wholesaler-1",
          slug: "wholesaler-hub",
          store_name: "Wholesaler Hub",
          plan: "FREE",
          planStatus: "ACTIVE",
          planExpiresAt: null,
          isApprovedWholesaler: true,
          isWholesaleSource: true,
          suspendedAt: null,
          maintenanceMode: false,
          wholesaleCode: null,
        },
        {
          id: "reseller-downgraded",
          slug: "downgraded-shop",
          store_name: "Downgraded Shop",
          plan: "FREE",
          planStatus: "ACTIVE",
          planExpiresAt: null,
          isWholesaleSource: false,
          suspendedAt: null,
          maintenanceMode: false,
          wholesaleCode: null,
        },
      ],
      categories: [
        {
          id: "wcat-1",
          storeId: "wholesaler-1",
          name: "Apparel",
          slug: "apparel",
          description: null,
          image: null,
        },
      ],
      products: [
        makeSourceProduct(1, { quantity: 9, wholesalePrice: 20_000 }),
        makeSourceProduct(2),
        makeSourceProduct(3),
        makeSourceProduct(4),
        makeSourceProduct(5),
        makeSourceProduct(6),
        {
          ...makeSourceProduct(1),
          id: "clone-free-1",
          storeId: "reseller-downgraded",
          slug: "wholesale-item-1",
          price: 9_500,
          quantity: 1,
          sourceProductId: "src-1",
          sourceStoreId: "wholesaler-1",
          syncStock: true,
          syncPrice: true,
        },
      ],
      links: [
        {
          id: "link-downgraded",
          wholesalerStoreId: "wholesaler-1",
          resellerStoreId: "reseller-downgraded",
          markupType: "FIXED",
          markupValue: 1_000,
          roundTo: 0,
          autoSyncStock: true,
          autoSyncPrice: true,
          status: "ACTIVE",
          lastSyncedAt: null,
        },
      ],
    });

    const freeResult = await syncResellerLinkCatalog(
      "reseller-downgraded",
      "link-downgraded",
      {
        db: freeEnv.db,
        invalidateProduct: () => {},
        cloneDeps: {
          makeUniqueProductSlug: slugGen,
          invalidateCategories: () => {},
        },
      },
    );
    assert.equal(freeResult.success, true);
    if (freeResult.success) {
      assert.equal(freeResult.syncedExistingCount, 1);
      assert.equal(freeResult.pulledNewCount, 4);
      assert.equal(freeResult.skippedPlanLimitCount, 1);
      assert.equal(freeResult.limitReached, true);
    }
    const freeClone1 = freeEnv.products.find((p) => p.id === "clone-free-1")!;
    // Stock refreshes on manual pull, but stale autoSyncPrice was clamped off
    assert.equal(freeClone1.quantity, 9);
    assert.equal(freeClone1.price, 9_500);
    assert.equal(freeEnv.links[0]?.autoSyncStock, false);
    assert.equal(freeEnv.links[0]?.autoSyncPrice, false);
  });
});

describe("wholesale format helpers", () => {
  it("formats relative sync timestamps deterministically", () => {
    const baseMs = Date.parse("2026-12-06T12:00:00.000Z");

    assert.equal(formatRelativeSyncTime(null, baseMs), "Not synced yet");
    assert.equal(formatRelativeSyncTime(undefined, baseMs), "Not synced yet");
    assert.equal(formatRelativeSyncTime("not-a-date", baseMs), "Not synced yet");

    assert.equal(
      formatRelativeSyncTime("2026-12-06T11:59:35.000Z", baseMs),
      "Synced just now",
    );
    assert.equal(
      formatRelativeSyncTime("2026-12-06T11:55:00.000Z", baseMs),
      "Synced 5m ago",
    );
    assert.equal(
      formatRelativeSyncTime("2026-12-06T09:30:00.000Z", baseMs),
      "Synced 2h ago",
    );
    assert.equal(
      formatRelativeSyncTime("2026-12-03T10:00:00.000Z", baseMs),
      "Synced 3d ago",
    );
  });

  it("builds WhatsApp catalog share messages with optional invite code and note", () => {
    const pickUrl = buildClonePageUrl("lagos-silk-hub", {
      mode: "pick",
      productIds: ["p1"],
      code: "VIP",
    });
    assert.ok(pickUrl.startsWith("/wholesale/lagos-silk-hub?"));

    const basic = buildWholesalerCatalogShareMessage({
      storeName: "Lagos Silk Hub",
      cloneUrl: "https://sellexplore.shop/wholesale/lagos-silk-hub",
    });
    assert.match(basic, /Import Lagos Silk Hub's wholesale catalog/);
    assert.match(basic, /60 seconds/);
    assert.match(basic, /https:\/\/sellexplore\.shop\/wholesale\/lagos-silk-hub/);
    assert.doesNotMatch(basic, /Invite code:/);

    const withExtras = buildWholesalerCatalogShareMessage({
      storeName: "Lagos Silk Hub",
      cloneUrl: "https://sellexplore.shop/wholesale/lagos-silk-hub",
      wholesaleCode: "VIP2026",
      wholesaleNote: "Min 3 pieces. Dispatch before 3pm.",
    });
    assert.match(withExtras, /Invite code: VIP2026/);
    assert.match(withExtras, /Note: Min 3 pieces\. Dispatch before 3pm\./);
  });
});

function createInMemoryWholesalerMutationDb(seed: {
  stores: InMemoryWholesaleStore[];
  products: InMemoryProduct[];
  links: InMemoryLink[];
}) {
  const stores = [...seed.stores];
  const products = [...seed.products];
  const links = [...seed.links];

  const db: WholesalerServiceDbClient = {
    store: {
      async findUnique(args) {
        const where = args.where as { id: string };
        const s = stores.find((item) => item.id === where.id);
        return s
          ? {
              id: s.id,
              slug: s.slug,
              isApprovedWholesaler: s.isApprovedWholesaler ?? false,
              isWholesaleSource: s.isWholesaleSource,
              wholesaleCode: s.wholesaleCode,
              wholesaleNote: s.wholesaleNote ?? null,
            }
          : null;
      },
      async update(args) {
        const where = args.where as { id: string };
        const data = args.data as {
          isWholesaleSource: boolean;
          wholesaleCode: string | null;
          wholesaleNote: string | null;
        };
        const s = stores.find((item) => item.id === where.id);
        if (!s) throw new Error("Store not found");
        s.isWholesaleSource = data.isWholesaleSource;
        s.wholesaleCode = data.wholesaleCode;
        s.wholesaleNote = data.wholesaleNote;
        return {
          isWholesaleSource: s.isWholesaleSource,
          wholesaleCode: s.wholesaleCode,
          wholesaleNote: s.wholesaleNote ?? null,
        };
      },
    },
    product: {
      async findFirst(args) {
        const where = args.where as { id: string; storeId: string };
        const p = products.find(
          (item) => item.id === where.id && item.storeId === where.storeId,
        );
        return p ? { ...p } : null;
      },
      async findMany(args) {
        const where = args.where as { id: { in: string[] }; storeId: string };
        return products
          .filter(
            (item) =>
              item.storeId === where.storeId && where.id.in.includes(item.id),
          )
          .map((item) => ({ ...item }));
      },
      async update(args) {
        const where = args.where as { id: string };
        const data = args.data as Record<string, unknown>;
        const p = products.find((item) => item.id === where.id);
        if (!p) throw new Error("Product not found");
        Object.assign(p, data);
        return { ...p };
      },
      async updateMany(args) {
        const where = args.where as { id: string; storeId: string };
        const data = args.data as Record<string, unknown>;
        let count = 0;
        for (const p of products) {
          if (p.id === where.id && p.storeId === where.storeId) {
            Object.assign(p, data);
            count += 1;
          }
        }
        return { count };
      },
    },
    wholesaleResellerLink: {
      async updateMany(args) {
        const where = args.where as { id: string; wholesalerStoreId: string };
        const data = args.data as { status: "ACTIVE" | "PAUSED" | "REVOKED" };
        let count = 0;
        for (const l of links) {
          if (
            l.id === where.id &&
            l.wholesalerStoreId === where.wholesalerStoreId
          ) {
            l.status = data.status;
            count += 1;
          }
        }
        return { count };
      },
    },
    async $transaction(ops) {
      return Promise.all(ops);
    },
  };

  return { db, stores, products, links };
}

describe("admin-controlled wholesaler approval enforcement", () => {
  it("blocks unapproved stores (even with isWholesaleSource = true) from cloning, public preview, live sync, and all wholesaler mutations", async () => {
    // 1. Public preview availability requires BOTH isApprovedWholesaler && isWholesaleSource
    assert.deepEqual(
      evaluatePublicWholesalerAvailability({
        store_name: "Unapproved Store",
        suspendedAt: null,
        maintenanceMode: false,
        isApprovedWholesaler: false,
        isWholesaleSource: true,
      }),
      {
        available: false,
        reason: "disabled",
        storeName: "Unapproved Store",
      },
    );
    assert.deepEqual(
      evaluatePublicWholesalerAvailability({
        store_name: "Approved Paused Store",
        suspendedAt: null,
        maintenanceMode: false,
        isApprovedWholesaler: true,
        isWholesaleSource: false,
      }),
      {
        available: false,
        reason: "disabled",
        storeName: "Approved Paused Store",
      },
    );
    assert.deepEqual(
      evaluatePublicWholesalerAvailability({
        store_name: "Approved Live Store",
        suspendedAt: null,
        maintenanceMode: false,
        isApprovedWholesaler: true,
        isWholesaleSource: true,
      }),
      { available: true },
    );

    // 2. Cloning from an unapproved store with isWholesaleSource = true is rejected
    const cloneEnv = createInMemoryWholesaleDb({
      stores: [
        {
          id: "unapproved-wholesaler",
          slug: "unapproved-hub",
          store_name: "Unapproved Hub",
          plan: "PRO",
          planStatus: "ACTIVE",
          planExpiresAt: null,
          isApprovedWholesaler: false,
          isWholesaleSource: true,
          suspendedAt: null,
          maintenanceMode: false,
          wholesaleCode: null,
        },
        {
          id: "reseller-1",
          slug: "reseller-shop",
          store_name: "Reseller Shop",
          plan: "GROW",
          planStatus: "ACTIVE",
          planExpiresAt: new Date(Date.now() + 30 * 86_400_000),
          isApprovedWholesaler: false,
          isWholesaleSource: false,
          suspendedAt: null,
          maintenanceMode: false,
          wholesaleCode: null,
        },
      ],
      categories: [
        {
          id: "wcat-1",
          storeId: "unapproved-wholesaler",
          name: "Bags",
          slug: "bags",
          description: null,
          image: null,
        },
      ],
      products: [
        makeSourceProduct(1, { storeId: "unapproved-wholesaler" }),
      ],
    });

    const blockedClone = await cloneWholesaleCatalog(
      {
        wholesalerStoreSlug: "unapproved-hub",
        markupType: "FIXED",
        markupValue: 1500,
      },
      {
        db: cloneEnv.db,
        requireAuthStore: async () => ({
          success: true,
          user: { id: "u-reseller" },
          store: { id: "reseller-1", slug: "reseller-shop" },
        }),
        assertStoreNotSuspended: async () => {},
        checkRateLimit: () => ({
          allowed: true,
          remaining: 9,
          retryAfterSeconds: 0,
        }),
      },
    );
    assert.equal(blockedClone.success, false);
    if (!blockedClone.success) {
      assert.equal(blockedClone.code, WHOLESALER_NOT_APPROVED_CODE);
    }
    assert.equal(
      cloneEnv.products.filter((p) => p.storeId === "reseller-1").length,
      0,
    );
    assert.equal(cloneEnv.links.length, 0);

    // 3. Order stock sync skips unapproved stores even if isWholesaleSource = true
    const orderSync = await syncWholesaleOrderStockChange(
      "unapproved-wholesaler",
      ["src-1"],
      { db: cloneEnv.db, invalidateProduct: () => {} },
    );
    assert.equal(orderSync.skippedNotWholesale, true);
    assert.equal(orderSync.totalSyncedCount, 0);

    // 4. DB access helpers expose isApprovedWholesaler: false & requireApprovedWholesalerStore returns 403
    const [resellerAccess, wholesalerAccess, approvalCheck] = await Promise.all([
      getWholesaleResellerAccess("unapproved-wholesaler", cloneEnv.db),
      getWholesaleWholesalerAccess("unapproved-wholesaler", cloneEnv.db),
      requireApprovedWholesalerStore("unapproved-wholesaler", cloneEnv.db),
    ]);
    assert.equal(resellerAccess.isApprovedWholesaler, false);
    assert.equal(wholesalerAccess.isApprovedWholesaler, false);
    assert.equal(wholesalerAccess.canEnableWholesaleSource, false);
    assert.equal(approvalCheck.approved, false);
    if (!approvalCheck.approved) {
      assert.equal(approvalCheck.status, 403);
      assert.equal(approvalCheck.code, WHOLESALER_NOT_APPROVED_CODE);
    }

    // 5. All wholesaler-side mutations fail server-side with 403 and perform zero writes
    const mutEnv = createInMemoryWholesalerMutationDb({
      stores: [
        {
          id: "store-unapproved",
          slug: "unapproved-seller",
          store_name: "Unapproved Seller",
          plan: "PRO",
          planStatus: "ACTIVE",
          planExpiresAt: null,
          isApprovedWholesaler: false,
          isWholesaleSource: false,
          suspendedAt: null,
          maintenanceMode: false,
          wholesaleCode: null,
          wholesaleNote: null,
        },
      ],
      products: [
        makeSourceProduct(1, {
          storeId: "store-unapproved",
          allowResellerClone: true,
          wholesalePrice: null,
        }),
      ],
      links: [
        {
          id: "link-legacy",
          wholesalerStoreId: "store-unapproved",
          resellerStoreId: "reseller-1",
          markupType: "FIXED",
          markupValue: 1000,
          roundTo: 0,
          autoSyncStock: true,
          autoSyncPrice: false,
          status: "ACTIVE",
          lastSyncedAt: null,
        },
      ],
    });

    const settingsRes = await updateWholesalerSettingsForStore(
      "store-unapproved",
      {
        isWholesaleSource: true,
        wholesaleCode: "SECRET1",
        wholesaleNote: "Trying to self-enable",
      },
      mutEnv.db,
    );
    assert.equal(settingsRes.success, false);
    if (!settingsRes.success) {
      assert.equal(settingsRes.code, WHOLESALER_NOT_APPROVED_CODE);
      assert.equal(settingsRes.status, 403);
    }
    assert.equal(mutEnv.stores[0]?.isWholesaleSource, false);
    assert.equal(mutEnv.stores[0]?.wholesaleCode, null);
    assert.equal(mutEnv.stores[0]?.wholesaleNote, null);

    const productCfgRes = await updateProductWholesaleConfigForStore(
      "store-unapproved",
      {
        productId: "src-1",
        allowResellerClone: false,
        wholesalePrice: 7500,
      },
      mutEnv.db,
    );
    assert.equal(productCfgRes.success, false);
    if (!productCfgRes.success) {
      assert.equal(productCfgRes.code, WHOLESALER_NOT_APPROVED_CODE);
      assert.equal(productCfgRes.status, 403);
    }
    assert.equal(mutEnv.products[0]?.allowResellerClone, true);
    assert.equal(mutEnv.products[0]?.wholesalePrice, null);

    const bulkRes = await bulkUpdateWholesaleStockForStore(
      "store-unapproved",
      {
        updates: [
          {
            productId: "src-1",
            quantity: 99,
            allowResellerClone: false,
            wholesalePrice: 6000,
          },
        ],
      },
      mutEnv.db,
    );
    assert.equal(bulkRes.success, false);
    if (!bulkRes.success) {
      assert.equal(bulkRes.code, WHOLESALER_NOT_APPROVED_CODE);
      assert.equal(bulkRes.status, 403);
    }
    assert.equal(mutEnv.products[0]?.quantity, 12);

    const linkRes = await updateResellerLinkStatusForStore(
      "store-unapproved",
      { linkId: "link-legacy", status: "REVOKED" },
      mutEnv.db,
    );
    assert.equal(linkRes.success, false);
    if (!linkRes.success) {
      assert.equal(linkRes.code, WHOLESALER_NOT_APPROVED_CODE);
      assert.equal(linkRes.status, 403);
    }
    assert.equal(mutEnv.links[0]?.status, "ACTIVE");
  });

  it("retains full wholesaler controls for approved wholesalers across settings, product config, bulk updates, and reseller status", async () => {
    const mutEnv = createInMemoryWholesalerMutationDb({
      stores: [
        {
          id: "store-approved",
          slug: "approved-wholesaler",
          store_name: "Approved Wholesaler",
          plan: "FREE",
          planStatus: "ACTIVE",
          planExpiresAt: null,
          isApprovedWholesaler: true,
          isWholesaleSource: false,
          suspendedAt: null,
          maintenanceMode: false,
          wholesaleCode: null,
          wholesaleNote: null,
        },
      ],
      products: [
        makeSourceProduct(1, {
          storeId: "store-approved",
          allowResellerClone: true,
          wholesalePrice: null,
          quantity: 10,
        }),
      ],
      links: [
        {
          id: "link-1",
          wholesalerStoreId: "store-approved",
          resellerStoreId: "reseller-1",
          markupType: "FIXED",
          markupValue: 1000,
          roundTo: 0,
          autoSyncStock: true,
          autoSyncPrice: false,
          status: "ACTIVE",
          lastSyncedAt: null,
        },
      ],
    });

    const settingsRes = await updateWholesalerSettingsForStore(
      "store-approved",
      {
        isWholesaleSource: true,
        wholesaleCode: "VIP-2026",
        wholesaleNote: "Minimum 3 pieces per order.",
      },
      mutEnv.db,
    );
    assert.equal(settingsRes.success, true);
    if (settingsRes.success) {
      assert.equal(settingsRes.isWholesaleSource, true);
      assert.equal(settingsRes.wholesaleCode, "VIP-2026");
      assert.equal(settingsRes.wholesaleNote, "Minimum 3 pieces per order.");
      assert.equal(settingsRes.wholesaleSourceChanged, true);
    }

    const productCfgRes = await updateProductWholesaleConfigForStore(
      "store-approved",
      {
        productId: "src-1",
        allowResellerClone: false,
        wholesalePrice: 7500,
      },
      mutEnv.db,
    );
    assert.equal(productCfgRes.success, true);
    if (productCfgRes.success) {
      assert.equal(productCfgRes.allowResellerClone, false);
      assert.equal(productCfgRes.wholesalePrice, "7500");
      assert.equal(productCfgRes.priceChanged, true);
    }

    const bulkRes = await bulkUpdateWholesaleStockForStore(
      "store-approved",
      {
        updates: [
          {
            productId: "src-1",
            quantity: 25,
            allowResellerClone: true,
            wholesalePrice: 7200,
          },
        ],
      },
      mutEnv.db,
    );
    assert.equal(bulkRes.success, true);
    if (bulkRes.success) {
      assert.equal(bulkRes.updatedCount, 1);
      assert.deepEqual(bulkRes.sourceIds, ["src-1"]);
      assert.equal(bulkRes.anyPriceUpdated, true);
    }
    assert.equal(mutEnv.products[0]?.quantity, 25);
    assert.equal(mutEnv.products[0]?.allowResellerClone, true);
    assert.equal(mutEnv.products[0]?.wholesalePrice, 7200);

    const linkRes = await updateResellerLinkStatusForStore(
      "store-approved",
      { linkId: "link-1", status: "PAUSED" },
      mutEnv.db,
    );
    assert.equal(linkRes.success, true);
    assert.equal(mutEnv.links[0]?.status, "PAUSED");
  });

  it("keeps full reseller capabilities open for unapproved stores (clone, sync, price recalculation, WhatsApp order forwarding)", async () => {
    const future = new Date(Date.now() + 30 * 86_400_000);
    const env = createInMemoryWholesaleDb({
      stores: [
        {
          id: "approved-supplier",
          slug: "approved-supplier",
          store_name: "Approved Supplier",
          plan: "FREE",
          planStatus: "ACTIVE",
          planExpiresAt: null,
          isApprovedWholesaler: true,
          isWholesaleSource: true,
          suspendedAt: null,
          maintenanceMode: false,
          wholesaleCode: null,
        },
        {
          id: "unapproved-reseller",
          slug: "unapproved-reseller",
          store_name: "Unapproved Reseller",
          plan: "PRO",
          planStatus: "ACTIVE",
          planExpiresAt: future,
          isApprovedWholesaler: false,
          isWholesaleSource: false,
          suspendedAt: null,
          maintenanceMode: false,
          wholesaleCode: null,
        },
      ],
      categories: [
        {
          id: "wcat-1",
          storeId: "approved-supplier",
          name: "Footwear",
          slug: "footwear",
          description: null,
          image: null,
        },
      ],
      products: [
        makeSourceProduct(1, {
          storeId: "approved-supplier",
          wholesalePrice: 10_000,
          quantity: 8,
        }),
      ],
    });

    const slugGen = async (
      _client: CloneServiceDbClient,
      _storeId: string,
      name: string,
      opts?: { reservedInBatch?: Set<string> },
    ) => {
      const slug = name.toLowerCase().replace(/\s+/g, "-");
      opts?.reservedInBatch?.add(slug);
      return slug;
    };

    const cloned = await cloneWholesaleCatalog(
      {
        wholesalerStoreId: "approved-supplier",
        markupType: "FIXED",
        markupValue: 2_500,
        roundTo: 500,
        autoSyncStock: true,
        autoSyncPrice: true,
      },
      {
        db: env.db,
        requireAuthStore: async () => ({
          success: true,
          user: { id: "u-reseller" },
          store: { id: "unapproved-reseller", slug: "unapproved-reseller" },
        }),
        assertStoreNotSuspended: async () => {},
        checkRateLimit: () => ({
          allowed: true,
          remaining: 9,
          retryAfterSeconds: 0,
        }),
        makeUniqueProductSlug: slugGen,
        invalidateProduct: () => {},
        invalidateCategories: () => {},
      },
    );

    assert.equal(cloned.success, true);
    if (!cloned.success) return;
    assert.equal(cloned.clonedCount, 1);
    assert.equal(cloned.access.isApprovedWholesaler, false);
    assert.equal(cloned.access.canAutoSync, true);

    // Unapproved reseller can sync catalog and recalculate markup prices
    env.products[0]!.quantity = 5;
    const synced = await syncResellerLinkCatalog(
      "unapproved-reseller",
      cloned.linkId,
      {
        db: env.db,
        invalidateProduct: () => {},
        cloneDeps: {
          makeUniqueProductSlug: slugGen,
          invalidateCategories: () => {},
        },
      },
    );
    assert.equal(synced.success, true);

    const recalc = await recalculateResellerLinkPrices(
      "unapproved-reseller",
      cloned.linkId,
      { markupType: "PERCENT", markupValue: 30, roundTo: 500 },
      { db: env.db, invalidateProduct: () => {} },
    );
    assert.equal(recalc.success, true);
    const resellerClone = env.products.find(
      (p) => p.storeId === "unapproved-reseller",
    );
    assert.equal(resellerClone?.quantity, 5);
    assert.equal(resellerClone?.price, 13_000);

    // Unapproved reseller can still forward wholesale orders on WhatsApp
    const waUrl = buildWholesalerOrderWhatsAppUrl({
      wholesalerPhone: "08031234567",
      wholesalerStoreName: "Approved Supplier",
      resellerStoreName: "Unapproved Reseller",
      orderReference: "ORD-77",
      items: [
        {
          productTitle: "Wholesale Item 1",
          quantity: 2,
          wholesaleUnitCost: 10_000,
        },
      ],
    });
    assert.equal(waUrl.startsWith("https://wa.me/2348031234567?text="), true);
  });
});
