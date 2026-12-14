# SEO & AI Agent Discovery Progress

## Phase 1: SEO & AI Agent Discovery Core — Completed

### Summary of Read-Only Audit
- `src/app/layout.tsx`: Sets `metadataBase: new URL(getApexUrl())` via `src/lib/site.ts`; currently no `src/lib/brand.ts` exists.
- `prisma/schema.prisma`:
  - `Store`: active public storefront criteria are `maintenanceMode: false` and `suspendedAt: null`. Has `store_name`, `slug`, `description`, `about`, `location`, `address`, `phone`, `socialLinks`, `logo`, `coverImage`, `niche`, `paystackSubaccount`, `products`, `categories`, `updatedAt`.
  - `Product`: published active product criteria are `availability: true` and `adminUnlistedAt: null` (with `quantity > 0` for in-stock). Has `name`, `slug`, `description`, `price`, `discountPrice`, `quantity`, `availability`, `images`, `options`, `category`, `exploreCategory`, `store`, `updatedAt`.
  - Categories: `ExploreCategory` (global marketplace categories with `isActive`, `sortOrder`) and `ProductCategory` (per-store categories mapped to `categories`), plus `Niche`.
- Public routing:
  - Apex public routes: `/`, `/explore`, `/explore/stores`, `/explore/[nicheSlug]`.
  - Storefront route group: `src/app/(storefront)/[store]/` (note: dynamic param is `[store]`, so per-store `llms.txt` lives at `src/app/(storefront)/[store]/llms.txt/route.ts`, matching both `/{storeSlug}/llms.txt` and subdomain `https://{storeSlug}.{domain}/llms.txt` via `src/proxy.ts`).

---

### Completed Files & Exported Signatures

#### 1. `src/lib/seo/config.ts`
- Constants:
  - `DEFAULT_SITE_URL = "https://riff.shop"`
  - `SITE_NAME = "Riff"`
  - `LEGAL_NAME = "Riff Commerce"`
  - `SITE_DESCRIPTION: string`
  - `DEFAULT_SUPPORT_EMAIL = "support@riff.shop"`
  - `DEFAULT_CURRENCY = "NGN"`
  - `DEFAULT_COUNTRY_CODE = "NG"`
  - `SITE_URL: string` (resolved from `NEXT_PUBLIC_APP_URL`, defaulting to `https://riff.shop`, trailing slashes stripped)
  - `SITE_DOMAIN: string`
  - `SITE_LOGO_URL: string`
  - `NOINDEX_ROBOTS = { index: false, follow: false } as const`
  - `INDEX_ROBOTS = { index: true, follow: true } as const`
  - `AI_SEARCH_USER_AGENTS: readonly string[]` (`Googlebot`, `Bingbot`, `OAI-SearchBot`, `ChatGPT-User`, `Claude-SearchBot`, `Claude-User`, `PerplexityBot`, `Perplexity-User`, `Applebot`)
  - `ROBOTS_DISALLOW_PATHS: readonly string[]` (`/api/`, `/admin/`, `/dashboard/`, `/onboarding/`, `/auth/`, `/login`, `/register`, `/signin`, `/signup`, `/password-recovery/`, `/checkout/`, `/orders/`, `/order/`, `/pay/`, `/invoice/`, `/clone/`, `/supply/`)
- Functions:
  - `resolveSiteUrl(rawUrl?: string | null): string`
  - `resolveSiteDomain(siteUrl?: string, configuredDomain?: string | null): string`
  - `canonicalUrl(pathname: string, baseUrl?: string): string`
  - `storeCanonicalUrl(storeSlug: string, baseUrl?: string, configuredDomain?: string | null): string`
  - `productCanonicalUrl(storeSlug: string, productSlug: string, baseUrl?: string, configuredDomain?: string | null): string`
  - `categoryCanonicalUrl(storeSlug: string, categorySlug: string, baseUrl?: string, configuredDomain?: string | null): string`

#### 2. `src/lib/seo/jsonld.ts`
- Types:
  - `JsonLdObject`, `JsonLdInput`, `NumericLike`
  - `OrganizationJsonLdOptions`, `WebSiteJsonLdOptions`
  - `StoreJsonLdInput`, `ProductVariantJsonLdInput`, `ProductJsonLdProductInput`, `ProductJsonLdStoreInput`, `BuildProductJsonLdInput`
  - `BreadcrumbItem`
- Functions:
  - `serializeJsonLd(data: JsonLdInput | readonly JsonLdInput[]): string` (escapes `<` as `\u003c`, plus `\u2028`/`\u2029`)
  - `buildOrganizationJsonLd(options?: OrganizationJsonLdOptions): JsonLdObject`
  - `buildWebSiteJsonLd(options?: WebSiteJsonLdOptions): JsonLdObject`
  - `buildStoreJsonLd(store: StoreJsonLdInput): JsonLdObject`
  - `buildProductJsonLd(input: BuildProductJsonLdInput): JsonLdObject` (`Product` or `ProductGroup` with `hasVariant` and NGN `Offer`)
  - `buildBreadcrumbJsonLd(items: readonly BreadcrumbItem[]): JsonLdObject`

#### 3. `src/components/seo/JsonLd.tsx`
- Types & Component:
  - `JsonLdProps`
  - `JsonLd({ data, id }: JsonLdProps): JSX.Element` (Server Component emitting sanitized `<script type="application/ld+json">`)

#### 4. `src/lib/seo/sitemap.ts`
- Constants & Types:
  - `SITEMAP_MAX_URLS = 50_000`
  - `CoreSitemapRoute`
  - `CORE_PLATFORM_ROUTES: readonly CoreSitemapRoute[]` (`/`, `/explore`, `/pricing`, `/terms`, `/privacy`)
- Functions:
  - `buildCoreSitemapEntries(baseUrl?: string): MetadataRoute.Sitemap`
  - `enforceSitemapUrlCap<T>(entries: readonly T[], maxUrls?: number): T[]`
  - `computeRemainingSitemapBudget(usedCount: number, maxUrls?: number): number`
  - `computeSitemapChunkCount(totalUrls: number, maxUrls?: number): number`

#### 5. `src/app/robots.ts`
- `default function robots(): MetadataRoute.Robots`
  - Allows `/` for `*` and all `AI_SEARCH_USER_AGENTS`.
  - Disallows all `ROBOTS_DISALLOW_PATHS` across all bots.
  - Emits `sitemap: "${SITE_URL}/sitemap.xml"` and `host: SITE_URL`.

#### 6. `src/app/sitemap.ts`
- `export const revalidate = 3600`
- `default async function sitemap(): Promise<MetadataRoute.Sitemap>`
  - Emits core platform routes, active non-suspended storefronts with >= 1 published product, and published active products from active stores.
  - Strictly enforces Google's 50,000-URL cap and falls back gracefully to core routes if DB is unreachable at build time.

#### 7. `src/lib/seo/llms.ts`
- Constants:
  - `LLMS_CONTENT_TYPE = "text/plain; charset=utf-8"`
  - `LLMS_CACHE_CONTROL = "public, s-maxage=3600, stale-while-revalidate=86400"`
  - `LLMS_STORE_MAX_PRODUCTS = 50`
  - `LLMS_PLATFORM_MAX_CATEGORIES = 20`
  - `LLMS_PLATFORM_MAX_STORES = 30`
- Types:
  - `LlmsCategorySummary`, `LlmsStoreSummary`, `PlatformLlmsInput`
  - `LlmsStoreDetail`, `LlmsStoreProduct`, `StoreLlmsInput`
- Functions:
  - `formatNgnPrice(amount: number): string`
  - `resolveEffectiveProductPrice(price: number, discountPrice?: number | null): number`
  - `buildPlatformLlmsTxt(input: PlatformLlmsInput): string`
  - `buildStoreLlmsTxt(input: StoreLlmsInput): string`

#### 8. `src/app/llms.txt/route.ts`
- `export const revalidate = 3600`
- `export async function GET(): Promise<Response>`
  - Serves Riff Commerce summary, core links, active categories (`ExploreCategory` with `Niche` fallback), and curated active storefronts with product counts as `text/plain; charset=utf-8`.

#### 9. `src/app/(storefront)/[store]/llms.txt/route.ts`
- `export const revalidate = 3600`
- `export async function GET(_request: Request, context: StoreLlmsRouteContext): Promise<Response>`
  - Serves store bio, location, checkout methods (Paystack online checkout / WhatsApp direct ordering), and up to 50 published in-stock products with NGN prices and direct URLs.
  - Returns `404` for inactive, suspended, maintenance-mode, or empty stores.

#### 10. `tests/seo-core.test.ts`
- 12 unit tests across 4 suites verifying canonical URL normalization, XSS-safe JSON-LD serialization, `Organization`/`WebSite`/`OnlineStore`/`Product`/`ProductGroup`/`BreadcrumbList` schemas, `robots()` crawl & AI bot rules, sitemap 50k cap helpers, and `llms.txt` Markdown formatters.

---

### Verification Results
- `node --experimental-strip-types --import ./scripts/test-loader.mjs --test tests/seo-core.test.ts`: **PASS** (`12/12` passed, `0` failed)
- `npx tsc --noEmit`: **PASS** (exit code `0`, zero errors)
- `npm run lint`: **PASS** (exit code `0`, `0` errors, `0` warnings in all Phase 1 files; 43 pre-existing warnings in untouched files)

---

## Phase 2: Server-Rendered Metadata, Viewport, OG Image, Canonicals, `noindex` Guards & Initial-HTML JSON-LD — Completed

### Completed Phase 2 Routes & Modules

- [x] `src/lib/seo/metadata.ts` — Pure metadata helpers (`ROOT_TITLE_DEFAULT`, `ROOT_TITLE_TEMPLATE`, 143-char `ROOT_META_DESCRIPTION`, `buildFallbackOgImage`, `stripHtmlAndNormalizeWhitespace`, `fitMetaDescription`, `buildStoreMetaTitle`, `buildStoreMetaDescription`, `buildStoreRobots`, `buildProductMetaTitle`, `buildProductMetaDescription`, `extractStoreSocialUrls`)
- [x] `src/lib/cache/queries.ts` & `src/lib/data-fetchers.ts` — Added `about`, `location`, and `coverImage` to `PublicStoreShell` and wrapped store/product/explore/draft loaders in React `cache()` so `generateMetadata()` and `page.tsx` execute one DB/cache lookup per request
- [x] `src/app/layout.tsx` — Set `metadataBase`, `title` (`default` + `%s | Riff` template), 143-char `description`, `openGraph`, `twitter` (`summary_large_image`), `GOOGLE_SITE_VERIFICATION` / `BING_SITE_VERIFICATION` env hooks, `icons` (`icon.svg`, `favicon-16x16.png`, `favicon-32x32.png`, `favicon-48x48.png`, `favicon.ico`, `icon-192.png`, `apple-touch-icon.png`), and dedicated `viewport` (`themeColor: "#BC5633"`, `width: "device-width"`, `initialScale: 1`)
- [x] `src/app/opengraph-image.tsx` & `src/app/twitter-image.tsx` — Logo-only `1200x630` PNG social cards via `src/lib/seo/og-card.tsx` featuring the centered white Riff vector logo on `#BC5633`, sized inside the `630x630` WhatsApp square-crop safe zone (zero text/screenshots, offline-safe)
- [x] `src/app/manifest.ts` — PWA manifest (`/manifest.webmanifest`) with `#BC5633` theme color, `#f2f4f5` background color, and `icon-192.png`, `icon-512.png`, `icon-maskable-192.png`, `icon-maskable-512.png`, and `icon.svg` icons
- [x] `src/app/(public)/page.tsx` — Root canonical `/` plus `Organization` and `WebSite` (`SearchAction`) JSON-LD rendered in initial server HTML
- [x] `src/app/(storefront)/[store]/layout.tsx` — Storefront metadata fallback without canonical leakage to child/utility routes
- [x] `src/app/(storefront)/[store]/page.tsx` — `{storeName} — Shop Online | Riff`, 140–160 char bio/location description, canonical `storeCanonicalUrl`, store banner/logo OG image (1200x630 fallback), `robots: { index: false, follow: true }` guard for 0-product/inactive stores, and `OnlineStore` + `BreadcrumbList` JSON-LD
- [x] `src/app/(storefront)/[store]/p/[productSlug]/page.tsx` — `{productName} — ₦{price} | {storeName}`, clean HTML-stripped description, canonical `productCanonicalUrl`, ordered primary product OG image (1200x630 fallback), and `Product`/`ProductGroup` + `Offer` + `BreadcrumbList` JSON-LD matching checkout price and stock
- [x] `src/app/(storefront)/[store]/categories/[slug]/page.tsx`, `src/app/(storefront)/[store]/pages/[slug]/page.tsx`, & `src/app/(storefront)/[store]/[...path]/page.tsx` — Store category/custom/standard page metadata, canonicals, OG image fallback, `noindex` guards, and `BreadcrumbList` JSON-LD
- [x] `src/app/(public)/explore/page.tsx`, `src/app/(public)/explore/stores/page.tsx`, & `src/app/(public)/explore/[nicheSlug]/page.tsx` — Clean canonicals stripping search/filter query params, 140–160 char descriptions, OG fallback images, and `BreadcrumbList` JSON-LD
- [x] `src/app/(seller)/layout.tsx`, `src/app/(seller)/dashboard/layout.tsx`, `src/app/(seller)/onboarding/layout.tsx`, `src/app/(admin)/admin/layout.tsx`, & `src/app/(auth)/layout.tsx` — Strict `robots: NOINDEX_ROBOTS` (`{ index: false, follow: false }`) on `/dashboard/**`, `/onboarding/**`, `/admin/**`, and `/auth/**` (`/signin`, `/signup`, `/password-recovery/**`)
- [x] `src/app/(storefront)/[store]/checkout/page.tsx`, `checkout/status/page.tsx`, `order/[orderRef]/page.tsx`, `invoice/[invoiceId]/page.tsx`, & `pay/[orderId]/page.tsx` — Strict `robots: NOINDEX_ROBOTS` on transactional routes
- [x] `src/app/(public)/clone/[storeSlug]/page.tsx` & `src/app/(public)/wholesale/[storeSlug]/page.tsx` — Strict `robots: NOINDEX_ROBOTS` with rich OpenGraph/Twitter preview metadata preserved for WhatsApp invite link sharing
- [x] `tests/seo-core.test.ts` — Added Phase 2 unit tests covering description length bounds, clone price differentiation, 0-product/inactive `robots` guards, HTML stripping, 1200x630 OG fallback, and social URL extraction

### Phase 2 Verification Results
- `node --experimental-strip-types --import ./scripts/test-loader.mjs --test tests/seo-core.test.ts`: **PASS** (`15/15` passed across `5` suites, `0` failed)
- `npx tsc --noEmit`: **PASS** (exit code `0`, zero errors)
- `npm run lint`: **PASS** (exit code `0`, `0` errors, `0` warnings in all Phase 2 files; 43 pre-existing warnings in untouched files)
- `npm run build`: **PASS** (exit code `0`; static `/`, `/opengraph-image`, `/manifest.webmanifest`, `/robots.txt`, `/sitemap.xml`, `/llms.txt` and dynamic `/explore`, `/[store]`, `/[store]/p/[productSlug]`, `/wholesale/[storeSlug]`, `/admin/**`, `/dashboard/**` compiled cleanly)
- Live SSR HTML check (`next start`): Verified `<title>`, `<meta name="description">`, `<link rel="canonical">`, `og:title`/`og:image`, `robots`, and `<script type="application/ld+json">` directly in initial SSR HTML across `/`, `/explore`, `/explore?q=shoes&sort=price`, `/explore/stores`, `https://{store}/`, `https://{store}/p/{product}`, `https://{store}/checkout`, `/signin`, and `/wholesale/{store}`.

### Post-Deploy Verification Checklist
1. Confirm `NEXT_PUBLIC_APP_URL` and `NEXT_PUBLIC_SITE_DOMAIN` match production (`https://riff.shop` / `riff.shop`) and set `GOOGLE_SITE_VERIFICATION` / `BING_SITE_VERIFICATION` if using meta-tag verification.
2. Fetch `https://riff.shop/opengraph-image` and `https://riff.shop/manifest.webmanifest` and test a live storefront/product/wholesale link in WhatsApp & Meta Sharing Debugger to verify `1200x630` and product/store image previews.
3. Run Google Rich Results Test on `https://riff.shop/`, an active storefront `https://{slug}.riff.shop/`, and a product URL `https://{slug}.riff.shop/p/{product}` to confirm zero `Organization`, `WebSite`, `OnlineStore`, `Product`/`ProductGroup`, or `BreadcrumbList` errors.
4. Confirm in Google Search Console URL Inspection that `/explore?q=test` canonicalizes to `/explore` and `/dashboard`, `/admin`, `/signin`, `/checkout`, and `/wholesale/{slug}` report `noindex`.
