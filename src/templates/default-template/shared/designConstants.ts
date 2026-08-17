// src/templates/default-template/shared/designConstants.ts
//
// Single source of truth for the fundamental design dimensions and defaults
// that BOTH the Canvas (builder) and Storefront (public) renderers interpret.
//
// The layout frame is the coordinate space in which persisted element geometry
// (elementBounds / positions / sizes) is interpreted. Canvas and Storefront
// must anchor to the SAME frame dimensions, otherwise an element dropped in the
// editor lands somewhere else in production.
//
// NOTE: The mirrored CSS variables (--design-width, --mobile-design-width,
// --layout-frame-width, --mobile-layout-frame-width) live in
// src/app/globals.css and are used by Tailwind arbitrary values
// (e.g. `max-w-[var(--layout-frame-width)]`). Keep the two in sync.

// Design viewport widths (logical design pixels). These are the widths the
// editor simulates and the coordinate space the design is authored in. The
// desktop design viewport is 1920px; the builder canvas shows it scaled down
// (see BUILDER_CANVAS_WIDTH / BUILDER_CANVAS_SCALE below).
export const DESIGN_WIDTH = 1920;
export const MOBILE_DESIGN_WIDTH = 375;

// The visual width of the builder canvas frame. The canvas renders the full
// DESIGN_WIDTH design surface at a computed scale so the desktop storefront
// viewport (1920px) fits inside the ~1200px builder canvas. The mobile canvas
// is authored and displayed 1:1 at MOBILE_DESIGN_WIDTH.
export const BUILDER_CANVAS_WIDTH = 1200;
export const BUILDER_CANVAS_SCALE = BUILDER_CANVAS_WIDTH / DESIGN_WIDTH;

// The layout frame is the coordinate space persisted geometry is interpreted
// against. It matches the design viewport width on each breakpoint.
export const LAYOUT_FRAME_WIDTH = DESIGN_WIDTH;
export const MOBILE_LAYOUT_FRAME_WIDTH = MOBILE_DESIGN_WIDTH;

// The content frame — the centered column width that page-level "chrome"
// (navbar pill, hero content) is clamped to within the wider DESIGN_WIDTH
// viewport. Decoupled from DESIGN_WIDTH so the navbar/hero content sit as a
// 1168px column on the 1920px desktop viewport (mirrored by --layout-frame-width).
export const CONTENT_FRAME_WIDTH = 1168;
export const CONTENT_FRAME_WIDTH_MOBILE = MOBILE_DESIGN_WIDTH;

// Fluid type scale for the hero. Sized against the CONTAINER (cqw units), so
// the builder canvas (1920px container) and the storefront at 1920px resolve
// to the exact same computed size (WYSIWYG in sync), while the storefront
// scales smoothly as its container narrows — no discrete breakpoint jumps that
// leave an awkward empty line when a two-line heading collapses to one.
export const HERO_TYPE_SCALE = {
  headline: "text-[clamp(3rem,5.5cqw,6rem)] tracking-tight leading-tight",
  subheading: "text-[clamp(1.125rem,1.25cqw,1.25rem)] leading-relaxed",
} as const;

// Reference widths used by the shared layout resolvers. Kept as aliases so the
// existing API surface (`LAYOUT_REFERENCE_WIDTH` / `LAYOUT_REFERENCE_WIDTH_MOBILE`)
// stays available to callers that relied on it.
export const LAYOUT_REFERENCE_WIDTH = DESIGN_WIDTH;
export const LAYOUT_REFERENCE_WIDTH_MOBILE = MOBILE_DESIGN_WIDTH;

// Breakpoint definitions (aligned with tailwind.config.js `screens`/`containers`).
// Container-query and media-query variants share the same widths so a component
// behaves the same whether it reacts to its container or the viewport.
export const BREAKPOINTS = {
  sm: 480,
  md: 768,
  lg: 1024,
  xl: 1280,
} as const;

// Default brand/theme values. ONE authoritative fallback shared by the canvas
// store defaults, the storefront layout theme, and the home page accent color,
// so a new store never appears orange in one environment and blue in another.
export const DEFAULT_BRAND = {
  primaryColor: "#f97316", // Default Orange
  secondaryColor: "#3b82f6", // Default Blue
  backgroundColor: "#ffffff", // Default White
  textColor: "#1f2937", // Default Slate-800
  headingFont: "'Playfair Display', serif",
  bodyFont: "Inter, sans-serif",
} as const;

// Default typography metrics used by the shared text resolvers when a saved
// layout has not overridden them. These mirror the canvas EditableText
// fallbacks so both environments agree on unstyled text.
export const DEFAULT_TEXT = {
  lineHeight: 1.2,
  letterSpacing: 0,
  fontWeightNormal: "normal",
  fontWeightBold: "bold",
} as const;

// Editor-only geometry constraints (not a design contract, but they bound what
// can be authored so dragged elements stay inside the layout frame).
export const EDITOR_GEOMETRY = {
  minElementWidth: 60,
  minEdgeResizeHeight: 24,
  snapIncrement: 8,
  maxTextWidthDesktop: 1000,
  maxTextWidthMobile: 420,
  minFontScale: 0.4,
  maxFontScale: 3,
} as const;