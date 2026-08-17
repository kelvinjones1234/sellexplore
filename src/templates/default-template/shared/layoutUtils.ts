import React from "react";
import { LAYOUT_REFERENCE_WIDTH } from "./designConstants";

export type LayoutBreakpoint = "desktop" | "mobile";

export {
  DESIGN_WIDTH,
  MOBILE_DESIGN_WIDTH,
  LAYOUT_FRAME_WIDTH,
  MOBILE_LAYOUT_FRAME_WIDTH,
  LAYOUT_REFERENCE_WIDTH,
  LAYOUT_REFERENCE_WIDTH_MOBILE,
} from "./designConstants";

export interface LayoutNodePosition {
  x?: number;
  y?: number;
}
export interface LayoutNodeSize {
  width?: number;
  height?: number;
  fontScale?: number;
}
export interface LayoutNodeBounds {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
}

export interface LayoutShape {
  content?: Record<string, string>;
  mobileContent?: Record<string, string>;
  textColor?: Record<string, string>;
  fontFamily?: Record<string, string>;
  fontSize?: Record<string, Partial<Record<LayoutBreakpoint, number>>>;
  textFormats?: Record<string, string[]>;
  textTransform?: Record<
    string,
    Partial<Record<LayoutBreakpoint, React.CSSProperties["textTransform"]>>
  >;
  textAlign?: Record<
    string,
    Partial<Record<LayoutBreakpoint, React.CSSProperties["textAlign"]>>
  >;
  lineHeight?: Record<string, Partial<Record<LayoutBreakpoint, number>>>;
  letterSpacing?: Record<string, Partial<Record<LayoutBreakpoint, number>>>;
  positions?: Record<
    string,
    Partial<Record<LayoutBreakpoint, LayoutNodePosition>>
  >;
  sizes?: Record<string, Partial<Record<LayoutBreakpoint, LayoutNodeSize>>>;
  elementBounds?: Record<
    string,
    Partial<Record<LayoutBreakpoint, LayoutNodeBounds>>
  >;
  [key: string]: any;
}

const desktop = (v?: Record<string, unknown>): unknown => v?.desktop;

export function resolveContent(
  layout: LayoutShape | null | undefined,
  id: string,
  fallback: string,
  isMobile = false,
): string {
  if (!layout) return fallback;
  if (isMobile) {
    const mobile = layout.mobileContent?.[id];
    if (typeof mobile === "string" && mobile.length) return mobile;
  }
  const base = layout.content?.[id];
  if (typeof base === "string" && base.length) return base;
  return fallback;
}

export interface TextStyleDefaults {
  fontWeight?: React.CSSProperties["fontWeight"];
  fontStyle?: React.CSSProperties["fontStyle"];
  textDecoration?: React.CSSProperties["textDecoration"];
}

export function resolveTextStyles(
  layout: LayoutShape | null | undefined,
  id: string,
  fallbackColor?: string,
  defaults?: TextStyleDefaults,
): React.CSSProperties {
  const style: React.CSSProperties = {};

  if (!layout) {
    if (defaults?.fontWeight) style.fontWeight = defaults.fontWeight;
    if (defaults?.fontStyle) style.fontStyle = defaults.fontStyle;
    if (defaults?.textDecoration) style.textDecoration = defaults.textDecoration;
    if (fallbackColor) style.color = fallbackColor;
    return style;
  }

  if (layout.textColor?.[id]) style.color = layout.textColor[id];
  else if (fallbackColor) style.color = fallbackColor;

  if (layout.fontFamily?.[id]) style.fontFamily = layout.fontFamily[id];

  const fontSize = desktop(layout.fontSize?.[id]);
  if (fontSize != null) style.fontSize = `${fontSize}px`;

  // A persisted textFormats array is the source of truth for weight, style,
  // and decoration (a defined-but-empty array means "explicitly off", so the
  // bold toggle can undo a default-bold heading). Only fall back to the
  // caller's defaults when no format data has been saved.
  const formats = layout.textFormats?.[id];
  if (Array.isArray(formats)) {
    style.fontWeight = formats.includes("bold") ? "bold" : "normal";
    style.fontStyle = formats.includes("italic") ? "italic" : "normal";
    style.textDecoration = formats.includes("underline")
      ? "underline"
      : "none";
  } else {
    if (defaults?.fontWeight) style.fontWeight = defaults.fontWeight;
    if (defaults?.fontStyle) style.fontStyle = defaults.fontStyle;
    if (defaults?.textDecoration)
      style.textDecoration = defaults.textDecoration;
  }

  const textTransform = desktop(layout.textTransform?.[id]);
  if (textTransform)
    style.textTransform = textTransform as React.CSSProperties["textTransform"];

  const textAlign = desktop(layout.textAlign?.[id]);
  if (textAlign)
    style.textAlign = textAlign as React.CSSProperties["textAlign"];

  const lineHeight = desktop(layout.lineHeight?.[id]);
  if (lineHeight != null) style.lineHeight = lineHeight as number;

  const letterSpacing = desktop(layout.letterSpacing?.[id]);
  if (letterSpacing != null) style.letterSpacing = `${letterSpacing}px`;

  return style;
}

export interface ResolvedSpatial {
  hasData: boolean;
  translateX: number | undefined;
  translateY: number | undefined;
  width: number | undefined;
  height: number | undefined;
  fontScale: number | undefined;
}

// elementBounds are the editor's *measured* bounding boxes — they feed the
// snapping engine and are persisted for drag-snapping only. They are a snapshot
// taken at the 1920px design frame, so the storefront must NOT pin text boxes to
// them: with the fluid type scale (cqw units) the font shrinks with the
// container, and a fixed elementBounds height would leave a stale gap below a
// heading that has collapsed to fewer lines. Only explicit authored geometry
// (`sizes`) and displacement (`positions`) apply; boxes follow their content.
function resolveSpatial(
  layout: LayoutShape,
  id: string,
  breakpoint: LayoutBreakpoint,
  aliases?: string[],
): ResolvedSpatial {
  const ids = [id, ...(aliases ?? [])];
  const pos = ids.reduce(
    (acc, i) => acc ?? layout.positions?.[i]?.[breakpoint],
    undefined as LayoutNodePosition | undefined,
  );
  const size = ids.reduce(
    (acc, i) => acc ?? layout.sizes?.[i]?.[breakpoint],
    undefined as LayoutNodeSize | undefined,
  );
  // Still read bounds so `hasData`/layering matches the canvas, but bounds are
  // never used for width/height (see comment above).
  const bounds = ids.reduce(
    (acc, i) => acc ?? layout.elementBounds?.[i]?.[breakpoint],
    undefined as LayoutNodeBounds | undefined,
  );

  return {
    hasData: Boolean(pos || size || bounds),
    translateX: pos?.x,
    translateY: pos?.y,
    width: size?.width,
    height: size?.height,
    fontScale: size?.fontScale,
  };
}

// The canvas and the storefront must interpret persisted geometry the same
// way: an element keeps its natural flow slot and is visually displaced via a
// transform. Using `position: absolute` here would (a) rip the element out of
// its flow position, displacing siblings, and (b) anchor to a different frame
// than the canvas measures against. translate() is frame-independent, so no
// data migration is required.
function applyLayerStyles(
  layout: LayoutShape,
  id: string,
  style: React.CSSProperties,
): void {
  // The canvas honors per-node layering + visibility; the storefront must too.
  if (layout.isHidden?.[id]) style.display = "none";
  const z = layout.zIndex?.[id];
  if (z != null) style.zIndex = z;
}

export function resolveElementStyles(
  layout: LayoutShape | null | undefined,
  id: string,
  fallbackColor?: string,
  defaults?: TextStyleDefaults,
  aliases?: string[],
  referenceWidth: number = LAYOUT_REFERENCE_WIDTH,
): React.CSSProperties {
  const style = resolveTextStyles(layout, id, fallbackColor, defaults);
  if (!layout) return style;

  const spatial = resolveSpatial(layout, id, "desktop", aliases);

  if (!spatial.hasData) {
    style.position = "relative";
    style.zIndex = 20;
    applyLayerStyles(layout, id, style);
    return style;
  }

  // In-flow positioning, displaced from the natural slot like the canvas.
  style.position = "relative";
  style.zIndex = 30;
  style.margin = "0px";

  const transforms: string[] = [];
  if (spatial.translateX != null || spatial.translateY != null) {
    transforms.push(
      `translate(${spatial.translateX ?? 0}px, ${spatial.translateY ?? 0}px)`,
    );
  }
  if (transforms.length) style.transform = transforms.join(" ");

  if (spatial.width != null) style.width = `${spatial.width}px`;
  if (spatial.height != null) style.height = `${spatial.height}px`;

  applyLayerStyles(layout, id, style);

  return style;
}

export function hasElementSpatialData(
  layout: LayoutShape | null | undefined,
  id: string,
  aliases?: string[],
): boolean {
  if (!layout) return false;
  const ids = [id, ...(aliases ?? [])];
  return ids.some(
    (i) =>
      Boolean(layout.positions?.[i]?.desktop) ||
      Boolean(layout.sizes?.[i]?.desktop) ||
      Boolean(layout.elementBounds?.[i]?.desktop),
  );
}

export function resolveSpatialStyles(
  layout: LayoutShape | null | undefined,
  id: string,
  breakpoint: LayoutBreakpoint = "desktop",
): React.CSSProperties {
  const style: React.CSSProperties = {};
  if (!layout) return style;

  const spatial = resolveSpatial(layout, id, breakpoint);
  const transforms: string[] = [];

  if (spatial.translateX != null || spatial.translateY != null) {
    transforms.push(
      `translate(${spatial.translateX ?? 0}px, ${spatial.translateY ?? 0}px)`,
    );
  }
  if (transforms.length) style.transform = transforms.join(" ");

  if (spatial.width != null) style.width = `${spatial.width}px`;
  if (spatial.height != null) style.height = `${spatial.height}px`;

  applyLayerStyles(layout, id, style);

  return style;
}

// Vertical-only variant of the spatial resolver. Layouts that right-anchor a
// node (e.g. the category hero's "title left, description right" flex row) own
// the horizontal placement, so the authored translateX — which was measured
// against the canvas's fixed-width mock title — must NOT also apply, or the
// node double-shifts (or overflows) against the real, variable-width title.
export function resolveVerticalDisplacement(
  layout: LayoutShape | null | undefined,
  id: string,
  breakpoint: LayoutBreakpoint = "desktop",
): React.CSSProperties {
  const style: React.CSSProperties = {};
  if (!layout) return style;

  const spatial = resolveSpatial(layout, id, breakpoint);
  if (spatial.translateY != null) {
    style.transform = `translateY(${spatial.translateY}px)`;
  }

  applyLayerStyles(layout, id, style);

  return style;
}

// A node's corner-scale factor (canvas EditableText: effectiveFontSize =
// measuredBase × fontScale). The storefront reads this and applies the same
// multiplier to the element's computed font-size; `transform: scale()` is NOT
// equivalent because it leaves the layout box unscaled and changes line-breaks.
export function resolveFontScale(
  layout: LayoutShape | null | undefined,
  id: string,
  breakpoint: LayoutBreakpoint = "desktop",
): number | undefined {
  if (!layout) return undefined;
  const scale = layout.sizes?.[id]?.[breakpoint]?.fontScale;
  return scale != null && Number.isFinite(scale) ? scale : undefined;
}

export function MobileLayoutStyles({
  layout,
  ids,
}: {
  layout: LayoutShape | null | undefined;
  ids: string[];
}) {
  if (!layout) return null;

  const rules = ids.flatMap((id) => {
    const spatial = resolveSpatial(layout, id, "mobile");
    const decls: string[] = [];

    if (spatial.hasData) {
      decls.push("position:relative!important; margin:0px!important;");
    }

    // Desktop-only geometry must not leak into the mobile layout. The canvas's
    // mobile preview renders unsized nodes at 100% width (CanvasNode), so when
    // a desktop `sizes` width or elementBounds-only box exists and there is no
    // mobile geometry, the storefront clears it — otherwise stale desktop boxes
    // overflow a phone. (resolveSpatial no longer injects elementBounds width/
    // height, so this fires only for legacy saved bounds.)
    const desktopSizesWidth = layout.sizes?.[id]?.desktop?.width;
    const boundsOnlyWidth =
      desktopSizesWidth == null &&
      layout.elementBounds?.[id]?.desktop?.width != null;
    if (!spatial.hasData && boundsOnlyWidth) {
      decls.push("width:auto!important; height:auto!important;");
    }

    // In-flow displacement on mobile, mirroring the canvas's mobile preview.
    if (spatial.translateX != null || spatial.translateY != null) {
      decls.push(
        `transform:translate(${spatial.translateX ?? 0}px, ${spatial.translateY ?? 0}px)!important;`,
      );
    }

    if (spatial.width != null) decls.push(`width:${spatial.width}px!important;`);
    if (spatial.height != null) decls.push(`height:${spatial.height}px!important;`);

    if (layout.isHidden?.[id]) decls.push("display:none!important;");
    const z = layout.zIndex?.[id];
    if (z != null) decls.push(`z-index:${z}!important;`);

    const fontSize = layout.fontSize?.[id]?.mobile;
    if (fontSize != null) decls.push(`font-size:${fontSize}px!important;`);

    const textAlign = layout.textAlign?.[id]?.mobile;
    if (textAlign) decls.push(`text-align:${textAlign}!important;`);

    const textTransform = layout.textTransform?.[id]?.mobile;
    if (textTransform) decls.push(`text-transform:${textTransform}!important;`);

    if (!decls.length) return [];
    return [`[data-layout-node="${id}"]{${decls.join("")}}`];
  });

  if (!rules.length) return null;
  return React.createElement(
    "style",
    null,
    // Aligned to the container-query mobile variant (tailwind `md` = 768):
    // the canvas's mobile preview collapses at <768 container, so mobile
    // geometry must activate in the same viewport window on the storefront.
    `@media (max-width:767.98px){${rules.join("")}}`,
  );
}
