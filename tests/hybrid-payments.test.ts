import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import type { WebhookEvent } from "@bachs/sdk";

import {
  DEFAULT_PAYSTACK_STARTER_CAP_NGN,
  PaymentConfigError,
  getBachsConfig,
  getPaystackConfig,
  resolveBachsPlanProductId,
  resolvePlanFromBachsProductId,
  validatePublicAppUrl,
} from "@/src/lib/payments/config";
import {
  buildBachsWebhookDedupeKey,
  constructBachsWebhookEvent,
  verifyBachsWebhookSignature,
} from "@/src/lib/payments/bachs/webhook-verify";
import {
  buildPaystackWebhookDedupeKey,
  verifyPaystackWebhookSignature,
} from "@/src/lib/payments/paystack/webhook-verify";
import {
  PaystackSplitError,
  buildOrderPaymentReference,
  computePaystackSplit,
  computeStarterCapProgress,
  estimatePaystackNgnFeeKobo,
  fromKobo,
  toKobo,
} from "@/src/lib/payments/paystack/split-math";
import {
  PaystackApiError,
  initializeTransaction,
  listNigerianBanks,
  resolveBankAccount,
} from "@/src/lib/payments/paystack/client";
import {
  getBachsClient,
  resetBachsClientForTests,
} from "@/src/lib/payments/bachs/client";
import {
  BILLING_INTERVALS,
  BILLING_INTERVAL_META,
  PAID_PLANS,
  PAID_PLAN_CATALOG,
} from "@/src/lib/payments/plans";
import {
  BachsSubscriptionServiceError,
  buildValidatedSubscriptionReturnUrls,
  createBillingPortalForStore,
  createSubscriptionCheckoutForStore,
  getStoreBillingSummary,
  handleBachsWebhookDelivery,
  normalizeSubscriptionPlanKey,
  type BachsSubStoreRecord,
  type BachsSubscriptionRecord,
  type BachsSubscriptionsDbClient,
  type BachsSubscriptionsDbTx,
  type BachsWebhookEventRecord,
} from "@/src/lib/payments/bachs/subscriptions.service";
import {
  PaystackSubaccountServiceError,
  listCachedNigerianBanks,
  resetNigerianBanksCacheForTests,
  resolveVendorBankAccount,
  syncSubaccountVerificationStatus,
  upsertVendorPaystackSubaccount,
  type PaystackSubaccountsDbClient,
  type StorePaystackSubaccountRecord,
  type SubaccountStoreRecord,
} from "@/src/lib/payments/paystack/subaccounts.service";
import {
  PAYSTACK_DISPUTE_RESPONSE_WINDOW_HOURS,
  PaystackOrderError,
  createPaystackOrderCheckout,
  handlePaystackWebhookDelivery,
  type OrderPaymentAttemptStatusValue,
  type PaystackOrderAttemptRecord,
  type PaystackOrderRecord,
  type PaystackOrdersDbClient,
  type PaystackOrdersDbTx,
} from "@/src/lib/payments/paystack/orders.service";
import {
  AdminPaymentsError,
  executeAdminRefundPaystackOrder,
  executeAdminRetryFailedWebhook,
  executeAdminSyncSubaccountStatus,
  executeGetAdminHybridPaymentsOverview,
  type AdminPaymentsDbClient,
} from "@/src/lib/payments/admin-payments.service";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
  resetBachsClientForTests();
  resetNigerianBanksCacheForTests();
});

function signBachsV2(secret: string, timestamp: number, rawBody: string): string {
  return createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`, "utf8")
    .digest("hex");
}

function signPaystackV2(secret: string, timestamp: number, rawBody: string): string {
  return createHmac("sha512", secret)
    .update(`${timestamp}.${rawBody}`, "utf8")
    .digest("hex");
}

function signPaystackLegacy(secretKey: string, rawBody: string): string {
  return createHmac("sha512", secretKey).update(rawBody, "utf8").digest("hex");
}

describe("payments/config", () => {
  it("rejects localhost and loopback URLs for BACHS_PUBLIC_APP_URL", () => {
    const rejected = [
      "http://localhost:3000",
      "https://localhost:3000",
      "https://app.localhost",
      "https://127.0.0.1:3000",
      "https://0.0.0.0:3000",
      "https://[::1]:3000",
      "http://sellexplore.shop",
      "",
      "not-a-url",
    ];

    for (const url of rejected) {
      assert.throws(
        () => validatePublicAppUrl(url),
        (err: unknown) => err instanceof PaymentConfigError,
        `Expected "${url}" to be rejected`,
      );
    }

    assert.equal(
      validatePublicAppUrl("https://sellexplore.shop/"),
      "https://sellexplore.shop",
    );
    assert.equal(
      validatePublicAppUrl("https://staging.sellexplore.shop/app/"),
      "https://staging.sellexplore.shop/app",
    );
  });

  it("loads Bachs and Paystack config with defaults and plan product resolution", () => {
    const env = {
      BACHS_ENV: "sandbox",
      BACHS_API_KEY: "sk_sandbox_test_123",
      BACHS_WEBHOOK_SECRET: "whsec_bachs_123",
      BACHS_PUBLIC_APP_URL: "https://sellexplore.shop/",
      BACHS_PLAN_GROW_QUARTERLY_PRODUCT_ID: "prod_grow_q",
      BACHS_PLAN_PRO_QUARTERLY_PRODUCT_ID: "prod_pro_q",
      BACHS_PLAN_GROW_BIANNUAL_PRODUCT_ID: "prod_grow_6m",
      BACHS_PLAN_PRO_BIANNUAL_PRODUCT_ID: "prod_pro_6m",
      BACHS_PLAN_GROW_YEARLY_PRODUCT_ID: "prod_grow_1y",
      PAYSTACK_SECRET_KEY: "sk_test_paystack_123",
    };

    const bachs = getBachsConfig(env);
    assert.equal(bachs.env, "sandbox");
    assert.equal(bachs.publicAppUrl, "https://sellexplore.shop");
    assert.equal(resolveBachsPlanProductId("GROW", "quarterly", env), "prod_grow_q");
    assert.equal(resolveBachsPlanProductId("PRO", "quarterly", env), "prod_pro_q");
    assert.equal(resolveBachsPlanProductId("GROW", "biannual", env), "prod_grow_6m");
    assert.equal(resolveBachsPlanProductId("PRO", "biannual", env), "prod_pro_6m");
    assert.equal(resolveBachsPlanProductId("GROW", "yearly", env), "prod_grow_1y");
    assert.throws(
      () => resolveBachsPlanProductId("PRO", "yearly", env),
      PaymentConfigError,
    );
    assert.deepEqual(resolvePlanFromBachsProductId("prod_pro_q", env), {
      planTier: "PRO",
      interval: "quarterly",
    });
    assert.deepEqual(resolvePlanFromBachsProductId("prod_grow_6m", env), {
      planTier: "GROW",
      interval: "biannual",
    });
    assert.deepEqual(resolvePlanFromBachsProductId("prod_grow_1y", env), {
      planTier: "GROW",
      interval: "yearly",
    });
    assert.equal(resolvePlanFromBachsProductId("prod_unknown", env), null);

    // Shared catalog assertions: Grow & Pro across 3 Months, 6 Months, 1 Year
    assert.deepEqual(BILLING_INTERVALS, ["quarterly", "biannual", "yearly"]);
    assert.equal(BILLING_INTERVAL_META.quarterly.label, "3 Months");
    assert.equal(BILLING_INTERVAL_META.biannual.label, "6 Months");
    assert.equal(BILLING_INTERVAL_META.yearly.label, "1 Year");
    assert.equal(PAID_PLANS.length, 2);
    assert.equal(PAID_PLAN_CATALOG.GROW.prices.quarterly.priceFormatted, "₦6,000");
    assert.equal(PAID_PLAN_CATALOG.GROW.prices.biannual.priceFormatted, "₦10,000");
    assert.equal(PAID_PLAN_CATALOG.GROW.prices.yearly.priceFormatted, "₦18,000");
    assert.equal(PAID_PLAN_CATALOG.PRO.prices.quarterly.priceFormatted, "₦12,000");
    assert.equal(PAID_PLAN_CATALOG.PRO.prices.biannual.priceFormatted, "₦20,000");
    assert.equal(PAID_PLAN_CATALOG.PRO.prices.yearly.priceFormatted, "₦36,000");

    const paystack = getPaystackConfig(env);
    assert.equal(paystack.platformPercentageCharge, 0);
    assert.equal(paystack.starterCapNgn, DEFAULT_PAYSTACK_STARTER_CAP_NGN);
    assert.equal(paystack.webhookSecret, null);
  });

  it("instantiates singleton @bachs/sdk client cleanly", () => {
    const c1 = getBachsClient({
      apiKey: "sk_sandbox_unit_test",
      environment: "sandbox",
    });
    const c2 = getBachsClient({
      apiKey: "sk_sandbox_unit_test",
      environment: "sandbox",
    });
    assert.equal(c1, c2);
    assert.equal(c1.environment, "sandbox");
  });
});

describe("Bachs X-Bachs-Signature-V2 verification", () => {
  const secret = "whsec_bachs_secret_key_for_tests";
  const now = 1_760_000_000;
  const rawBody = JSON.stringify({
    id: "evt_01JABC12345",
    type: "subscription.activated",
    created_at: "2026-12-07T08:00:00Z",
    organization_id: "org_123",
    data: { subscription_id: "sub_123" },
  });

  it("accepts a valid X-Bachs-Signature-V2 header and constructs the event", () => {
    const sig = signBachsV2(secret, now - 15, rawBody);
    const headers = new Headers({
      "X-Bachs-Signature-V2": `t=${now - 15},v1=${sig}`,
    });

    const res = constructBachsWebhookEvent(rawBody, headers, secret, {
      nowSeconds: now,
    });
    assert.equal(res.valid, true);
    if (res.valid) {
      assert.equal(res.timestamp, now - 15);
      assert.equal(res.event.id, "evt_01JABC12345");
      assert.equal(res.dedupeKey, buildBachsWebhookDedupeKey("evt_01JABC12345"));
    }
  });

  it("supports rotated multi-v1 signatures", () => {
    const oldSig = signBachsV2("whsec_old_rotated_secret", now, rawBody);
    const currentSig = signBachsV2(secret, now, rawBody);
    const headers = {
      "x-bachs-signature-v2": `t=${now},v1=${oldSig},v1=${currentSig}`,
    };

    const res = verifyBachsWebhookSignature(rawBody, headers, secret, {
      nowSeconds: now,
    });
    assert.equal(res.valid, true);
  });

  it("rejects tampered bodies", () => {
    const sig = signBachsV2(secret, now, rawBody);
    const tamperedBody = rawBody.replace("sub_123", "sub_999");
    const headers = new Headers({
      "X-Bachs-Signature-V2": `t=${now},v1=${sig}`,
    });

    const res = verifyBachsWebhookSignature(tamperedBody, headers, secret, {
      nowSeconds: now,
    });
    assert.deepEqual(res, { valid: false, reason: "signature_mismatch" });
  });

  it("rejects expired timestamps (> 300s) and far-future timestamps", () => {
    const expiredTs = now - 301;
    const expiredSig = signBachsV2(secret, expiredTs, rawBody);
    const expiredRes = verifyBachsWebhookSignature(
      rawBody,
      { "X-Bachs-Signature-V2": `t=${expiredTs},v1=${expiredSig}` },
      secret,
      { nowSeconds: now },
    );
    assert.deepEqual(expiredRes, {
      valid: false,
      reason: "timestamp_out_of_tolerance",
    });

    const futureTs = now + 305;
    const futureSig = signBachsV2(secret, futureTs, rawBody);
    const futureRes = verifyBachsWebhookSignature(
      rawBody,
      { "X-Bachs-Signature-V2": `t=${futureTs},v1=${futureSig}` },
      secret,
      { nowSeconds: now },
    );
    assert.deepEqual(futureRes, {
      valid: false,
      reason: "timestamp_out_of_tolerance",
    });
  });
});

describe("Paystack dual-header webhook verification", () => {
  const webhookSecret = "whsec_paystack_v2_secret";
  const secretKey = "sk_test_paystack_legacy_secret";
  const now = 1_760_000_000;
  const rawBody = JSON.stringify({
    event: "charge.success",
    data: { reference: "se_ord_123_a1_deadbeef", amount: 500000 },
  });

  it("verifies Paystack-Signature v2 with timestamp guard and keyId:sig", () => {
    const sig = signPaystackV2(webhookSecret, now - 40, rawBody);
    const headers = new Headers({
      "Paystack-Signature": `t=${now - 40},v1=key_live_01:${sig}`,
    });

    const res = verifyPaystackWebhookSignature(
      rawBody,
      headers,
      { webhookSecret, secretKey },
      { nowSeconds: now },
    );
    assert.deepEqual(res, {
      valid: true,
      scheme: "v2",
      timestamp: now - 40,
      keyId: "key_live_01",
    });
  });

  it("rejects expired or tampered Paystack-Signature v2 without falling back to legacy", () => {
    const legacySig = signPaystackLegacy(secretKey, rawBody);
    const expiredTs = now - 350;
    const expiredV2Sig = signPaystackV2(webhookSecret, expiredTs, rawBody);

    const expiredRes = verifyPaystackWebhookSignature(
      rawBody,
      {
        "Paystack-Signature": `t=${expiredTs},v1=key_1:${expiredV2Sig}`,
        "x-paystack-signature": legacySig,
      },
      { webhookSecret, secretKey },
      { nowSeconds: now },
    );
    assert.deepEqual(expiredRes, {
      valid: false,
      scheme: "v2",
      reason: "timestamp_out_of_tolerance",
    });

    const tamperedV2 = signPaystackV2(webhookSecret, now, rawBody + " ");
    const tamperedRes = verifyPaystackWebhookSignature(
      rawBody,
      {
        "Paystack-Signature": `t=${now},v1=key_1:${tamperedV2}`,
        "x-paystack-signature": legacySig,
      },
      { webhookSecret, secretKey },
      { nowSeconds: now },
    );
    assert.deepEqual(tamperedRes, {
      valid: false,
      scheme: "v2",
      reason: "signature_mismatch",
    });
  });

  it("verifies legacy x-paystack-signature when v2 header or webhookSecret is absent", () => {
    const legacySig = signPaystackLegacy(secretKey, rawBody);
    const res = verifyPaystackWebhookSignature(
      rawBody,
      new Headers({ "x-paystack-signature": legacySig }),
      { secretKey },
      { nowSeconds: now },
    );
    assert.deepEqual(res, { valid: true, scheme: "legacy" });

    const badRes = verifyPaystackWebhookSignature(
      rawBody,
      new Headers({ "x-paystack-signature": "0".repeat(128) }),
      { secretKey },
      { nowSeconds: now },
    );
    assert.deepEqual(badRes, {
      valid: false,
      scheme: "legacy",
      reason: "signature_mismatch",
    });

    assert.equal(
      buildPaystackWebhookDedupeKey("charge.success", "se_ord_123_a1_deadbeef"),
      "paystack:charge.success:se_ord_123_a1_deadbeef",
    );
  });
});

describe("Paystack split-math, NGN fee estimator, references, and Starter cap", () => {
  it("converts between Naira decimals and integer kobo with zero float drift", () => {
    assert.equal(toKobo("19.99"), 1999);
    assert.equal(toKobo(19.99), 1999);
    assert.equal(toKobo("2500.50"), 250050);
    assert.equal(toKobo({ toString: () => "100000.00" }), 10_000_000);
    assert.equal(fromKobo(1999), "19.99");
    assert.equal(fromKobo(250050), "2500.50");
    assert.equal(fromKobo(0), "0.00");
    assert.throws(() => toKobo("-10.00"), PaystackSplitError);
    assert.throws(() => fromKobo(12.5), PaystackSplitError);
  });

  it("estimates Paystack NGN fees across waiver, standard, and ₦2,000 cap tiers", () => {
    // Under ₦2,500: ₦100 flat fee waived (1.5% only)
    assert.equal(estimatePaystackNgnFeeKobo(100_000), 1_500); // ₦1,000 -> ₦15.00
    assert.equal(estimatePaystackNgnFeeKobo(249_900), 3_749); // ₦2,499 -> ₦37.49

    // At & above ₦2,500: 1.5% + ₦100
    assert.equal(estimatePaystackNgnFeeKobo(250_000), 13_750); // ₦2,500 -> ₦137.50
    assert.equal(estimatePaystackNgnFeeKobo(1_000_000), 25_000); // ₦10,000 -> ₦250.00

    // Cap at ₦2,000 (200,000 kobo)
    assert.equal(estimatePaystackNgnFeeKobo(15_000_000), 200_000); // ₦150,000 -> ₦2,000.00
    assert.equal(estimatePaystackNgnFeeKobo(50_000_000), 200_000); // ₦500,000 -> ₦2,000.00
  });

  it("enforces bearer='subaccount' safety guard and rejects sub-minimum orders", () => {
    // Normal 0% platform cut on ₦5,000 -> subaccount bears fee safely
    const normal = computePaystackSplit({
      grossKobo: 500_000,
      platformPercentageCharge: 0,
    });
    assert.equal(normal.platformShareKobo, 0);
    assert.equal(normal.subaccountShareKobo, 500_000);
    assert.equal(normal.estimatedFeeKobo, 17_500);
    assert.equal(normal.bearer, "subaccount");
    assert.equal(normal.bearerFallbackApplied, false);
    assert.equal(normal.estimatedVendorNetKobo, 482_500);

    // High platform cut where subaccount share (₦125) <= estimated fee (₦137.50)
    // Must fall back to bearer="account" so Paystack never returns 400
    const lowSubaccountShare = computePaystackSplit({
      grossKobo: 250_000,
      platformPercentageCharge: 95,
    });
    assert.equal(lowSubaccountShare.subaccountShareKobo, 12_500);
    assert.equal(lowSubaccountShare.estimatedFeeKobo, 13_750);
    assert.equal(lowSubaccountShare.bearer, "account");
    assert.equal(lowSubaccountShare.bearerFallbackApplied, true);

    // Exact equality edge case: subaccountShareKobo === estimatedFeeKobo must still fall back
    const exactBoundary = computePaystackSplit({
      grossKobo: 1_000_000,
      platformPercentageCharge: 97.5, // subaccountShare = 25,000 === estimatedFee 25,000
    });
    assert.equal(exactBoundary.subaccountShareKobo, exactBoundary.estimatedFeeKobo);
    assert.equal(exactBoundary.bearer, "account");
    assert.equal(exactBoundary.bearerFallbackApplied, true);

    // Sub-minimum order (< ₦100) rejected cleanly
    assert.throws(
      () =>
        computePaystackSplit({
          grossKobo: 5_000,
          platformPercentageCharge: 0,
        }),
      (err: unknown) =>
        err instanceof PaystackSplitError && err.code === "BELOW_MINIMUM_AMOUNT",
    );
  });

  it("generates unique URL-safe order payment references <= 100 chars", () => {
    const longOrderId = "ord_" + "x".repeat(120);
    const ref1 = buildOrderPaymentReference(longOrderId, 1);
    const ref2 = buildOrderPaymentReference(longOrderId, 1);
    const ref3 = buildOrderPaymentReference(longOrderId, 2);

    assert.ok(ref1.length <= 100);
    assert.match(ref1, /^[A-Za-z0-9_-]+$/);
    assert.notEqual(ref1, ref2);
    assert.notEqual(ref1, ref3);
    assert.ok(ref3.includes("_a2_"));
  });

  it("computes Starter Business ₦8M cap alert thresholds and uncapped mode", () => {
    assert.deepEqual(computeStarterCapProgress(2_000_000, 8_000_000), {
      usedPct: 25,
      remainingNgn: 6_000_000,
      alertLevel: "OK",
    });
    assert.deepEqual(computeStarterCapProgress(4_000_000, 8_000_000), {
      usedPct: 50,
      remainingNgn: 4_000_000,
      alertLevel: "WARN_50",
    });
    assert.deepEqual(computeStarterCapProgress(6_400_000, 8_000_000), {
      usedPct: 80,
      remainingNgn: 1_600_000,
      alertLevel: "CRITICAL_80",
    });
    assert.deepEqual(computeStarterCapProgress(8_000_000, 8_000_000), {
      usedPct: 100,
      remainingNgn: 0,
      alertLevel: "CAPPED",
    });
    // Upgraded to Registered Business (cap = 0)
    assert.deepEqual(computeStarterCapProgress(12_000_000, 0), {
      usedPct: 0,
      remainingNgn: null,
      alertLevel: "OK",
    });
  });
});

describe("Paystack REST client", () => {
  it("normalizes responses and errors cleanly for bank list, resolve, and initialize", async () => {
    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/bank?country=nigeria")) {
        return new Response(
          JSON.stringify({
            status: true,
            message: "Banks retrieved",
            data: [
              { id: 1, name: "GTBank", slug: "gtbank", code: "058", country: "Nigeria", currency: "NGN", active: true },
              { id: 2, name: "Inactive Bank", slug: "inactive", code: "999", country: "Nigeria", currency: "NGN", active: false },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/bank/resolve")) {
        return new Response(
          JSON.stringify({
            status: true,
            message: "Account number resolved",
            data: { account_number: "0123456789", account_name: "JANE DOE", bank_id: 1 },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/transaction/initialize")) {
        const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
        assert.equal(body.amount, 500_000);
        assert.equal(body.subaccount, "ACCT_abc123");
        assert.equal(body.bearer, "subaccount");
        return new Response(
          JSON.stringify({
            status: true,
            message: "Authorization URL created",
            data: {
              authorization_url: "https://checkout.paystack.com/xyz",
              access_code: "acc_xyz",
              reference: body.reference,
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({ status: false, message: "Not found" }),
        { status: 404 },
      );
    }) as typeof fetch;

    const banks = await listNigerianBanks({ secretKey: "sk_test_123" });
    assert.equal(banks.length, 1);
    assert.equal(banks[0]?.code, "058");

    const resolved = await resolveBankAccount(
      { accountNumber: "0123456789", bankCode: "058" },
      { secretKey: "sk_test_123" },
    );
    assert.equal(resolved.account_name, "JANE DOE");

    const tx = await initializeTransaction(
      {
        email: "buyer@example.com",
        amountKobo: 500_000,
        reference: "se_ord_1_a1_abcdef12",
        subaccount: "ACCT_abc123",
        bearer: "subaccount",
      },
      { secretKey: "sk_test_123" },
    );
    assert.equal(tx.authorization_url, "https://checkout.paystack.com/xyz");

    await assert.rejects(
      () =>
        initializeTransaction(
          {
            email: "buyer@example.com",
            amountKobo: 0,
            reference: "se_ord_1_a1_abcdef12",
          },
          { secretKey: "sk_test_123" },
        ),
      PaystackApiError,
    );
  });
});

// ---------------------------------------------------------------------------
// Phase 2 Tests: Bachs SaaS Subscriptions, Paystack Subaccounts, Split Orders,
// Refunds/Disputes, and Admin Payments RBAC
// ---------------------------------------------------------------------------

function createInMemoryBachsSubsDb() {
  const stores = new Map<string, BachsSubStoreRecord>();
  const subs = new Map<string, BachsSubscriptionRecord>();
  const products = new Map<string, { id: string; storeId: string; sourceProductId: string | null }>();
  const webhookEvents = new Map<string, BachsWebhookEventRecord & { payload: unknown }>();
  let seq = 1;

  const txClient: BachsSubscriptionsDbTx = {
    store: {
      async findUnique({ where }) {
        const s = stores.get(where.id);
        if (!s) return null;
        return {
          id: s.id,
          slug: s.slug,
          plan: s.plan,
          planStatus: s.planStatus,
          planExpiresAt: s.planExpiresAt,
        };
      },
      async update({ where, data }) {
        const s = stores.get(where.id);
        if (!s) throw new Error("Store not found");
        if (data.plan !== undefined) s.plan = data.plan as BachsSubStoreRecord["plan"];
        if (data.planStatus !== undefined) {
          s.planStatus = data.planStatus as BachsSubStoreRecord["planStatus"];
        }
        if (data.planExpiresAt !== undefined) {
          s.planExpiresAt = data.planExpiresAt as Date | null;
        }
        return s;
      },
    },
    storeSubscription: {
      async findUnique({ where }) {
        if (where.storeId) return subs.get(where.storeId) ?? null;
        if (where.bachsSubscriptionId) {
          for (const sub of subs.values()) {
            if (sub.bachsSubscriptionId === where.bachsSubscriptionId) return sub;
          }
        }
        return null;
      },
      async findFirst({ where }) {
        const custId = where.bachsCustomerId as string | undefined;
        if (custId) {
          for (const sub of subs.values()) {
            if (sub.bachsCustomerId === custId) return sub;
          }
        }
        return null;
      },
      async upsert({ where, create, update }) {
        const existing = subs.get(where.storeId);
        if (existing) {
          Object.assign(existing, update);
          const s = stores.get(where.storeId);
          if (s) s.subscription = existing;
          return existing;
        }
        const created: BachsSubscriptionRecord = {
          id: `subrec_${seq++}`,
          storeId: where.storeId,
          bachsCustomerId: (create.bachsCustomerId as string | null) ?? null,
          bachsSubscriptionId: (create.bachsSubscriptionId as string | null) ?? null,
          bachsProductId: (create.bachsProductId as string | null) ?? null,
          planTier: (create.planTier as BachsSubscriptionRecord["planTier"]) ?? "FREE",
          status: (create.status as BachsSubscriptionRecord["status"]) ?? "ACTIVE",
          currentPeriodStart: (create.currentPeriodStart as Date | null) ?? null,
          currentPeriodEnd: (create.currentPeriodEnd as Date | null) ?? null,
          cancelAtPeriodEnd: Boolean(create.cancelAtPeriodEnd),
          lastInvoiceId: (create.lastInvoiceId as string | null) ?? null,
        };
        subs.set(where.storeId, created);
        const s = stores.get(where.storeId);
        if (s) s.subscription = created;
        return created;
      },
    },
  };

  const db: BachsSubscriptionsDbClient = {
    store: {
      async findUnique({ where }) {
        return stores.get(where.id) ?? null;
      },
      update: txClient.store.update,
    },
    storeSubscription: txClient.storeSubscription,
    paymentWebhookEvent: {
      async create({ data }) {
        for (const existing of webhookEvents.values()) {
          if (existing.dedupeKey === data.dedupeKey) {
            const err = new Error("Unique constraint failed") as Error & { code: string };
            err.code = "P2002";
            throw err;
          }
        }
        const row: BachsWebhookEventRecord & { payload: unknown } = {
          id: `wh_bachs_${seq++}`,
          provider: data.provider,
          dedupeKey: data.dedupeKey,
          eventType: data.eventType,
          payload: data.payload,
          status: data.status,
          errorMessage: null,
          processedAt: null,
        };
        webhookEvents.set(row.id, row);
        return row;
      },
      async update({ where, data }) {
        const row = webhookEvents.get(where.id);
        if (!row) throw new Error("Webhook row not found");
        row.status = data.status;
        if (data.errorMessage !== undefined) row.errorMessage = data.errorMessage;
        if (data.processedAt !== undefined) row.processedAt = data.processedAt;
        return row;
      },
    },
    async $transaction(fn) {
      return fn(txClient);
    },
  };

  return { db, stores, subs, products, webhookEvents };
}

describe("Bachs SaaS Subscriptions Engine & Webhook Idempotency", () => {
  const testEnv = {
    BACHS_ENV: "sandbox",
    BACHS_API_KEY: "sk_sandbox_test_123",
    BACHS_WEBHOOK_SECRET: "whsec_bachs_test",
    BACHS_PUBLIC_APP_URL: "https://sellexplore.shop",
    BACHS_PLAN_GROW_QUARTERLY_PRODUCT_ID: "prod_grow_q",
    BACHS_PLAN_PRO_QUARTERLY_PRODUCT_ID: "prod_pro_q",
    BACHS_PLAN_GROW_BIANNUAL_PRODUCT_ID: "prod_grow_6m",
    BACHS_PLAN_PRO_BIANNUAL_PRODUCT_ID: "prod_pro_6m",
    BACHS_PLAN_GROW_YEARLY_PRODUCT_ID: "prod_grow_1y",
    BACHS_PLAN_PRO_YEARLY_PRODUCT_ID: "prod_pro_1y",
  };

  it("normalizes Grow & Pro plan keys across 3-month, 6-month, and 1-year intervals", () => {
    assert.deepEqual(normalizeSubscriptionPlanKey("GROW_QUARTERLY"), {
      planTier: "GROW",
      interval: "quarterly",
    });
    assert.deepEqual(normalizeSubscriptionPlanKey("PRO_QUARTERLY"), {
      planTier: "PRO",
      interval: "quarterly",
    });
    assert.deepEqual(normalizeSubscriptionPlanKey("GROW_BIANNUAL"), {
      planTier: "GROW",
      interval: "biannual",
    });
    assert.deepEqual(normalizeSubscriptionPlanKey("PRO_BIANNUAL"), {
      planTier: "PRO",
      interval: "biannual",
    });
    assert.deepEqual(normalizeSubscriptionPlanKey("GROW_YEARLY"), {
      planTier: "GROW",
      interval: "yearly",
    });
    assert.deepEqual(normalizeSubscriptionPlanKey("PRO_YEARLY"), {
      planTier: "PRO",
      interval: "yearly",
    });
    assert.deepEqual(normalizeSubscriptionPlanKey("GROW", "biannual", testEnv), {
      planTier: "GROW",
      interval: "biannual",
    });
    assert.deepEqual(normalizeSubscriptionPlanKey("PRO", "yearly", testEnv), {
      planTier: "PRO",
      interval: "yearly",
    });
    assert.deepEqual(
      normalizeSubscriptionPlanKey("GROW", undefined, {
        BACHS_PLAN_GROW_YEARLY_PRODUCT_ID: "prod_grow_1y",
      }),
      { planTier: "GROW", interval: "yearly" },
    );
    assert.deepEqual(
      normalizeSubscriptionPlanKey("PRO", undefined, {
        BACHS_PLAN_PRO_BIANNUAL_PRODUCT_ID: "prod_pro_6m",
        BACHS_PLAN_PRO_YEARLY_PRODUCT_ID: "prod_pro_1y",
      }),
      { planTier: "PRO", interval: "biannual" },
    );
    assert.throws(
      () => normalizeSubscriptionPlanKey("STARTER"),
      (err: unknown) =>
        err instanceof BachsSubscriptionServiceError && err.code === "INVALID_PLAN_KEY",
    );
    assert.throws(
      () => normalizeSubscriptionPlanKey("GROW", undefined, {}),
      (err: unknown) =>
        err instanceof BachsSubscriptionServiceError && err.code === "PLAN_NOT_CONFIGURED",
    );
  });

  it("rejects open-redirect return paths and creates checkout without premature plan elevation", async () => {
    assert.throws(
      () => buildValidatedSubscriptionReturnUrls("https://sellexplore.shop", "//evil.com"),
      (err: unknown) =>
        err instanceof BachsSubscriptionServiceError && err.code === "INVALID_RETURN_PATH",
    );
    assert.throws(
      () => buildValidatedSubscriptionReturnUrls("https://sellexplore.shop", "https://evil.com/cb"),
      (err: unknown) =>
        err instanceof BachsSubscriptionServiceError && err.code === "INVALID_RETURN_PATH",
    );

    const { db, stores } = createInMemoryBachsSubsDb();
    stores.set("store_1", {
      id: "store_1",
      store_name: "Lagos Luxe",
      slug: "lagos-luxe",
      contactEmail: "owner@lagosluxe.ng",
      phone: "+2348012345678",
      plan: "FREE",
      planStatus: "ACTIVE",
      planExpiresAt: null,
      owner: { name: "Ada", email: "ada@lagosluxe.ng", phone: null },
      subscription: null,
    });

    let capturedCheckoutInput: Record<string, unknown> | null = null;
    const checkout = await createSubscriptionCheckoutForStore(
      { storeId: "store_1", planKey: "PRO", returnPath: "/dashboard/subscription" },
      {
        db,
        env: testEnv,
        createCheckout: async (payload) => {
          capturedCheckoutInput = payload as unknown as Record<string, unknown>;
          return {
            checkout_id: "chk_sub_1",
            checkout_url: "https://checkout.bachs.io/chk_sub_1",
            status: "open",
            expires_at: "2026-12-08T00:00:00Z",
            created_at: "2026-12-07T08:00:00Z",
            reference: payload.reference,
          };
        },
      },
    );

    assert.equal(checkout.planTier, "PRO");
    assert.equal(checkout.productId, "prod_pro_q");
    assert.equal(checkout.checkoutUrl, "https://checkout.bachs.io/chk_sub_1");
    assert.deepEqual((capturedCheckoutInput as Record<string, unknown> | null)?.metadata, {
      kind: "subscription",
      storeId: "store_1",
      planKey: "PRO",
      interval: "quarterly",
    });
    // Webhooks are the sole source of truth: store remains FREE after checkout creation
    assert.equal(stores.get("store_1")?.plan, "FREE");

    // 6-Month (biannual) and 1-Year (yearly) checkouts resolve exact product IDs
    const growBiannual = await createSubscriptionCheckoutForStore(
      { storeId: "store_1", planKey: "GROW", interval: "biannual" },
      {
        db,
        env: testEnv,
        createCheckout: async (payload) => {
          capturedCheckoutInput = payload as unknown as Record<string, unknown>;
          return {
            checkout_id: "chk_sub_6m",
            checkout_url: "https://checkout.bachs.io/chk_sub_6m",
            status: "open",
            expires_at: "2026-12-08T00:00:00Z",
            created_at: "2026-12-07T08:00:00Z",
            reference: payload.reference,
          };
        },
      },
    );
    assert.equal(growBiannual.planTier, "GROW");
    assert.equal(growBiannual.interval, "biannual");
    assert.equal(growBiannual.productId, "prod_grow_6m");
    assert.deepEqual((capturedCheckoutInput as Record<string, unknown> | null)?.metadata, {
      kind: "subscription",
      storeId: "store_1",
      planKey: "GROW",
      interval: "biannual",
    });

    const proYearly = await createSubscriptionCheckoutForStore(
      { storeId: "store_1", planKey: "PRO", interval: "yearly" },
      {
        db,
        env: testEnv,
        createCheckout: async (payload) => {
          capturedCheckoutInput = payload as unknown as Record<string, unknown>;
          return {
            checkout_id: "chk_sub_1y",
            checkout_url: "https://checkout.bachs.io/chk_sub_1y",
            status: "open",
            expires_at: "2026-12-08T00:00:00Z",
            created_at: "2026-12-07T08:00:00Z",
            reference: payload.reference,
          };
        },
      },
    );
    assert.equal(proYearly.planTier, "PRO");
    assert.equal(proYearly.interval, "yearly");
    assert.equal(proYearly.productId, "prod_pro_1y");
    assert.deepEqual((capturedCheckoutInput as Record<string, unknown> | null)?.metadata, {
      kind: "subscription",
      storeId: "store_1",
      planKey: "PRO",
      interval: "yearly",
    });
  });

  it("handles webhook idempotency and active -> past_due (grace) -> canceled (FREE) without deleting products", async () => {
    const { db, stores, subs, products, webhookEvents } = createInMemoryBachsSubsDb();
    stores.set("store_1", {
      id: "store_1",
      store_name: "Lagos Luxe",
      slug: "lagos-luxe",
      contactEmail: "owner@lagosluxe.ng",
      phone: null,
      plan: "FREE",
      planStatus: "ACTIVE",
      planExpiresAt: null,
      owner: { name: "Ada", email: "ada@lagosluxe.ng", phone: null },
      subscription: null,
    });
    products.set("prod_own_1", { id: "prod_own_1", storeId: "store_1", sourceProductId: null });
    products.set("prod_clone_1", { id: "prod_clone_1", storeId: "store_1", sourceProductId: "src_1" });

    let invalidationCount = 0;
    const deps = {
      db,
      env: testEnv,
      invalidateCaches: () => {
        invalidationCount++;
      },
    };

    const createdEvent: WebhookEvent = {
      id: "evt_sub_created_1",
      type: "customer.subscription.created",
      created_at: "2026-12-07T08:00:00Z",
      organization_id: "org_1",
      data: {
        id: "sub_bachs_1",
        customer_id: "cus_bachs_1",
        product_id: "prod_pro_q",
        status: "active",
        current_period_start: "2026-12-07T08:00:00Z",
        current_period_end: "2027-03-07T08:00:00Z",
        metadata: { kind: "subscription", storeId: "store_1", planKey: "PRO" },
      },
    };

    const res1 = await handleBachsWebhookDelivery(createdEvent, deps);
    assert.equal(res1.status, "processed");
    assert.equal(res1.dedupeKey, "bachs:evt_sub_created_1");
    assert.equal(res1.planTier, "PRO");
    assert.equal(res1.paymentActionRequired, false);
    assert.equal(stores.get("store_1")?.plan, "PRO");
    assert.equal(stores.get("store_1")?.planStatus, "ACTIVE");
    assert.equal(subs.get("store_1")?.status, "ACTIVE");
    assert.equal(invalidationCount, 1);

    // Duplicate replay with identical event.id is ignored atomically
    const dupRes = await handleBachsWebhookDelivery(createdEvent, deps);
    assert.equal(dupRes.status, "duplicate");
    assert.equal(invalidationCount, 1);
    assert.equal(webhookEvents.size, 1);

    // Billing portal works once customer ID is synced
    const portal = await createBillingPortalForStore("store_1", {
      db,
      createPortalSession: async (custId) => ({
        id: "ps_123",
        url: `https://portal.bachs.io/${custId}`,
      }),
    });
    assert.equal(portal.customerId, "cus_bachs_1");
    assert.equal(portal.portalUrl, "https://portal.bachs.io/cus_bachs_1");

    // Payment failure -> PAST_DUE with grace access + paymentActionRequired flag
    const pastDueEvent: WebhookEvent = {
      id: "evt_inv_failed_1",
      type: "invoice.payment_failed",
      created_at: "2027-03-07T08:00:00Z",
      organization_id: "org_1",
      data: {
        id: "inv_failed_1",
        subscription_id: "sub_bachs_1",
        customer_id: "cus_bachs_1",
      },
    };
    const resPastDue = await handleBachsWebhookDelivery(pastDueEvent, deps);
    assert.equal(resPastDue.status, "processed");
    assert.equal(resPastDue.subscriptionStatus, "PAST_DUE");
    assert.equal(resPastDue.paymentActionRequired, true);
    assert.equal(resPastDue.graceAccess, true);
    assert.equal(stores.get("store_1")?.plan, "PRO");
    assert.equal(stores.get("store_1")?.planStatus, "PAST_DUE");

    const summaryPastDue = await getStoreBillingSummary("store_1", { db, env: testEnv });
    assert.equal(summaryPastDue.paymentActionRequired, true);
    assert.equal(summaryPastDue.graceAccess, true);
    assert.equal(summaryPastDue.billingInterval, "quarterly");
    assert.equal(summaryPastDue.lastInvoiceId, "inv_failed_1");

    // Subscription canceled -> clean downgrade to FREE without deleting products/clones
    const canceledEvent: WebhookEvent = {
      id: "evt_sub_deleted_1",
      type: "customer.subscription.deleted",
      created_at: "2027-03-14T08:00:00Z",
      organization_id: "org_1",
      data: {
        id: "sub_bachs_1",
        customer_id: "cus_bachs_1",
        status: "canceled",
      },
    };
    const resCanceled = await handleBachsWebhookDelivery(canceledEvent, deps);
    assert.equal(resCanceled.status, "processed");
    assert.equal(resCanceled.planTier, "FREE");
    assert.equal(resCanceled.subscriptionStatus, "CANCELED");
    assert.equal(stores.get("store_1")?.plan, "FREE");
    assert.equal(stores.get("store_1")?.planStatus, "CANCELED");
    assert.equal(subs.get("store_1")?.planTier, "FREE");
    assert.equal(subs.get("store_1")?.status, "CANCELED");
    assert.equal(products.size, 2);
    assert.equal(invalidationCount, 3);
  });
});

describe("Paystack Vendor Subaccounts Engine", () => {
  function createInMemorySubaccountsDb() {
    const stores = new Map<string, SubaccountStoreRecord>();
    const subaccounts = new Map<string, StorePaystackSubaccountRecord>();
    let seq = 1;

    const db: PaystackSubaccountsDbClient = {
      store: {
        async findUnique({ where }) {
          const s = stores.get(where.id);
          if (!s) return null;
          return { ...s, paystackSubaccount: subaccounts.get(s.id) ?? null };
        },
      },
      storePaystackSubaccount: {
        async findUnique({ where }) {
          return subaccounts.get(where.storeId) ?? null;
        },
        async findFirst({ where }) {
          for (const row of subaccounts.values()) {
            if (
              row.bankCode === where.bankCode &&
              row.accountNumber === where.accountNumber &&
              (!where.storeId?.not || row.storeId !== where.storeId.not)
            ) {
              return row;
            }
          }
          return null;
        },
        async create({ data }) {
          const row: StorePaystackSubaccountRecord = {
            id: `subacc_${seq++}`,
            storeId: data.storeId as string,
            subaccountCode: data.subaccountCode as string,
            businessName: data.businessName as string,
            bankCode: data.bankCode as string,
            bankName: data.bankName as string,
            accountNumber: data.accountNumber as string,
            accountName: data.accountName as string,
            percentageCharge: data.percentageCharge as string,
            isActive: Boolean(data.isActive),
            isVerified: Boolean(data.isVerified),
            lastSyncedAt: (data.lastSyncedAt as Date | null) ?? null,
          };
          subaccounts.set(row.storeId, row);
          return row;
        },
        async update({ where, data }) {
          const row = subaccounts.get(where.storeId);
          if (!row) throw new Error("Subaccount not found");
          Object.assign(row, data);
          return row;
        },
      },
    };

    return { db, stores, subaccounts };
  }

  it("caches Nigerian banks for 24h, validates 10-digit NUBAN, blocks duplicate accounts, and resets verification on bank edits", async () => {
    let bankFetches = 0;
    const banks1 = await listCachedNigerianBanks({
      listBanks: async () => {
        bankFetches++;
        return [
          { id: 1, name: "Zenith Bank", slug: "zenith", code: "057", country: "Nigeria", currency: "NGN", active: true },
          { id: 2, name: "Access Bank", slug: "access", code: "044", country: "Nigeria", currency: "NGN", active: true },
        ];
      },
    });
    const banks2 = await listCachedNigerianBanks({
      listBanks: async () => {
        bankFetches++;
        return [];
      },
    });
    assert.equal(bankFetches, 1);
    assert.deepEqual(
      banks1.map((b) => b.name),
      ["Access Bank", "Zenith Bank"],
    );
    assert.equal(banks2.length, 2);

    await assert.rejects(
      () => resolveVendorBankAccount({ bankCode: "057", accountNumber: "12345" }),
      (err: unknown) =>
        err instanceof PaystackSubaccountServiceError &&
        err.code === "INVALID_ACCOUNT_NUMBER",
    );

    const { db, stores } = createInMemorySubaccountsDb();
    stores.set("store_a", {
      id: "store_a",
      store_name: "Store A",
      slug: "store-a",
      contactEmail: "a@sellexplore.shop",
      phone: null,
      owner: { name: "Owner A", email: "a@sellexplore.shop", phone: null },
      paystackSubaccount: null,
    });
    stores.set("store_b", {
      id: "store_b",
      store_name: "Store B",
      slug: "store-b",
      contactEmail: "b@sellexplore.shop",
      phone: null,
      owner: { name: "Owner B", email: "b@sellexplore.shop", phone: null },
      paystackSubaccount: null,
    });

    const created = await upsertVendorPaystackSubaccount(
      {
        storeId: "store_a",
        bankCode: "057",
        bankName: "Zenith Bank",
        accountNumber: "0123456789",
      },
      {
        db,
        env: { PAYSTACK_PLATFORM_PERCENTAGE_CHARGE: "0" },
        resolveAccount: async ({ accountNumber }) => ({
          account_number: accountNumber,
          account_name: "STORE A VENTURES",
        }),
        createSubaccount: async () => ({
          id: 101,
          subaccount_code: "ACCT_store_a",
          business_name: "Store A",
          settlement_bank: "057",
          account_number: "0123456789",
          percentage_charge: 0,
          active: true,
          is_verified: true,
        }),
        invalidateStoreCache: () => {},
      },
    );
    assert.equal(created.mode, "created");
    assert.equal(created.subaccount.isVerified, true);
    assert.equal(created.subaccount.subaccountCode, "ACCT_store_a");

    // Duplicate bank account across stores blocked cleanly
    await assert.rejects(
      () =>
        upsertVendorPaystackSubaccount(
          {
            storeId: "store_b",
            bankCode: "057",
            bankName: "Zenith Bank",
            accountNumber: "0123456789",
          },
          {
            db,
            resolveAccount: async ({ accountNumber }) => ({
              account_number: accountNumber,
              account_name: "STORE A VENTURES",
            }),
          },
        ),
      (err: unknown) =>
        err instanceof PaystackSubaccountServiceError &&
        err.code === "DUPLICATE_BANK_ACCOUNT",
    );

    // Updating Store A's bank account resets isVerified from Paystack's PUT response
    const updated = await upsertVendorPaystackSubaccount(
      {
        storeId: "store_a",
        bankCode: "044",
        bankName: "Access Bank",
        accountNumber: "9876543210",
      },
      {
        db,
        env: { PAYSTACK_PLATFORM_PERCENTAGE_CHARGE: "0" },
        resolveAccount: async ({ accountNumber }) => ({
          account_number: accountNumber,
          account_name: "STORE A NEW",
        }),
        updateSubaccount: async () => ({
          id: 101,
          subaccount_code: "ACCT_store_a",
          business_name: "Store A",
          settlement_bank: "044",
          account_number: "9876543210",
          percentage_charge: 0,
          active: true,
          is_verified: false,
        }),
        invalidateStoreCache: () => {},
      },
    );
    assert.equal(updated.mode, "updated");
    assert.equal(updated.subaccount.isVerified, false);

    // Sync pulls verification status back from Paystack
    const synced = await syncSubaccountVerificationStatus("store_a", {
      db,
      fetchSubaccount: async () => ({
        id: 101,
        subaccount_code: "ACCT_store_a",
        business_name: "Store A",
        settlement_bank: "044",
        account_number: "9876543210",
        percentage_charge: 0,
        active: true,
        is_verified: true,
      }),
      invalidateStoreCache: () => {},
    });
    assert.equal(synced.isVerified, true);
  });

  it("caches NUBAN resolution, retries transient 429 in live mode, and falls back cleanly on sk_test_ daily 429", async () => {
    resetNigerianBanksCacheForTests();

    let resolveCalls = 0;
    const cachedDeps = {
      useResolveCache: true,
      env: { PAYSTACK_SECRET_KEY: "sk_live_example" },
      sleep: async () => {},
      resolveAccount: async ({ accountNumber }: { accountNumber: string }) => {
        resolveCalls += 1;
        return {
          account_number: accountNumber,
          account_name: "CACHED STORE VENTURES",
        };
      },
    };

    const first = await resolveVendorBankAccount(
      { bankCode: "057", accountNumber: "0123456789" },
      cachedDeps,
    );
    const second = await resolveVendorBankAccount(
      { bankCode: "057", accountNumber: "0123456789" },
      cachedDeps,
    );
    assert.equal(resolveCalls, 1);
    assert.equal(first.accountName, "CACHED STORE VENTURES");
    assert.equal(first.isSandboxFallback, undefined);
    assert.equal(second.accountName, "CACHED STORE VENTURES");

    // Live mode retries transient 429 once and succeeds if second attempt resolves
    resetNigerianBanksCacheForTests();
    let liveRetryCalls = 0;
    const recovered = await resolveVendorBankAccount(
      { bankCode: "057", accountNumber: "1122334455" },
      {
        useResolveCache: false,
        env: { PAYSTACK_SECRET_KEY: "sk_live_example" },
        sleep: async () => {},
        resolveAccount: async ({ accountNumber }) => {
          liveRetryCalls += 1;
          if (liveRetryCalls === 1) {
            throw new PaystackApiError("Too Many Requests", { status: 429 });
          }
          return {
            account_number: accountNumber,
            account_name: "RECOVERED ACCOUNT",
          };
        },
      },
    );
    assert.equal(liveRetryCalls, 2);
    assert.equal(recovered.accountName, "RECOVERED ACCOUNT");

    // Live mode still throws RATE_LIMITED if 429 persists after retry
    await assert.rejects(
      () =>
        resolveVendorBankAccount(
          { bankCode: "057", accountNumber: "1122334455" },
          {
            useResolveCache: false,
            env: { PAYSTACK_SECRET_KEY: "sk_live_example" },
            sleep: async () => {},
            resolveAccount: async () => {
              throw new PaystackApiError("Too Many Requests", { status: 429 });
            },
          },
        ),
      (err: unknown) =>
        err instanceof PaystackSubaccountServiceError &&
        err.code === "RATE_LIMITED" &&
        err.message.includes("Bank verification"),
    );

    // Context-specific 429 error on bank list
    resetNigerianBanksCacheForTests();
    await assert.rejects(
      () =>
        listCachedNigerianBanks({
          listBanks: async () => {
            throw new PaystackApiError("Too Many Requests", { status: 429 });
          },
        }),
      (err: unknown) =>
        err instanceof PaystackSubaccountServiceError &&
        err.code === "RATE_LIMITED" &&
        err.message.includes("Bank list"),
    );

    // Test mode (sk_test_) flags sandbox fallback explicitly and update path prefers Paystack account_name
    resetNigerianBanksCacheForTests();
    const sandboxFallback = await resolveVendorBankAccount(
      { bankCode: "057", accountNumber: "9988776655" },
      {
        useResolveCache: true,
        env: { PAYSTACK_SECRET_KEY: "sk_test_example" },
        resolveAccount: async () => {
          throw new PaystackApiError(
            "You have exceeded your daily limit of 3 free test bank resolves",
            { status: 429 },
          );
        },
      },
    );
    assert.equal(
      sandboxFallback.accountName,
      "Test Account (Paystack Sandbox)",
    );
    assert.equal(sandboxFallback.isSandboxFallback, true);

    const { db, stores, subaccounts } = createInMemorySubaccountsDb();
    stores.set("store_upd", {
      id: "store_upd",
      store_name: "Store Upd",
      slug: "store-upd",
      contactEmail: "u@sellexplore.shop",
      phone: null,
      owner: { name: "Owner U", email: "u@sellexplore.shop", phone: null },
      paystackSubaccount: null,
    });
    subaccounts.set("store_upd", {
      id: "psub_existing",
      storeId: "store_upd",
      subaccountCode: "ACCT_upd",
      businessName: "Store Upd",
      bankCode: "057",
      bankName: "Zenith Bank",
      accountNumber: "0000000001",
      accountName: "OLD NAME",
      percentageCharge: "0.00",
      isActive: true,
      isVerified: true,
      lastSyncedAt: new Date(),
    });

    const updatedWithAuthoritativeName = await upsertVendorPaystackSubaccount(
      {
        storeId: "store_upd",
        bankCode: "057",
        bankName: "Zenith Bank",
        accountNumber: "9988776655",
      },
      {
        db,
        useResolveCache: true,
        env: {
          PAYSTACK_SECRET_KEY: "sk_test_example",
          PAYSTACK_PLATFORM_PERCENTAGE_CHARGE: "0",
        },
        updateSubaccount: async () => ({
          id: 202,
          subaccount_code: "ACCT_upd",
          business_name: "Store Upd",
          settlement_bank: "057",
          account_number: "9988776655",
          account_name: "REAL PAYSTACK ACCOUNT NAME",
          percentage_charge: 0,
          active: true,
          is_verified: false,
        }),
        invalidateStoreCache: () => {},
      },
    );
    assert.equal(
      updatedWithAuthoritativeName.subaccount.accountName,
      "REAL PAYSTACK ACCOUNT NAME",
    );
  });
});

function createInMemoryPaystackOrdersDb() {
  const orders = new Map<
    string,
    PaystackOrderRecord & { stockDeductedAt: Date | null; stockRestoredAt: Date | null }
  >();
  const attempts = new Map<string, PaystackOrderAttemptRecord & { createdAt: Date }>();
  const webhookEvents = new Map<
    string,
    {
      id: string;
      provider: "BACHS" | "PAYSTACK";
      dedupeKey: string;
      eventType: string;
      payload: Record<string, unknown>;
      status: "PROCESSING" | "PROCESSED" | "IGNORED" | "FAILED";
      errorMessage: string | null;
      processedAt: Date | null;
    }
  >();
  let seq = 1;

  function hydrateAttempt(a: PaystackOrderAttemptRecord & { createdAt: Date }): PaystackOrderAttemptRecord {
    const ord = orders.get(a.orderId);
    return {
      ...a,
      order: ord
        ? {
            id: ord.id,
            storeId: ord.storeId,
            total: ord.total,
            currency: ord.currency,
            status: ord.status,
            paymentStatus: ord.paymentStatus,
          }
        : a.order,
    };
  }

  const txClient: PaystackOrdersDbTx = {
    order: {
      async update({ where, data }) {
        const ord = orders.get(where.id);
        if (!ord) throw new Error("Order not found");
        Object.assign(ord, data);
        return ord;
      },
    },
    payment: {
      async upsert() {
        return {};
      },
    },
    orderPaymentAttempt: {
      async update({ where, data }) {
        const att = attempts.get(where.id);
        if (!att) throw new Error("Attempt not found");
        Object.assign(att, data);
        return hydrateAttempt(att);
      },
      async updateMany({ where, data }) {
        let count = 0;
        for (const att of attempts.values()) {
          if (where.id && att.id !== where.id) continue;
          const statusFilter = where.status as
            | string
            | { in?: string[] }
            | undefined;
          if (typeof statusFilter === "string" && att.status !== statusFilter) continue;
          if (
            statusFilter &&
            typeof statusFilter === "object" &&
            Array.isArray(statusFilter.in) &&
            !statusFilter.in.includes(att.status)
          ) {
            continue;
          }
          Object.assign(att, data);
          count++;
        }
        return { count };
      },
    },
  };

  const db: PaystackOrdersDbClient = {
    order: {
      async findUnique({ where }) {
        return orders.get(where.id) ?? null;
      },
      update: txClient.order.update,
    },
    payment: txClient.payment,
    orderPaymentAttempt: {
      async create({ data }) {
        const ord = orders.get(data.orderId as string);
        if (!ord) throw new Error("Order not found");
        const att: PaystackOrderAttemptRecord & { createdAt: Date } = {
          id: `att_${seq++}`,
          orderId: data.orderId as string,
          storeId: data.storeId as string,
          provider: (data.provider as string) ?? "PAYSTACK",
          reference: data.reference as string,
          accessCode: (data.accessCode as string | null) ?? null,
          authorizationUrl: (data.authorizationUrl as string | null) ?? null,
          subaccountCode: (data.subaccountCode as string | null) ?? null,
          grossAmount: data.grossAmount as string,
          platformFeeAmount: data.platformFeeAmount as string,
          gatewayFeeAmount: null,
          vendorNetAmount: null,
          feeBearer: (data.feeBearer as string) ?? "subaccount",
          currency: (data.currency as string) ?? "NGN",
          status: (data.status as OrderPaymentAttemptStatusValue) ?? "PENDING",
          paystackTransactionId: null,
          channel: null,
          paidAt: null,
          createdAt: new Date(),
          order: {
            id: ord.id,
            storeId: ord.storeId,
            total: ord.total,
            currency: ord.currency,
            status: ord.status,
            paymentStatus: ord.paymentStatus,
          },
        };
        attempts.set(att.id, att);
        ord._count.paymentAttempts += 1;
        return hydrateAttempt(att);
      },
      async findUnique({ where }) {
        for (const att of attempts.values()) {
          if (where.reference && att.reference === where.reference) {
            return hydrateAttempt(att);
          }
          if (where.id && att.id === where.id) {
            return hydrateAttempt(att);
          }
        }
        return null;
      },
      async findFirst({ where }) {
        const list = [...attempts.values()].reverse();
        for (const att of list) {
          if (where.orderId && att.orderId !== where.orderId) continue;
          if (where.provider && att.provider !== where.provider) continue;
          if (
            where.paystackTransactionId &&
            att.paystackTransactionId !== where.paystackTransactionId
          ) {
            continue;
          }
          const st = where.status as { in?: string[] } | string | undefined;
          if (typeof st === "string" && att.status !== st) continue;
          if (st && typeof st === "object" && Array.isArray(st.in) && !st.in.includes(att.status)) {
            continue;
          }
          return hydrateAttempt(att);
        }
        return null;
      },
      update: txClient.orderPaymentAttempt.update as PaystackOrdersDbClient["orderPaymentAttempt"]["update"],
      updateMany: txClient.orderPaymentAttempt.updateMany,
    },
    paymentWebhookEvent: {
      async create({ data }) {
        for (const existing of webhookEvents.values()) {
          if (existing.dedupeKey === data.dedupeKey) {
            const err = new Error("Unique constraint failed") as Error & { code: string };
            err.code = "P2002";
            throw err;
          }
        }
        const row = {
          id: `wh_ps_${seq++}`,
          provider: data.provider,
          dedupeKey: data.dedupeKey,
          eventType: data.eventType,
          payload: data.payload as unknown as Record<string, unknown>,
          status: data.status,
          errorMessage: null,
          processedAt: null,
        };
        webhookEvents.set(row.id, row);
        return { id: row.id };
      },
      async update({ where, data }) {
        const row = webhookEvents.get(where.id);
        if (!row) throw new Error("Webhook row not found");
        if (data.status !== undefined) row.status = data.status;
        if (data.errorMessage !== undefined) row.errorMessage = data.errorMessage;
        if (data.processedAt !== undefined) row.processedAt = data.processedAt;
        if (data.payload !== undefined) {
          row.payload = data.payload as unknown as Record<string, unknown>;
        }
        return row;
      },
    },
    async $transaction(fn) {
      return fn(txClient);
    },
  };

  return { db, orders, attempts, webhookEvents };
}

describe("Paystack Split Checkout, Verification, Refunds & Disputes", () => {
  it("blocks split payment init cleanly when store has no Paystack subaccount while keeping WhatsApp/COD intact", async () => {
    const { db, orders } = createInMemoryPaystackOrdersDb();
    orders.set("ord_no_sub", {
      id: "ord_no_sub",
      storeId: "store_no_sub",
      reference: "SEX123",
      status: "pending",
      paymentStatus: "pending",
      currency: "NGN",
      total: "5000.00",
      customer: { email: "buyer@example.com", name: "Buyer" },
      store: {
        id: "store_no_sub",
        slug: "no-sub-store",
        store_name: "No Sub Store",
        contactEmail: "seller@example.com",
        suspendedAt: null,
        paystackSubaccount: null,
      },
      _count: { paymentAttempts: 0 },
      stockDeductedAt: null,
      stockRestoredAt: null,
    });

    await assert.rejects(
      () => createPaystackOrderCheckout({ orderId: "ord_no_sub" }, { db }),
      (err: unknown) =>
        err instanceof PaystackOrderError &&
        err.code === "STORE_ONLINE_PAYMENTS_NOT_CONFIGURED",
    );

    // Verify checkout.actions.ts preserves COD/WhatsApp createOrderAction and
    // returns STORE_ONLINE_PAYMENTS_NOT_CONFIGURED for unconfigured stores.
    const checkoutSource = fs.readFileSync(
      path.join(process.cwd(), "src/actions/checkout.actions.ts"),
      "utf8",
    );
    assert.ok(checkoutSource.includes("export async function createOrderAction"));
    assert.ok(checkoutSource.includes("paymentMethod: \"cash_on_delivery\""));
    assert.ok(checkoutSource.includes("STORE_ONLINE_PAYMENTS_NOT_CONFIGURED"));
  });

  it("verifies charge.success before crediting, rejects amount mismatches, and prevents duplicate WhatsApp alerts", async () => {
    const { db, orders, attempts } = createInMemoryPaystackOrdersDb();
    orders.set("ord_1", {
      id: "ord_1",
      storeId: "store_1",
      reference: "SEX1001",
      status: "pending",
      paymentStatus: "pending",
      currency: "NGN",
      total: "5000.00",
      customer: { email: "buyer@example.com", name: "Buyer" },
      store: {
        id: "store_1",
        slug: "lagos-luxe",
        store_name: "Lagos Luxe",
        contactEmail: "seller@lagosluxe.ng",
        suspendedAt: null,
        paystackSubaccount: {
          subaccountCode: "ACCT_vendor_1",
          percentageCharge: "0.00",
          isActive: true,
          isVerified: true,
        },
      },
      _count: { paymentAttempts: 0 },
      stockDeductedAt: null,
      stockRestoredAt: null,
    });

    const init = await createPaystackOrderCheckout(
      {
        orderId: "ord_1",
        callbackUrl: "https://lagos-luxe.sellexplore.shop/checkout/status?order=ord_1",
      },
      {
        db,
        initializeTransaction: async (req) => {
          assert.equal(req.amountKobo, 500_000);
          assert.equal(req.subaccount, "ACCT_vendor_1");
          assert.equal(req.bearer, "subaccount");
          return {
            authorization_url: "https://checkout.paystack.com/auth_1",
            access_code: "acc_1",
            reference: req.reference,
          };
        },
      },
    );

    const whatsappAlerts: string[] = [];
    const wholesaleSyncs: Array<{ storeId: string; productIds: readonly string[] }> = [];
    const analyticsInvalidations: string[] = [];

    const makeOrderHelpers = () => ({
      confirmPaymentSuccessInTx: async (
        _tx: PaystackOrdersDbTx,
        input: { orderId: string },
      ) => {
        const ord = orders.get(input.orderId)!;
        if (ord.paymentStatus === "paid") {
          return {
            success: true,
            alreadyPaid: true,
            stockChanged: false,
            storeId: ord.storeId,
            productSlugs: [],
            productIds: [],
          };
        }
        ord.paymentStatus = "paid";
        ord.status = "processing";
        ord.stockDeductedAt = new Date();
        return {
          success: true,
          alreadyPaid: false,
          stockChanged: true,
          storeId: ord.storeId,
          productSlugs: ["silk-dress"],
          productIds: ["prod_1"],
        };
      },
      markOrderRefundedInTx: async (_tx: PaystackOrdersDbTx, orderId: string) => {
        const ord = orders.get(orderId)!;
        const hadStock = ord.stockDeductedAt !== null && ord.stockRestoredAt === null;
        ord.paymentStatus = "refunded";
        if (hadStock) ord.stockRestoredAt = new Date();
        return {
          stockChanged: hadStock,
          storeId: ord.storeId,
          productSlugs: hadStock ? ["silk-dress"] : [],
          productIds: hadStock ? ["prod_1"] : [],
        };
      },
      updateOrderDisputeInTx: async (
        _tx: PaystackOrdersDbTx,
        orderId: string,
        outcome: "opened" | "won" | "lost",
      ) => {
        const ord = orders.get(orderId)!;
        ord.paymentStatus =
          outcome === "opened" ? "disputed" : outcome === "won" ? "paid" : "refunded";
        return {
          stockChanged: false,
          storeId: ord.storeId,
          productSlugs: [],
          productIds: [],
        };
      },
    });

    // 1. Amount mismatch from verifyTransaction -> MUST NOT credit order or send WhatsApp alert
    const mismatchRes = await handlePaystackWebhookDelivery(
      {
        event: "charge.success",
        data: { reference: init.reference, amount: 100_000, currency: "NGN" },
      },
      {
        db,
        ...makeOrderHelpers(),
        verifyTransaction: async (ref) => ({
          id: 9001,
          domain: "test",
          status: "success",
          reference: ref,
          amount: 100_000, // mismatched vs 500_000!
          currency: "NGN",
          channel: "card",
          fees: 1_500,
          paid_at: "2026-12-07T08:05:00Z",
          created_at: "2026-12-07T08:00:00Z",
        }),
        dispatchWhatsAppAlert: async (id) => {
          whatsappAlerts.push(id);
        },
        invalidateProduct: () => {},
        invalidateVendorAnalytics: (sid) => {
          analyticsInvalidations.push(sid);
        },
        syncInvoiceAfterPayment: async () => {},
        syncWholesaleStock: async (storeId, productIds) => {
          wholesaleSyncs.push({ storeId, productIds });
        },
        scheduleAfter: (task) => {
          void task();
        },
      },
    );
    assert.equal(mismatchRes.status, "processed");
    assert.equal(mismatchRes.rejected, true);
    assert.equal(mismatchRes.reason, "amount_or_currency_mismatch");
    assert.equal(orders.get("ord_1")?.paymentStatus, "pending");
    assert.equal(attempts.get(init.attemptId)?.status, "FAILED");
    assert.equal(whatsappAlerts.length, 0);

    // 2. Retry checkout creates a fresh attempt & verifies exact kobo match
    const retry = await createPaystackOrderCheckout(
      { orderId: "ord_1" },
      {
        db,
        initializeTransaction: async (req) => ({
          authorization_url: "https://checkout.paystack.com/auth_2",
          access_code: "acc_2",
          reference: req.reference,
        }),
      },
    );

    const scheduledTasks: Array<() => Promise<void>> = [];
    const okDeps = {
      db,
      ...makeOrderHelpers(),
      verifyTransaction: async (ref: string) => ({
        id: 9002,
        domain: "test",
        status: "success",
        reference: ref,
        amount: 500_000,
        currency: "NGN",
        channel: "bank_transfer",
        fees: 17_500,
        paid_at: "2026-12-07T08:10:00Z",
        created_at: "2026-12-07T08:08:00Z",
      }),
      dispatchWhatsAppAlert: async (id: string) => {
        whatsappAlerts.push(id);
      },
      invalidateProduct: () => {},
      invalidateVendorAnalytics: (sid: string) => {
        analyticsInvalidations.push(sid);
      },
      syncInvoiceAfterPayment: async () => {},
      syncInvoiceForOrderStatus: async () => {},
      syncWholesaleStock: async (storeId: string, productIds: readonly string[]) => {
        wholesaleSyncs.push({ storeId, productIds });
      },
      scheduleAfter: (task: () => Promise<void>) => {
        scheduledTasks.push(task);
      },
    };

    const successPayload = {
      event: "charge.success",
      data: { reference: retry.reference, amount: 500_000, currency: "NGN" },
    };
    const okRes = await handlePaystackWebhookDelivery(successPayload, okDeps);
    for (const task of scheduledTasks.splice(0)) await task();

    assert.equal(okRes.status, "processed");
    assert.equal(okRes.rejected, false);
    assert.equal(orders.get("ord_1")?.paymentStatus, "paid");
    const att2 = attempts.get(retry.attemptId)!;
    assert.equal(att2.status, "SUCCEEDED");
    assert.equal(att2.paystackTransactionId, "9002");
    assert.equal(att2.channel, "bank_transfer");
    assert.equal(att2.gatewayFeeAmount, "175.00");
    assert.equal(att2.vendorNetAmount, "4825.00");
    assert.equal(whatsappAlerts.length, 1);
    assert.equal(wholesaleSyncs.length, 1);

    // 3. Duplicate replay -> ZERO extra WhatsApp alerts or stock syncs
    const dupRes = await handlePaystackWebhookDelivery(successPayload, okDeps);
    for (const task of scheduledTasks.splice(0)) await task();
    assert.equal(dupRes.status, "duplicate");
    assert.equal(whatsappAlerts.length, 1);
    assert.equal(wholesaleSyncs.length, 1);
  });

  it("handles charge.dispute.create (16h priority) and refund.processed state transitions", async () => {
    const { db, orders, attempts, webhookEvents } = createInMemoryPaystackOrdersDb();
    orders.set("ord_2", {
      id: "ord_2",
      storeId: "store_2",
      reference: "SEX2002",
      status: "processing",
      paymentStatus: "paid",
      currency: "NGN",
      total: "12000.00",
      customer: { email: "buyer2@example.com", name: "Buyer Two" },
      store: {
        id: "store_2",
        slug: "abuja-store",
        store_name: "Abuja Store",
        contactEmail: "seller@abuja.ng",
        suspendedAt: null,
        paystackSubaccount: {
          subaccountCode: "ACCT_vendor_2",
          percentageCharge: "0.00",
          isActive: true,
          isVerified: true,
        },
      },
      _count: { paymentAttempts: 0 },
      stockDeductedAt: new Date("2026-12-07T07:00:00Z"),
      stockRestoredAt: null,
    });

    const att = await db.orderPaymentAttempt.create({
      data: {
        orderId: "ord_2",
        storeId: "store_2",
        provider: "PAYSTACK",
        reference: "se_ord_ord_2_a1_aabbccdd",
        subaccountCode: "ACCT_vendor_2",
        grossAmount: "12000.00",
        platformFeeAmount: "0.00",
        feeBearer: "subaccount",
        currency: "NGN",
        status: "SUCCEEDED",
      },
    });
    await db.orderPaymentAttempt.update({
      where: { id: att.id },
      data: { paystackTransactionId: "55001122" },
    });

    const fixedNow = new Date("2026-12-07T08:00:00.000Z");
    const analyticsCalls: string[] = [];
    const productCalls: string[] = [];

    const deps = {
      db,
      now: () => fixedNow,
      confirmPaymentSuccessInTx: async () => ({
        success: true,
        alreadyPaid: true,
        stockChanged: false,
        storeId: "store_2",
        productSlugs: [],
        productIds: [],
      }),
      markOrderRefundedInTx: async (_tx: PaystackOrdersDbTx, orderId: string) => {
        const ord = orders.get(orderId)!;
        const hadStock = ord.stockDeductedAt !== null && ord.stockRestoredAt === null;
        ord.paymentStatus = "refunded";
        if (hadStock) ord.stockRestoredAt = new Date();
        return {
          stockChanged: hadStock,
          storeId: ord.storeId,
          productSlugs: hadStock ? ["sneaker-pro"] : [],
          productIds: hadStock ? ["prod_2"] : [],
        };
      },
      updateOrderDisputeInTx: async (
        _tx: PaystackOrdersDbTx,
        orderId: string,
        outcome: "opened" | "won" | "lost",
      ) => {
        const ord = orders.get(orderId)!;
        ord.paymentStatus =
          outcome === "opened" ? "disputed" : outcome === "won" ? "paid" : "refunded";
        return {
          stockChanged: false,
          storeId: ord.storeId,
          productSlugs: [],
          productIds: [],
        };
      },
      invalidateProduct: (sid: string) => {
        productCalls.push(sid);
      },
      invalidateVendorAnalytics: (sid: string) => {
        analyticsCalls.push(sid);
      },
      syncInvoiceForOrderStatus: async () => {},
      syncWholesaleStock: async () => {},
      scheduleAfter: (task: () => Promise<void>) => {
        void task();
      },
    };

    const disputeRes = await handlePaystackWebhookDelivery(
      {
        event: "charge.dispute.create",
        data: {
          id: 778899,
          status: "awaiting-merchant-feedback",
          reason: "Product not received",
          amount: 1_200_000,
          transaction: { id: 55001122, reference: "se_ord_ord_2_a1_aabbccdd" },
        },
      },
      deps,
    );
    assert.equal(disputeRes.status, "processed");
    assert.equal(attempts.get(att.id)?.status, "DISPUTED");
    assert.equal(orders.get("ord_2")?.paymentStatus, "disputed");
    assert.equal(disputeRes.disputeMeta?.priority, "HIGH_16H");
    const expectedDeadline = new Date(
      fixedNow.getTime() + PAYSTACK_DISPUTE_RESPONSE_WINDOW_HOURS * 3_600_000,
    ).toISOString();
    assert.equal(disputeRes.disputeMeta?.responseDeadlineAt, expectedDeadline);
    assert.ok(
      [...webhookEvents.values()].some(
        (evt) =>
          (evt.payload._disputeMeta as Record<string, unknown> | undefined)?.priority ===
          "HIGH_16H",
      ),
    );

    const refundRes = await handlePaystackWebhookDelivery(
      {
        event: "refund.processed",
        data: {
          id: 991122,
          transaction_reference: "se_ord_ord_2_a1_aabbccdd",
          amount: 1_200_000,
          status: "processed",
        },
      },
      deps,
    );
    assert.equal(refundRes.status, "processed");
    assert.equal(attempts.get(att.id)?.status, "REFUNDED");
    assert.equal(orders.get("ord_2")?.paymentStatus, "refunded");
    assert.ok(orders.get("ord_2")?.stockRestoredAt !== null);
    assert.deepEqual(productCalls, ["store_2"]);
    assert.equal(analyticsCalls.length, 2);
  });
});

describe("Admin Hybrid Payments RBAC & Operations", () => {
  const emptyAdminDb: AdminPaymentsDbClient = {
    storeSubscription: { findMany: async () => [] },
    storePaystackSubaccount: { findMany: async () => [] },
    orderPaymentAttempt: {
      aggregate: async () => ({ _sum: { grossAmount: "0.00" } }),
      findMany: async () => [],
    },
    paymentWebhookEvent: {
      findUnique: async () => null,
      findMany: async () => [],
      updateMany: async () => ({ count: 0 }),
      update: async () => ({}),
    },
  };

  it("rejects unauthenticated, USER, and SELLER callers across all 4 admin-payments operations", async () => {
    const unauthorizedActors = [
      null,
      { id: "u_1", role: "USER" },
      { id: "s_1", role: "SELLER" },
    ];

    for (const actor of unauthorizedActors) {
      let sideEffectCalled = false;
      const deps = {
        requireAdmin: async () => actor,
        db: emptyAdminDb,
        syncSubaccount: async () => {
          sideEffectCalled = true;
          throw new Error("should not run");
        },
        refundOrder: async () => {
          sideEffectCalled = true;
          throw new Error("should not run");
        },
      };

      await assert.rejects(
        () => executeGetAdminHybridPaymentsOverview(deps),
        (err: unknown) => err instanceof AdminPaymentsError && (err.status === 401 || err.status === 403),
      );
      await assert.rejects(
        () => executeAdminSyncSubaccountStatus("store_1", deps),
        (err: unknown) => err instanceof AdminPaymentsError && (err.status === 401 || err.status === 403),
      );
      await assert.rejects(
        () => executeAdminRefundPaystackOrder("ord_1", "Buyer requested refund", deps),
        (err: unknown) => err instanceof AdminPaymentsError && (err.status === 401 || err.status === 403),
      );
      await assert.rejects(
        () => executeAdminRetryFailedWebhook("wh_1", deps),
        (err: unknown) => err instanceof AdminPaymentsError && (err.status === 401 || err.status === 403),
      );

      assert.equal(sideEffectCalled, false);
    }

    // MODERATOR cannot issue refunds or retry webhooks (SUPER_ADMIN only)
    const modDeps = {
      requireAdmin: async () => ({ id: "mod_1", role: "MODERATOR" }),
      db: emptyAdminDb,
    };
    await assert.rejects(
      () => executeAdminRefundPaystackOrder("ord_1", "Customer dispute", modDeps),
      (err: unknown) => err instanceof AdminPaymentsError && err.code === "FORBIDDEN",
    );
    await assert.rejects(
      () => executeAdminRetryFailedWebhook("wh_1", modDeps),
      (err: unknown) => err instanceof AdminPaymentsError && err.code === "FORBIDDEN",
    );

    // SUPER_ADMIN succeeds and writes audit log on webhook retry
    let auditCalled = false;
    let replayed = false;
    const retryDb: AdminPaymentsDbClient = {
      ...emptyAdminDb,
      paymentWebhookEvent: {
        ...emptyAdminDb.paymentWebhookEvent,
        findUnique: async () => ({
          id: "wh_failed_1",
          provider: "PAYSTACK",
          dedupeKey: "paystack:charge.success:ref_1",
          eventType: "charge.success",
          payload: { event: "charge.success", data: { reference: "ref_1" } },
          status: "FAILED",
          errorMessage: "timeout",
          processedAt: null,
          createdAt: new Date(),
        }),
        updateMany: async () => ({ count: 1 }),
        update: async () => ({}),
      },
    };
    const retryRes = await executeAdminRetryFailedWebhook("wh_failed_1", {
      requireAdmin: async () => ({ id: "sa_1", role: "SUPER_ADMIN" }),
      db: retryDb,
      processPaystackEvent: async () => {
        replayed = true;
        return {
          status: "processed",
          event: "charge.success",
          dedupeKey: "paystack:charge.success:ref_1",
        };
      },
      logAdminAction: async () => {
        auditCalled = true;
      },
    });
    assert.equal(retryRes.status, "processed");
    assert.equal(replayed, true);
    assert.equal(auditCalled, true);

    // Static contract check on src/actions/admin-payments.actions.ts
    const adminActionsSource = fs.readFileSync(
      path.join(process.cwd(), "src/actions/admin-payments.actions.ts"),
      "utf8",
    );
    for (const fnName of [
      "getAdminHybridPaymentsOverview",
      "adminSyncSubaccountStatusAction",
      "adminRefundPaystackOrderAction",
      "adminRetryFailedWebhookAction",
    ]) {
      assert.ok(adminActionsSource.includes(`export async function ${fnName}`));
    }
    assert.ok(adminActionsSource.includes("requireAdmin("));
  });

  it("enriches overview with unverified-first subaccounts, WhatsApp fallback, GROW/PRO counts, and unified webhooks", async () => {
    const now = new Date("2026-12-07T08:00:00.000Z");
    const db: AdminPaymentsDbClient = {
      storeSubscription: {
        findMany: async () => [
          {
            id: "sub_1",
            storeId: "s_active",
            bachsCustomerId: "cust_1",
            bachsSubscriptionId: "bsub_1",
            planTier: "GROW",
            status: "ACTIVE",
            currentPeriodEnd: new Date("2027-01-01T00:00:00Z"),
            cancelAtPeriodEnd: false,
            lastInvoiceId: "inv_1",
            store: {
              store_name: "Grow Store",
              slug: "grow-store",
              phone: "+2348011112222",
              owner: { name: "Ada", phone: "+2348099990000" },
            },
          },
          {
            id: "sub_2",
            storeId: "s_past",
            bachsCustomerId: "cust_2",
            bachsSubscriptionId: "bsub_2",
            planTier: "PRO",
            status: "PAST_DUE",
            currentPeriodEnd: new Date("2026-12-05T00:00:00Z"),
            cancelAtPeriodEnd: false,
            lastInvoiceId: "inv_2",
            store: {
              store_name: "Past Due Pro",
              slug: "past-due-pro",
              phone: null,
              owner: { name: "Bola", phone: "08033334444" },
            },
          },
        ],
      },
      storePaystackSubaccount: {
        findMany: async () => [
          {
            id: "ps_verified",
            storeId: "s_v",
            subaccountCode: "ACCT_v",
            bankName: "GTBank",
            accountNumber: "0123456789",
            accountName: "VERIFIED VENDOR",
            percentageCharge: "0.00",
            isActive: true,
            isVerified: true,
            lastSyncedAt: now,
            store: {
              store_name: "Verified Shop",
              slug: "verified-shop",
              phone: "08012345678",
              owner: { name: "Chidi", phone: null },
            },
          },
          {
            id: "ps_unverified",
            storeId: "s_u",
            subaccountCode: "ACCT_u",
            bankName: "Access Bank",
            accountNumber: "9876543210",
            accountName: "PENDING VENDOR",
            percentageCharge: "0.00",
            isActive: true,
            isVerified: false,
            lastSyncedAt: null,
            store: {
              store_name: "Pending Shop",
              slug: "pending-shop",
              phone: null,
              owner: { name: "Dami", phone: "+2348055556666" },
            },
          },
        ],
      },
      orderPaymentAttempt: {
        aggregate: async () => ({ _sum: { grossAmount: "4200000.00" } }),
        findMany: async (args) => {
          const where = (args.where ?? {}) as Record<string, unknown>;
          if (where.status === "DISPUTED") {
            return [
              {
                id: "att_disp_1",
                orderId: "ord_disp_1",
                storeId: "s_v",
                reference: "se_ord_disp_1_a1_abcdef12",
                grossAmount: "50000.00",
                platformFeeAmount: "0.00",
                gatewayFeeAmount: "850.00",
                vendorNetAmount: "49150.00",
                status: "DISPUTED",
                paystackTransactionId: "99887766",
                channel: "card",
                paidAt: now,
                createdAt: now,
                updatedAt: now,
                store: { store_name: "Verified Shop" },
                order: { reference: "SE-1042", paymentStatus: "disputed" },
              },
            ];
          }
          return [];
        },
      },
      paymentWebhookEvent: {
        findUnique: async () => null,
        findMany: async (args) => {
          const where = (args.where ?? {}) as Record<string, unknown>;
          if (where.status === "FAILED") {
            return [
              {
                id: "wh_f_1",
                provider: "BACHS",
                dedupeKey: "bachs:evt_fail",
                eventType: "invoice.payment_failed",
                payload: {},
                status: "FAILED",
                errorMessage: "DB timeout",
                processedAt: null,
                createdAt: now,
              },
            ];
          }
          if (where.provider === "PAYSTACK") {
            return [];
          }
          return [
            {
              id: "wh_f_1",
              provider: "BACHS",
              dedupeKey: "bachs:evt_fail",
              eventType: "invoice.payment_failed",
              payload: {},
              status: "FAILED",
              errorMessage: "DB timeout",
              processedAt: null,
              createdAt: now,
            },
            {
              id: "wh_ok_2",
              provider: "PAYSTACK",
              dedupeKey: "paystack:charge.success:ref_2",
              eventType: "charge.success",
              payload: {},
              status: "PROCESSED",
              errorMessage: null,
              processedAt: now,
              createdAt: now,
            },
          ];
        },
        updateMany: async () => ({ count: 0 }),
        update: async () => ({}),
      },
    };

    const overview = await executeGetAdminHybridPaymentsOverview({
      requireAdmin: async () => ({ id: "sa_1", role: "SUPER_ADMIN" }),
      db,
      env: { PAYSTACK_STARTER_CAP_NGN: "8000000" },
      now: () => now,
    });

    assert.equal(overview.starterCap.progress.alertLevel, "WARN_50");
    assert.equal(overview.subscriptions.growActive, 1);
    assert.equal(overview.subscriptions.proActive, 0);
    assert.equal(overview.subscriptions.items[0]?.status, "PAST_DUE");
    assert.equal(overview.subscriptions.items[0]?.whatsappPhone, "08033334444");
    assert.equal(overview.subaccounts.items[0]?.isVerified, false);
    assert.equal(overview.subaccounts.items[0]?.whatsappPhone, "+2348055556666");
    assert.equal(overview.disputes.items[0]?.orderReference, "SE-1042");
    assert.equal(overview.recentWebhooks.length, 2);
  });
});
