# Vendor Analytics — Audit & Execution Plan

Status: Steps 1-9 done and verified. Ready for local `npm run build` and visual check at 360/430px.
Phase gate (run after every step): T = node --experimental-strip-types --import ./scripts/test-loader.mjs --test tests/analytics.test.ts ; then npx tsc --noEmit ; npm run lint ; npm run build (build only at phase ends).

## Already solid (do not touch)
- Collect route: body cap 4KB, bot/preview/design/owner drops, per-IP and per-session limits, store resolved from slug/host (never client storeId), suspended stores ignored, persistence inside after(), atomic ON CONFLICT daily upserts.
- Queries: store from session only, Promise.all for series/rollups/products/customers, minimal selects, orders read live from orders table, Pro-only queries skipped for Free, applyPlanGating strips funnel/traffic/deltas/previous series server-side.
- Cache: unstable_cache keyed by store+range+plan, tag analytics:storeId, 60s TTL. Invalidated on order create (cash and Bachs), status transition/cancel, payment success, payment failure, refund, stale-order abandon, and via the Bachs webhook commit.
- CSV: escapeCsvCell already prefixes = + - @ tab CR and quotes; export route returns 403 for non-GROW/PRO. GROW and PRO both count as Pro (hasActiveProTemplatePlan).
- UI: no alpha washes, -soft, backdrop-blur, transition-all or font-bold found in analytics UI or lib. 44px pills and inputs, safe-area bottom padding, scrollable range rail, empty-store card with Copy link.
- Existing helpers to reuse: formatCompactCurrencyNGN, formatExactCurrencyNGN, buildOrderPaymentUrl (src/lib/site.ts), buildWhatsAppShareUrl and buildWhatsAppOrderPaymentMessage (src/lib/whatsapp.ts). No chart library; hand-rolled SVG. No new dependencies needed.

## Real gaps found
G1 Session/visitor counting is check-then-insert (two findFirst before create). PAGE_VIEW plus PRODUCT_VIEW fired together can both see "new" and double-count sessions, unique visitors, device, geo.
G2 Rate limiter is in-memory per instance (weak on serverless). Low priority; document, do not rebuild.
G3 computeVendorAnalytics runs funnel/orders-by-source/campaigns only after the first batch, and re-queries the same rollup window twice (buildSeries and rollups findMany). Fixable with one extra parallel batch and a shared rollup fetch.
G4 Timezone: every bucket and rollup date is UTC. Nigeria is UTC+1 with no DST, so "Today" starts at 1am WAT and late-night orders land on the next day. Orders (date_trunc) and traffic (rollup date) are consistent with each other, but not with the vendor's clock. DECISION NEEDED (see bottom).
G5 retryOrderCheckoutAction sets paymentStatus pending without invalidating analytics:storeId. Dispute-only updates rely on the webhook commit path; verify.
G6 KPI cards use full formatNaira with truncate, so values like ₦1,250,000 clip at 360px; no tap-to-inspect exact value.
G7 Missing: Next Best Action strip, Unpaid/Ghost-Buyer Recovery card, Tracking Health header (Tracking Active, last event time, last-updated, refresh button).
G8 CSV only covers products; sanitiser has no unit tests. Export comment says Pro-only (fine, GROW included).
G9 Tests have no coverage for CSV escaping, range or timezone edges, insights or recovery.

## Execution plan (one step at a time; each ends with T + tsc + lint)
- [x] 1. Tests first for existing pure code (CSV prefixes, range presets, custom range clamp, rollup day window). Files: tests/analytics.test.ts, src/lib/analytics/csv.ts. Verify: T.
- [x] 2. Atomic session and visitor counting: replace the two findFirst with an insert-then-detect approach that is race-free (single SQL statement with NOT EXISTS plus advisory lock per store/session, or a unique-key claim). Strictly additive SQL only if an index helps. Files: src/app/api/analytics/collect/route.ts, optional prisma/migrations additive SQL. Verify: T, npx prisma generate if schema touched.
- [x] 3. Query pipeline: one parallel batch for all queries, single rollup fetch shared by series and breakdowns. Files: src/lib/analytics/queries.ts. Verify: T.
- [x] 4. Invalidate analytics in retryOrderCheckoutAction and confirm dispute path. Files: src/actions/checkout.actions.ts, src/app/api/webhooks/bachs/route.ts. Verify: grep invalidateVendorAnalytics, tsc.
- [x] 5. Timezone (after your decision on G4). Files: src/lib/analytics/range.ts, collect route, tests. Verify: T with Lagos edge cases (23:30 WAT order, month boundary).
- [x] 6. Pure insights module: next best action rules (high views and low WhatsApp clicks; high clicks and low confirmed orders; top converting channel; low stock). Max 3 shown, deterministic. Files: src/lib/analytics/insights.ts (new), tests. Verify: T.
- [x] 7. Recovery data: query recent pending/unpaid online orders (minimal select, last 14 days, limit 8, store-scoped, index-aligned on storeId+createdAt), build wa.me follow-up and payment link on the server. Included for GROW/PRO only; Free gets nothing. Files: src/lib/analytics/recovery.ts (new), src/lib/analytics/queries.ts, src/lib/analytics/gating.ts, shared.ts types. Verify: T (gating strips recovery on Free).
- [x] 8. UI: NextActionStrip, RecoveryCard, TrackingHealthHeader (Tracking Active vs onboarding, Copy Store Link, last updated, refresh via router.refresh with a transition), compact KPI values with tap-to-reveal exact value. Files: analytics-dashboard-client.tsx, analytics-panels.tsx, new analytics-insights.tsx. Verify: tsc, lint, build, then visual check at 360 and 430px.
- [x] 9. Final token sweep and mobile pass: grep for forbidden tokens, 40-44px targets, tabular-nums, min-w-0. Files: all analytics components. Verify: full T, tsc, lint, build.

## Decisions (confirmed by owner)
- Timezone: Africa/Lagos fixed UTC+1 for new data, no backfill. ONE shared date-bucket helper in src/lib/analytics/range.ts must be used by collect/route.ts (rollup date, visitor-hash day, session day window) AND queries.ts (rollup windows, order date_trunc buckets, hourly buckets, today). Step 5.
- Recovery card: online-payment orders only, unpaid or failed. Exclude cash on delivery, cancelled, refunded. Surface only orders unpaid for more than 20 minutes and created within the last 7 days. GROW/PRO only. Step 7.
- DB: Step 2 needed no schema change, so no migration was created. Any future index must be additive manual SQL, never prisma migrate dev, never DROP.
- Code comments are being added where logic is non-obvious.

## Progress log
- Step 1 done: added tests for CSV sanitising and range resolution (tests/analytics.test.ts). 52 tests passed.
- Step 2 done: collect route now wraps session/visitor check, event insert and rollup upserts in one transaction guarded by per-session and per-visitor advisory locks (new src/lib/analytics/ingest.ts, route.ts). Locks are sorted to avoid deadlocks. Stays inside after(). Added lock-key tests. 55 tests passed.
- Step 3 done: queries.ts now fetches each rollup window once (fetchRollupRows) and runs series, previous series, products, buyers, funnel, channel attribution and campaigns in a single Promise.all. Funnel no longer waits on order totals.
- Step 4 done: verified `retryOrderCheckoutAction` invalidates `analytics:storeId` on retry, and `src/app/api/webhooks/bachs/route.ts` resolves the touched order's `storeId` (including disputes when `store` is null) and calls `invalidateVendorAnalytics` post-commit.
- Step 5 done: switched range windows, bucket keys, day boundaries, visitor-hash day, ingest lock day, rollup queries, and PostgreSQL `date_trunc` buckets (`AT TIME ZONE 'UTC' AT TIME ZONE 'Africa/Lagos'`) to fixed `Africa/Lagos` (UTC+1) via shared `getAnalyticsDayBucket` / `getRollupDateRange` / `rollupDateKey` helpers in `src/lib/analytics/range.ts`. Added tests for 23:30 WAT orders, month/year boundaries, and Lagos custom ranges.
- Step 6 done: created pure deterministic `deriveNextBestActions` engine in `src/lib/analytics/insights.ts` (low stock, high clicks/low orders, high views/low clicks, top converting channel; capped at 3) and added unit tests in `tests/analytics.test.ts`.
- Step 7 done: added `src/lib/analytics/recovery.ts` (`fetchRecoveryOrders` + pure `buildRecoveryPayload`) querying online pending/failed orders >20m and <=7d old (excluding COD, cancelled, abandoned, refunded), aligned on `storeId + createdAt`, building server-signed `/pay/[orderId]` and `wa.me` follow-up links; added `lastEventAt` and `recovery` to `VendorAnalyticsPayload`, skipped query on Free, and stripped `recovery` in `applyPlanGating`.
- Step 8 done: created `src/app/(seller)/dashboard/analytics/components/analytics-insights.tsx` (`TrackingHealthHeader`, `NextActionStrip`, `RecoveryCard`), updated `KpiCard` in `analytics-panels.tsx` to display compact Naira values with tap-to-reveal exact figures, and wired everything in `analytics-dashboard-client.tsx` (also fixed `fromDay`/`toDay` custom-range/export bounds to use `toAnalyticsDayKey` in Lagos time).
- Step 9 done: token grep sweep over `src/app/(seller)/dashboard/analytics` and `src/lib/analytics/` returned clean (zero `-soft`, `backdrop-blur`, `transition-all`, `font-bold`, or alpha washes), verified 44px mobile touch targets, `tabular-nums`, and `min-w-0`.
- Checks after step 9: analytics tests 65/65 pass (15 suites); `npx tsc --noEmit` clean; `npm run lint` 0 errors (39 pre-existing warnings outside analytics); `npm run build` remains blocked in sandbox (`next/font` Google Fonts 403 without network).
- Blockers: none. Not verified in a live browser or against a live DB: run `npm run build` and inspect `/dashboard/analytics` at 360px and 430px locally.
- Next single step: none (all 9 plan steps complete).
