# Adding a New Storefront Template

SellExplore separates shared e-commerce infrastructure (`src/storefront-core/`), pure metadata/schema manifests (`src/templates/manifests.ts`), lazy public bundles (`src/templates/storefront-registry.ts`), and lazy builder bundles (`src/templates/canvas-registry.ts`).

Follow this checklist when adding a new template under `src/templates/<slug>/`:

## 1. Directory Structure

```
src/templates/<slug>/
├── manifest.ts           # Pure data & section schemas (NO React imports)
├── storefront/
│   ├── index.ts          # Exports <slug>StorefrontBundle: TemplateStorefrontBundle
│   ├── layout/           # StorefrontLayout + navigation shell
│   ├── pages/            # home, about, categories-index, category-detail, product-detail
│   └── sections/         # Pure AST-driven storefront sections
└── canvas/
    ├── index.ts          # Exports <slug>CanvasBundle: TemplateCanvasBundle
    ├── layout/           # CanvasLayout wrapping the builder canvas
    ├── pages/            # Builder pages (Zustand + EditableText / EditableButton)
    └── sections/         # Builder canvas section editors
```

## 2. Create `manifest.ts` (No React Imports)

Implement `TemplateManifest` from `@/src/templates/template.types`. Keep `manifest.ts` strictly free of React component imports so server actions, gallery listings, and builder panels can load schemas without bundling canvas or storefront UI trees.

Include:
- `id`: unique URL-safe slug matching `Template.slug` in Prisma (e.g., `"minimalist"`).
- `name`, `description`, `version`, optional `previewImage`, `accessTier`.
- `googleFonts`: optional array of Google Fonts CSS2 family specs (e.g. `["Cormorant Garamond:wght@500;600", "Inter:wght@400;500"]`) — automatically injected in the public storefront layout via `buildGoogleFontsHref()`.
- `brandDefaults`: default colors, fonts, border radius, and navbar height.
- `defaultSections` & `defaultLayout`: default home section IDs and AST fallback.
- `homeSections`: section descriptors shown when restoring removed home sections in `SectionsLayersPanel`.
- `sectionSchemas`: `Record<string, SectionSchema>` driving `InspectorPanel`, `ElementsPanel`, `TextPanel`, `MediaPanel`, `CanvasSectionWrapper`, and `FloatingQuickBar`. Use `subSections` on composite sections (such as bento grids) so the inspector dynamically renders tab switchers instead of hardcoding card IDs.
- `getPageSectionIds` & `getMediaSectionIds`: pure helpers mapping `(pageId, pageSections)` to ordered section IDs.

## 3. Reuse `src/storefront-core/`

Do not import from `src/templates/default-template/` inside new templates or shared app code. Import shared commerce, geometry, checkout, and catalog primitives from `@/src/storefront-core/`:
- `@/src/storefront-core/catalog` & `@/src/storefront-core/product`
- `@/src/storefront-core/layout-utils` & `@/src/storefront-core/design-constants`
- `@/src/storefront-core/decoupled-node`, `@/src/storefront-core/storefront-icon`, `@/src/storefront-core/overlay-presets`
- `@/src/storefront-core/use-scaled-text-style`
- `@/src/storefront-core/quick-view-context` & `@/src/storefront-core/cart-drawer-context`

## 4. Export Typed Bundles

Every template must support all 5 `StandardPageKey` routes (`home`, `about`, `categories-index`, `category-detail`, `product-detail`):
- `storefront/index.ts` exports a `TemplateStorefrontBundle` object (`id`, `layout`, `pages`, `sections`).
- `canvas/index.ts` exports a `TemplateCanvasBundle` object (`id`, `layout`, `pages`, `sections`).

## 5. Register in All 3 Registries

1. `src/templates/manifests.ts` -> add `<slug>` to `TEMPLATE_MANIFESTS`.
2. `src/templates/storefront-registry.ts` -> add lazy dynamic `import("./<slug>/storefront")` to `STOREFRONT_LOADERS`.
3. `src/templates/canvas-registry.ts` -> add lazy dynamic `import("./<slug>/canvas")` to `CANVAS_LOADERS`.

## 6. Activate in Database

Create or update a `Template` row in PostgreSQL (or `prisma/seed.js`) with `slug: "<slug>"` and `isActive: true`. Templates are only shown in the seller gallery (`getActiveTemplatesAction`) and permitted in draft/publish actions (`canStoreUseTemplate`) when they are both registered in code (`isRegisteredTemplate`) and active in the database.
