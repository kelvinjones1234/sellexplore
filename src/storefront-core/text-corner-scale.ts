/**
 * Pure, DOM-free proportional text corner-scaling engine and rich-text child
 * snapshot/scaling helpers.
 *
 * Computes every drag frame strictly from `startRect` + `startFontSizePx` +
 * `(pointerNow - pointerStart)` with zero incremental delta accumulation.
 */

import type {
  AutofitContentElement,
  AutofitStyledElement,
} from "./text-box-autofit";

export type CornerHandle = "nw" | "ne" | "sw" | "se";

export interface CornerScaleRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CornerScaleDelta {
  dx: number;
  dy: number;
}

export interface ComputeCornerScaledTextRectParams {
  startRect: CornerScaleRect;
  startFontSizePx: number;
  pointerDelta: CornerScaleDelta;
  corner: CornerHandle;
  minFontSizePx?: number;
  maxFontSizePx?: number;
  snappedScale?: number;
}

export interface CornerScaledTextRectResult {
  rect: CornerScaleRect;
  fontSizePx: number;
  rawScale: number;
  effectiveScale: number;
  clampedMin: boolean;
  clampedMax: boolean;
}

export interface RichTextCornerChildSnapshot {
  el: AutofitStyledElement;
  startFontSizePx: number;
  hadInlineFontSize: boolean;
  prevInlineFontSize: string;
  prevAuthoredAttr: string | null;
  prevAuthoredInlineAttr: string | null;
}

export const TEXT_CORNER_SCALE_CONFIG = Object.freeze({
  MIN_FONT_SIZE_PX: 8,
  MAX_FONT_SIZE_PX: 160,
  DEFAULT_FONT_SIZE_PX: 16,
});

const AUTHORED_FONT_SIZE_ATTR = "data-authored-font-size";
const AUTHORED_FONT_SIZE_INLINE_ATTR = "data-authored-font-size-inline";

function normalizeZero(value: number): number {
  return Object.is(value, -0) ? 0 : value;
}

function isPositiveFinite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function roundToTenth(value: number): number {
  return normalizeZero(Math.round(value * 10) / 10);
}

/**
 * Computes a proportionally scaled text bounding rectangle and font size from a
 * corner handle drag (`nw`, `ne`, `sw`, `se`), keeping the opposite corner
 * strictly anchored and locking box dimensions to the clamped font size.
 */
export function computeCornerScaledTextRect({
  startRect,
  startFontSizePx,
  pointerDelta,
  corner,
  minFontSizePx = TEXT_CORNER_SCALE_CONFIG.MIN_FONT_SIZE_PX,
  maxFontSizePx = TEXT_CORNER_SCALE_CONFIG.MAX_FONT_SIZE_PX,
  snappedScale,
}: ComputeCornerScaledTextRectParams): CornerScaledTextRectResult {
  const safeStartFont = isPositiveFinite(startFontSizePx)
    ? startFontSizePx
    : TEXT_CORNER_SCALE_CONFIG.DEFAULT_FONT_SIZE_PX;
  const safeMin = isPositiveFinite(minFontSizePx)
    ? minFontSizePx
    : TEXT_CORNER_SCALE_CONFIG.MIN_FONT_SIZE_PX;
  const safeMax = isPositiveFinite(maxFontSizePx)
    ? Math.max(safeMin, maxFontSizePx)
    : Math.max(safeMin, TEXT_CORNER_SCALE_CONFIG.MAX_FONT_SIZE_PX);

  const safeWidth = isPositiveFinite(startRect.width) ? startRect.width : 1;
  const safeHeight = isPositiveFinite(startRect.height) ? startRect.height : 1;
  const safeDx = Number.isFinite(pointerDelta.dx) ? pointerDelta.dx : 0;
  const safeDy = Number.isFinite(pointerDelta.dy) ? pointerDelta.dy : 0;

  // Outward unit signs relative to the anchored opposite corner.
  const signX = corner === "ne" || corner === "se" ? 1 : -1;
  const signY = corner === "sw" || corner === "se" ? 1 : -1;
  const signedDx = signX * safeDx;
  const signedDy = signY * safeDy;

  // Orthogonal projection of the dragged corner onto the box's diagonal ray
  // from the anchored opposite corner: C-infinity smooth across all angles,
  // exact along the diagonal, grows outward and shrinks inward for all 4 corners.
  const diagSq = safeWidth * safeWidth + safeHeight * safeHeight;
  const projectedScale =
    diagSq > 0
      ? ((safeWidth + signedDx) * safeWidth +
          (safeHeight + signedDy) * safeHeight) /
        diagSq
      : 1;

  const rawScale =
    isPositiveFinite(snappedScale) ? snappedScale : projectedScale;

  const unclampedFontSize = safeStartFont * rawScale;
  const clampedMin = unclampedFontSize <= safeMin;
  const clampedMax = unclampedFontSize >= safeMax;
  const clampedFontSize = Math.max(
    safeMin,
    Math.min(safeMax, unclampedFontSize),
  );
  const nextFontSizePx = Math.max(
    safeMin,
    Math.min(safeMax, roundToTenth(clampedFontSize)),
  );

  // Lock box dimensions strictly to the clamped font size so the frame never
  // pulls away from text when hitting minFontSizePx or maxFontSizePx.
  const effectiveScale = nextFontSizePx / safeStartFont;

  const startRight = startRect.x + safeWidth;
  const startBottom = startRect.y + safeHeight;
  const width = normalizeZero(
    Math.max(1, Math.round(safeWidth * effectiveScale)),
  );
  const height = normalizeZero(
    Math.max(1, Math.round(safeHeight * effectiveScale)),
  );

  let x: number;
  let y: number;
  switch (corner) {
    case "nw":
      x = normalizeZero(startRight - width);
      y = normalizeZero(startBottom - height);
      break;
    case "ne":
      x = normalizeZero(startRect.x);
      y = normalizeZero(startBottom - height);
      break;
    case "sw":
      x = normalizeZero(startRight - width);
      y = normalizeZero(startRect.y);
      break;
    case "se":
      x = normalizeZero(startRect.x);
      y = normalizeZero(startRect.y);
      break;
  }

  return {
    rect: { x, y, width, height },
    fontSizePx: nextFontSizePx,
    rawScale,
    effectiveScale,
    clampedMin,
    clampedMax,
  };
}

function parsePxValue(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const match = /^\s*([0-9]+(?:\.[0-9]+)?)px\s*$/i.exec(raw);
  if (!match) return null;
  const parsed = Number(match[1]);
  return isPositiveFinite(parsed) ? parsed : null;
}

function getComputedFontSizePx(el: unknown): number | null {
  if (
    typeof globalThis.getComputedStyle !== "function" ||
    typeof Element === "undefined" ||
    !(el instanceof Element)
  ) {
    return null;
  }
  return parsePxValue(globalThis.getComputedStyle(el).fontSize);
}

function isStyledElement(node: unknown): node is AutofitStyledElement {
  if (typeof node !== "object" || node === null) return false;
  if (
    !("style" in node) ||
    !("getAttribute" in node) ||
    !("setAttribute" in node)
  ) {
    return false;
  }
  const candidate = node as {
    style?: unknown;
    getAttribute?: unknown;
    setAttribute?: unknown;
  };
  if (
    typeof candidate.getAttribute !== "function" ||
    typeof candidate.setAttribute !== "function" ||
    typeof candidate.style !== "object" ||
    candidate.style === null
  ) {
    return false;
  }
  const style = candidate.style as {
    fontSize?: unknown;
    setProperty?: unknown;
    removeProperty?: unknown;
  };
  return (
    typeof style.fontSize === "string" &&
    typeof style.setProperty === "function" &&
    typeof style.removeProperty === "function"
  );
}

/**
 * Snapshots authored font sizes of any nested rich-text spans at drag start so
 * every corner-scale frame computes from the snapshot without drift.
 */
export function snapshotRichTextChildFontSizes(
  contentEl: AutofitContentElement | null | undefined,
  rootStartFontSizePx: number,
): RichTextCornerChildSnapshot[] {
  if (!contentEl) return [];
  const snapshots: RichTextCornerChildSnapshot[] = [];
  const nodes = contentEl.querySelectorAll("*");

  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i];
    if (!isStyledElement(node)) continue;

    const prevAuthoredAttr = node.getAttribute(AUTHORED_FONT_SIZE_ATTR);
    const prevAuthoredInlineAttr = node.getAttribute(
      AUTHORED_FONT_SIZE_INLINE_ATTR,
    );
    const cachedPx = prevAuthoredAttr !== null ? Number(prevAuthoredAttr) : NaN;

    if (isPositiveFinite(cachedPx)) {
      snapshots.push({
        el: node,
        startFontSizePx: cachedPx,
        hadInlineFontSize: prevAuthoredInlineAttr === "1",
        prevInlineFontSize: node.style.fontSize,
        prevAuthoredAttr,
        prevAuthoredInlineAttr,
      });
      continue;
    }

    const inlinePx = parsePxValue(node.style.fontSize);
    if (inlinePx !== null) {
      snapshots.push({
        el: node,
        startFontSizePx: inlinePx,
        hadInlineFontSize: true,
        prevInlineFontSize: node.style.fontSize,
        prevAuthoredAttr,
        prevAuthoredInlineAttr,
      });
      continue;
    }

    const computedPx = getComputedFontSizePx(node);
    if (
      computedPx !== null &&
      Math.abs(computedPx - rootStartFontSizePx) > 0.01
    ) {
      snapshots.push({
        el: node,
        startFontSizePx: computedPx,
        hadInlineFontSize: false,
        prevInlineFontSize: node.style.fontSize,
        prevAuthoredAttr,
        prevAuthoredInlineAttr,
      });
    }
  }

  return snapshots;
}

/**
 * Scales every snapshotted rich-text child's authored font size by
 * `effectiveScale` from the drag-start snapshot and updates
 * `data-authored-font-size` so `text-box-autofit` honors the new ceiling.
 */
export function applyRichTextCornerScale(
  snapshots: readonly RichTextCornerChildSnapshot[],
  effectiveScale: number,
  minChildFontSizePx = 1,
): void {
  if (snapshots.length === 0 || !isPositiveFinite(effectiveScale)) return;
  const safeMin = isPositiveFinite(minChildFontSizePx) ? minChildFontSizePx : 1;

  for (let i = 0; i < snapshots.length; i += 1) {
    const child = snapshots[i];
    const scaledPx = Math.max(
      safeMin,
      roundToTenth(child.startFontSizePx * effectiveScale),
    );
    child.el.style.fontSize = `${scaledPx}px`;
    child.el.setAttribute(AUTHORED_FONT_SIZE_ATTR, String(scaledPx));
    child.el.setAttribute(AUTHORED_FONT_SIZE_INLINE_ATTR, "1");
  }
}

/**
 * Restores snapshotted rich-text child font sizes when a corner drag is
 * cancelled (`Escape` / `pointercancel`).
 */
export function restoreRichTextChildFontSizes(
  snapshots: readonly RichTextCornerChildSnapshot[],
): void {
  for (let i = 0; i < snapshots.length; i += 1) {
    const child = snapshots[i];
    if (child.prevInlineFontSize) {
      child.el.style.fontSize = child.prevInlineFontSize;
    } else {
      child.el.style.removeProperty("font-size");
    }

    if (child.prevAuthoredAttr !== null) {
      child.el.setAttribute(AUTHORED_FONT_SIZE_ATTR, child.prevAuthoredAttr);
    } else if (
      "removeAttribute" in child.el &&
      typeof (child.el as { removeAttribute?: unknown }).removeAttribute ===
        "function"
    ) {
      (child.el as { removeAttribute: (name: string) => void }).removeAttribute(
        AUTHORED_FONT_SIZE_ATTR,
      );
    }

    if (child.prevAuthoredInlineAttr !== null) {
      child.el.setAttribute(
        AUTHORED_FONT_SIZE_INLINE_ATTR,
        child.prevAuthoredInlineAttr,
      );
    } else if (
      "removeAttribute" in child.el &&
      typeof (child.el as { removeAttribute?: unknown }).removeAttribute ===
        "function"
    ) {
      (child.el as { removeAttribute: (name: string) => void }).removeAttribute(
        AUTHORED_FONT_SIZE_INLINE_ATTR,
      );
    }
  }
}
