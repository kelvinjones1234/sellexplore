# OS 2.0 Template System — Loose-Ends Audit & Execution Tracker

## Progress

- [x] **Chunk 1 — Targeted Audit & Loose-Ends Map**
  - [x] `docs/template-system-loose-ends.md`
- [x] **Chunk 2 — Engine, Brand Tokens & CLI Scaffolder**
  - [x] `src/templates/brand-tokens.ts` & `src/templates/os2-normalizer.ts` (new shared contracts)
  - [x] `src/storefront-core/os2/theme-renderer.tsx`
  - [x] `src/app/(storefront)/[store]/layout.tsx`
  - [x] `src/templates/atelier-dawn/{manifest.ts,index.ts,sections/*.tsx}`
  - [x] `src/templates/default-template/{manifest.ts,index.ts,sections/*.tsx}`
  - [x] `scripts/new-template.mjs`
- [x] **Chunk 3 — Backend, Legacy v1 Bridge & Pro Gating**
  - [x] `src/actions/theme-library.actions.ts` & `src/app/(seller)/dashboard/themes/[themeId]/page.tsx`
  - [x] `src/lib/os2-legacy-adapter.ts` & `scripts/backfill-store-themes.ts`
  - [x] `src/lib/storefront-os2-helper.ts` & `src/lib/seller/load-os2-editor-props.ts`
  - [x] `src/lib/cache/queries.ts` & `src/lib/data-fetchers.ts`
  - [x] `src/app/api/admin/templates/{route.ts,[id]/route.ts}` & `src/lib/admin/{templates.ts,templates-shared.ts}`
- [x] **Chunk 4 — Builder Parity, Storefront Routes & Admin Catalog UI**
  - [x] `src/app/(storefront)/[store]/{page,[...path]/page,categories/[slug]/page,p/[productSlug]/page,pages/[slug]/page}.tsx`
  - [x] `src/builder/os2/os2-theme-editor.tsx`
  - [x] `src/app/(seller)/dashboard/store-settings/store-appearance/templates/components/template-gallery.tsx`
  - [x] `src/app/(admin)/admin/components/{templates-manager-client,template-modal,template-category-modal}.tsx`
- [x] **Chunk 5 — Verification, Typecheck, Tests & Regression Sweep**
  - [x] `npx tsc --noEmit`, CLI scaffold smoke test, 360px parity & gating checks

## Frozen Template System Map

- **Unified Renderer**: `src/storefront-core/os2/theme-renderer.tsx`, `src/storefront-core/os2/section-frame.tsx`, `src/storefront-core/os2/editor-context.tsx`
- **Registry & Manifests**: `src/templates/manifests.ts`, `src/templates/os2-registry.ts`, `src/templates/registry.ts`, `src/templates/os2.types.ts`, `src/templates/template.types.ts`, `src/templates/constants.ts`
- **Default & OS 2.0 Templates**: `src/templates/default-template/{manifest.ts,index.ts,sections/*}`, `src/templates/atelier-dawn/{manifest.ts,index.ts,sections/*}`
- **Brand-Token & Defaults Helpers**: `src/templates/brand-tokens.ts`, `src/templates/os2-normalizer.ts`, `src/lib/checkout/theme-tokens.ts`, `src/lib/checkout/resolve-store-checkout-theme.ts`, `src/lib/os2-theme-defaults.ts`, `src/storefront-core/design-constants.ts`
- **Legacy v1 Adapter & Bridges**: `src/lib/os2-legacy-adapter.ts`, `src/lib/storefront-os2-helper.ts`, `src/builder/os2/os2-store-bridge.ts`, `src/lib/seller/load-os2-editor-props.ts`, `scripts/backfill-store-themes.ts`
- **CLI Scaffolder**: `scripts/new-template.mjs` (`package.json` → `npm run new:template`)
- **Vendor Theme/Builder Actions & Routes**: `src/actions/theme-library.actions.ts`, `src/actions/templates.actions.ts`, `src/lib/template-access.ts`, `src/lib/validate-payload.ts`, `src/builder/os2/os2-theme-editor.tsx`, `src/app/(seller)/dashboard/themes/[themeId]/page.tsx`, `src/app/(seller)/dashboard/template/[templateId]/page.tsx`, `src/app/(seller)/dashboard/store-settings/store-appearance/templates/{page.tsx,components/template-gallery.tsx}`
- **Storefront Live Routes**: `src/app/(storefront)/[store]/{layout.tsx,page.tsx,[...path]/page.tsx,categories/[slug]/page.tsx,p/[productSlug]/page.tsx,pages/[slug]/page.tsx}`, `src/lib/cache/queries.ts`, `src/lib/data-fetchers.ts`
- **Admin Catalog Manager**: `src/app/(admin)/admin/templates/page.tsx`, `src/app/(admin)/admin/components/{templates-manager-client.tsx,template-modal.tsx,template-category-modal.tsx}`, `src/lib/admin/{templates.ts,templates-shared.ts}`, `src/app/api/admin/templates/{route.ts,[id]/route.ts,categories/route.ts,categories/[id]/route.ts}`
- **Schema Models**: `prisma/schema.prisma` (`StoreTheme`, `StoreThemePage`, `StoreThemeVersion`, `Template`, `TemplateCategory`, `StoreConfiguration`)

## Confirmed Loose Ends

### Engine, Tokens & CLI (Chunk 2 — Complete)

- [x] `theme-renderer.tsx`: Merges manifest `schema.settings` + preset defaults via `normalizeOS2SectionInstance`; guards corrupted `settingsData`/`navigation`/`storeData` and sanitizes all URL/image/button links (`sanitizeStorefrontUrl`).
- [x] `theme-renderer.tsx`: `SectionErrorBoundary` auto-resets on prop changes, skips silently in live storefronts, and renders solid-surface builder fallback; unknown section types log + skip live and render removable solid placeholder in design mode.
- [x] `brand-tokens.ts` + `[store]/layout.tsx` + `theme-renderer.tsx`: Single-source `buildStorefrontThemeTokens()` emits full solid `--brand-surface`/`--brand-surface-subtle`/`--brand-surface-hover`/`--brand-border`/`--brand-border-strong`/`--brand-text-secondary`/`--brand-text-muted`/`--brand-on-primary`/`--brand-logo` + legacy aliases.
- [x] `os2.types.ts` + `default-template` + `atelier-dawn`: Compile-time manifest↔bundle exhaustiveness via `satisfies Record<string, OS2SectionSchema>` + `createOS2ThemeBundle<SectionType>()`; all template surfaces/buttons/badges inherit brand tokens with WCAG AA contrast.
- [x] `scripts/new-template.mjs`: Digit-prefix `toPascalCase` guard, reserved slug checks, unified `StorefrontCheckoutProvider` wiring (replaced deleted cart contexts), solid-surface brand tokens, `@sm:`/`@md:` container queries, and atomic rollback on registry write failure.

### Shared Contracts for Chunk 4

- **Brand tokens**: Import `buildStorefrontThemeTokens` / `sanitizeStorefrontUrl` / `createOS2ThemeBundle` from `@/src/templates/registry` (wire `buildStorefrontThemeTokens` into `os2-theme-editor.tsx` `#builder-canvas`).
- **Theme actions**: `saveStoreThemeDraftAction`, `createCustomThemePageAction`, `updateCustomThemePageAction`, `deleteCustomThemePageAction`, `rollbackThemeVersionAction`, `resetStoreThemeToDefaultsAction`, and `resetStoreThemePageToDefaultsAction` all return `{ success: false, code?, requiresUpgrade?, upgradeUrl?, message }` when a `PUBLISHED` Pro theme is mutated without active GROW/PRO entitlement; `listStoreThemesAction` adds `data.publishedThemeRequiresUpgrade: boolean`.
- **Storefront fallback**: `PublicStoreDesign` adds `fallbackReason?: "PRO_PLAN_EXPIRED" | "TEMPLATE_UNREGISTERED" | null` and falls back to `default-template` (carrying over brand tokens, nav, and custom pages) without DB mutation; live routes should load `loadOS2ThemeBundle(manifest.id)`.
- **Admin Catalog API**: `POST /api/admin/templates` supports 1-click publish with `{ slug }` alone (auto-fills manifest name/thumbnail/isPro/isActive/isNew); `GET /api/admin/templates?status=orphaned` filters orphaned DB rows and `summary.orphanedCount` counts them.

### Backend, Legacy v1 & Gating (Chunk 3 — Complete)

- [x] `theme-library.actions.ts`: `saveStoreThemeDraftAction`, `create/update/deleteCustomThemePageAction`, `rollback*`, and `reset*` enforce `canStorePublishTemplate` on `PUBLISHED` themes and `canStoreInstallOrEditTemplate` on drafts/duplicates; dead `!isV2` write branches removed; builder & live paths revalidated immediately.
- [x] `cache/queries.ts` & `data-fetchers.ts`: `getCachedStoreDesign` (tagged with `platformTemplates()`) + `resolveStorefrontDesign` (wall-clock expiry check) cleanly fall back to `default-template` via `applyDefaultTemplateFallback()` when a Pro plan expires or slug is unregistered, preserving brand tokens & custom pages.
- [x] `os2-legacy-adapter.ts`, `storefront-os2-helper.ts`, `load-os2-editor-props.ts`, `backfill-store-themes.ts`: `isValidOS2Container` preserves explicit empty `{ sections: {}, order: [] }`; added `adaptLegacyV1HeaderGroupToOS2`; schema-aware footer carry-over (`tagline` vs `description`); `extractOS2ThemeProps` respects `draftGlobalTemplate`/`draftNavigation`/`draftLayout`.
- [x] `api/admin/templates/{route.ts,[id]/route.ts}` & `lib/admin/templates*.ts`: Super-admin RBAC first on every route; blocks activating orphaned DB records, blocks unpublishing/Pro-gating/deleting `default-template`, supports 1-click `{ slug }` publish and `status=orphaned` / `summary.orphanedCount`.

### Builder, Storefront & Admin UI (Chunk 4 — Complete)

1. [x] Storefront routes (`page.tsx`, `[...path]`, `categories/[slug]`, `p/[productSlug]`, `pages/[slug]`): Updated to `loadOS2ThemeBundle(manifest.id)` and `templateId={manifest.id}` so unregistered slugs cleanly render the `default-template` fallback instead of 404ing.
2. [x] `src/app/(storefront)/[store]/[...path]/page.tsx`: Unconditionally fetches store products/categories and builds `catalog` on `/about` for 1:1 parity with the builder.
3. [x] `atelier-dawn/sections/*`: Converted viewport breakpoints (`sm:`/`md:`/`lg:`) to container queries (`@sm:`/`@md:`/`@lg:`), plus `360px` overflow/wrapping and empty-catalog grace across `atelier-dawn` and `default-template`.
4. [x] `theme-renderer.tsx` & `os2-theme-editor.tsx`: Wired `buildStorefrontThemeTokens` + `buildCheckoutThemeTokens`, unconditional `template-light`, `overflow-x-clip`, and mobile viewport toggle inside the overflow menu.
5. [x] `os2-theme-editor.tsx` & `template-gallery.tsx`: Added expired-Pro banners, autosave/mutation locks, `beforeunload` + Exit confirmation modal, theme-switch confirmation modals, `Active`/`Free`/`Pro` badges, and clean Pro upgrade prompts.
6. [x] `templates-manager-client.tsx`: Added 1-click publish (`POST /api/admin/templates` `{ slug }`) with `Code Registered — Ready to Publish` badges, `Orphaned in DB` warning banner & filter, `Published`/`Draft` sync badges, inline `Free`/`Pro` toggle, and protected `default-template` guards.
7. [x] `template-modal.tsx`, `template-category-modal.tsx`, `templates-manager-client.tsx`, `template-gallery.tsx`: Replaced `backdrop-blur` and alpha modal/card washes with solid scrims and surfaces.

### Verification & Regression Sweep (Chunk 5 — Complete)

- [x] `npx tsc --noEmit` and targeted `npx eslint` across all modified template-system files pass with zero errors/warnings.
- [x] CLI scaffolder smoke test (`scripts/new-template.mjs`): verified reserved/invalid slug & tier guards, scaffolded digit-prefixed Pro template `24k-smoke-test`, verified manifest registration, `eslint`, and `tsc --noEmit`, then restored registries and removed temp files cleanly.
- [x] Runtime verification suite (11 suites): verified registered OS 2.0 manifests, WCAG AA solid-hex `buildStorefrontThemeTokens` (light & dark canvases), `sanitizeStorefrontUrl` + `normalizeOS2*` security/defaults, legacy v1 adapters (`default-template` & `atelier-dawn`), `extractOS2ThemeProps` draft precedence, `hasActiveProTemplatePlan` + `applyDefaultTemplateFallback`, admin `templates-shared` validators, and `validate-payload`.
- [x] Fixed 4 sweep regressions: delegated `validate-payload.ts` `sanitizeUrl` to `sanitizeStorefrontUrl` (blocking `//` & `/\` URLs) + added `hasOwnProperty` prototype guards in `validateOS2Container`; converted stray `sm:text-sm` to `@sm:text-sm` in `default-template/sections/featured-section.tsx`; passed `storeSlug` to `useStorefrontHref` in `atelier-dawn` `AnnouncementBarSection`; added index suffix to `atelier-dawn` footer nav keys.

## Next Step

All chunks (1–5) are complete and verified. Ready for final manual QA / commit.

## Post-Cutover Dev Cleanup

- [x] Removed legacy v1 adapter, Classic UI branches, and dev v1 records (`os2-legacy-adapter.ts`, `scripts/backfill-store-themes.ts`, dead `/dashboard/template/[templateId]` route, `StoreConfiguration`/`StorePage`/`DesignVersion` tables via `20261215234700_remove_v1_templates`, and all `engineVersion: 1` / `"Classic"` UI fallbacks).
