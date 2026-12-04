Design and implement an end-to-end, production-ready **Wholesaler-to-Reseller 1-Click Catalog Clone & Live Stock Sync** system (Path A) for SellExplore.

**CRITICAL PRODUCT PRIORITY — MOBILE-FIRST DESIGN:** Wholesalers and resellers run their businesses almost exclusively on smartphones (`360px–430px` screens). Every new route, modal, and card must be engineered mobile-first for effortless one-handed use and zero horizontal overflow.

---

### Step 0 — Read-Only Audit & Phased Blueprint (Do NOT edit code yet)
Before writing any code, inspect the existing repository so every schema change, hook, and UI component integrates cleanly with current patterns:
- `prisma/schema.prisma` (`Store`, `Product`, `ProductOption`, `Image`, `Category`, `Order`, `OrderItem`, and subscription models)
- `src/lib/prisma.ts` (global Prisma client hot-reload guard)
- `src/lib/template-access.ts` (how `FREE` vs. `GROW`/`PRO` plan access is enforced)
- `src/lib/slugs.ts`, `src/lib/whatsapp.ts`, `src/lib/auth/session.ts`, `src/lib/auth/rate-limit.ts`
- `src/lib/cache/tags.ts` and `src/lib/cache/invalidate.ts`
- Product CRUD & image deletion paths (`src/actions/` and `src/app/(seller)/dashboard/product/`)
- Stock deduction/release paths (`src/lib/orders/order.service.ts` and `src/actions/checkout.actions.ts`)
- Order detail page (`src/app/(seller)/dashboard/order/[orderId]/`) and seller navigation (`src/app/(seller)/components/`)
- `DESIGN.md`, `docs/DESIGN_SYSTEM.md`, `src/components/icons.tsx`, and `package.json`

Write a concise, numbered execution plan to `docs/WHOLESALE_CLONE_PROGRESS.md` (strictly under 100 lines, no code blocks) with exact target files and a verification command per step. Include any schema quirks found (e.g., whether stock lives on `Product` or `ProductOption`, how product images are deleted from storage). **Stop after writing the plan and wait for my "go" before editing code.**

---

### Strict Scope Boundaries (Do NOT Overbuild)
- **IN SCOPE:** Wholesaler opt-in + shareable `/clone/[storeSlug]` link, 1-screen reseller catalog clone with markup rules, live automatic stock & optional price sync, Free vs. GROW/PRO server-side gating, mobile-first `/dashboard/wholesale` management, and 1-tap "Order from Wholesaler on WhatsApp" on reseller order pages.
- **OUT OF SCOPE (Do NOT build):** Automated payment/payout splitting between reseller and wholesaler, logistics/waybill APIs, multi-currency conversion, daisy-chain re-cloning (a cloned product cannot be re-cloned by a third store), or ad-pool UI changes.

---

### Phase 1 — Prisma Schema, Additive Migration, & Pure Domain Logic

#### 1. Prisma Schema (`prisma/schema.prisma`)
Extend existing models and add one relationship model cleanly (verify exact column naming conventions in `schema.prisma` first):
1. **`Store` fields:**
   - `isWholesaleSource Boolean @default(false)`
   - `wholesaleCode String?` (optional short invite code if wholesaler wants private sharing; `null` = open link)
   - `wholesaleNote String?` (short terms/pickup/dispatch note shown on `/clone/[storeSlug]`)
   - Relations for `wholesaleLinksAsSource` and `wholesaleLinksAsReseller`.
2. **`Product` fields:**
   - `allowResellerClone Boolean @default(true)` (only effective when parent store has `isWholesaleSource = true` and `sourceProductId == null`)
   - `wholesalePrice Int?` (or matching `Product.price` numeric type in schema; optional—falls back to `Product.price` when null so wholesalers can keep retail storefront prices separate from wholesale cost)
   - `sourceProductId String?` (nullable FK to `Product.id`, `onDelete: SetNull` so deleting a wholesaler item never breaks reseller order history)
   - `sourceStoreId String?` (nullable FK to `Store.id`, `onDelete: SetNull`)
   - `syncStock Boolean @default(true)`
   - `syncPrice Boolean @default(false)`
   - `markupTypeOverride WholesaleMarkupType?`
   - `markupValueOverride Int?` (matching price type)
   - `lastSyncedAt DateTime?`
   - Indexes: `@@index([sourceProductId])`, `@@index([storeId, sourceStoreId])`, plus a Postgres partial unique index `UNIQUE ("store_id", "source_product_id") WHERE "source_product_id" IS NOT NULL` in the SQL migration to guarantee idempotent cloning with zero duplicates.
3. **`WholesaleResellerLink` model:**
   - Enum `WholesaleMarkupType { FIXED PERCENT }`
   - Enum `WholesaleLinkStatus { ACTIVE PAUSED REVOKED }`
   - Fields: `id`, `wholesalerStoreId`, `resellerStoreId`, `markupType`, `markupValue`, `roundTo Int @default(0)` (e.g., `0`, `100`, `500`, `1000`), `autoSyncStock Boolean @default(true)`, `autoSyncPrice Boolean @default(false)`, `status` (`ACTIVE`), `lastSyncedAt DateTime?`, `createdAt`, `updatedAt`.
   - Constraints: `@@unique([wholesalerStoreId, resellerStoreId])`, `@@index([wholesalerStoreId, status])`, `@@index([resellerStoreId, status])`, cascade delete when either store is deleted.
4. **Migration & Prisma Client Guard:**
   - **CRITICAL DB RULE:** Never run `npx prisma migrate dev` and never emit `DROP` statements (remote Supabase has pre-existing drift). Author a **strictly additive manual SQL migration** under `prisma/migrations/<timestamp>_add_wholesaler_reseller_clone/migration.sql`, run `npx prisma validate` and `npx prisma generate`, and update the hot-reload client guard in `src/lib/prisma.ts` to check `"wholesaleResellerLink" in globalForPrisma.prisma`.

#### 2. Pure Domain & Pricing Engine (`src/lib/wholesale/pricing.ts` & `src/lib/wholesale/validation.ts`)
Keep pure, dependency-free TypeScript functions for easy unit testing:
- `computeResellerPrice(basePrice, markupType, markupValue, roundTo)`: supports `FIXED` (`base + value`) and `PERCENT` (`base * (1 + value / 100)`), optional ceiling rounding to nearest ₦100 / ₦500 / ₦1,000, strict non-negative validation, and safe upper bounds.
- `validateCloneEligibility(...)`: blocks self-cloning (`wholesalerStoreId === resellerStoreId`), suspended/inactive wholesaler stores, `isWholesaleSource === false`, wrong `wholesaleCode` (when set), daisy-chain cloning (`sourceProductId != null`), and `allowResellerClone === false`.
- `buildWholesalerOrderWhatsAppUrl(...)`: builds a clean `wa.me` message for a reseller to forward cloned order items to their wholesaler using **wholesale product title, variant, quantity, and wholesale cost only** (never exposing the reseller's retail profit margin or customer markup).

---

### Phase 2 — Idempotent Clone Engine, Live Stock/Price Sync, Storage Safety, & Plan Gating

#### 1. Plan Gating (`src/lib/wholesale/access.ts` — matching `src/lib/template-access.ts`)
Enforce strictly on the server:
- **Wholesalers (All Tiers including FREE):** Unlimited ability to toggle Wholesale Source, set optional `wholesalePrice`, share `/clone/[storeSlug]`, and view/revoke connected resellers.
- **Resellers — FREE Tier:**
  - Maximum **5 total active cloned products** across all wholesale links.
  - One-time snapshot clone only (`autoSyncStock` and `autoSyncPrice` locked server-side; manual bulk re-sync of new products capped at the 5-product ceiling).
- **Resellers — GROW / PRO Tier:**
  - Unlimited cloned products.
  - **Automatic real-time stock sync** (and optional auto price sync when wholesaler changes `wholesalePrice`).
  - Unlimited 1-tap "Pull New Products & Sync Now".
- Return explicit `{ planTier, maxClonedProducts, currentClonedCount, canAutoSync, lockedFeatures }` payloads so UI renders clean upgrade CTAs linking to `/dashboard/subscription` without leaking restricted controls.

#### 2. Idempotent Catalog Clone Service (`src/lib/wholesale/clone.service.ts`)
- Guard all mutations with `requireAuthStore()` (never trust client-supplied `resellerStoreId`) and per-user/IP rate limiting.
- Upsert `WholesaleResellerLink` and clone selected (or all eligible) products in bounded chunks (e.g., 15–20 products per batch) so large catalogs do not hit serverless timeouts.
- Reuse existing `Image` URLs by creating new `Image` rows pointing to the same URL—do NOT re-upload files.
- **CRITICAL STORAGE SAFETY CHECK:** Audit existing product/image deletion handlers so deleting a cloned product (or an image whose URL is still referenced by another `Image` row) **never** deletes the wholesaler's underlying cloud storage object.
- Clone `ProductOption` / variants and map/create matching `Category` records cleanly inside the reseller's store using existing slug generation (`src/lib/slugs.ts`) to guarantee unique slugs.
- Idempotency: skip products already cloned into `resellerStoreId` (matched by `sourceProductId`), and optionally refresh stock/price on already-cloned items if requested.
- Invalidate reseller storefront/product cache tags (`src/lib/cache/invalidate.ts`) once the clone finishes.

#### 3. Live Stock & Price Sync Engine (`src/lib/wholesale/sync.service.ts`)
- Trigger `syncClonedProductsForSource(sourceProductId, options)` non-blockingly via Next.js `after()` (with try/catch error logging) from **every** place a wholesaler's stock, availability, or wholesale price changes:
  1. Wholesaler product edit / bulk stock edit / toggle `allowResellerClone` / archive or delete product.
  2. Order stock deduction and stale/cancelled/refunded stock release in `src/lib/orders/order.service.ts` (when the ordered product belongs to a `isWholesaleSource` store).
- Behavior:
  - Query only cloned products where the `WholesaleResellerLink` is `ACTIVE`, `syncStock` is true, and the reseller store currently qualifies for live sync (`GROW`/`PRO`).
  - Propagate stock count / out-of-stock state immediately. If the wholesaler archives/deletes the product or sets `allowResellerClone = false`, mark cloned products out-of-stock / inactive rather than deleting them (preserving reseller order records).
  - If `syncPrice` is enabled on the link/product and `wholesalePrice` (or base `price`) changed, recalculate the reseller's retail price using the link's markup + rounding rule (respecting any per-product override).
  - Update `lastSyncedAt` and invalidate cache tags for each affected reseller store in bounded batches.
- Also provide an authenticated manual `"Sync Now & Pull New Products"` action for resellers (rate-limited, respecting plan caps) and a `"Bulk Recalculate Prices"` action when a reseller changes their default markup.

---

### Phase 3 — Mobile-First, Solid-Surface UI (`360px–430px` Primary Target)

Follow `DESIGN.md` and `docs/DESIGN_SYSTEM.md` strictly across every component:
- Light-mode solid surfaces only — **zero alpha washes (`bg-*/10`, `rgba`), zero `-soft` tints, zero `backdrop-blur`, zero `transition-all`, zero `font-bold` headings**.
- Crisp 1px solid borders, `tabular-nums` for every price, stock count, markup, and stat, `40px–44px` touch targets, `min-w-0` + clean truncation everywhere, bottom safe-area padding (`env(safe-area-inset-bottom)`), and icons strictly from `src/components/icons.tsx` (no `lucide-react`).

#### 1. Public Mobile-First Clone Landing & 1-Screen Wizard (`src/app/(public)/clone/[storeSlug]/page.tsx` or matching public route group)
- Server-rendered preview of the wholesaler's store (name, verified badge, wholesale note, eligible product count, and compact 2-column mobile product preview showing wholesale prices).
- If `wholesaleCode` is required, show a clean invite-code gate before revealing wholesale prices.
- **1-Screen Clone Flow:**
  1. **Selection:** Toggle `"Clone All Eligible Products"` vs. pick specific items (showing Free-tier `5 max` indicator if applicable).
  2. **Markup Calculator:** Segmented pill toggle (`+₦ Fixed` vs. `+% Percent`), numeric input, optional rounding selector (`Exact`, `Nearest ₦100`, `Nearest ₦500`), and a **live before → after price preview card** showing `Wholesale Cost → Your Selling Price → Your Profit per Item` on 2 sample products.
  3. **Auth & Instant Store Handoff:** If the visitor is not signed in (or has no store yet), preserve the exact `/clone/[storeSlug]` URL + query params across login/signup so they land right back on the clone button with zero friction.
  4. **One-Tap Clone CTA + Result Screen:** Shows cloned count, skipped duplicates, and direct CTAs to `"View My Live Store"` and `"Copy Store Link"`.

#### 2. Seller Wholesale & Reseller Hub (`src/app/(seller)/dashboard/wholesale/`)
- Add `Wholesale` to both desktop sidebar and mobile seller navigation drawer (`src/app/(seller)/components/`).
- Include `loading.tsx` matching mobile + desktop skeletons.
- Top segmented switcher: **`Supply Resellers` (Wholesaler)** | **`Cloned Catalogs` (Reseller)**.
- **Wholesaler Tab:**
  - Master toggle to turn Wholesale Source ON/OFF + optional invite code & short wholesale terms note.
  - Prominent solid **Share Clone Link** card with 1-tap `Copy Link` and `Share to WhatsApp Group` buttons (pre-fills a crisp WhatsApp message inviting resellers to clone the catalog in 60 seconds).
  - Compact product list (cards on mobile, clean table on desktop) to toggle `Allow Clone` and edit optional `Wholesale Price` inline.
  - Connected Resellers list showing store name, cloned count, status badge, and 1-tap `Pause` / `Revoke` action (revoking stops future syncs without deleting past orders).
- **Reseller Tab:**
  - Plan usage strip (`3 / 5 Free Cloned Products` + solid Upgrade CTA to `/dashboard/subscription` for Free users; `Live Stock Sync Active` badge for GROW/PRO).
  - Connected Wholesaler cards showing store name, cloned items count, `"Synced Xm ago"` freshness indicator, `Edit Markup`, `Sync New Products`, and `Disconnect` actions.
  - Clear visual badge on cloned products inside the existing `/dashboard/products` list (`Synced` / `Manual` / `Source Out of Stock`) so resellers always know which items are supplier-linked.

#### 3. 1-Tap Supplier Order Ping on Reseller Order Detail (`src/app/(seller)/dashboard/order/[orderId]/`)
- When a reseller views an order containing one or more cloned products (`sourceProductId != null`), render a compact solid **"Fulfill via Wholesaler"** card grouped by `sourceStoreId`:
  - Lists the ordered items, variants, quantities, and the reseller's wholesale cost vs. retail subtotal (profit estimate in `tabular-nums`).
  - 1-tap **`Send Order to Wholesaler on WhatsApp`** button opening `wa.me` with the pre-formatted wholesale order message.

---

### Verification & Checkpointing Rules
1. Add comprehensive unit tests in `tests/wholesale-clone.test.ts` covering:
   - `FIXED` and `PERCENT` markup math + rounding edge cases (`0`, `100`, `500`, `1000`),
   - Eligibility guards (self-clone, suspended store, invite code mismatch, `allowResellerClone = false`, daisy-chain re-clone),
   - Free-tier 5-product cap & live-sync plan gating vs. GROW/PRO,
   - Stock/price sync propagation & source-archive fallback behavior,
   - Wholesaler WhatsApp order message formatting (verifying retail profit/markup is omitted).
2. After **each** verified phase, update `docs/WHOLESALE_CLONE_PROGRESS.md` with `[x]` completed files/symbols, passing checks, blockers, and the exact next `[ ]` step, then **pause** so I can commit and reset/compact context.
3. Run and report exact output after each phase:
   - `node --experimental-strip-types --import ./scripts/test-loader.mjs --test tests/wholesale-clone.test.ts`
   - `npx tsc --noEmit`
   - `npm run lint`
   - `npm run build`
4. Run a static `DESIGN.md` audit across all new/edited files confirming zero forbidden tokens (`bg-*/10`, `rgba`, `-soft`, `backdrop-blur`, `transition-all`, `font-bold` headings) and zero horizontal overflow risk at `360px`.