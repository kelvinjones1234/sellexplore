/**
 * Canonical client <-> logical canvas coordinate conversion utilities.
 *
 * Pure floating-point geometry math with zero DOM/React dependencies.
 * Never performs premature rounding; callers round only at final commit/snap boundaries.
 */

export interface CanvasPoint {
  x: number;
  y: number;
}

export interface CanvasRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DomRectLike {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface CanvasElementLike {
  getBoundingClientRect(): DomRectLike;
  offsetWidth: number;
  offsetHeight: number;
  scrollLeft?: number;
  scrollTop?: number;
}

export interface CanvasMetrics {
  /** Live `getBoundingClientRect()` of the canvas element in viewport/client px. */
  canvasRect: DomRectLike;
  /** Effective uniform visual zoom/scale factor (`> 0`). */
  scale: number;
  /** Optional X-axis scale override when non-uniform scaling is present. */
  scaleX?: number;
  /** Optional Y-axis scale override when non-uniform scaling is present. */
  scaleY?: number;
  /** Optional internal scroll X offset of the canvas element in logical canvas px. */
  scrollLeft?: number;
  /** Optional internal scroll Y offset of the canvas element in logical canvas px. */
  scrollTop?: number;
  /** Optional CSS transform translation X in viewport/client px not reflected in `canvasRect`. */
  offsetX?: number;
  /** Optional CSS transform translation Y in viewport/client px not reflected in `canvasRect`. */
  offsetY?: number;
}

export interface CanvasMetricsOptions {
  scaleX?: number;
  scaleY?: number;
  scrollLeft?: number;
  scrollTop?: number;
  offsetX?: number;
  offsetY?: number;
}

/**
 * Returns a strictly positive finite scale, falling back safely to `fallback` (default `1`).
 */
export function resolveSafeScale(scale: number, fallback = 1): number {
  if (Number.isFinite(scale) && scale > 0) {
    return scale;
  }
  return Number.isFinite(fallback) && fallback > 0 ? fallback : 1;
}

/**
 * Derives exact floating-point visual scale from a live canvas bounding rect and its
 * unscaled logical width (e.g. `canvasEl.offsetWidth` or `DESIGN_WIDTH`).
 */
export function resolveCanvasScale(
  canvasRect: DomRectLike,
  logicalWidth: number,
  fallbackScale = 1,
): number {
  if (
    Number.isFinite(logicalWidth) &&
    logicalWidth > 0 &&
    Number.isFinite(canvasRect.width) &&
    canvasRect.width > 0
  ) {
    return canvasRect.width / logicalWidth;
  }
  return resolveSafeScale(fallbackScale);
}

/**
 * Builds a normalized `CanvasMetrics` snapshot without rounding.
 */
export function createCanvasMetrics(
  canvasRect: DomRectLike,
  scale: number,
  options?: CanvasMetricsOptions,
): CanvasMetrics {
  const safeScale = resolveSafeScale(scale);
  return {
    canvasRect,
    scale: safeScale,
    scaleX: options?.scaleX !== undefined ? resolveSafeScale(options.scaleX, safeScale) : undefined,
    scaleY: options?.scaleY !== undefined ? resolveSafeScale(options.scaleY, safeScale) : undefined,
    scrollLeft: options?.scrollLeft ?? 0,
    scrollTop: options?.scrollTop ?? 0,
    offsetX: options?.offsetX ?? 0,
    offsetY: options?.offsetY ?? 0,
  };
}

/**
 * Measures live `CanvasMetrics` from any canvas element implementing `CanvasElementLike`.
 * Computes exact per-axis scales from `getBoundingClientRect()` vs `offsetWidth/Height`.
 */
export function measureCanvasMetrics(
  canvasElement: CanvasElementLike,
  fallbackScale = 1,
): CanvasMetrics {
  const canvasRect = canvasElement.getBoundingClientRect();
  const safeFallback = resolveSafeScale(fallbackScale);
  const scaleX = resolveCanvasScale(canvasRect, canvasElement.offsetWidth, safeFallback);
  const scaleY =
    Number.isFinite(canvasElement.offsetHeight) &&
    canvasElement.offsetHeight > 0 &&
    Number.isFinite(canvasRect.height) &&
    canvasRect.height > 0
      ? canvasRect.height / canvasElement.offsetHeight
      : scaleX;

  return {
    canvasRect,
    scale: scaleX,
    scaleX,
    scaleY,
    scrollLeft: canvasElement.scrollLeft ?? 0,
    scrollTop: canvasElement.scrollTop ?? 0,
    offsetX: 0,
    offsetY: 0,
  };
}

function getAxisScales(metrics: Pick<CanvasMetrics, "scale" | "scaleX" | "scaleY">): {
  sx: number;
  sy: number;
} {
  const base = resolveSafeScale(metrics.scale);
  return {
    sx: metrics.scaleX !== undefined ? resolveSafeScale(metrics.scaleX, base) : base,
    sy: metrics.scaleY !== undefined ? resolveSafeScale(metrics.scaleY, base) : base,
  };
}

/**
 * Converts a viewport/client pointer position into exact unrounded logical canvas coordinates.
 */
export function clientToCanvasPoint(
  clientX: number,
  clientY: number,
  metrics: CanvasMetrics,
): CanvasPoint {
  const { sx, sy } = getAxisScales(metrics);
  const originX = metrics.canvasRect.left + (metrics.offsetX ?? 0);
  const originY = metrics.canvasRect.top + (metrics.offsetY ?? 0);
  const scrollLeft = metrics.scrollLeft ?? 0;
  const scrollTop = metrics.scrollTop ?? 0;

  return {
    x: (clientX - originX) / sx + scrollLeft,
    y: (clientY - originY) / sy + scrollTop,
  };
}

/**
 * Converts a logical canvas point back into viewport/client coordinates.
 */
export function canvasToClientPoint(
  point: CanvasPoint,
  metrics: CanvasMetrics,
): CanvasPoint {
  const { sx, sy } = getAxisScales(metrics);
  const originX = metrics.canvasRect.left + (metrics.offsetX ?? 0);
  const originY = metrics.canvasRect.top + (metrics.offsetY ?? 0);
  const scrollLeft = metrics.scrollLeft ?? 0;
  const scrollTop = metrics.scrollTop ?? 0;

  return {
    x: (point.x - scrollLeft) * sx + originX,
    y: (point.y - scrollTop) * sy + originY,
  };
}

/**
 * Converts a viewport/client delta vector into an exact logical canvas delta vector.
 */
export function clientDeltaToCanvasDelta(
  deltaX: number,
  deltaY: number,
  metrics: Pick<CanvasMetrics, "scale" | "scaleX" | "scaleY">,
): CanvasPoint {
  const { sx, sy } = getAxisScales(metrics);
  return {
    x: deltaX / sx,
    y: deltaY / sy,
  };
}

/**
 * Converts a live viewport `DOMRect` into an exact unrounded rectangle in logical canvas space.
 * Use on drag/resize start to snapshot sibling and container bounds consistently.
 */
export function domRectToCanvasRect(
  domRect: DomRectLike,
  metrics: CanvasMetrics,
): CanvasRect {
  const { sx, sy } = getAxisScales(metrics);
  const originX = metrics.canvasRect.left + (metrics.offsetX ?? 0);
  const originY = metrics.canvasRect.top + (metrics.offsetY ?? 0);
  const scrollLeft = metrics.scrollLeft ?? 0;
  const scrollTop = metrics.scrollTop ?? 0;

  return {
    x: (domRect.left - originX) / sx + scrollLeft,
    y: (domRect.top - originY) / sy + scrollTop,
    width: domRect.width / sx,
    height: domRect.height / sy,
  };
}

export interface ZoomAnchorPoint {
  /** Logical canvas X coordinate under the gesture focus point. */
  x: number;
  /** Logical canvas Y coordinate under the gesture focus point. */
  y: number;
  /** Viewport clientX coordinate to keep anchored after zoom commits. */
  focusX: number;
  /** Viewport clientY coordinate to keep anchored after zoom commits. */
  focusY: number;
}

/**
 * Captures the logical canvas coordinate currently under `(clientX, clientY)`
 * so the same content point can remain visually pinned under the fingers or
 * viewport center after a zoom level change commits.
 */
export function captureZoomAnchorFromRect(
  clientX: number,
  clientY: number,
  canvasRect: DomRectLike,
  logicalWidth: number,
  fallbackScale = 1,
): ZoomAnchorPoint | null {
  if (
    !Number.isFinite(clientX) ||
    !Number.isFinite(clientY) ||
    !Number.isFinite(canvasRect.width) ||
    canvasRect.width <= 0
  ) {
    return null;
  }
  const scale = resolveCanvasScale(canvasRect, logicalWidth, fallbackScale);
  return {
    x: (clientX - canvasRect.left) / scale,
    y: (clientY - canvasRect.top) / scale,
    focusX: clientX,
    focusY: clientY,
  };
}

export interface AnchoredScrollInput {
  anchor: ZoomAnchorPoint;
  nextScale: number;
  canvasRect: DomRectLike;
  currentScrollLeft: number;
  currentScrollTop: number;
  maxScrollLeft: number;
  maxScrollTop: number;
}

/**
 * Computes the clamped scroll offsets that keep `anchor.(x, y)` aligned under
 * `anchor.(focusX, focusY)` immediately after `nextScale` is committed to DOM.
 */
export function computeAnchoredScrollPosition({
  anchor,
  nextScale,
  canvasRect,
  currentScrollLeft,
  currentScrollTop,
  maxScrollLeft,
  maxScrollTop,
}: AnchoredScrollInput): { scrollLeft: number; scrollTop: number } {
  const safeScale = resolveSafeScale(nextScale);
  const currentPointX = canvasRect.left + anchor.x * safeScale;
  const currentPointY = canvasRect.top + anchor.y * safeScale;
  const rawLeft = currentScrollLeft + (currentPointX - anchor.focusX);
  const rawTop = currentScrollTop + (currentPointY - anchor.focusY);
  const clampedMaxLeft = Math.max(0, maxScrollLeft);
  const clampedMaxTop = Math.max(0, maxScrollTop);

  return {
    scrollLeft: Math.max(0, Math.min(clampedMaxLeft, Math.round(rawLeft))),
    scrollTop: Math.max(0, Math.min(clampedMaxTop, Math.round(rawTop))),
  };
}

export const MAX_SNAP_CANVAS_BACKING_DIM = 4096;
export const MAX_SNAP_CANVAS_BACKING_AREA = 4_000_000;
const DEFAULT_SLICE_MARGIN_LOGICAL_PX = 32;

export interface VisibleCanvasSlice {
  left: number;
  top: number;
  width: number;
  height: number;
  backingWidth: number;
  backingHeight: number;
  dpr: number;
}

/**
 * Computes the visible logical slice of the builder canvas intersected with
 * the scroll viewport, plus DPR-clamped `<canvas>` backing dimensions bounded
 * by both `MAX_SNAP_CANVAS_BACKING_DIM` and `MAX_SNAP_CANVAS_BACKING_AREA`.
 */
export function computeVisibleCanvasSlice(params: {
  logicalWidth: number;
  logicalHeight: number;
  hostRect: DomRectLike;
  viewportRect: DomRectLike;
  scale: number;
  rawDpr: number;
  marginLogical?: number;
  maxDim?: number;
  maxArea?: number;
}): VisibleCanvasSlice | null {
  const {
    logicalWidth,
    logicalHeight,
    hostRect,
    viewportRect,
    scale,
    rawDpr,
    marginLogical = DEFAULT_SLICE_MARGIN_LOGICAL_PX,
    maxDim = MAX_SNAP_CANVAS_BACKING_DIM,
    maxArea = MAX_SNAP_CANVAS_BACKING_AREA,
  } = params;

  if (
    !Number.isFinite(logicalWidth) ||
    !Number.isFinite(logicalHeight) ||
    logicalWidth <= 0 ||
    logicalHeight <= 0
  ) {
    return null;
  }

  const safeScale =
    Number.isFinite(scale) && scale > 0
      ? Math.max(0.05, Math.min(4, scale))
      : 1;

  const rawLeft = (viewportRect.left - hostRect.left) / safeScale;
  const rawTop = (viewportRect.top - hostRect.top) / safeScale;
  const rawRight =
    (viewportRect.left + viewportRect.width - hostRect.left) / safeScale;
  const rawBottom =
    (viewportRect.top + viewportRect.height - hostRect.top) / safeScale;

  if (
    rawRight <= 0 ||
    rawLeft >= logicalWidth ||
    rawBottom <= 0 ||
    rawTop >= logicalHeight
  ) {
    return null;
  }

  const left = Math.max(
    0,
    Math.min(logicalWidth - 1, Math.floor(rawLeft - marginLogical)),
  );
  const top = Math.max(
    0,
    Math.min(logicalHeight - 1, Math.floor(rawTop - marginLogical)),
  );
  const right = Math.max(
    left + 1,
    Math.min(logicalWidth, Math.ceil(rawRight + marginLogical)),
  );
  const bottom = Math.max(
    top + 1,
    Math.min(logicalHeight, Math.ceil(rawBottom + marginLogical)),
  );

  const width = Math.max(1, right - left);
  const height = Math.max(1, bottom - top);

  const cssW = Math.max(1, width * safeScale);
  const cssH = Math.max(1, height * safeScale);
  const safeRawDpr = Number.isFinite(rawDpr) && rawDpr > 0 ? rawDpr : 1;
  const maxDprByDim = maxDim / Math.max(1, cssW, cssH);
  const maxDprByArea = Math.sqrt(maxArea / Math.max(1, cssW * cssH));
  const dpr = Math.max(0.25, Math.min(safeRawDpr, maxDprByDim, maxDprByArea));

  const backingWidth = Math.max(1, Math.min(maxDim, Math.round(cssW * dpr)));
  const backingHeight = Math.max(1, Math.min(maxDim, Math.round(cssH * dpr)));

  return {
    left,
    top,
    width,
    height,
    backingWidth,
    backingHeight,
    dpr,
  };
}
