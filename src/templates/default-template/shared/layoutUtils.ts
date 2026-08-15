// import React from "react";

// export type LayoutBreakpoint = "desktop" | "mobile";

// // The rigid coordinate space that Canvas and Public UI share. The builder's
// // hero section constrains its content to a `max-w-[1000px]` frame, so every
// // drag coordinate is captured relative to that frame. Storing coordinates as
// // px-in-a-1000px-box and re-deriving percentages at render time guarantees the
// // same relative placement across any screen width.
// export const LAYOUT_REFERENCE_WIDTH = 1000;
// export const LAYOUT_REFERENCE_WIDTH_MOBILE = 375;

// const toPercent = (value: number, reference = LAYOUT_REFERENCE_WIDTH) =>
//   `${(value / reference) * 100}%`;

// export interface LayoutNodePosition {
//   x?: number;
//   y?: number;
// }
// export interface LayoutNodeSize {
//   width?: number;
//   height?: number;
//   fontScale?: number;
// }
// export interface LayoutNodeBounds {
//   x?: number;
//   y?: number;
//   width?: number;
//   height?: number;
// }

// export interface LayoutShape {
//   content?: Record<string, string>;
//   mobileContent?: Record<string, string>;
//   textColor?: Record<string, string>;
//   fontFamily?: Record<string, string>;
//   fontSize?: Record<string, Partial<Record<LayoutBreakpoint, number>>>;
//   textFormats?: Record<string, string[]>;
//   textTransform?: Record<
//     string,
//     Partial<Record<LayoutBreakpoint, React.CSSProperties["textTransform"]>>
//   >;
//   textAlign?: Record<
//     string,
//     Partial<Record<LayoutBreakpoint, React.CSSProperties["textAlign"]>>
//   >;
//   lineHeight?: Record<string, Partial<Record<LayoutBreakpoint, number>>>;
//   letterSpacing?: Record<string, Partial<Record<LayoutBreakpoint, number>>>;
//   positions?: Record<
//     string,
//     Partial<Record<LayoutBreakpoint, LayoutNodePosition>>
//   >;
//   sizes?: Record<string, Partial<Record<LayoutBreakpoint, LayoutNodeSize>>>;
//   elementBounds?: Record<
//     string,
//     Partial<Record<LayoutBreakpoint, LayoutNodeBounds>>
//   >;
//   [key: string]: any;
// }

// const desktop = (v?: Record<string, unknown>): unknown => v?.desktop;

// export function resolveContent(
//   layout: LayoutShape | null | undefined,
//   id: string,
//   fallback: string,
//   isMobile = false,
// ): string {
//   if (!layout) return fallback;
//   if (isMobile) {
//     const mobile = layout.mobileContent?.[id];
//     if (typeof mobile === "string" && mobile.length) return mobile;
//   }
//   const base = layout.content?.[id];
//   if (typeof base === "string" && base.length) return base;
//   return fallback;
// }

// export interface TextStyleDefaults {
//   fontWeight?: React.CSSProperties["fontWeight"];
//   fontStyle?: React.CSSProperties["fontStyle"];
//   textDecoration?: React.CSSProperties["textDecoration"];
// }

// export function resolveTextStyles(
//   layout: LayoutShape | null | undefined,
//   id: string,
//   fallbackColor?: string,
//   defaults?: TextStyleDefaults,
// ): React.CSSProperties {
//   const style: React.CSSProperties = {};

//   if (defaults?.fontWeight) style.fontWeight = defaults.fontWeight;
//   if (defaults?.fontStyle) style.fontStyle = defaults.fontStyle;
//   if (defaults?.textDecoration) style.textDecoration = defaults.textDecoration;

//   if (!layout) {
//     if (fallbackColor) style.color = fallbackColor;
//     return style;
//   }

//   if (layout.textColor?.[id]) style.color = layout.textColor[id];
//   else if (fallbackColor) style.color = fallbackColor;

//   if (layout.fontFamily?.[id]) style.fontFamily = layout.fontFamily[id];

//   const fontSize = desktop(layout.fontSize?.[id]);
//   if (fontSize != null) style.fontSize = `${fontSize}px`;

//   const formats = layout.textFormats?.[id];
//   if (Array.isArray(formats) && formats.length > 0) {
//     if (formats.includes("bold")) style.fontWeight = "bold";
//     if (formats.includes("italic")) style.fontStyle = "italic";
//     if (formats.includes("underline")) style.textDecoration = "underline";
//   }

//   const textTransform = desktop(layout.textTransform?.[id]);
//   if (textTransform) {
//     style.textTransform = textTransform as React.CSSProperties["textTransform"];
//   }

//   const textAlign = desktop(layout.textAlign?.[id]);
//   if (textAlign)
//     style.textAlign = textAlign as React.CSSProperties["textAlign"];

//   const lineHeight = desktop(layout.lineHeight?.[id]);
//   if (lineHeight != null) style.lineHeight = lineHeight as number;

//   const letterSpacing = desktop(layout.letterSpacing?.[id]);
//   if (letterSpacing != null) style.letterSpacing = `${letterSpacing}px`;

//   return style;
// }

// export function resolveSpatialStyles(
//   layout: LayoutShape | null | undefined,
//   id: string,
//   breakpoint: LayoutBreakpoint = "desktop",
// ): React.CSSProperties {
//   const style: React.CSSProperties = {};
//   if (!layout) return style;

//   const pos = layout.positions?.[id]?.[breakpoint];
//   const size = layout.sizes?.[id]?.[breakpoint];
//   const transforms: string[] = [];

//   if (pos && (pos.x || pos.y)) {
//     transforms.push(`translate(${pos.x ?? 0}px, ${pos.y ?? 0}px)`);
//   }
//   if (size?.fontScale && size.fontScale !== 1) {
//     transforms.push(`scale(${size.fontScale})`);
//   }
//   if (transforms.length) style.transform = transforms.join(" ");

//   if (size?.width) style.width = `${size.width}px`;
//   if (size?.height) style.height = `${size.height}px`;

//   return style;
// }

// export function resolveNodeStyles(
//   layout: LayoutShape | null | undefined,
//   id: string,
//   fallbackColor?: string,
// ): React.CSSProperties {
//   return {
//     ...resolveSpatialStyles(layout, id),
//     ...resolveTextStyles(layout, id, fallbackColor),
//   };
// }

// export function resolveElementStyles(
//   layout: LayoutShape | null | undefined,
//   id: string,
//   fallbackColor?: string,
//   defaults?: TextStyleDefaults,
//   aliases?: string[],
//   referenceWidth: number = LAYOUT_REFERENCE_WIDTH,
// ): React.CSSProperties {
//   const style = resolveTextStyles(layout, id, fallbackColor, defaults);
//   if (!layout) return style;

//   // Legacy ID fallback: the same logical node may have been renamed in the
//   // builder (e.g. hero-1-btn-1 -> hero-1-button-1) while older saved layouts
//   // still carry the spatial data under the previous ID. Prefer the primary id,
//   // then fall back to each alias so canvas positions still mirror.
//   const ids = [id, ...(aliases ?? [])];
//   const bounds = ids.reduce(
//     (acc, i) => acc ?? layout.elementBounds?.[i]?.desktop,
//     undefined as LayoutNodeBounds | undefined,
//   );
//   const pos = ids.reduce(
//     (acc, i) => acc ?? layout.positions?.[i]?.desktop,
//     undefined as LayoutNodePosition | undefined,
//   );
//   const size = ids.reduce(
//     (acc, i) => acc ?? layout.sizes?.[i]?.desktop,
//     undefined as LayoutNodeSize | undefined,
//   );

//   const hasSpatialData = bounds || pos || size;

//   if (!hasSpatialData) {
//     style.position = "relative";
//     style.zIndex = 20;
//     return style;
//   }

//   // Force absolute positioning and elevation to guarantee layering
//   style.position = "absolute";
//   style.zIndex = 30;

//   const left = bounds?.x ?? pos?.x;
//   const top = bounds?.y ?? pos?.y;

//   if (left != null) style.left = toPercent(left, referenceWidth);
//   if (top != null) style.top = `${top}px`;

//   const width = bounds?.width ?? size?.width;
//   const height = bounds?.height ?? size?.height;

//   if (width != null) style.width = toPercent(width, referenceWidth);
//   if (height != null) style.height = `${height}px`;

//   return style;
// }

// export function hasElementSpatialData(
//   layout: LayoutShape | null | undefined,
//   id: string,
//   aliases?: string[],
// ): boolean {
//   if (!layout) return false;
//   const ids = [id, ...(aliases ?? [])];
//   return ids.some(
//     (i) =>
//       Boolean(layout.positions?.[i]?.desktop) ||
//       Boolean(layout.sizes?.[i]?.desktop) ||
//       Boolean(layout.elementBounds?.[i]?.desktop),
//   );
// }

// export function MobileLayoutStyles({
//   layout,
//   ids,
// }: {
//   layout: LayoutShape | null | undefined;
//   ids: string[];
// }) {
//   if (!layout) return null;

//   const rules = ids.flatMap((id) => {
//     const pos = layout.positions?.[id]?.mobile;
//     const size = layout.sizes?.[id]?.mobile;
//     const bounds = layout.elementBounds?.[id]?.mobile;
//     const decls: string[] = [];

//     if (bounds || pos || size) decls.push("position:absolute!important;");

//     const mLeft = bounds?.x ?? pos?.x;
//     const mTop = bounds?.y ?? pos?.y;
//     if (mLeft != null) decls.push(`left:${toPercent(mLeft, LAYOUT_REFERENCE_WIDTH_MOBILE)}!important;`);
//     if (mTop != null) decls.push(`top:${mTop}px!important;`);

//     const mWidth = bounds?.width ?? size?.width;
//     const mHeight = bounds?.height ?? size?.height;
//     if (mWidth != null) decls.push(`width:${toPercent(mWidth, LAYOUT_REFERENCE_WIDTH_MOBILE)}!important;`);
//     if (mHeight != null) decls.push(`height:${mHeight}px!important;`);

//     if (!bounds) {
//       const transforms: string[] = [];
//       if (pos && (pos.x || pos.y)) {
//         transforms.push(`translate(${pos.x ?? 0}px, ${pos.y ?? 0}px)`);
//       }
//       if (size?.fontScale && size.fontScale !== 1) {
//         transforms.push(`scale(${size.fontScale})`);
//       }
//       if (transforms.length)
//         decls.push(`transform:${transforms.join(" ")}!important;`);
//     }

//     const fontSize = layout.fontSize?.[id]?.mobile;
//     if (fontSize != null) decls.push(`font-size:${fontSize}px!important;`);

//     const textAlign = layout.textAlign?.[id]?.mobile;
//     if (textAlign) decls.push(`text-align:${textAlign}!important;`);

//     const textTransform = layout.textTransform?.[id]?.mobile;
//     if (textTransform) decls.push(`text-transform:${textTransform}!important;`);

//     const lineHeight = layout.lineHeight?.[id]?.mobile;
//     if (lineHeight != null) decls.push(`line-height:${lineHeight}!important;`);

//     const letterSpacing = layout.letterSpacing?.[id]?.mobile;
//     if (letterSpacing != null)
//       decls.push(`letter-spacing:${letterSpacing}px!important;`);

//     if (!decls.length) return [];
//     return [`[data-layout-node="${id}"]{${decls.join("")}}`];
//   });

//   if (!rules.length) return null;

//   return React.createElement(
//     "style",
//     null,
//     `@media (max-width:640px){${rules.join("")}}`,
//   );
// }

// export function mobileLayoutNodeIds(
//   layout: LayoutShape | null | undefined,
// ): string[] {
//   if (!layout) return [];
//   const ids = new Set<string>();

//   for (const id of Object.keys(layout.positions ?? {})) {
//     if (layout.positions?.[id]?.mobile) ids.add(id);
//   }
//   for (const id of Object.keys(layout.sizes ?? {})) {
//     if (layout.sizes?.[id]?.mobile) ids.add(id);
//   }
//   for (const id of Object.keys(layout.elementBounds ?? {})) {
//     if (layout.elementBounds?.[id]?.mobile) ids.add(id);
//   }
//   for (const id of Object.keys(layout.fontSize ?? {})) {
//     if (layout.fontSize?.[id]?.mobile != null) ids.add(id);
//   }
//   for (const id of Object.keys(layout.textAlign ?? {})) {
//     if (layout.textAlign?.[id]?.mobile) ids.add(id);
//   }
//   for (const id of Object.keys(layout.textTransform ?? {})) {
//     if (layout.textTransform?.[id]?.mobile) ids.add(id);
//   }
//   for (const id of Object.keys(layout.lineHeight ?? {})) {
//     if (layout.lineHeight?.[id]?.mobile != null) ids.add(id);
//   }
//   for (const id of Object.keys(layout.letterSpacing ?? {})) {
//     if (layout.letterSpacing?.[id]?.mobile != null) ids.add(id);
//   }

//   return Array.from(ids);
// }




import React from "react";

export type LayoutBreakpoint = "desktop" | "mobile";

export const LAYOUT_REFERENCE_WIDTH = 1000;
export const LAYOUT_REFERENCE_WIDTH_MOBILE = 375;

export interface LayoutNodePosition { x?: number; y?: number; }
export interface LayoutNodeSize { width?: number; height?: number; fontScale?: number; }
export interface LayoutNodeBounds { x?: number; y?: number; width?: number; height?: number; }

export interface LayoutShape {
  content?: Record<string, string>;
  mobileContent?: Record<string, string>;
  textColor?: Record<string, string>;
  fontFamily?: Record<string, string>;
  fontSize?: Record<string, Partial<Record<LayoutBreakpoint, number>>>;
  textFormats?: Record<string, string[]>;
  textTransform?: Record<string, Partial<Record<LayoutBreakpoint, React.CSSProperties["textTransform"]>>>;
  textAlign?: Record<string, Partial<Record<LayoutBreakpoint, React.CSSProperties["textAlign"]>>>;
  lineHeight?: Record<string, Partial<Record<LayoutBreakpoint, number>>>;
  letterSpacing?: Record<string, Partial<Record<LayoutBreakpoint, number>>>;
  positions?: Record<string, Partial<Record<LayoutBreakpoint, LayoutNodePosition>>>;
  sizes?: Record<string, Partial<Record<LayoutBreakpoint, LayoutNodeSize>>>;
  elementBounds?: Record<string, Partial<Record<LayoutBreakpoint, LayoutNodeBounds>>>;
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

  if (defaults?.fontWeight) style.fontWeight = defaults.fontWeight;
  if (defaults?.fontStyle) style.fontStyle = defaults.fontStyle;
  if (defaults?.textDecoration) style.textDecoration = defaults.textDecoration;

  if (!layout) {
    if (fallbackColor) style.color = fallbackColor;
    return style;
  }

  if (layout.textColor?.[id]) style.color = layout.textColor[id];
  else if (fallbackColor) style.color = fallbackColor;

  if (layout.fontFamily?.[id]) style.fontFamily = layout.fontFamily[id];

  const fontSize = desktop(layout.fontSize?.[id]);
  if (fontSize != null) style.fontSize = `${fontSize}px`;

  const formats = layout.textFormats?.[id];
  if (Array.isArray(formats) && formats.length > 0) {
    if (formats.includes("bold")) style.fontWeight = "bold";
    if (formats.includes("italic")) style.fontStyle = "italic";
    if (formats.includes("underline")) style.textDecoration = "underline";
  }

  const textTransform = desktop(layout.textTransform?.[id]);
  if (textTransform) style.textTransform = textTransform as React.CSSProperties["textTransform"];

  const textAlign = desktop(layout.textAlign?.[id]);
  if (textAlign) style.textAlign = textAlign as React.CSSProperties["textAlign"];

  const lineHeight = desktop(layout.lineHeight?.[id]);
  if (lineHeight != null) style.lineHeight = lineHeight as number;

  const letterSpacing = desktop(layout.letterSpacing?.[id]);
  if (letterSpacing != null) style.letterSpacing = `${letterSpacing}px`;

  return style;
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

  const ids = [id, ...(aliases ?? [])];
  const bounds = ids.reduce((acc, i) => acc ?? layout.elementBounds?.[i]?.desktop, undefined as LayoutNodeBounds | undefined);
  const pos = ids.reduce((acc, i) => acc ?? layout.positions?.[i]?.desktop, undefined as LayoutNodePosition | undefined);
  const size = ids.reduce((acc, i) => acc ?? layout.sizes?.[i]?.desktop, undefined as LayoutNodeSize | undefined);

  const hasSpatialData = bounds || pos || size;

  if (!hasSpatialData) {
    style.position = "relative";
    style.zIndex = 20;
    return style;
  }

  // Force absolute positioning, reset margins, and elevate z-index
  style.position = "absolute";
  style.zIndex = 30;
  style.margin = "0px";

  const left = bounds?.x ?? pos?.x;
  const top = bounds?.y ?? pos?.y;

  // RESPONSIVE FIX: Convert X coords and Width to Percentages based on bounding box!
  if (left != null) style.left = `${(left / referenceWidth) * 100}%`;
  if (top != null) style.top = `${top}px`;

  const width = bounds?.width ?? size?.width;
  const height = bounds?.height ?? size?.height;

  // RESPONSIVE FIX: Width must also be percentage
  if (width != null) style.width = `${(width / referenceWidth) * 100}%`;
  if (height != null) style.height = `${height}px`;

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

  const pos = layout.positions?.[id]?.[breakpoint];
  const size = layout.sizes?.[id]?.[breakpoint];
  const transforms: string[] = [];

  if (pos && (pos.x || pos.y)) {
    transforms.push(`translate(${pos.x ?? 0}px, ${pos.y ?? 0}px)`);
  }
  if (size?.fontScale && size.fontScale !== 1) {
    transforms.push(`scale(${size.fontScale})`);
  }
  if (transforms.length) style.transform = transforms.join(" ");

  if (size?.width) style.width = `${size.width}px`;
  if (size?.height) style.height = `${size.height}px`;

  return style;
}

export function MobileLayoutStyles({ layout, ids }: { layout: LayoutShape | null | undefined; ids: string[]; }) {
  if (!layout) return null;

  const rules = ids.flatMap((id) => {
    const pos = layout.positions?.[id]?.mobile;
    const size = layout.sizes?.[id]?.mobile;
    const bounds = layout.elementBounds?.[id]?.mobile;
    const decls: string[] = [];

    if (bounds || pos || size) {
      decls.push("position:absolute!important; margin:0px!important;");
    }

    const mLeft = bounds?.x ?? pos?.x;
    const mTop = bounds?.y ?? pos?.y;
    
    // RESPONSIVE FIX: Mobile X coords to Percentages based on 375px
    if (mLeft != null) decls.push(`left:${(mLeft / LAYOUT_REFERENCE_WIDTH_MOBILE) * 100}%!important;`);
    if (mTop != null) decls.push(`top:${mTop}px!important;`);

    const mWidth = bounds?.width ?? size?.width;
    const mHeight = bounds?.height ?? size?.height;
    
    // RESPONSIVE FIX: Mobile Width to Percentages
    if (mWidth != null) decls.push(`width:${(mWidth / LAYOUT_REFERENCE_WIDTH_MOBILE) * 100}%!important;`);
    if (mHeight != null) decls.push(`height:${mHeight}px!important;`);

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
  return React.createElement("style", null, `@media (max-width:640px){${rules.join("")}}`);
}