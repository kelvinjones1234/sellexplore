# SellExplore Multi-Tenant Database Audit Report

**Date:** 2026-11-26  
**Stack:** Next.js App Router, Prisma ORM + `@prisma/adapter-pg`, PostgreSQL (`pg.Pool`)  
**Status:** Audit complete · Partial Step 1 hardening applied · Remaining implementation fixes **paused per user request**.

---

## Executive Summary & Implementation Status

The SellExplore database schema (`prisma/schema.prisma`, 20 models, 35 migrations) and server data-access layer (`src/actions/*`, `src/app/api/*`, `src/lib/*`, and App Router server components) enforce multi-tenancy primarily in application code via `storeId` filtering. Most authenticated seller queries correctly call `getAuthStoreId()` / `requireAuthStore()`, and **0 SQL injection vulnerabilities** were found across the repository (only 1 parameterized `$queryRaw` query exists in `src/lib/invoices/invoice-number.ts`).

However, the audit uncovered significant **Critical** and **High** risks in payment/order concurrency, cross-tenant checkout linking, KYC cryptography, PostgreSQL connection pooling & TLS verification, storefront over-fetching/draft leakage, missing tenant-first composite indexes, and schema-level cascade rules.

### Work Already Applied Before Pausing
The following two files had Step 1 multi-tenant & payment-lifecycle hardening applied before remaining changes were paused:
- `src/lib/orders/order.service.ts` — Scoped `releaseOrderStock` updates by `storeId`; prevented `confirmPaymentSuccess` from resurrecting `refunded` orders or racing concurrently via atomic conditional `updateMany`; re-deducted restored stock and coupon usage on late payment resurrection; guarded `confirmPaymentFailure` against overwriting `paid`/`refunded` orders and scoped transaction updates by `storeId` + `kind: "order"`; hardened `ORDER_ABANDONMENT_HOURS` `NaN` parsing. *(Note: not yet re-verified with `tsc`/`eslint` since work was paused immediately after editing.)*
- `src/actions/checkout.actions.tsx` — Added item count cap & positive integer quantity checks, tenant-scoped `reference` lookup, verified `customerId` and `deliveryAreaId` ownership under `storeId`, required `availability: true`, atomic conditional coupon `usageCount` increment inside `$transaction`, tenant/state guards on `linkOrderToPaymentAction`, and `encodeURIComponent` + currency verification + deduplicated invoice sync in `verifyPaymentAction`. *(Note: not yet re-verified with `tsc`/`eslint` since work was paused immediately after editing.)*

All other fixes below remain **unimplemented and paused**.

---

## 1. CRITICAL Findings

### C1. Cross-Tenant Checkout Entity Injection & Negative-Quantity Stock Inflation *(Partially Mitigated in Step 1)*
- **Files:**
  - `src/actions/checkout.actions.tsx` (`createOrderAction`, `linkOrderToPaymentAction`)
- **Findings:**
  1. `createOrderAction` previously accepted `customerId`, `deliveryAreaId`, and `reference` without verifying they belonged to the resolved `storeId`, allowing cross-tenant `Customer`, `DeliveryArea`, or `Order`/`PaymentTransaction` association.
  2. `linkOrderToPaymentAction` previously updated `order` by `{ id: orderId }` and `paymentTransaction` by `{ reference }` unconditionally without verifying pending state or same-tenant `storeId` ownership.
  3. `createOrderAction` did not enforce positive integer `item.quantity` or `availability: true` on products, creating a negative-quantity stock inflation / subtotal manipulation risk and duplicate-product line-item bypass.
- **Status:** Hardened in `src/actions/checkout.actions.tsx` before pausing (pending final `tsc`/lint run).

### C2. Paystack `charge.success` Resurrection of Refunded Orders, Stock Corruption & Race Conditions *(Partially Mitigated in Step 1)*
- **Files:**
  - `src/lib/orders/order.service.ts:210-288` (`confirmPaymentSuccess`, `confirmPaymentFailure`) — *updated in Step 1*
  - `src/app/api/paystack/webhook/route.ts:128-146` (`POST`) — *pending*
  - `src/lib/invoices/invoice.service.ts:143-169` (`syncInvoiceAfterPayment`) — *pending*
  - `src/actions/checkout.actions.tsx:434-545` (`verifyPaymentAction`) — *updated in Step 1*
- **Findings:**
  1. `confirmPaymentSuccess` previously checked only `paymentStatus === "paid"`, allowing a late/replayed `charge.success` webhook to overwrite a `refunded` order back to `paid` / `processing`.
  2. Resurrecting an abandoned/cancelled order whose `stockRestoredAt` was set left `stockRestoredAt` non-null and did not re-deduct `Product.quantity` or re-increment `Coupon.usageCount`.
  3. Under Postgres `READ COMMITTED`, concurrent Paystack webhooks and `verifyPaymentAction` calls could both read `paymentStatus !== "paid"`, both apply unconditional updates, and both invoke `syncInvoiceAfterPayment`, which checks `!invoice.emailSentAt` without an atomic DB claim and can dispatch duplicate invoice emails.
  4. `paystack/webhook/route.ts` still unconditionally calls `syncInvoiceAfterPayment` without checking whether payment was newly claimed (`!res.alreadyPaid`).

### C3. Unbounded Full-Ledger `findMany` Inside `Serializable` Wallet Withdrawal Transaction
- **File:** `src/actions/wallet.actions.tsx:40-69` (`computeLedgerBalance`, `getLedger`), `:357-385` (`withdrawAction`)
- **Finding:**
  - Both `getLedger` and `withdrawAction` load **every** `PaymentTransaction` row ever created for `storeId` into Node.js memory and sum the ledger in JavaScript.
  - Inside `withdrawAction`, this unbounded scan runs inside `{ isolationLevel: "Serializable" }`, amplifying serialization conflicts, row/predicate locks, latency, and memory usage as a store's transaction history grows.
- **Recommended Fix:** Replace the JS scan with SQL aggregation (`prisma.paymentTransaction.groupBy` by `["kind", "status"]` with `_sum: { amount: true }` scoped to `storeId` and `status: { in: ["success", "pending"] }`) inside `$transaction`.

### C4. Broken AES-GCM Decryption in `kyc-crypto.ts` & Plaintext PII Storage Fallback
- **File:** `src/lib/kyc-crypto.ts:14-59` (`encryptSensitive`, `decryptSensitive`, `maskSensitive`)
- **Findings:**
  1. **`decryptSensitive` (`line 38`) splits on `"."` before stripping `"enc:v1:"`**: `const [, ivB64, tagB64, dataB64] = value.split(".")` discards `"enc:v1:<iv>"` into index `0`, assigns `tagB64` to `ivB64`, and leaves `dataB64` as `undefined`. Decryption **always fails**, causing `maskSensitive()` (`lines 54-59`) to return raw ciphertext strings instead of `***1234`.
  2. **Silent plaintext BVN/NIN storage (`lines 20-22`):** When `KYC_ENCRYPTION_KEY` is unset, `encryptSensitive()` silently stores raw 11-digit BVN and NIN identifiers in plaintext in `store_verifications` — even in production.
- **Recommended Fix:** Strip `PREFIX` before splitting on `"."`, verify 3 segments, and fail closed in production if `KYC_ENCRYPTION_KEY` is missing when encrypting sensitive KYC data.

### C5. Massive Storefront Over-Fetching, UUID Lookup Fallback & Swallowed Outages
- **Files:**
  - `src/lib/data-fetchers.ts:7-34` (`getCachedStoreData`)
  - `src/app/(storefront)/[store]/layout.tsx:42-69` (`generateMetadata`, `PublicStoreLayout`)
  - `src/app/(storefront)/[store]/page.tsx:24`
  - `src/app/(storefront)/[store]/[...path]/page.tsx:24`
  - `src/app/(storefront)/[store]/categories/[slug]/page.tsx:33`
  - `src/app/(seller)/dashboard/template/[templateId]/page.tsx:62`
- **Findings:**
  1. `getCachedStoreData` loads the entire `Store` row, `configuration` (live + draft JSON), all `pages` (live + draft layouts), **all `products`** (including `availability: false`), **all `images`** for every product, and **all `categories`** with no `select`, no `take`/pagination, and no availability filter — on **every** storefront route including `generateMetadata`, buyer `/invoice/[id]`, `/about`, `/categories/[slug]`, and 404 paths.
  2. `where: { OR: [{ slug: slugOrId }, { id: slugOrId }] }` prevents a single-index `slug` lookup and allows probing stores by internal UUID.
  3. Catching all errors and returning `null` converts transient database outages into HTTP 404 (`notFound()`).

### C6. TLS Certificate Verification Disabled on All Remote Postgres Connections
- **Files:**
  - `src/lib/prisma.tsx:29-35`
  - `prisma/seed.js:21`
  - `prisma/backfill-product-slugs.mjs:23`
- **Finding:** Every non-localhost PostgreSQL connection configures `ssl: { rejectUnauthorized: false }`, disabling server certificate & hostname verification and exposing database traffic to MITM attacks.
- **Recommended Fix:** Support `DATABASE_CA_CERT` (with `rejectUnauthorized: true`) and an explicit opt-in `DATABASE_SSL_REJECT_UNAUTHORIZED` env var for strict verification in production (while keeping backward compatibility if the operator hasn't provisioned a CA bundle yet).

### C7. Broken `Store` / `User` Cascade Delete & Financial Audit Wipeout Risk
- **File:** `prisma/schema.prisma:74-98, 275, 428, 463, 667`
- **Findings:**
  1. `Store` defines `onDelete: Cascade` to `Product`, `ProductCategory`, `Customer`, `Order`, `Invoice`, `PaymentTransaction`, etc., **but** sibling foreign keys (`Product.category`, `Order.customer`, `OrderItem.product`, `Invoice.customer`) default to `ON DELETE RESTRICT`. Deleting a `Store` (or cascading from `User`) fails with PostgreSQL `23503` foreign-key violations depending on deletion order.
  2. Conversely, cascading deletes from `Store` / `User` into `Order`, `Invoice`, and `PaymentTransaction` violate financial record retention requirements by risking irreversible deletion of tax/payout audit trails.
- **Recommended Fix *(Requires Approval — Breaking Schema Change)*:** Replace hard deletes on `Store` / financial models with soft-delete/archival (`deletedAt`) and restrict deletion of stores that have financial history.

---

## 2. HIGH Findings

### H1. Unpublished Drafts, `ownerId`, and Unavailable Products Leaked Across RSC → Client Boundary
- **Files:**
  - `src/app/(storefront)/[store]/[...path]/page.tsx:59-65`
  - `src/app/(storefront)/[store]/categories/[slug]/page.tsx:88-97`
  - `src/app/(storefront)/[store]/product/[productSlug]/page.tsx:67-78, 160-167`
- **Finding:** Server pages pass the full Prisma `storeData` object directly into `"use client"` components. Next.js serializes all properties into HTML/RSC flight payloads for anonymous visitors, exposing `storeData.ownerId` (internal seller User UUID), unpublished `draftGlobalTemplate`, `draftNavigation`, and every page's `draftLayout` (bypassing `isPreviewRequest`), plus unavailable products (`availability: false`) and raw `Prisma.Decimal` values.

### H2. Paystack `transfer.success` / `transfer.failed` Lacks State Guard & Ignores `transfer.reversed`
- **File:** `src/app/api/paystack/webhook/route.ts:41-69` (`POST`)
- **Findings:**
  1. `updateMany({ where: { reference, kind: "withdrawal" }, data: { status } })` lacks a `status: "pending"` guard. Because wallet balances are derived from `PaymentTransaction` rows, an out-of-order or replayed `transfer.failed` webhook can flip a settled `"success"` withdrawal back to `"failed"`, re-crediting the seller's wallet balance (double-withdrawal exploit).
  2. `transfer.reversed` events are ignored, leaving reversed bank transfers permanently deducted from the seller's wallet.

### H3. Paystack `charge.success` Missing Currency & `kind: "order"` Checks
- **File:** `src/app/api/paystack/webhook/route.ts:76-92` (`POST`)
- **Finding:** Verifies `chargedKobo !== expectedKobo` without checking `payload.currency === transaction.currency` or asserting `transaction.kind === "order"`. Also returns `404` on unknown references (causing Paystack retry storms) and has no top-level DB `try/catch`.

### H4. Unauthenticated Bank Resolution Oracle, Disconnected Subaccount Usage & Broken `getWalletDataAction` Metrics
- **File:** `src/actions/payment.actions.tsx`
  - `listBanksAction` (`:77-86`) & `resolveAccountAction` (`:88-104`): Missing `getAuthStoreId()`, exposing Paystack bank/account resolution to unauthenticated callers.
  - `disconnectPaymentAction` (`:205-208`): Updates by `{ id: account.id }` without `storeId` in `where`.
  - `getWalletDataAction` (`:220-256`): Fetches only the latest 50 rows (`take: 50`) and sums **all** `status === "success"` transactions (including `kind: "withdrawal"` debits!) into `totalReceived`, reporting `serialized.length` as `transactionCount`.
  - `initializeCheckoutPaymentAction` (`:261-316`): Uses `store.paymentAccount` even when `status === "disconnected"`; uses weak `Math.random()` for `reference`; leaves orphaned `"pending"` `PaymentTransaction` rows if `initializeTransaction()` fails; lacks finite positive validation on `input.amount`.

### H5. Wallet PIN Brute-Force TOCTOU Race & Withdrawal Recipient Failure Leak
- **File:** `src/actions/wallet.actions.tsx`
  - `verifyPin` (`:79-113`): Reads `wallet.attempts`, checks bcrypt, and updates `attempts: wallet.attempts + 1` non-atomically — parallel wrong-PIN requests can bypass the 5-attempt lockout threshold.
  - `updateWalletDetailsAction` (`:276-316`): `banks.find((b) => b.code === newCode)` breaks when only `account_number` changes (`newCode === undefined`); allows overwriting `bankName`/`accountName` without bank verification in the `else` branch.
  - `withdrawAction` (`:349-416`): If `createTransferRecipient()` throws (before `initiateTransfer`), the pending `PaymentTransaction` debit stays `"pending"` permanently, freezing the seller's balance; uses weak `Math.random()` in `reference`.

### H6. KYC Verification Name-Swap & Post-Submission Mutation Gaps
- **File:** `src/actions/verification.actions.tsx:55-245`
- **Finding:** After BVN/NIN verification succeeds against `firstName`/`lastName`, a seller can call `submitNameAction` to change their name without resetting `bvnVerified`/`ninVerified`, or mutate KYC fields after `status` is `"submitted"` or `"verified"`. Updates also key by `{ id: verification.id }` without `storeId`.

### H7. Coupon `usageLimit` TOCTOU Race *(Fixed in Step 1)*
- **File:** `src/actions/checkout.actions.tsx:252-275, 328-333`
- **Finding:** Checked `usageCount < usageLimit` outside `$transaction`, then incremented unconditionally inside `$transaction`. Concurrent checkouts could exceed `usageLimit`. Fixed in Step 1 with conditional `updateMany` inside `$transaction`.

### H8. Missing Atomic Transactions & Unvalidated Slugs on Multi-Step Writes
- **Files:**
  - `src/actions/manageProduct.actions.tsx:298-367` (`updateProductAction`): 6 sequential un-transacted product + image queries/mutations; partial failures leave inconsistent images/thumbnails.
  - `src/actions/template.actions.tsx:80-120, 207-262, 360-402` (`saveTemplateDraftAction`, `publishTemplateAction`, `rollbackDesignAction`): Multi-table updates and per-page `StorePage` loops run without `prisma.$transaction`; `publishTemplateAction:257-258` snapshots unvalidated raw `draftGlobalTemplate`/`draftNavigation` into `DesignVersion` instead of `globalTemplateToPublish`/`navToPublish`.
  - `src/actions/store.actions.tsx:53-87` (`createStoreAction`): Non-atomic check-then-create TOCTOU race on the 1-store-per-user limit (`Store.ownerId` is not `@unique`) + **no slug format validation or reserved-route blocklist** (e.g., `admin`, `api`, `dashboard`, `signin`).
  - `src/actions/category.actions.tsx:184-204, 224-252` (`deleteCategoryAction`, `deleteCategoriesBulkAction`): Checks `_count.products` outside a transaction before deleting.

### H9. Missing `pg.Pool` Safeguards & Production Singleton Caching
- **File:** `src/lib/prisma.tsx:22-46`
- **Findings:**
  - No `pool.on("error", ...)` listener (idle backend disconnects can crash Node with unhandled errors).
  - No `statement_timeout`, `idle_in_transaction_session_timeout`, or explicit `idleTimeoutMillis` (runaway queries or stalled transactions can exhaust the small pool across all tenants — noisy-neighbor DoS).
  - Hardcoded `max: 5` (prod) / `10` (dev) instead of env-configurable pool sizing.
  - `globalForPrisma.prisma` is only assigned when `NODE_ENV !== "production"`.

### H10. Missing Tenant-First Composite, FK & Query-Path Indexes
- **File:** `prisma/schema.prisma`
- **Missing high-impact indexes:**
  - `Order`: `(storeId, createdAt DESC)`, `(storeId, status, createdAt DESC)`, `(customerId, status)`, `(status, createdAt)` + partial index for `abandonStaleOrders` cron (`WHERE status = 'pending' AND "paymentStatus" <> 'paid' AND "paymentMethod" <> 'cash_on_delivery'`).
  - `PaymentTransaction`: `(storeId, createdAt DESC)`, `(storeId, status, createdAt DESC)`.
  - `Product`: `(storeId, createdAt DESC)`, `(storeId, availability, createdAt DESC)`, `(adminFeatured, availability, createdAt DESC)`.
  - `Invoice`: `(storeId, status, createdAt DESC)`.
  - `Customer`: `(storeId, createdAt DESC)`.
  - `Store`: `(adminFeatured, maintenanceMode, createdAt DESC)`, `(nicheId, adminFeatured, createdAt DESC)`.
  - `ProductCategory` & `Coupon`: `(storeId, createdAt DESC)`.
  - `DeliveryArea`: `(storeId, isActive, location)`.
  - `Image`: `(productId, order)`.
  - `Template`: `(isActive, createdAt DESC)`.
  - `PasswordResetToken`: `usedAt` (or partial index `WHERE "usedAt" IS NOT NULL`).
  - **4 Unindexed Foreign Keys:** `Order.deliveryAreaId`, `Order.couponId`, `PaymentTransaction.accountId`, `Template.categoryId`.

### H11. Zero PostgreSQL Row-Level Security (RLS) Policies
- **Scope:** All 35 migrations under `prisma/migrations/`
- **Finding:** Multi-tenant isolation relies 100% on application-layer `WHERE storeId = ...` predicates. Any future query missing `storeId`, or direct SQL access using the main role, has no database-level isolation boundary. *(Note: Prisma uses a single connection pool role; enabling RLS requires setting a session variable like `app.current_store_id` via middleware/`SET LOCAL` inside transactions and ensuring the DB role is non-superuser / `NOBYPASSRLS`.)*

### H12. All `DateTime` Columns Use `TIMESTAMP(3)` Without Time Zone
- **File:** `prisma/schema.prisma` (and migrations)
- **Finding:** Prisma maps `DateTime` to `TIMESTAMP(3) WITHOUT TIME ZONE` in PostgreSQL instead of `TIMESTAMPTZ` (`DateTime @db.Timestamptz(3)`). While Prisma sends UTC ISO strings, direct SQL, backups, or DB session timezone changes can misinterpret stored timestamps. *(Breaking/table-rewrite migration — requires user approval.)*

### H13. Deleting a Product Destroys Historical `OrderItem` Records
- **Files:** `src/actions/manageProduct.actions.tsx:178-183, 221-225`, `prisma/schema.prisma:462-463`
- **Finding:** Because `OrderItem.product` uses `ON DELETE RESTRICT` with a non-nullable `productId`, `deleteProductAction` and `deleteProductsBulkAction` execute `tx.orderItem.deleteMany({ where: { productId } })` before deleting products — silently erasing line items from historical orders and invoices while leaving order/invoice totals unchanged. *(Schema change requires approval: archive/soft-delete `Product` or make `OrderItem.productId` nullable with snapshotted product name/SKU + `ON DELETE SET NULL`.)*

### H14. N+1 Full-Store Slug Scan & Intra-Batch Duplicate Slug Crash
- **Files:** `src/actions/addProduct.actions.tsx:109-117`, `src/lib/product-slug.ts:20-40`
- **Finding:** `createProductsAction` loops sequentially calling `makeUniqueProductSlug`, which fetches **every** `slug` in `storeId` on each call instead of filtering `OR: [{ slug: base }, { slug: { startsWith: prefix } }]`, and does not track slugs already reserved earlier in the same batch — causing `P2002` unique constraint failures if two products in a batch share a name.

### H15. Cron Job Sequential N+1 Transaction Storm & Non-Prod Auth Bypass
- **Files:**
  - `src/app/api/jobs/abandon-orders/route.ts:14-19, 40-52`
  - `src/lib/orders/order.service.ts:94-190, 326-360`
  - `src/lib/invoices/invoice.service.ts:172-184`
- **Findings:**
  1. `abandonStaleOrders` loops sequentially up to 100 times opening separate `$transaction` blocks; each iteration queries `Order` up to 3 times plus a nested loop over `order.items` (~9 sequential queries per order = ~900 queries per cron invocation).
  2. When `CRON_SECRET` is unset and `NODE_ENV !== "production"` (e.g., preview/staging), `GET` and `POST /api/jobs/abandon-orders` execute unauthenticated state mutations. No in-process/advisory lock prevents overlapping cron runs, and there is no `try/catch`.

### H16. Unpaginated `getCustomersAction` Loading All Customer Orders Into Memory
- **File:** `src/actions/order.actions.tsx:315-353`
- **Finding:** Loads every `Customer` for the store (`no take/pagination`) **plus** `include: { orders: { select: { id: true, total: true } } }` (all non-abandoned orders) into Node memory just to compute `purchases` count and `volume` sum per customer.

### H17. File Upload Trusts Spoofable `Content-Type` Header & Preserves Arbitrary Extensions
- **File:** `src/app/api/upload/route.ts:45-50, 65-78` (`POST`)
- **Finding:** Checks only client-supplied `file.type` against `ALLOWED_IMAGE_TYPES` with zero magic-byte validation, and keeps client filename extensions in the R2 key (`safeName`). An authenticated seller can upload `.html` / `.svg` / executable payloads to the public R2 domain while claiming `image/png`.

### H18. In-Memory Process-Local Rate Limiter & Spoofable `getClientIp()`
- **File:** `src/lib/auth/rate-limit.ts:11-57`
- **Finding:** Rate-limit buckets live in a per-process `globalThis` `Map` (ineffective across serverless instances / cold starts), and `getClientIp()` trusts the leftmost client-spoofable IP in `x-forwarded-for`. An attacker can rotate `X-Forwarded-For` or flood 10,000 entries to evict existing buckets.

### H19. 5-Minute Session Revocation / Role Demotion Drift Window & Fail-Open Revalidation
- **Files:** `src/lib/auth/options.ts:151-174`, `src/lib/auth/session.ts:91-190`, `src/lib/auth/cache.ts:14, 54-99`
- **Finding:** JWTs revalidate against Postgres only once every `TOKEN_REVALIDATE_MS` (5 minutes) + a 30s process-local `snapshotCache`, and `callbacks.jwt` **fails open** on transient DB errors (`options.ts:166-172`). Password resets, `SUPER_ADMIN` demotions, or store ownership changes can leave stale tokens valid for up to 5.5 minutes.

### H20. Duplicate Store Query & Unfiltered Product Availability on Storefront Product Detail Page
- **File:** `src/app/(storefront)/[store]/product/[productSlug]/page.tsx:67-78, 114-140`
- **Finding:** Executes a second `prisma.store.findUnique` (with all pages) despite `PublicStoreLayout` already calling `getCachedStoreData`; queries `productData` and `recommendedData` without `availability: true` (allowing direct access/recommendations of hidden products); runs 3 sequential DB round-trips without `orderBy` on recommendations.

### H21. Out-of-Band Backfill Migration Fragility
- **Files:** `prisma/migrations/20260813213000_add_product_slug_column/`, `prisma/migrations/20260813213100_product_slug_unique/`, `prisma/backfill-product-slugs.mjs`
- **Finding:** Clean database bootstrap succeeds only while `products` is empty; migrating an existing populated database sequentially through `20260813213000` → `20260813213100` fails `NOT NULL` / `UNIQUE` constraints unless `backfill-product-slugs.mjs` is run out-of-band in between.

---

## 3. MEDIUM Findings

### M1. Sensitive Field Over-Fetching (`SELECT *` Equivalents)
- `src/actions/profile.actions.tsx:23-25, 118, 175, 202`: `getAuthUser()` and `prisma.user.update` fetch the entire `User` row including `password` hash on every profile read/update and notification toggle.
- `src/actions/admin.actions.tsx:23-31`: `getLockedWalletsAction` uses `include: { store: ... }` on `Wallet`, loading `pinHash`, `accountNumber`, and `recipientCode` into server memory unnecessarily.
- `src/lib/invoices/invoice.service.ts:23-37`: `INVOICE_WITH_RELATIONS` uses `store: true, customer: true, deliveryArea: true, paymentTransactions: true`, over-fetching internal columns such as `store.ownerId` and full `PaymentTransaction` rows.

### M2. Defense-in-Depth Mutations Keyed by `id` Alone After Ownership Check
- `src/actions/manageProduct.actions.tsx:299` (`product.update({ where: { id } })`), `:456` (`productOption.update({ where: { id: optionId } })`), `:478` (`productOption.delete({ where: { id: optionId } })`)
- `src/actions/category.actions.tsx:161, 204` (`productCategory.update` / `delete({ where: { id } })`)
- `src/actions/coupon.actions.tsx:192, 230` (`coupon.update` / `delete({ where: { id } })`)
- `src/actions/deliveryArea.actions.tsx:115, 152` (`deliveryArea.update` / `delete({ where: { id } })`)
- `src/actions/order.actions.tsx:274, 301, 406, 436` (`transitionOrderStatus`, `markOrderRefunded`, `customer.update`, `customer.delete`)
- Note: All currently verify `storeId` first, but omitting `storeId` from the final mutation `where` predicate weakens defense-in-depth against TOCTOU store transfers or future refactors.

### M3. Raw Prisma Error Leakage & Input Validation Gaps
- `src/actions/coupon.actions.tsx:49-52`: Local `getErrorMessage()` returns raw `error.message` (leaking Prisma internals) instead of shared `errorMessage` from `@/src/lib/error-message`; `payload.products` is not deduplicated/sanitized when writing `connect`/`set`; invalid dates (`NaN`) pass validation.
- `src/actions/deliveryArea.actions.tsx:12-18`: `Number.isNaN(fee)` allows `Infinity` to pass validation.
- `src/actions/addProduct.actions.tsx` & `src/actions/manageProduct.actions.tsx:316, 330`: `discountPrice` is not validated for finiteness/non-negativity; `manageProduct.actions.tsx` does not validate `newImageUrls` schemes or guard `JSON.parse(deletedImageIdsRaw)`; `createProductsAction` lacks batch-size limits.
- `src/actions/profile.actions.tsx:197-205`: Persists arbitrary `input.notifications` JSON without checking plain-object shape, key count, or boolean values.

### M4. Unclamped Pagination, Missing `take` Limits & Unnecessary Fetches
- `src/actions/manageProduct.actions.tsx:18-24`, `src/actions/category.actions.tsx:90-97`, `src/actions/coupon.actions.tsx:112-135`: `page` and `itemsPerPage` are not clamped (`take: 1000000` or negative `skip` possible).
- `src/actions/order.actions.tsx:108`: Fetches `items: { select: { id: true } }` just for `o.items.length` instead of `_count: { select: { items: true } }`.
- `src/actions/publicStoreActions.tsx:30-58`: `refreshCartPricesAction` accepts unbounded `items` arrays (`IN (...)` DoS).
- `src/actions/template.actions.tsx:304-308`, `src/actions/addProduct.actions.tsx:15-23`, `src/actions/coupon.actions.tsx:273-282`, `src/actions/explore.actions.tsx`: Missing `take` caps on `findMany` queries.

### M5. PDF Endpoints: Duplicate 6-Table Join, PII Caching, Non-Expiring Tokens & GET Mutation
- `src/app/api/invoices/[id]/pdf/route.ts:29-68`: Seller path runs `loadInvoiceForSeller` (full 6-table join) and discards it, then runs `loadInvoiceData` for a second identical 6-table join; uses `Cache-Control: private, max-age=60` on PII invoices; buyer HMAC tokens never expire and cannot be revoked; returns 500 instead of 404 if invoice is missing for a valid token; no rate limit on PDF rendering.
- `src/app/api/orders/[id]/invoice/pdf/route.ts:22-73`: `GET` handler creates `Invoice` / mutates `invoice_counters` via `ensureInvoiceForOrder`; runs 3–4 sequential queries; caches PII with `private, max-age=60`.

### M6. Auth & Token Hygiene Issues
- `src/app/api/auth/register/route.ts:69-109`: Account-enumeration `409` signal + ~250ms vs ~5ms bcrypt timing side-channel.
- `src/lib/auth/options.ts:69-77, 105-114`: Global per-email 15-minute lockout enables remote account-lockout DoS; `stores: { take: 1 }` lacks `orderBy`.
- `src/lib/auth/tokens.ts:26-55, 122-131` & `src/lib/auth/config.ts:35-76`: In-memory `consumedJtis` does not prevent single-use token replay across serverless instances; `signScopedToken` feeds `getInvoiceSecret()` directly to HMAC without key separation (`deriveTokenKey`).
- `src/lib/auth/cache.ts:12, 73-93` & `src/lib/auth/session.ts:79-88`: Caches raw bcrypt `dbUser.password` in `globalThis`; `stores` queries omit `orderBy`.

### M7. Webhook & Upload Operational Risks
- `src/app/api/upload/route.ts:28-61`: Calls `await request.formData()` (buffering full payload in RAM) before checking `file.size > MAX_SIZE_BYTES`; lacks upload rate limiting or storage quotas.
- `src/app/api/webhooks/whatsapp/route.ts:41-42`: Logs full incoming customer PII payloads to server stdout; `JSON.parse` lacks `try/catch`.
- `src/app/api/paystack/webhook/route.ts:56-69, 108, 133, 151-159`: Ignores `charge.failed` instead of releasing stock via `confirmPaymentFailure`; inconsistent `fees` parsing for `0` vs `null`; unlinked transaction update lacks `status: "pending"` replay guard.
- `src/instrumentation.ts:26-27`: `ABANDON_ORDERS_INTERVAL_MS=0` fails `raw > 0`, falling back to a 1-hour interval instead of disabling the scheduler as documented.

### M8. Public Explore, Invoice SEO, Template Editor, Catch-All 404 & Catalog Leaks
- `src/app/(public)/explore/page.tsx:38-80` & `src/actions/explore.actions.tsx`: Fail to exclude `maintenanceMode: true` stores from public listings and filter `images.length > 0` in JS instead of SQL `images: { some: {} }`.
- `src/app/(storefront)/[store]/invoice/[invoiceId]/page.tsx:23, 225`: Missing `robots: { index: false, follow: false }` metadata (`?token=` SEO leak) and missing `referrerPolicy="no-referrer"` on PDF download link.
- `src/app/(seller)/dashboard/template/[templateId]/page.tsx:31-63`: Triple-fetches store data across layout + page + `getCachedStoreData`; does not check `Template.isActive`.
- `src/app/(storefront)/[store]/[...path]/page.tsx:24-29`: Calls `getCachedStoreData` before checking `PAGE_REGISTRY`, amplifying 404 requests.
- `src/templates/default-template/shared/catalog.ts:135-164`: `buildCatalogFromStore` exposes `availability: false` products and uses `O(C * P)` category counting.

### M9. Schema & Database Design Anti-Patterns
- **Redundant single-column indexes (12 total):** Unnecessary write overhead on `StoreConfiguration(storeId)`, `PaymentAccount(storeId)`, `StoreSetupProgress(storeId)`, `StoreVerification(storeId)`, `Wallet(storeId)`, `ProductCategory(storeId)`, `Product(storeId)`, `Coupon(storeId)`, `DeliveryArea(storeId)`, `Customer(storeId)`, `Order(storeId)`, `PaymentTransaction(storeId)`, `Invoice(storeId)` where `@unique` or composite `storeId`-leading indexes already cover prefix lookups.
- **No DB `CHECK` constraints or PostgreSQL enums on status/money fields:** Status columns (`Order.status`, `Order.paymentStatus`, `PaymentTransaction.status`, `PaymentTransaction.kind`, `Invoice.status`) are unconstrained `TEXT`; `Decimal(10, 2)` caps amounts at `99,999,999.99`.
- **Global `invoice_counters` lock (`src/lib/invoices/invoice-number.ts:29-35`):** Upserting one row per year serializes order creation across all tenants during peak checkout bursts; also uses local `date.getFullYear()` instead of `date.getUTCFullYear()`.
- **Unbounded `DesignVersion` growth:** Stores full snapshots of all page JSON ASTs indefinitely with no retention cap.

---

## 4. LOW Findings

- `src/app/api/auth/register/route.ts:34, 95, 111`: Malformed/null JSON throws 500; returns `userId` on unauthenticated signup; raw `console.error(error)`.
- `src/app/api/upload/route.ts:7, 68, 82`: Legacy typo env fallback `CLOUDFLARE_R2_SECRETE_KEY`; `${Date.now()}-${safeName}` filename collision risk; unchecked `NEXT_PUBLIC_R2_PUBLIC_DOMAIN` trailing slash.
- `src/app/api/webhooks/whatsapp/route.ts:8-15`: Missing explicit `challenge !== null` check & `Content-Type: text/plain`.
- `src/proxy.ts:59-63`: Injects `x-draft-preview: 1` when `?preview=1` is present without stripping client-supplied `x-draft-preview` headers on normal requests (owner gate still prevents non-owner draft access).
- `src/app/(storefront)/[store]/layout.tsx:139-154`: Returning `<MaintenancePage />` in layout still lets child RSC page queries run in parallel.
- `src/lib/auth/options.ts:64` & `src/lib/auth/password.ts:16-24`: `authorize()` does not enforce an upper length bound before `bcrypt.compare`.
- `src/lib/auth/config.ts:58-62`: `NEXTAUTH_SECRET_PREVIOUS` works in custom HMAC helpers but not in NextAuth v4 JWT decryption.
- `src/lib/auth/redirect.ts:34-43`: `BLOCKED_AUTH_PREFIXES` is case-sensitive and ignores `#` fragments.
- `src/app/(seller)/dashboard/layout.tsx:13-21`: Lacks `orderBy` on fallback `store.findFirst` and doesn't fall back to `ownerId`-only lookup if JWT `storeId` is stale.
- `src/app/(seller)/dashboard/product/page.tsx:13-21`: Redundant `prisma.store.findUnique` for `slug` (already in layout / JWT).

---

## 5. SQL Injection Audit

- **Pass:** Zero `$queryRawUnsafe` or `$executeRawUnsafe` calls exist anywhere in the repository.
- The single raw SQL statement in `src/lib/invoices/invoice-number.ts:29-35` uses Prisma's tagged template `$queryRaw` with bound parameters and is safe from SQL injection.

---

## 6. Recommended Non-Destructive Indexes (For Next Phase)

Safe, additive indexes (`CREATE INDEX CONCURRENTLY IF NOT EXISTS` recommended on live production tables):

- **`orders`**: `(storeId, createdAt DESC)`, `(storeId, status, createdAt DESC)`, `(customerId, status)`, `(deliveryAreaId)`, `(couponId)`, `(status, createdAt)`, plus partial index `WHERE status = 'pending' AND "paymentStatus" <> 'paid' AND "paymentMethod" <> 'cash_on_delivery'` on `("createdAt")` for `abandonStaleOrders`.
- **`payment_transactions`**: `(storeId, createdAt DESC)`, `(storeId, status, createdAt DESC)`, `(accountId)`.
- **`products`**: `(storeId, createdAt DESC)`, `(storeId, availability, createdAt DESC)`, `(adminFeatured, availability, createdAt DESC)`.
- **`invoices`**: `(storeId, status, createdAt DESC)`.
- **`customers`**: `(storeId, createdAt DESC)`.
- **`categories`**: `(storeId, createdAt DESC)`.
- **`coupons`**: `(storeId, createdAt DESC)`.
- **`delivery_areas`**: `(storeId, isActive, location)`.
- **`images`**: `(productId, order)`.
- **`Store`**: `(adminFeatured, maintenanceMode, createdAt DESC)`, `(nicheId, adminFeatured, createdAt DESC)`.
- **`Template`**: `(categoryId)`, `(isActive, createdAt DESC)`.
- **`password_reset_tokens`**: Partial index `ON ("usedAt") WHERE "usedAt" IS NOT NULL`.

---

## 7. Breaking / Destructive Recommendations (Requires Explicit Approval)

Do **not** apply without maintenance planning & explicit sign-off:
1. **PostgreSQL Row-Level Security (RLS):** Enable RLS on all tenant-owned tables paired with transaction-scoped `SET LOCAL app.current_store_id` in Prisma extensions and a `NOBYPASSRLS` application DB user.
2. **Timezone-Aware Timestamps (`TIMESTAMPTZ`):** Migrate `TIMESTAMP(3)` columns to `TIMESTAMPTZ(3)` (metadata/storage-safe if session TZ is UTC, requires table/catalog validation).
3. **Preserve Financial History on Product / Store Deletion:** Make `OrderItem.productId` nullable with `ON DELETE SET NULL` + snapshotted `productName`, and replace hard `Store` cascade deletes on `Order`/`Invoice`/`PaymentTransaction` with soft-delete (`deletedAt`) + retention policies.
4. **Enforce 1-Store-Per-User at DB Level:** Add `UNIQUE` constraint on `Store.ownerId` after verifying zero multi-store legacy rows.
5. **Drop 12 Redundant Single-Column `storeId` Indexes:** Drop redundant single-column indexes once composite `storeId`-leading indexes are active in production (`DROP INDEX CONCURRENTLY IF EXISTS ...`).
6. **Money Precision & Global Sequence Contention:** Widen `Decimal(10, 2)` to `Decimal(14, 2)` if stores exceed ₦99.9M per transaction, and replace the shared `invoice_counters` row lock with a PostgreSQL `SEQUENCE` or per-store counter.
7. **Distributed Auth State:** Back `rate-limit.ts` and `consumedJtis` in `tokens.ts` with Redis / Upstash (or PostgreSQL) instead of process-local `Map`s.
