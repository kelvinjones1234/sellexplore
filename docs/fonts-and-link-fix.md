# Storefront Fonts & Link-Toggle Fix

## Chunks
- [x] **Chunk 1**: Fix Links & Interaction position-reset bug; audit font pipeline; create unified `src/templates/font-registry.ts`.
- [x] **Chunk 2**: Wire `font-registry.ts` into manifests, normalizer, brand tokens, builder pickers, quick bar, preview, and live storefront loaders.

## Link-Toggle Position Reset — Root Cause & Fix
1. **Stale `section.canvas` in Interactive Mode**: Canvas edits (`positions`, `sizes`, `baseSlots`, `fontSize`, `fontFamily`, etc.) mutate top-level flat slices in `useBuilderStore` without rewriting `os2HeaderGroup`/`os2PagesByKey`/`os2FooterGroup` (which are packed only on save/page-switch). Toggling Links ON (`linksDisabled = false`) unmounted `EditableText`/`EditableButton`/`EditableIcon` (reading live flat slices) and mounted `LiveCanvas*` (reading stale `section.canvas`), snapping elements back until Links were toggled OFF.
2. **Breakpoint & style drift in `LiveCanvas*`**: `LiveCanvasText`/`LiveCanvasButton`/`StorefrontIcon` read `window.matchMedia` instead of builder `device`, hardcoded `"desktop"` in `resolveTextStyles`/`resolveSpatialStyles`/`resolveElementStyles`, bled desktop `sizes` into mobile autofit, and omitted `var(--font-heading)`/`var(--font-body)` defaults.
3. **Fix**: `OS2ThemeEditor` now packs live flat slices into `renderedContainers` whenever `!linksDisabled` (re-packing on Undo/Redo or panel edits without mutating undo/autosave state) and passes `activeBreakpoint: device` via `OS2EditorContextValue`. `LiveCanvasText`/`LiveCanvasButton`/`StorefrontIcon` and `layout-utils.ts`/`use-scaled-text-style.ts` now resolve `bp` consistently for Edit, Interactive, Preview, and Live modes.

## Current Font Pipeline Audit

### Definition, Resolution & Normalization
- `src/templates/manifests.ts`: Hardcoded 7-font `GOOGLE_FONT_SPECS`, 8-item `OS2_FONT_OPTIONS`, `resolveGoogleFontSpec`, `buildGoogleFontsHref`, `deriveGoogleFontsFromBrand`, `collectOS2GoogleFonts`.
- `src/templates/registry.ts`: Barrel re-exporting manifest font helpers.
- `src/templates/font-registry.ts`: New single source of truth (29 curated fonts + pure resolvers/collectors; wired in Chunk 2).
- `src/templates/{default-template,atelier-dawn,gents,msales1}/manifest.ts`: Per-template hardcoded `googleFonts` arrays and inline `headingFont`/`bodyFont` select options.
- `src/templates/brand-tokens.ts`: Sanitizes `headingFont`/`bodyFont` strings into `--font-heading`/`--font-body` without registry normalization.
- `src/templates/os2-normalizer.ts`: Passes `font_picker` and `canvas.fontFamily` through raw without canonical resolution.
- `src/lib/validate-payload.ts`: Strips `[;{}<>]` on `font_picker` strings.

### Builder Font Pickers
- `src/builder/utils/brand-settings.tsx`: Hardcoded 8-entry `FONT_OPTIONS` (missing `Open Sans`).
- `src/builder/os2/os2-theme-settings-panel.tsx`: Renders manifest `select` options only (no `font_picker` case).
- `src/builder/os2/os2-schema-inspector.tsx`: Hardcoded 8-entry `FONT_PICKER_OPTIONS` (missing `Open Sans`).
- `src/builder/panels/text-panel.tsx`: Hardcoded 9-entry `FONT_FAMILY_OPTIONS` (missing `Open Sans`).
- `src/builder/panels/inspector-panel.tsx`: Hardcoded 9-entry `FONT_FAMILY_OPTIONS` for canvas nodes & OS 2.0 block `style.fontFamily`.
- `src/builder/floating-quick-bar.tsx`, `src/builder/quick-bar/{element,os2-block}-quick-bar.tsx`: No font-family picker in contextual toolbar.

### Google Fonts `<link>` Injection (Builder, Preview, Live)
- `src/app/layout.tsx`: Loads `Inter`, `DM_Sans`, `Plus_Jakarta_Sans` via `next/font/google` + hardcoded `<link>` for `Playfair Display` & `Inter`.
- `src/builder/os2/os2-theme-editor.tsx`: Appends raw CSS strings (`extraFlatFonts`) straight into `buildGoogleFontsHref(...)` without spec lookup.
- `src/app/(storefront)/[store]/layout.tsx`: SSR `<link>` via `deriveGoogleFontsFromBrand(globalTemplate, manifest.googleFonts)` only.
- `src/storefront-core/os2/theme-renderer.tsx`: Client `<link>` via `collectOS2GoogleFonts(...)` across `[store]/{page,categories/[slug]/page,p/[productSlug]/page,pages/[slug]/page,[...path]/page}.tsx` and builder.

## Builder-vs-Live Mismatch Gaps (Resolved in Chunk 2)
1. **Broken builder font URL**: Replaced raw CSS `extraFlatFonts` concatenation with batched `STOREFRONT_FONTS` Google Fonts v2 href in `os2-theme-editor.tsx`.
2. **Unified searchable pickers**: Replaced all hardcoded `<select>` lists (`brand-settings.tsx`, `os2-theme-settings-panel.tsx`, `os2-schema-inspector.tsx`, `text-panel.tsx`, `inspector-panel.tsx`) and added compact pickers to `element-quick-bar.tsx` and `os2-block-quick-bar.tsx` via `font-picker-popover.tsx`.
3. **Full 29-font resolution & validation**: Wired `font-registry.ts` into `manifests.ts`, `brand-tokens.ts`, `os2-normalizer.ts`, `validate-payload.ts`, `layout-utils.ts`, `canvas-primitives.tsx`, `editable-text.tsx`, `editable-button.tsx`, and `use-text-box-autofit.ts`.
4. **SSR + CSS cascade parity**: `[store]/layout.tsx` and `theme-renderer.tsx` collect global + all section/block/`canvas.fontFamily` fonts via `collectStorefrontFontValues` + `buildGoogleFontsHref`, set inline `fontFamily: resolved.bodyFont`, and `.template-light h1..h6` in `globals.css` binds to `var(--font-heading)`.

## 4-Point Browser Verification Checklist
1. **Link-toggle freeze**: Move and resize a heading/button in Edit Mode, toggle Links & Interaction ON and OFF repeatedly (desktop & mobile preview) — confirm elements stay frozen in their exact modified positions and sizes.
2. **Global + per-element font parity**: Pick a newly added font (e.g., `Fraunces`) for global Heading Font and a different font (e.g., `Syne`) on a single text element — verify both render identically in Builder, Preview, and Live Storefront.
3. **Picker live preview & search**: Open the font picker in Brand Settings, Inspector, Text Panel, and Floating Quick Bar — confirm every option previews in its own typeface and filters instantly by search/category.
4. **Network tab check**: Open DevTools Network tab on the live storefront and confirm the `fonts.googleapis.com/css2?...` stylesheet request returns HTTP 200 and includes every active global and per-element font.
