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
  /** Optional declared visual scale (set by the builder when CSS zoom is used). */
  dataset?: { canvasVisualScale?: string };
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
  const declaredScale = Number(canvasElement.dataset?.canvasVisualScale);
  const hasDeclaredScale =
    Number.isFinite(declaredScale) && declaredScale > 0;
  const scaleX = hasDeclaredScale
    ? declaredScale
    : resolveCanvasScale(canvasRect, canvasElement.offsetWidth, safeFallback);
  const scaleY = hasDeclaredScale
    ? scaleX
    : Number.isFinite(canvasElement.offsetHeight) &&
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
