# SellExplore — Design System & Style Reference
> Floating shopping constellation on white marble, anchored by SellExplore Orange and native-feeling mobile density

**Theme:** light (light-mode only)

Source measurements are normalized for desktop (`>= 768px`) and tuned for compact, native-app density on mobile (`< 768px`).

SellExplore runs on a white-canvas discovery model where products float as large, heavily-rounded image cards instead of grid-locked thumbnails. The interface is pillow-soft: `20–28px` radii on desktop (`14–20px` on mobile), pill-shaped controls, and compact `Inter` / `GT Standard` typography with tight negative tracking that pulls text into crisp shapes. A single vivid **SellExplore Orange (`#BC5633`)** is the system's only saturated accent — it appears in the wordmark, the circular search submit, and as a tinted shadow on that same button. The rest of the palette is warm-neutral: white surfaces, a faint cool-gray canvas, hairline borders, and near-black text. Density stays compact (`12px` gaps on desktop, `8–10px` on mobile), while hero and category bands breathe cleanly (`64–80px` vertical rhythm on desktop, `28–36px` on mobile), making commerce feel browsable and native on every screen.

---

## Tokens — Colors

| Name | Value | Token | Role |
|------|-------|-------|------|
| Canvas Mist | `#f2f4f5` | `--color-canvas-mist` | Page background and secondary surface wash behind elevated cards |
| Pure White | `#ffffff` | `--color-pure-white` | Primary surface for cards, input fields, floating brand spotlights, and pill buttons |
| Ink Black | `#000000` | `--color-ink-black` | Primary text, headings, icons, nav symbols, and high-contrast image cards |
| Faint Border | `#ebebeb` | `--color-faint-border` | Hairline dividers on cards, input outlines, and pill button borders |
| Muted Gray | `#787574` | `--color-muted-gray` | Secondary text, navigation labels, icon strokes in idle state |
| Cool Stone | `#cccccc` | `--color-cool-stone` | Placeholder fills, disabled states, and inactive icon backgrounds |
| Warm Fog | `#acb0aa` | `--color-warm-fog` | Subtle surface tints for secondary product cards and section backgrounds |
| Brand Orange | `#BC5633` | `--color-brand-primary` | Search submit button, wordmark accent/dot, primary CTA — the single saturated accent that makes action and identity pop against the white canvas |
| Brand Orange Hover | `#A34828` | `--color-brand-hover` | Hover and active press state for primary brand buttons |
| Brand Orange Dark | `#c2410c` | `--color-brand-dark` | Deep orange shade for high-contrast emphasis when needed |
| Brand Wash | `#e8c2b3` | `--color-brand-wash` | Soft warm halo behind the orange submit button, extending its glow without changing hue |
| Slate Ink | `#332f2d` | `--color-slate-ink` | Deep-tone product card surfaces and overlay text |
| Ash Veil | `#665a54` | `--color-ash-veil` | Warm desaturated gray used in product imagery backdrops, not an active UI token |

---

## Tokens — Typography

### GT Standard / Inter — Primary typeface at all sizes
- **Substitutes:** `Inter`, `system-ui`, `-apple-system`, `sans-serif`
- **Weights:** `400` (regular), `500` (medium), `600` (semibold — never 700+ bold on display)
- **Desktop Sizes:** `9px`, `11px`, `12px`, `14px`, `16px`, `20px`
- **Mobile Sizes (`< 768px`):** `9px`, `10px`, `11px`, `12px`, `13px`, `14px`, `16px`, `20px`
- **Line height:** `1.10–1.38`
- **Letter spacing:** `-0.05em` at `20px`, `-0.031em` at `16px`, `-0.014em` at `14px`, `-0.017em` at `12px`, `-0.058em` at `9px`
- **Role:** Primary typeface at all sizes — body and headings alike. Hierarchy comes from subtle grade shifts (`400` / `500` / `600`) and tight negative tracking, not heavy bold contrast.

### System Sans — Reserved for top utility banners and system-level notices
- **Substitutes:** `Inter`, `system-ui`, `sans-serif`
- **Weights:** `400`, `600`
- **Sizes:** `10px`, `12px`, `14px`
- **Line height:** `1.20–1.50`
- **Letter spacing:** `-0.023em`

### Type Scale (Fluid Responsive)

| Role | Fluid Value | Line Height | Letter Spacing | Token |
|------|-------------|-------------|----------------|-------|
| micro / rating | `11px` (`0.6875rem`) | `1.20` | `-0.02em` | `--text-micro` |
| caption | `clamp(0.75rem, 0.73rem + 0.1vw, 0.8125rem)` (`12px → 13px`) | `1.35` | `-0.014em` | `--text-caption` |
| body-sm | `clamp(0.8125rem, 0.78rem + 0.14vw, 0.875rem)` (`13px → 14px`) | `1.42` | `-0.015em` | `--text-body-sm` |
| body | `clamp(0.875rem, 0.84rem + 0.16vw, 0.9375rem)` (`14px → 15px`) | `1.48` | `-0.015em` | `--text-body` |
| body-lg | `clamp(0.9375rem, 0.9rem + 0.22vw, 1.0625rem)` (`15px → 17px`) | `1.50` | `-0.02em` | `--text-body-lg` |
| card-title | `clamp(0.9375rem, 0.89rem + 0.25vw, 1.0625rem)` (`15px → 17px`) | `1.30` | `-0.02em` | `--text-card-title` |
| section-title | `clamp(1.1875rem, 1.05rem + 0.6vw, 1.5rem)` (`19px → 24px`) | `1.22` | `-0.04em` | `--text-section` |
| heading-lg | `clamp(1.375rem, 1.15rem + 1vw, 1.875rem)` (`22px → 30px`) | `1.18` | `-0.04em` | `--text-heading-lg` |
| display | `clamp(2rem, 1.45rem + 2.4vw, 3.375rem)` (`32px → 54px`) | `1.08` | `-0.045em` | `--text-display` |

> **Mobile Typography Rule:** On `< 768px` viewports, fluid `clamp()` scales smoothly down to crisp readable sizes (`12px` captions, `13px` secondary body, `14px` base body, `15px` card titles, `19px` section headers, `32px` hero display) and keeps `input` text at `16px` where iOS Safari auto-zoom must be prevented.

---

## Mobile — Native App Experience (`< 768px`)

Mobile is treated as a **first-class native shopping app**, not a shrunk desktop layout:

- **Tinier, crisp typography**:
  - Top banner label: `12px` (`-0.02em`), icon `18px`.
  - Hero wordmark: `28px–32px` (`-0.05em`).
  - Hero search placeholder: `14px` visually or `16px` to prevent iOS zoom with compact `42px` inner height and `38px` circular orange submit button.
  - Category pill labels: `13px` (`-0.02em`), `22px` inner icon chip, `4px 12px 4px 5px` padding.
  - Section headers: `16px` (`-0.04em`) + `14px` chevron, `12px` bottom margin.
  - Card titles: `12px–13px` (`-0.014em`), prices & store names `11px`, star counts `9px`.
- **Compact native spacings**:
  - Horizontal screen gutters: `12px` (`px-3`) instead of `24–32px`.
  - Card & grid gaps: `8px–10px` (`gap-2` or `gap-2.5`).
  - Vertical section rhythm: `28px–36px` (`mt-7` to `mt-9`) instead of `64–80px`.
  - Card outer/inner concentric radii: `20px` card outer radius (`rounded-[20px]`), `14px` inner image radius (`rounded-[14px]`), `6px` (`p-1.5`) card padding — preserving the signature concentric white frame at mobile proportions.
  - Mini thumbnail swatches: `36px` (`w-9 h-9 rounded-[9px]`) with `2px` gaps.
- **Native mobile navigation & rails**:
  - **Bottom Tab Bar**: Fixed `56px–60px` white translucent bar (`bg-white/95 backdrop-blur-md border-t border-[#ebebeb]`) with `padding-bottom: env(safe-area-inset-bottom)` and `44px × 44px` minimum tap targets (`20px–22px` icons).
  - **Single-Row Horizontal Rails**: Category pills and hero constellation cards scroll horizontally in a single snap row (`overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-3 px-3`) rather than wrapping into tall multi-line stacks.
  - **Touch Physics**: Every interactive card, pill, and icon button uses `active:scale-[0.96] transition-transform` (`duration-150`) and zero hover-only states.

---

## Tokens — Spacing & Shapes

**Density:** compact (desktop `12px` gaps / `64px` section rhythm; mobile `8–10px` gaps / `28–36px` section rhythm)

### Spacing Scale

| Name | Value | Token |
|------|-------|-------|
| 4 | `4px` | `--spacing-4` |
| 6 | `6px` | `--spacing-6` |
| 8 | `8px` | `--spacing-8` |
| 10 | `10px` | `--spacing-10` |
| 11 | `11px` | `--spacing-11` |
| 12 | `12px` | `--spacing-12` |
| 16 | `16px` | `--spacing-16` |
| 20 | `20px` | `--spacing-20` |
| 24 | `24px` | `--spacing-24` |
| 32 | `32px` | `--spacing-32` |
| 38 | `38px` | `--spacing-38` |
| 40 | `40px` | `--spacing-40` |
| 48 | `48px` | `--spacing-48` |
| 64 | `64px` | `--spacing-64` |

### Border Radius

| Element | Desktop Value | Mobile Value (`< 768px`) |
|---------|---------------|--------------------------|
| cards | `28px` | `20px` |
| card inner image | `20px` | `14px` |
| chips / pills | `9999px` | `9999px` |
| active nav container | `20px` | `16px` |
| overlay label chips | `12px` | `10px` |
| inputs / search / buttons | `9999px` | `9999px` |

### Shadows

| Name | Value | Token |
|------|-------|-------|
| sm | `rgba(0, 0, 0, 0.06) 0px 2px 8px 0px` | `--shadow-sm` |
| sm-2 | `rgba(0, 0, 0, 0.1) 0px 4px 6px -1px, rgba(0, 0, 0, 0.1) 0px 2px 4px -2px` | `--shadow-sm-2` |
| lg | `rgba(0, 0, 0, 0.12) 0px 4px 24px 0px` | `--shadow-lg` |
| brand-glow | `rgba(188, 86, 51, 0.34) 0px 4px 24px 0px` | `--shadow-brand-glow` |

### Layout

- **Page max-width:** `1200px`
- **Section gap:** `64px` desktop (`28–36px` mobile)
- **Card padding:** `8px` desktop (`6px` mobile) framing the inner image, or `0px` for full-bleed tiles
- **Element gap:** `12px` desktop (`8–10px` mobile)

---

## Components

### Hero Floating Product Card
**Role:** Hero showcase tile hovering above the wordmark

White surface, `28px` radius (`20px` on mobile), 2-layer soft shadow (`0 4px 6px -1px rgba(0,0,0,0.1)` + `0 2px 4px -2px rgba(0,0,0,0.1)`). Contains a `1:1` product image with `20px` inner radius (`14px` on mobile), brand name in `14px` (`12px` mobile) semibold ink-black beneath, and a 5-star rating row in `9px` caption. No visible border; shadow alone separates it from the canvas.

### Brand Spotlight Card
**Role:** Elevated product card promoting a featured merchant

White surface, `28px` radius (`20px` mobile), same dual-layer soft shadow. A `1:1` product image fills the upper area with `20px` (`14px` mobile) inner radius. Below: brand name in `14px` (`13px` mobile) semibold, star rating and review count in `9–11px` caption, and optional mini product thumbnail strip.

### Search Input with Brand Orange Submit
**Role:** Primary navigation and discovery control

Pill-shaped container at `9999px` radius, white fill, `1px` ink-black border at `0.1` opacity, `4px` vertical / `20px` left horizontal padding (`14px` left on mobile). Right side reserves `48px` (`40px` mobile) for a circular **Brand Orange (`#BC5633`)** submit button with a white arrow glyph. The orange button carries a tinted shadow: `0 4px 24px rgba(188, 86, 51, 0.34)`. Placeholder text in `16px` (`14px` mobile) regular at muted gray.

### Category Pill
**Role:** Top-level category quick-access chip

Pill at `9999px` radius, white fill, `1px` faint (`#ebebeb`) border, subtle elevation shadow (`0 2px 8px rgba(0,0,0,0.06)`). Left side: `16px` circular category icon. Right: `14–16px` (`13px` mobile) regular label in ink-black. Horizontal scrolling single-row rail on mobile.

### Product Image Tile
**Role:** Category-grid product type card with overlay label

Image fills the entire `20px`/`28px` tile with zero internal padding. A semi-transparent white label box sits at the bottom-left with the product type in `14px` (`12px` mobile) semibold, `10–12px` internal padding, and `10–12px` radius on the label chip.

### Category Section Header
**Role:** Section title with chevron affordance

Left-aligned `20px` (`16px` mobile) semibold at `-0.05em` tracking in ink-black, followed by a `14–16px` ink-black chevron. No background, no border. `24px` bottom margin on desktop (`12px` on mobile).

### Sidebar Nav Rail (Desktop) & Bottom Tab Bar (Mobile)
**Role:** Persistent navigation

- **Desktop:** `64px`-wide vertical column, `#ffffff` fill, no border. `24px` ink-black icons centered in `48px` tap targets; active state fills `#f2f4f5` at `20px` radius. Profile avatar at bottom: `32px` circle with `1px` `#ebebeb` ring.
- **Mobile (`< 768px`):** Fixed bottom tab bar (`56px` height + safe-area inset), `#ffffff/95` backdrop-blur, `1px` top `#ebebeb` divider, `20px` icons in `44px` tap targets.

### Top Utility Banner
**Role:** Top-of-page cross-platform prompt

Full-width dark band (`#000000`) at `48px` height (`40px` on mobile), white centered text. Contains a `24px` (`18px` mobile) rounded app icon, `14px` (`12px` mobile) link label, subtext at `10px`, and white right-pointing arrow.

### Category Carousel Arrow
**Role:** Carousel navigation control within product grids

Circular `32px` white button with `0 4px 24px rgba(0,0,0,0.12)` shadow and `16px` ink-black right-chevron, vertically centered at the right edge of desktop rails (hidden on touch-scrollable mobile rails).

### Product Type Hero Image
**Role:** Full-bleed product image with brand name overlay

Large rounded image (`28px` desktop / `20px` mobile radius) filling ~60% of a category row. Title rendered in white display type directly on the image at the top-left, followed by rating/metadata in `12–14px` white. No card chrome — the image IS the card.

### Mini Product Thumbnail Strip
**Role:** Horizontal swatch row within a product card

Row of 3–4 small product images at `48px` square (`36px` mobile) with `12px` (`9px` mobile) radius each, separated by `2px` gaps.

---

## Do's and Don'ts

### Do
- Use **light mode only** (`#f2f4f5` canvas, `#ffffff` surfaces, `#000000` ink, `#ebebeb` borders).
- Use `28px` desktop / `20px` mobile radius for product cards and `9999px` for all pills, inputs, and category chips.
- Set **SellExplore Brand Orange (`#BC5633`)** exclusively on primary action focal points (search submit button, wordmark dot/accent, primary CTA) so it stays singular and unmistakable.
- Tint the search submit button's shadow with Brand Orange (`rgba(188, 86, 51, 0.34)`).
- Pair elevated cards with the dual-layer soft shadow (`0 4px 6px -1px + 0 2px 4px -2px at 10% black`) and skip borders on elevated cards.
- Keep mobile screens native: `12px` gutters, `8–10px` gaps, `28–36px` section rhythm, and crisp `11–13px` card typography.
- Never use `transition-all`; specify exact properties (`transition-transform`, `transition-colors`, `transition-[transform,box-shadow]`).

### Don't
- Do not reintroduce dark mode (`html.dark`, theme toggles, or `dark:` utility classes).
- Do not add a second saturated accent color — the system is warm-neutral with one orange accent.
- Do not use sharp corners on cards, buttons, or inputs — `0px` radius is reserved for edge-to-edge full-bleed imagery only.
- Do not use heavy `700+` bold weights on display headings — hierarchy comes from tracking (`-0.05em`) and grade shifts (`400` / `500` / `600`).
- Do not add visible borders to elevated white cards — rely on shadow + canvas contrast.
- Do not let mobile inherit desktop `64px` section gaps or `24px` gutters — keep mobile tight, compact, and thumb-friendly.
- Do not add gradients, illustrations, or decorative shapes over white-canvas discovery sections.

---

## Surfaces

| Level | Name | Value | Purpose |
|-------|------|-------|---------|
| 0 | Canvas | `#f2f4f5` | Page background — visible at page edges and behind cards |
| 1 | Surface | `#ffffff` | Main content surface for cards, inputs, pills, sidebar, and search bar |
| 2 | Elevated Card | `#ffffff` | Hero floating product cards and brand spotlights lifted by dual-layer soft shadow |
| 3 | Accent Product Image | `#000000` | Dark product imagery holding crisp white overlay text |

---

## Imagery

Photography is the dominant visual: clean product photography on neutral/white backdrops, `1:1` crops, and lifestyle imagery with warm earth-tone palettes (tans, terracotta, sage, ivory). Product images carry all visual color while the UI remains crisp warm-neutral + SellExplore Orange. Icons are minimal mono stroke SVGs (`1.5px` stroke weight).

---

## Quick Start

### CSS Custom Properties

```css
:root {
  /* Colors (Light Mode Only) */
  --color-canvas-mist: #f2f4f5;
  --color-pure-white: #ffffff;
  --color-ink-black: #000000;
  --color-faint-border: #ebebeb;
  --color-muted-gray: #787574;
  --color-cool-stone: #cccccc;
  --color-warm-fog: #acb0aa;
  --color-brand-primary: #BC5633;
  --color-brand-hover: #A34828;
  --color-brand-dark: #c2410c;
  --color-brand-wash: #e8c2b3;
  --color-slate-ink: #332f2d;
  --color-ash-veil: #665a54;

  /* Typography — Font Families */
  --font-gt-standard: 'GT Standard', 'Inter', ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  --font-system-sans: 'Inter', ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;

  /* Typography — Fluid Responsive Scale */
  --text-micro: 0.6875rem;
  --text-caption: clamp(0.75rem, 0.73rem + 0.1vw, 0.8125rem);
  --text-body-sm: clamp(0.8125rem, 0.78rem + 0.14vw, 0.875rem);
  --text-body: clamp(0.875rem, 0.84rem + 0.16vw, 0.9375rem);
  --text-body-lg: clamp(0.9375rem, 0.9rem + 0.22vw, 1.0625rem);
  --text-card-title: clamp(0.9375rem, 0.89rem + 0.25vw, 1.0625rem);
  --text-section: clamp(1.1875rem, 1.05rem + 0.6vw, 1.5rem);
  --text-heading-lg: clamp(1.375rem, 1.15rem + 1vw, 1.875rem);
  --text-display: clamp(2rem, 1.45rem + 2.4vw, 3.375rem);
  --leading-tight: 1.12;
  --leading-body: 1.48;

  /* Spacing */
  --spacing-4: 4px;
  --spacing-6: 6px;
  --spacing-8: 8px;
  --spacing-10: 10px;
  --spacing-11: 11px;
  --spacing-12: 12px;
  --spacing-16: 16px;
  --spacing-20: 20px;
  --spacing-24: 24px;
  --spacing-32: 32px;
  --spacing-40: 40px;
  --spacing-48: 48px;
  --spacing-64: 64px;

  /* Layout */
  --page-max-width: 1200px;
  --section-gap: 64px;
  --section-gap-mobile: 28px;
  --element-gap: 12px;
  --element-gap-mobile: 8px;

  /* Border Radius */
  --radius-cards: 28px;
  --radius-cards-mobile: 20px;
  --radius-image-inner: 20px;
  --radius-image-inner-mobile: 14px;
  --radius-pills: 20px;
  --radius-chips: 9999px;
  --radius-inputs: 9999px;
  --radius-buttons: 9999px;

  /* Shadows */
  --shadow-sm: rgba(0, 0, 0, 0.06) 0px 2px 8px 0px;
  --shadow-sm-2: rgba(0, 0, 0, 0.1) 0px 4px 6px -1px, rgba(0, 0, 0, 0.1) 0px 2px 4px -2px;
  --shadow-lg: rgba(0, 0, 0, 0.12) 0px 4px 24px 0px;
  --shadow-brand-glow: rgba(188, 86, 51, 0.34) 0px 4px 24px 0px;
}
```

### Tailwind v4

```css
@theme {
  /* Colors */
  --color-canvas-mist: #f2f4f5;
  --color-pure-white: #ffffff;
  --color-ink-black: #000000;
  --color-faint-border: #ebebeb;
  --color-muted-gray: #787574;
  --color-cool-stone: #cccccc;
  --color-warm-fog: #acb0aa;
  --color-brand-primary: #BC5633;
  --color-brand-hover: #A34828;
  --color-brand-dark: #c2410c;
  --color-brand-wash: #e8c2b3;
  --color-slate-ink: #332f2d;
  --color-ash-veil: #665a54;

  /* Typography */
  --font-gt-standard: 'GT Standard', 'Inter', ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  --font-system-sans: 'Inter', ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;

  /* Typography — Scale */
  --text-caption: 11px;
  --leading-caption: 1.33;
  --text-body-sm: 12px;
  --leading-body-sm: 1.33;
  --text-body: 14px;
  --leading-body: 1.33;
  --text-body-lg: 16px;
  --leading-body-lg: 1.33;

  /* Spacing */
  --spacing-4: 4px;
  --spacing-6: 6px;
  --spacing-8: 8px;
  --spacing-10: 10px;
  --spacing-12: 12px;
  --spacing-16: 16px;
  --spacing-20: 20px;
  --spacing-24: 24px;
  --spacing-32: 32px;
  --spacing-48: 48px;
  --spacing-64: 64px;

  /* Border Radius */
  --radius-md: 4px;
  --radius-lg: 8px;
  --radius-xl: 12px;
  --radius-2xl: 20px;
  --radius-3xl: 28px;
  --radius-full: 9999px;

  /* Shadows */
  --shadow-sm: rgba(0, 0, 0, 0.06) 0px 2px 8px 0px;
  --shadow-sm-2: rgba(0, 0, 0, 0.1) 0px 4px 6px -1px, rgba(0, 0, 0, 0.1) 0px 2px 4px -2px;
  --shadow-lg: rgba(0, 0, 0, 0.12) 0px 4px 24px 0px;
  --shadow-brand-glow: rgba(188, 86, 51, 0.34) 0px 4px 24px 0px;
}
```
