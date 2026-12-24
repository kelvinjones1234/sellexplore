# Builder Link-Lock & `msales1` Inline Editing Plan

## Progress
- [x] **Chunk 1 — Audit & Spec** (`docs/builder-link-edit-msales1.md`)
- [x] **Chunk 2 — Global Builder Link-Lock & Edit/Interactive Toggle**
  - [x] `src/builder/store/use-builder-store.ts` (transient `linksDisabled`, `setLinksDisabled`, `toggleLinksDisabled`, URL sanitization across nav/button/section/block updates)
  - [x] `src/storefront-core/os2/editor-context.tsx` (`linksDisabled` in `OS2EditorContextValue`, `sanitizeBuilderUrl`, `isLinkSettingKey`)
  - [x] `src/builder/os2/os2-studio-top-bar.tsx` + `src/builder/os2/os2-mobile-actions-modal.tsx` (solid-surface Edit / Interactive link-lock toggle)
  - [x] `src/builder/os2/os2-theme-editor.tsx` (capture-phase Edit/Interactive interception, drag/submit/keydown suppression, safe slug-stripped routing + external toast)
  - [x] `src/storefront-core/os2/canvas-primitives.tsx` + `src/builder/editable-text.tsx` + `src/builder/utils/editable-button.tsx` + `src/storefront-core/os2/section-frame.tsx` + `src/storefront-core/os2/editable-image.tsx` (inline-edit vs interactive pass-through & `OS2InlineSettingText`)
- [x] **Chunk 3 — `msales1` Editable CTAs, Linked Texts & Footer**
  - [x] `src/templates/msales1/manifest.ts`
  - [x] `src/templates/msales1/sections/header-sections.tsx`
  - [x] `src/templates/msales1/sections/merchandising-sections.tsx`
  - [x] `src/templates/msales1/sections/editorial-sections.tsx`
  - [x] `src/templates/msales1/sections/page-core-sections.tsx`
  - [x] `src/templates/msales1/sections/product-card.tsx`
  - [x] `src/templates/msales1/sections/compare-modal.tsx`

## Frozen File Map
- **Builder Store**: `src/builder/store/use-builder-store.ts` (`switchOS2Page`, transient UI slice in `partialize`)
- **TopBar & Mobile Actions**: `src/builder/os2/os2-studio-top-bar.tsx`, `src/builder/os2/os2-mobile-actions-modal.tsx`
- **Canvas Wrapper & Routing**: `src/builder/os2/os2-theme-editor.tsx` (`#builder-canvas`, `handleSelectPage`, `handleNavigateInEditor`)
- **Editor Context & Primitives**: `src/storefront-core/os2/editor-context.tsx`, `src/storefront-core/os2/canvas-primitives.tsx`, `src/builder/editable-text.tsx`, `src/builder/utils/editable-button.tsx`
- **`msales1` Template**: `src/templates/msales1/manifest.ts`, `src/templates/msales1/sections/{header-sections,merchandising-sections,editorial-sections,page-core-sections,product-card,compare-modal}.tsx`

## Global Link-Lock Architecture (Chunk 2)
### Confirmed Gaps
1. **Incomplete capture guard**: `#builder-canvas` (`os2-theme-editor.tsx`) only calls `e.preventDefault()` on `a[href], area[href]` and `submit`. It does **not** stop propagation or intercept `<button>`, so `<Link onClick={onNavigateInEditor}>` immediately switches pages on click and `<button>` handlers rely on scattered `isDesignMode` guards.
2. **Inline editing inside links/buttons**: `EditableButton` uses `<div role="button">` + `<span contentEditable>` (safe), but `MSales1EditableNavLink` nests `contentEditable` inside `<Link>` without `draggable={false}` / `onDragStart` suppression; `<a href>` ancestors can initiate browser link-dragging during text selection.
3. **In-builder routing**: `switchOS2Page(pageKey, manifest)` via `handleSelectPage` / `handleNavigateInEditor` switches pages cleanly, but `handleNavigateInEditor` does not strip `/${storeSlug}` prefixes produced by `useStorefrontHref`.

### Target Design
- **State**: Add `linksDisabled: boolean` (default `true`) and `setLinksDisabled: (val: boolean) => void` to `useBuilderStore` (transient — excluded from zundo `partialize` and autosave fingerprint). Propagate via `OS2EditorContextValue.linksDisabled`.
- **TopBar UI**: Segmented `Edit` (`linksDisabled: true`) / `Interact` (`linksDisabled: false`) pill in `OS2StudioTopBar` (and `OS2MobileActionsModal`). Switching to `Interact` clears active selection & `isEditingText`.
- **Edit Mode (`linksDisabled === true`)**:
  - `#builder-canvas` `onClickCapture` / `onAuxClickCapture` / `onKeyDownCapture` (Enter/Space on links) / `onSubmitCapture` / `onDragStartCapture`:
    - Always bypass `[data-builder-ui="true"]`.
    - Allow selection/editing targets to proceed: `[data-layout-node]`, `[data-canvas-node-id]`, `[contenteditable="true"]`, `[data-os2-editable-image="true"]`, `[data-os2-inline-edit="true"]` (still `e.preventDefault()` if inside `a[href]` so no browser nav occurs, and block `dragstart` on `a[href]`).
    - For all other `a[href], area[href], button, [role="button"]`: call `e.preventDefault()` and `e.stopPropagation()`, then select the enclosing OS 2.0 block/section so clicking a CTA selects/edits it instead of navigating or opening cart/modals.
- **Interactive Mode (`linksDisabled === false`)**:
  - Suppress canvas selection overlays / inline-edit activation (`OS2CanvasText`/`OS2CanvasButton` render live-like clicks or pass through to href/action; sections allow carousels/tabs/dropdowns/modals).
  - `#builder-canvas` `onClickCapture` still calls `e.preventDefault()` on `a[href]`, strips `/${storeSlug}` from internal hrefs, and routes via `handleNavigateInEditor(normalizedHref)` -> `switchOS2Page(...)` so users stay inside the builder route. Hash `#id` scrolls smoothly inside canvas; external `http(s)://`, `mailto:`, `tel:` are prevented with a non-navigating toast/noop.

### Editable Primitives for Chunk 3
- **`OS2InlineSettingText`** (`src/storefront-core/os2/canvas-primitives.tsx`): Use for all OS 2.0 section/block text and linked/button labels (`scope`, `sectionId`, optional `blockId`, `settingKey`, `value`, `fallback`, `as`, `singleLine`, `label`, optional `onCommit` for array items like `navLinks` via `onUpdateNavItem`). Safe inside `<a>`, `<Link>`, and `<button>`: first click selects the target section/block (exposing text + link settings in the inspector), second click or double-click edits inline with Spacebar/drag protection, Enter/blur commits, Escape cancels, and Interactive Mode / live storefront render plain `<Tag>{displayText}</Tag>`.
- **`OS2CanvasButton` / `OS2CanvasText`** (`src/storefront-core/os2/canvas-primitives.tsx`): Automatically switch between `EditableButton`/`EditableText` in Edit Mode (`isDesignMode && linksDisabled !== false`) and live `<Link>`/`<button>`/`LiveCanvasText` in Interactive Mode and on the public storefront.
- **URL Safety**: All link edits via `updateNavItem`, `updateButtonLink`, `updateSectionProp(s)`, and `updateOS2BlockSetting` are sanitized through `sanitizeBuilderUrl` (rejecting `javascript:`, `vbscript:`, `data:`). Use `sanitizeBuilderUrl` directly when rendering raw custom hrefs in templates.

## msales1 Editable Inventory (Chunk 3)
Total confirmed hardcoded strings (no OS 2.0 setting): **47** (plus **18** existing CTA/footer/linked settings needing inline canvas primitives).

### 1. `header-sections.tsx` (3 hardcoded + 2 inline-edit upgrades)
- **Hardcoded -> schema settings**: `"All Products"` (`allProductsLabel`), `"Open Bag"` (`mobileBagLabel`), `"No matching products found."` (`searchEmptyText`).
- **Inline-edit upgrades**: Categories dropdown label (`categoriesLabel`), Buy pill (`buyLabel` -> `OS2CanvasButton`/`OS2CanvasText`), add `draggable={false}` to `MSales1EditableNavLink`.

### 2. `merchandising-sections.tsx` (4 hardcoded + 10 inline-edit upgrades)
- **HeroBannerSection**: Wire slide `eyebrow`, `titleStrong`/`titleLight`, `subtitle`, `primaryLabel` (`"Learn More"`), `secondaryLabel` (`"Buy Now"`), `selectorLabel` to inline editable text/button wrappers (synced to block settings via `onUpdateBlockSetting`).
- **ShowcaseGridSection**: Hardcoded `"Featured"` (`fallbackCategoryLabel`), `"Sold Out"` (`soldOutLabel`); make `primaryActionLabel` (`"Learn More"`), `secondaryActionLabel` (`"Buy Now"`), `compareEyebrow`, `compareTitle`, `compareSubtitle`, `compareCtaLabel` (`"Compare Now"`) inline-editable.
- **PeekCarouselSection**: Hardcoded live-mode `"Learn More"` (`livePrimaryLabel`) & `"Featured"` (`fallbackCategoryLabel`); make slide `labelTop`, `title`, `primaryLabel`, `secondaryLabel` inline-editable.

### 3. `editorial-sections.tsx` (6 hardcoded + 10 inline-edit upgrades)
- **EditorialDuoSection**: Make `card1Eyebrow`, `card1Title`, `card1CtaLabel` (`"Learn More"`), `card2Eyebrow`, `card2Title`, `card2CtaLabel` (`"Learn More"`) inline-editable (`OS2CanvasText` / `OS2CanvasButton`).
- **FieldsShowcaseSection**: Make card `title`, `description`, and linked `ctaLabel` (`"Learn More"`) inline-editable (avoid wrapping `contentEditable` inside `<Link>` when `linksDisabled`).
- **UtilityStripSection**: Make block `title`, `description`, and linked `ctaLabel` (`"Learn More"`) inline-editable.
- **FooterColumnsSection** (6 hardcoded + 2 contact overrides + 3 inline-edit upgrades):
  - Hardcoded -> schema settings + `OS2CanvasText`: `"Categories"` (`categoriesHeading`), `"View All Products"` (`viewAllLabel`), `"Explore"` (`exploreHeading`), `"Support"` (`supportHeading`), `"Shopping Bag"` (`bagLinkLabel`), `"About {storeName}"` (`aboutLinkLabel`, default `"About {{ store.name }}"`).
  - Contact overrides -> schema settings + `OS2CanvasText`: `contactEmail` (fallback `storeData.contactEmail`), `contactPhone` (fallback `storeData.phone`).
  - Existing settings -> inline `OS2CanvasText`: `compareLinkLabel` (`"Compare Products"`), `copyrightText`, and Explore `navLinks` labels (editable via `onUpdateNavItem`).

### 4. `page-core-sections.tsx` (25 hardcoded + 14 inline-edit upgrades)
- **MainAboutSection**: Convert all 5 bands' text + CTAs (`heroPrimaryLabel` `"Our Story"`, `heroSecondaryLabel` `"Explore Products"`, `storyCtaLabel` `"Browse Collection"`, `ctaLabel` `"View Products"`, headings/bodies) to inline-editable primitives.
- **MainCategoriesIndexSection** (12 hardcoded): Add settings for `"Search catalog..."` (`searchPlaceholder`), `"Compare"` (`compareButtonLabel`), `"All"` (`allCategoryLabel`), `"Reset filters"` (`resetFiltersLabel`), `"No products found"` (`emptyHeading`), `"Try clearing your search or selecting another category."` (`emptyBody`), `"Prev"`/`"Next"` (`prevLabel`/`nextLabel`), sort labels (`"Featured order"`, `"Price: Low to High"`, `"Price: High to Low"`, `"Name: A to Z"`), plus pass `primaryActionLabel`/`secondaryActionLabel` settings to `MSales1ProductCard`; make `subtitle` + `compareButtonLabel` inline-editable.
- **MainCategorySection** (5 hardcoded): Add settings for `compareLabels` (`"Flagship"`, `"Popular"`, `"Essential"`), `"Sold Out"` (`soldOutLabel`), `"From "` (`pricePrefix`); make `primaryActionLabel`, `secondaryActionLabel`, `compareButtonLabel`, `morePopularHeading` inline-editable.
- **MainProductSection** (8 hardcoded): Add settings for `"Configure & Buy"` (`configureTabLabel`), `"Quantity"` (`quantityLabel`), `"Total"` (`totalLabel`), `"Added to Bag"` (`addedLabel`), `"Copy Link"` (`copyLinkLabel`), `"Link Copied"` (`copiedLabel`), `"Share on WhatsApp"` (`whatsappShareLabel`), `"Standard"` (`defaultOptionLabel`), plus pass `primaryActionLabel`/`secondaryActionLabel` to recommended `MSales1ProductCard`s; make `deliveryTitle`, `warrantyTitle`, `recommendedHeading`, `addLabel`, `buyNowLabel` inline-editable.

### 5. `product-card.tsx` & `compare-modal.tsx` (9 hardcoded)
- **`product-card.tsx` (4 hardcoded)**: Accept optional props/defaults for `"Out of stock"` (`outOfStockBadge`), `"Sale"` (`saleBadge`), `"Sold Out"` (`soldOutLabel`), `"Select Options"` (`selectOptionsLabel`), and render `primaryActionLabel`/`secondaryActionLabel` via inline-editable hooks when section-scoped.
- **`compare-modal.tsx` (5 hardcoded)**: Runtime modal only (`null` in design mode); optionally accept labels for `"Side-by-Side Overview"`, `"Out of Stock"`, `"Select Options"`, `"Add to Bag"`, `"View Details"`.

### 6. `manifest.ts`
- Register all new OS 2.0 schema settings + `editableNodes` entries for `header-navbar`, `footer-columns`, `hero-banner`, `showcase-grid`, `peek-carousel`, `editorial-duo`, `fields-showcase`, `utility-strip`, `main-about`, `main-categories-index`, `main-category`, and `main-product`.

## Quick Browser Verification
1. **Default Edit Mode (`Links Off`) in `msales1`**: Open an `msales1` theme in `/dashboard/themes/[themeId]`. Click any `"Learn More"`, `"Buy Now"`, hero CTA, collection card link, or footer column heading/link/contact detail — confirm the browser does **not** navigate, open cart, or drag-ghost. Double-click (or click while selected) to edit the text inline, press `Enter`/blur to commit, and confirm the matching text and link destination URL appear in the Inspector (`javascript:` URLs rejected).
2. **Full Footer Editing**: Edit brand name, tagline, column headings (`Categories`, `Explore`, `Support`), nav link labels, contact email/phone/address, WhatsApp link, and copyright text inline or in the Inspector; add/edit/remove `Footer Link` blocks across Explore, Support, and Bottom legal bar placements.
3. **Interactive Mode (`Interactive`)**: Click the top-bar (or mobile Studio Actions) Link-Lock toggle to enable Interactive Links. Click internal links (`/`, `/categories`, `/about`, product/category cards) and confirm the builder switches active pages without leaving the `/dashboard/themes/[themeId]` route; click an external/`mailto:`/`tel:`/`wa.me` link and confirm a non-navigating toast displays the destination.
4. **Cross-Template & Live Storefront Parity**: Verify `default-template`, `atelier-dawn`, and `msales1` all inherit the global link-lock toggle cleanly with zero console/hydration errors; publish/preview the `msales1` store and confirm saved CTA labels, custom URLs, and footer edits render identically and navigate/add-to-bag normally on the live storefront (desktop & `360px` mobile).
