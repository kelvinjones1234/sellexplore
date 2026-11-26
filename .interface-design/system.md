# SellExplore Dashboard Design System

Adapted from `DESIGN.md` for operational merchant workflows across `/dashboard/*`.
Light-mode only, warm-neutral marble surfaces, tight negative tracking, `400 / 500 / 600` weight grades (never `700+`), and singular **SellExplore Orange (`#BC5633`)**.

---

## 1. Direction & Feel
- **Persona & Context:** Nigerian merchants managing catalog, orders, payouts, and storefront configuration on mobile and desktop.
- **Feel:** Calm, studio-grade workbench on warm marble. Crisp hierarchy, immediate next action, minimal chrome, zero unmotivated color.
- **Depth Strategy:** Quiet hairline structural border (`1px solid var(--dash-border)`) paired with whisper-soft elevation (`var(--dash-shadow-card)`). No heavy drop shadows, no mixed strategies.
- **Spacing Base Unit:** `4px / 8px` mathematical grid (`12px` mobile screen gutters, `24–32px` desktop gutters, `16–20px` card padding).

---

## 2. Color Hierarchy (`--dash-*` in `src/app/globals.css`)

### Surfaces (Warm Marble Progression)
| Token | Value | Role |
|---|---|---|
| `--dash-canvas` | `#f2f4f5` | Page canvas background |
| `--dash-surface` | `#ffffff` | Primary surface: cards, sidebar, topbar |
| `--dash-surface-subtle` | `#f8f9fa` | Row hover, secondary grouped blocks |
| `--dash-surface-inset` | `#eceff1` | Progress tracks, skeleton fills, inset chips |

### 4-Tier Warm Text Hierarchy
| Tier | Token | Value | Contrast Role |
|---|---|---|---|
| Tier 1 (Primary) | `--dash-ink` | `#0f0e0d` | Page titles, section titles, metric figures, active nav labels, row titles |
| Tier 2 (Secondary) | `--dash-ink-secondary` | `#332f2d` | Body copy, inactive navigation labels, active step descriptions |
| Tier 3 (Tertiary) | `--dash-ink-tertiary` | `#6e6a68` | Subtitles, helper descriptions, metadata, overlines (WCAG AA ≥ 4.5:1 on `#fff` and `#f2f4f5`) |
| Tier 4 (Muted) | `--dash-ink-muted` | `#9a9694` | Placeholders, disabled labels, completed-step subcopy |

### Borders
| Token | Value | Role |
|---|---|---|
| `--dash-border` | `rgba(15, 14, 13, 0.08)` | Hairline card, sidebar, topbar, and divider borders |
| `--dash-border-strong` | `rgba(15, 14, 13, 0.14)` | Secondary button borders, unchecked step rings |

### Singular Brand Accent (10% Rule)
| Token | Value | Role |
|---|---|---|
| `--dash-brand` | `#BC5633` | Primary CTA, active nav icon, active step focus, progress bar fill |
| `--dash-brand-hover` | `#A34828` | Hover/active press state on primary brand controls |
| `--dash-brand-soft` | `#faf0ec` | Active nav pill wash, next-step highlight container |
| `--dash-brand-border` | `rgba(188, 86, 51, 0.24)` | Border around highlighted next-step card/row |
| `--dash-on-brand` | `#ffffff` | Text/icons on `--dash-brand` |

### Semantic Status Colors
| State | Foreground | Soft Wash | Border |
|---|---|---|---|
| Success | `--dash-success` (`#16794f`) | `--dash-success-soft` (`#eef8f3`) | `--dash-success-border` (`rgba(22, 121, 79, 0.2)`) |
| Warning | `--dash-warning` (`#a16207`) | `--dash-warning-soft` (`#fef9ec`) | — |
| Danger | `--dash-danger` (`#c83232`) | `--dash-danger-soft` (`#fef2f2`) | — |

---

## 3. Typography Hierarchy (`Inter`, weights `400 / 500 / 600`)
- Never use `700+` (`font-bold`) on dashboard headings.
- Use `font-variant-numeric: tabular-nums` on all counts, percentages, currency amounts, and step indices.

| Class | Size | Weight | Tracking | Line Height | Usage |
|---|---|---|---|---|---|
| `.dash-title` | `clamp(1.25rem, 1.15rem + 0.4vw, 1.5rem)` (`20px → 24px`) | `600` | `-0.035em` | `1.2` | Main page `h1` |
| `.dash-metric` | `clamp(1.375rem, 1.25rem + 0.5vw, 1.625rem)` (`22px → 26px`) | `600` | `-0.03em` | `1.15` | KPI / hero figures |
| `.dash-section-title` | `clamp(0.9375rem, 0.9rem + 0.15vw, 1rem)` (`15px → 16px`) | `600` | `-0.025em` | `1.3` | Card headers (`h2`) |
| `.dash-item-title` | `0.875rem` (`14px`) | `500` | `-0.015em` | `1.35` | List row & checklist item titles (`h3`) |
| `.dash-body` | `0.875rem` (`14px`) | `400` | `-0.01em` | `1.5` | Standard body paragraphs |
| `.dash-body-sm` | `0.8125rem` (`13px`) | `400` | `-0.01em` | `1.45` | Helper copy, descriptions, FAQ answers |
| `.dash-caption` | `0.75rem` (`12px`) | `500` | `-0.01em` | `1.33` | Status pills, compact metadata |
| `.dash-overline` | `0.6875rem` (`11px`) | `500` | `+0.05em` | `1.25` | Nav group headers, table column headers, and multi-step indicators — never redundant eyebrows above page `h1` titles |

---

## 4. Radii, Elevation & Controls
- **Concentric Radii:**
  - Cards (`.dash-card`): `14px` mobile (`--dash-radius-card`), `16px` desktop (`>= 768px`).
  - Nested rows & nav items: `10px` (`--dash-radius-inner` / `--dash-radius-control`).
  - Pill buttons & status badges: `9999px` (`rounded-full`).
- **Buttons:**
  - `.dash-btn-primary`: Primary terracotta pill CTA (`#BC5633`), `active:scale-[0.96]`, terracotta shadow, crisp focus ring. Reserve for the page's singular primary action.
  - `.dash-btn-secondary`: Crisp white pill button with `--dash-border-strong`, `active:scale-[0.96]`, calm secondary actions and topbar `"View store"`.
- **Icons:** Strictly SVG icons from `src/components/icons.tsx` (`1.5px–1.75px` stroke, `currentColor`). Never use emojis as UI icons.
- **Loading States:** Every dashboard page or route loader (`loading.tsx` and client loading fallbacks) must use the pulsing SellExplore logo loader (`PageLoader` from `@/src/components/PageLoader`) instead of skeleton placeholders.
- **Transitions:** Never use `transition-all`. Specify exact properties (`transition-colors`, `transition-transform`, `transition-[background-color,transform]`).

---

## 5. Page Header & Input Standards

- **Standard Page Header (`DashboardPageHeader` in `src/app/(seller)/components/DashboardPageHeader.tsx`):** Every `/dashboard/*` page uses `DashboardPageHeader` inside a container with `py-4 md:py-7 space-y-4 md:space-y-5` so content sits high above the fold on mobile.
  - **Sub-pages with back navigation:** Pass `backHref` and `backLabel` to render an inline circular `w-9 h-9 rounded-full` back button (`ArrowLeftIcon`) beside `h1.dash-title` and a concise single-line `.dash-body-sm` subtitle — never a stacked text back-link row or redundant eyebrow overline above `h1`.
  - **Top-level pages:** Render `h1.dash-title` with a concise single-line `.dash-body-sm` subtitle, keeping 0–1 CTA on the same horizontal row on mobile (`stackActionsOnMobile={false}`) and stacking only when 2+ action buttons are present (`stackActionsOnMobile`).
- **Text & Search Inputs:** All text and search inputs across `/dashboard/*` must use `FloatingLabelInput` (`src/components/FloatingLabelInput.tsx`), passing `icon={<SearchIcon strokeWidth={1.6} />}` for search bars.
