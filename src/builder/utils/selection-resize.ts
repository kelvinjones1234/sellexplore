/**
 * Pure, deterministic selection-box inset and edge/corner resize geometry engine.
 *
 * Separates auto-sized axes (which tightly hug rendered glyph ink via
 * `TextInkInsets`) from user-resized axes (which own their explicit CSS box
 * dimensions with zero container-slack snap-back on pointer release).
 *
 * Zero DOM, zero React, zero store imports — fully unit-testable across all 8
 * handles, zoom levels, text alignments, and consecutive resize gestures.
 */

import {
  clampResizedRectToMinSize,
  type AutofitRect,
  type ResizeActiveEdges,
} from "@/src/storefront-core/text-box-autofit";
import {
  computeCornerScaledTextRect,
  TEXT_CORNER_SCALE_CONFIG,
  type CornerHandle,
} from "@/src/storefront-core/text-corner-scale";
import type { CanvasRect } from "./canvas-coordinates";
import {
  EMPTY_SNAP_LOCK,
  snapResizeRect,
  type SizeGuide,
  type SnapGuide,
  type SnapLockState,
  type SnapRectInput,
} from "./snapping";
import type { TextInkInsets } from "./text-ink-bounds";

export type ResizeHandleKey = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

export interface ResolvedSelectionInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface ResolveSelectionInsetsParams {
  selectionInsets: TextInkInsets | null;
  selectionPaddingX: number;
  selectionPaddingY: number;
  hasExplicitWidth: boolean;
  hasExplicitHeight: boolean;
  activeHandle: ResizeHandleKey | null;
}

/**
 * Resolves the exact selection chrome insets for each axis independently.
 *
 * - On an AUTO axis (`!hasExplicitWidth` / `!hasExplicitHeight` and not
 *   actively being resized), tight glyph ink insets eliminate CSS wrap slack
 *   and line-height headroom.
 * - On an EXPLICIT axis (`hasExplicitWidth` / `hasExplicitHeight`, or actively
 *   being resized), insets are pinned to `0` on that axis so the selection box
 *   matches the authored CSS frame 1:1 both during drag AND after pointer-up —
 *   guaranteeing 0.00px snap-back regardless of wrapping, alignment, or autofit.
 */
export function resolveEffectiveSelectionInsets({
  selectionInsets,
  selectionPaddingX,
  selectionPaddingY,
  hasExplicitWidth,
  hasExplicitHeight,
  activeHandle,
}: ResolveSelectionInsetsParams): ResolvedSelectionInsets {
  const resizingX =
    activeHandle !== null &&
    (activeHandle.includes("e") || activeHandle.includes("w"));
  const resizingY =
    activeHandle !== null &&
    (activeHandle.includes("n") || activeHandle.includes("s"));

  const useExplicitX = hasExplicitWidth || resizingX;
  const useExplicitY = hasExplicitHeight || resizingY;

  if (!selectionInsets) {
    return {
      top: -selectionPaddingY,
      right: -selectionPaddingX,
      bottom: -selectionPaddingY,
      left: -selectionPaddingX,
    };
  }

  return {
    top: useExplicitY ? 0 : selectionInsets.top,
    right: useExplicitX ? 0 : selectionInsets.right,
    bottom: useExplicitY ? 0 : selectionInsets.bottom,
    left: useExplicitX ? 0 : selectionInsets.left,
  };
}

export interface ResolveDisplayDimensionsParams {
  width: number | undefined;
  height: number | undefined;
  measuredWidth: number | undefined;
  storeWidth: number | undefined;
  selectionInsets: TextInkInsets | null;
}

/**
 * Resolves the width and height shown in the live geometry HUD and ARIA attrs.
 * Uses explicit authored dimensions whenever set on an axis; falls back to
 * tight ink dimensions on untouched auto-sized axes.
 */
export function resolveDisplayDimensions({
  width,
  height,
  measuredWidth,
  storeWidth,
  selectionInsets,
}: ResolveDisplayDimensionsParams): {
  width: number | undefined;
  height: number | undefined;
} {
  const displayWidth =
    width != null
      ? width
      : selectionInsets
        ? selectionInsets.inkWidth
        : (measuredWidth ?? storeWidth);
  const displayHeight =
    height != null
      ? height
      : selectionInsets
        ? selectionInsets.inkHeight
        : undefined;
  return { width: displayWidth, height: displayHeight };
}

export interface FreeResizeFrameInput {
  handle: ResizeHandleKey;
  /** Pointer delta in logical canvas px (already doubled if `isCenterMode` is true). */
  dx: number;
  dy: number;
  isCenterMode: boolean;
  /** Visual selection box rect captured on pointer-down (`boundsRef`). */
  startRect: CanvasRect;
  /** DOM container box rect captured on pointer-down (`elementRef`). */
  startDomRect: CanvasRect;
  /** Initial store/local transform offsets on pointer-down. */
  startOffsetX: number;
  startOffsetY: number;
  /** Initial explicit width/height/fontScale on pointer-down (undefined if auto). */
  initialWidth: number | undefined;
  initialHeight: number | undefined;
  startFontScale: number;
  /** Bounds & minimum floors. */
  minWidth: number;
  maxWidth: number;
  minHeight?: number;
  /** Optional dynamic text autofit min-size probe (returns DOM px). */
  measureMinSize?: (candidateDomWidth: number) => {
    minWidth: number;
    minHeight: number;
  };
  /** Cached min-width floor for fixed-height horizontal shrink (mutated/returned). */
  cachedMinWidthForFixedHeight: number | null;
  /** Snapping context. */
  otherRects: readonly SnapRectInput[];
  containerRect: CanvasRect | null;
  extraContainerLinesX?: readonly number[];
  extraContainerLinesY?: readonly number[];
  zoom: number;
  snapEnabled: boolean;
  showGrid: boolean;
  gridSize: number;
  pointerType: "mouse" | "pen" | "touch";
  prevSnapLock: SnapLockState;
}

export interface FreeResizeFrameResult {
  width: number | undefined;
  height: number | undefined;
  offsetX: number;
  offsetY: number;
  fontScale: number;
  /** Resulting visual box in logical canvas coordinates (matches post-release rect). */
  visualRect: CanvasRect;
  guides: SnapGuide[];
  sizeGuides: SizeGuide[];
  didSnap: boolean;
  nextLock: SnapLockState;
  nextCachedMinWidthForFixedHeight: number | null;
}

const PERSISTED_MIN_DIM_PX = 4;

/**
 * Computes one frame of freeform edge or corner resizing for any CanvasNode
 * (including tight-ink text elements and standard boxes).
 *
 * Key invariants:
 * 1. The actively dragged edge(s) track the pointer 1:1 in logical canvas space.
 * 2. Opposite edge(s) remain strictly anchored (0px drift).
 *    - For X, anchors to `startRect` so auto-width horizontal wrap/alignment
 *      slack never explodes the box outward on the first resize.
 *    - For Y, when transitioning from auto-height (`initialHeight == null`),
 *      anchors the opposite edge to `startDomRect` so the CSS box can hold the
 *      authored line-height without triggering spurious Stage 2 font shrinking
 *      when dragging an edge outward.
 * 3. `visualRect` equals the exact DOM rect produced by `(width, height,
 *    offsetX, offsetY)` on every resized axis, so releasing the pointer
 *    produces 0.00px snap-back.
 */
export function computeFreeResizeFrame(
  input: FreeResizeFrameInput,
): FreeResizeFrameResult {
  const {
    handle,
    dx,
    dy,
    isCenterMode,
    startRect,
    startDomRect,
    startOffsetX,
    startOffsetY,
    initialWidth,
    initialHeight,
    startFontScale,
    minWidth,
    maxWidth,
    minHeight = 24,
    measureMinSize,
    otherRects,
    containerRect,
    extraContainerLinesX,
    extraContainerLinesY,
    zoom,
    snapEnabled,
    showGrid,
    gridSize,
    pointerType,
    prevSnapLock,
  } = input;

  let cachedMinW = input.cachedMinWidthForFixedHeight;

  const activeEdges: ResizeActiveEdges = {
    top: handle.includes("n"),
    right: handle.includes("e"),
    bottom: handle.includes("s"),
    left: handle.includes("w"),
  };
  const resizedX = Boolean(activeEdges.left || activeEdges.right);
  const resizedY = Boolean(activeEdges.top || activeEdges.bottom);

  // Anchor coordinates for each axis:
  // - X always anchors to `startRect` (visual box) so centered/wrapped auto-width
  //   text keeps its visible opposite edge pinned instead of jumping to 100% slot width.
  // - Y anchors to `startDomRect` when transitioning from auto-height so growing a
  //   display heading outward never crushes its font inside a shorter-than-line-height box.
  const anchorLeft = startRect.x;
  const anchorRight = startRect.x + startRect.width;
  const anchorWidth = startRect.width;

  const useDomAnchorY = initialHeight == null;
  const anchorTop = useDomAnchorY ? startDomRect.y : startRect.y;
  const anchorBottom = useDomAnchorY
    ? startDomRect.y + startDomRect.height
    : startRect.y + startRect.height;
  const anchorHeight = Math.max(0, anchorBottom - anchorTop);

  // Never artificially shrink an element narrower than it started just because
  // its initial natural width exceeded the default maxWidth cap.
  const effectiveMaxWidth = Math.max(maxWidth, Math.ceil(anchorWidth));

  // Candidate edges in logical canvas coordinates before snapping.
  // The dragged edge always moves directly from the handle's visible start edge.
  let rawLeft = anchorLeft;
  let rawRight = anchorRight;
  if (resizedX) {
    if (isCenterMode) {
      const centerX = anchorLeft + anchorWidth / 2;
      const candidateW = Math.min(
        effectiveMaxWidth,
        Math.max(0, anchorWidth + (activeEdges.right ? dx : -dx)),
      );
      rawLeft = centerX - candidateW / 2;
      rawRight = centerX + candidateW / 2;
    } else if (activeEdges.right) {
      const candidateW = Math.min(
        effectiveMaxWidth,
        Math.max(0, anchorWidth + dx),
      );
      rawLeft = anchorLeft;
      rawRight = anchorLeft + candidateW;
    } else {
      const candidateW = Math.min(
        effectiveMaxWidth,
        Math.max(0, anchorWidth - dx),
      );
      rawRight = anchorRight;
      rawLeft = anchorRight - candidateW;
    }
  }

  let rawTop = anchorTop;
  let rawBottom = anchorBottom;
  if (resizedY) {
    if (isCenterMode) {
      const centerY = anchorTop + anchorHeight / 2;
      const candidateH = Math.max(
        0,
        startRect.height + (activeEdges.bottom ? dy : -dy),
      );
      rawTop = centerY - candidateH / 2;
      rawBottom = centerY + candidateH / 2;
    } else if (activeEdges.bottom) {
      const draggedBottom = startRect.y + startRect.height + dy;
      rawTop = anchorTop;
      rawBottom = Math.max(anchorTop, draggedBottom);
    } else {
      const draggedTop = startRect.y + dy;
      rawBottom = anchorBottom;
      rawTop = Math.min(anchorBottom, draggedTop);
    }
  }

  const rawCanvasCandidate: CanvasRect = {
    x: rawLeft,
    y: rawTop,
    width: Math.max(0, rawRight - rawLeft),
    height: Math.max(0, rawBottom - rawTop),
  };

  const snapResult = snapResizeRect(
    rawCanvasCandidate,
    activeEdges,
    otherRects,
    containerRect,
    {
      zoom,
      snapEnabled: snapEnabled && !isCenterMode,
      showGrid,
      gridSize,
      pointerType,
      extraContainerLinesX,
      extraContainerLinesY,
    },
    prevSnapLock,
  );

  const snappedWidth = resizedX
    ? Math.min(effectiveMaxWidth, snapResult.rect.width)
    : anchorWidth;
  const snappedHeight = resizedY ? snapResult.rect.height : anchorHeight;

  // Enforce dynamic minimum size (for text autofit floors & unbreakable tokens)
  const minWidthFloor = Math.max(
    PERSISTED_MIN_DIM_PX,
    Math.min(minWidth, anchorWidth > 0 ? anchorWidth : minWidth),
  );
  const minHeightFloor = Math.max(
    PERSISTED_MIN_DIM_PX,
    Math.min(minHeight, anchorHeight > 0 ? anchorHeight : minHeight),
  );

  let effectiveMinWidth = minWidthFloor;
  let effectiveMinHeight = minHeightFloor;

  if (measureMinSize) {
    const probeDomWidth = resizedX
      ? Math.max(PERSISTED_MIN_DIM_PX, snappedWidth)
      : Math.max(PERSISTED_MIN_DIM_PX, startDomRect.width);
    const measured = measureMinSize(probeDomWidth);

    effectiveMinWidth = Math.min(
      effectiveMaxWidth,
      Math.max(minWidthFloor, Math.ceil(measured.minWidth)),
    );
    effectiveMinHeight =
      measured.minHeight > 0
        ? Math.max(PERSISTED_MIN_DIM_PX, Math.ceil(measured.minHeight))
        : minHeightFloor;

    if (
      resizedX &&
      !resizedY &&
      initialHeight != null &&
      measured.minHeight > initialHeight
    ) {
      if (cachedMinW === null) {
        let lo = effectiveMinWidth;
        let hi = Math.max(lo, startDomRect.width);
        let best = hi;
        for (let i = 0; i < 8; i += 1) {
          const mid = (lo + hi) / 2;
          if (measureMinSize(mid).minHeight <= initialHeight) {
            best = mid;
            hi = mid;
          } else {
            lo = mid;
          }
        }
        cachedMinW = Math.max(PERSISTED_MIN_DIM_PX, Math.ceil(best));
      }
      effectiveMinWidth = Math.min(
        effectiveMaxWidth,
        Math.max(effectiveMinWidth, cachedMinW),
      );
    }

    if (resizedX && snappedWidth < effectiveMinWidth) {
      const remeasured = measureMinSize(effectiveMinWidth);
      effectiveMinHeight =
        remeasured.minHeight > 0
          ? Math.max(PERSISTED_MIN_DIM_PX, Math.ceil(remeasured.minHeight))
          : minHeightFloor;
    }
  }

  const anchorRect: AutofitRect = {
    x: anchorLeft,
    y: anchorTop,
    width: anchorWidth,
    height: anchorHeight,
  };

  const snappedCandidate: AutofitRect = {
    x: resizedX
      ? isCenterMode
        ? anchorLeft + anchorWidth / 2 - snappedWidth / 2
        : activeEdges.left
          ? anchorRight - snappedWidth
          : anchorLeft
      : anchorLeft,
    y: resizedY
      ? isCenterMode
        ? anchorTop + anchorHeight / 2 - snappedHeight / 2
        : activeEdges.top
          ? anchorBottom - snappedHeight
          : anchorTop
      : anchorTop,
    width: snappedWidth,
    height: snappedHeight,
  };

  const clamped = clampResizedRectToMinSize(
    anchorRect,
    snappedCandidate,
    activeEdges,
    resizedX ? effectiveMinWidth : 0,
    resizedY ? effectiveMinHeight : 0,
  );

  const finalCanvasWidth = Math.round(clamped.width);
  const finalCanvasHeight = Math.round(clamped.height);

  // Keep target origin in exact float until the single offset round below so
  // sub-pixel DOM origins never pick up a 1px double-rounding drift.
  const exactCanvasX = resizedX
    ? isCenterMode
      ? anchorLeft + anchorWidth / 2 - finalCanvasWidth / 2
      : activeEdges.left
        ? anchorRight - finalCanvasWidth
        : anchorLeft
    : startDomRect.x;

  const exactCanvasY = resizedY
    ? isCenterMode
      ? anchorTop + anchorHeight / 2 - finalCanvasHeight / 2
      : activeEdges.top
        ? anchorBottom - finalCanvasHeight
        : anchorTop
    : startDomRect.y;

  const finalOffsetX = resizedX
    ? Math.round(startOffsetX + (exactCanvasX - startDomRect.x))
    : startOffsetX;
  const finalOffsetY = resizedY
    ? Math.round(startOffsetY + (exactCanvasY - startDomRect.y))
    : startOffsetY;

  const finalWidth = resizedX ? finalCanvasWidth : initialWidth;
  const finalHeight = resizedY ? finalCanvasHeight : initialHeight;

  const xUnclamped =
    !resizedX || Math.abs(clamped.width - snappedWidth) < 0.01;
  const yUnclamped =
    !resizedY || Math.abs(clamped.height - snappedHeight) < 0.01;

  const filteredGuides = snapResult.guides.filter((g) =>
    g.axis === "x" ? xUnclamped : yUnclamped,
  );
  const filteredSizeGuides = snapResult.sizeGuides.filter((g) =>
    g.axis === "x" ? xUnclamped : yUnclamped,
  );
  const didSnap =
    snapEnabled &&
    !isCenterMode &&
    (filteredGuides.length > 0 || filteredSizeGuides.length > 0);

  return {
    width: finalWidth,
    height: finalHeight,
    offsetX: finalOffsetX,
    offsetY: finalOffsetY,
    fontScale: startFontScale,
    visualRect: {
      x: resizedX ? startDomRect.x + (finalOffsetX - startOffsetX) : startRect.x,
      y: resizedY ? startDomRect.y + (finalOffsetY - startOffsetY) : startRect.y,
      width: resizedX ? finalCanvasWidth : startRect.width,
      height: resizedY ? finalCanvasHeight : startRect.height,
    },
    guides: filteredGuides,
    sizeGuides: filteredSizeGuides,
    didSnap,
    nextLock: snapResult.nextLock,
    nextCachedMinWidthForFixedHeight: cachedMinW,
  };
}

export interface ResolveCornerScaleStartRectParams {
  startRect: CanvasRect;
  startDomRect: CanvasRect;
  initialWidth: number | undefined;
  initialHeight: number | undefined;
  selectionInsets: TextInkInsets | null;
}

/**
 * Resolves the starting rectangle for proportional text corner scaling.
 *
 * - Explicit axes use `startDomRect` directly (which matches `startRect` 1:1).
 * - Untouched auto-width expands the tight ink rect by pure glyph sidebearings
 *   (clamped inside `startDomRect`) so CSS advance width doesn't trigger
 *   spurious line wrapping at 1x while still stripping centered wrap slack.
 * - Untouched auto-height uses `startDomRect` so line-height headroom doesn't
 *   cause `text-box-autofit` to shrink the font inside a shorter-than-line-box frame.
 */
export function resolveCornerScaleStartRect({
  startRect,
  startDomRect,
  initialWidth,
  selectionInsets,
}: ResolveCornerScaleStartRectParams): CanvasRect {
  let x = startDomRect.x;
  let width = Math.max(1, startDomRect.width);

  if (initialWidth == null) {
    if (selectionInsets) {
      const domRight = startDomRect.x + startDomRect.width;
      const leftPad = Math.max(0, selectionInsets.sidebearingLeft);
      const rightPad = Math.max(0, selectionInsets.sidebearingRight);
      const rawLeft = Math.max(startDomRect.x, startRect.x - leftPad);
      const rawRight = Math.min(domRight, startRect.x + startRect.width + rightPad);
      x = rawLeft;
      width = Math.max(1, Math.ceil(rawRight - rawLeft));
    } else {
      x = startRect.x;
      width = Math.max(1, startRect.width);
    }
  }

  const y = startDomRect.y;
  const height = Math.max(1, startDomRect.height);

  return { x, y, width, height };
}

export interface TextCornerScaleFrameInput {
  corner: CornerHandle;
  dx: number;
  dy: number;
  startRect: CanvasRect;
  startDomRect: CanvasRect;
  startOffsetX: number;
  startOffsetY: number;
  startFontSizePx: number;
  minFontSizePx?: number;
  maxFontSizePx?: number;
  otherRects: readonly SnapRectInput[];
  containerRect: CanvasRect | null;
  extraContainerLinesX?: readonly number[];
  extraContainerLinesY?: readonly number[];
  zoom: number;
  snapEnabled: boolean;
  showGrid: boolean;
  gridSize: number;
  pointerType: "mouse" | "pen" | "touch";
  prevSnapLock: SnapLockState;
}

export interface TextCornerScaleFrameResult {
  width: number;
  height: number;
  offsetX: number;
  offsetY: number;
  fontSizePx: number;
  effectiveScale: number;
  clampedMin: boolean;
  clampedMax: boolean;
  visualRect: CanvasRect;
  guides: SnapGuide[];
  sizeGuides: SizeGuide[];
  didSnap: boolean;
  nextLock: SnapLockState;
}

/**
 * Computes one frame of proportional corner-handle text scaling, cooperating
 * with `snapResizeRect` by snapping the dragged corner edges first, deriving a
 * single uniform `snappedScale`, and passing it through
 * `computeCornerScaledTextRect` so snapping never stretches text out of proportion.
 */
export function computeTextCornerScaleFrame(
  input: TextCornerScaleFrameInput,
): TextCornerScaleFrameResult {
  const {
    corner,
    dx,
    dy,
    startRect,
    startDomRect,
    startOffsetX,
    startOffsetY,
    startFontSizePx,
    minFontSizePx = TEXT_CORNER_SCALE_CONFIG.MIN_FONT_SIZE_PX,
    maxFontSizePx = TEXT_CORNER_SCALE_CONFIG.MAX_FONT_SIZE_PX,
    otherRects,
    containerRect,
    extraContainerLinesX,
    extraContainerLinesY,
    zoom,
    snapEnabled,
    showGrid,
    gridSize,
    pointerType,
    prevSnapLock,
  } = input;

  const unsnapped = computeCornerScaledTextRect({
    startRect,
    startFontSizePx,
    pointerDelta: { dx, dy },
    corner,
    minFontSizePx,
    maxFontSizePx,
  });

  let finalResult = unsnapped;
  let guides: SnapGuide[] = [];
  let sizeGuides: SizeGuide[] = [];
  let nextLock: SnapLockState = EMPTY_SNAP_LOCK;
  let didSnap = false;

  if (snapEnabled) {
    const activeEdges: ResizeActiveEdges = {
      top: corner === "nw" || corner === "ne",
      right: corner === "ne" || corner === "se",
      bottom: corner === "sw" || corner === "se",
      left: corner === "nw" || corner === "sw",
    };
    const safeStartW = startRect.width > 0 ? startRect.width : 1;
    const safeStartH = startRect.height > 0 ? startRect.height : 1;
    const startRight = startRect.x + safeStartW;
    const startBottom = startRect.y + safeStartH;

    const candW = safeStartW * unsnapped.effectiveScale;
    const candH = safeStartH * unsnapped.effectiveScale;
    const proportionalCandidate: CanvasRect = {
      x: activeEdges.left ? startRight - candW : startRect.x,
      y: activeEdges.top ? startBottom - candH : startRect.y,
      width: candW,
      height: candH,
    };

    const snapRes = snapResizeRect(
      proportionalCandidate,
      activeEdges,
      otherRects,
      containerRect,
      {
        zoom,
        snapEnabled: true,
        showGrid,
        gridSize,
        pointerType,
        extraContainerLinesX,
        extraContainerLinesY,
      },
      prevSnapLock,
    );

    const rawEdgeX = activeEdges.left
      ? proportionalCandidate.x
      : proportionalCandidate.x + proportionalCandidate.width;
    const rawEdgeY = activeEdges.top
      ? proportionalCandidate.y
      : proportionalCandidate.y + proportionalCandidate.height;

    let scaleX: number | null = null;
    let distX = Number.POSITIVE_INFINITY;
    if (snapRes.nextLock.x !== null) {
      const snappedEdgeX = snapRes.nextLock.x.snappedCoord;
      const snappedW = activeEdges.left
        ? startRight - snappedEdgeX
        : snappedEdgeX - startRect.x;
      if (snappedW > 0) {
        scaleX = snappedW / safeStartW;
        distX = Math.abs(snappedEdgeX - rawEdgeX);
      }
    }

    let scaleY: number | null = null;
    let distY = Number.POSITIVE_INFINITY;
    if (snapRes.nextLock.y !== null) {
      const snappedEdgeY = snapRes.nextLock.y.snappedCoord;
      const snappedH = activeEdges.top
        ? startBottom - snappedEdgeY
        : snappedEdgeY - startRect.y;
      if (snappedH > 0) {
        scaleY = snappedH / safeStartH;
        distY = Math.abs(snappedEdgeY - rawEdgeY);
      }
    }

    let snappedScale: number | undefined;
    if (scaleX !== null && scaleY !== null) {
      snappedScale = distX <= distY ? scaleX : scaleY;
    } else if (scaleX !== null) {
      snappedScale = scaleX;
    } else if (scaleY !== null) {
      snappedScale = scaleY;
    }

    if (snappedScale !== undefined) {
      finalResult = computeCornerScaledTextRect({
        startRect,
        startFontSizePx,
        pointerDelta: { dx, dy },
        corner,
        minFontSizePx,
        maxFontSizePx,
        snappedScale,
      });

      const finalEdgeX = activeEdges.left
        ? finalResult.rect.x
        : finalResult.rect.x + finalResult.rect.width;
      const finalEdgeY = activeEdges.top
        ? finalResult.rect.y
        : finalResult.rect.y + finalResult.rect.height;

      const alignedX =
        snapRes.nextLock.x !== null &&
        Math.abs(finalEdgeX - snapRes.nextLock.x.snappedCoord) <= 1;
      const alignedY =
        snapRes.nextLock.y !== null &&
        Math.abs(finalEdgeY - snapRes.nextLock.y.snappedCoord) <= 1;

      guides = snapRes.guides.filter((g) =>
        g.axis === "x"
          ? alignedX && Math.abs(finalEdgeX - g.position) <= 1
          : alignedY && Math.abs(finalEdgeY - g.position) <= 1,
      );
      sizeGuides = snapRes.sizeGuides.filter((g) =>
        g.axis === "x"
          ? alignedX && Math.abs(finalResult.rect.width - g.size) <= 1
          : alignedY && Math.abs(finalResult.rect.height - g.size) <= 1,
      );
      nextLock = {
        x: alignedX ? snapRes.nextLock.x : null,
        y: alignedY ? snapRes.nextLock.y : null,
      };
      didSnap = guides.length > 0 || sizeGuides.length > 0;
    }
  }

  const offsetX = Math.round(
    startOffsetX + (finalResult.rect.x - startDomRect.x),
  );
  const offsetY = Math.round(
    startOffsetY + (finalResult.rect.y - startDomRect.y),
  );

  return {
    width: finalResult.rect.width,
    height: finalResult.rect.height,
    offsetX,
    offsetY,
    fontSizePx: finalResult.fontSizePx,
    effectiveScale: finalResult.effectiveScale,
    clampedMin: finalResult.clampedMin,
    clampedMax: finalResult.clampedMax,
    visualRect: {
      x: startDomRect.x + (offsetX - startOffsetX),
      y: startDomRect.y + (offsetY - startOffsetY),
      width: finalResult.rect.width,
      height: finalResult.rect.height,
    },
    guides,
    sizeGuides,
    didSnap,
    nextLock,
  };
}

export type GeometryBreakpoint = "desktop" | "mobile";

export interface GeometrySizeState {
  width?: number;
  height?: number;
  fontScale: number;
}

export interface GeometryBaseSlotState {
  width: number;
  height: number;
}

export interface GeometrySliceState {
  sizes: Record<string, Partial<Record<GeometryBreakpoint, GeometrySizeState>>>;
  positions: Record<
    string,
    Partial<Record<GeometryBreakpoint, { x: number; y: number }>>
  >;
  fontSize: Record<string, Partial<Record<GeometryBreakpoint, number>>>;
  lineHeight: Record<string, Partial<Record<GeometryBreakpoint, number>>>;
  baseSlots?: Record<
    string,
    Partial<Record<GeometryBreakpoint, GeometryBaseSlotState>>
  >;
}

export interface GeometryTypographyPatch {
  fontSize?: number;
  lineHeight?: number;
}

const DEFAULT_GEOMETRY_SIZE: GeometrySizeState = { fontScale: 1 };

export function normalizeBaseSlot(
  slot: GeometryBaseSlotState | null | undefined,
): GeometryBaseSlotState | undefined {
  if (
    !slot ||
    !Number.isFinite(slot.width) ||
    slot.width <= 0 ||
    !Number.isFinite(slot.height) ||
    slot.height <= 0
  ) {
    return undefined;
  }
  return {
    width: Math.round(slot.width * 100) / 100,
    height: Math.round(slot.height * 100) / 100,
  };
}

/**
 * Pure atomic patch builder used by `useBuilderStore.updateGeometry` so rect,
 * position, `fontSize`, unitless `lineHeight`, and first-edit `baseSlots`
 * commit together in ONE Zustand `set(...)` call (1 Undo/Redo history entry)
 * with strict per-breakpoint Desktop vs Mobile isolation.
 */
export function buildAtomicGeometryPatch(
  state: GeometrySliceState,
  id: string,
  breakpoint: GeometryBreakpoint,
  size: Partial<GeometrySizeState>,
  pos?: { x?: number; y?: number },
  typography?: GeometryTypographyPatch,
  baseSlot?: GeometryBaseSlotState,
): Partial<GeometrySliceState> {
  const prevSize = state.sizes[id]?.[breakpoint] ?? DEFAULT_GEOMETRY_SIZE;
  const patch: Partial<GeometrySliceState> = {
    sizes: {
      ...state.sizes,
      [id]: {
        ...state.sizes[id],
        [breakpoint]: { ...prevSize, ...size },
      },
    },
  };

  if (pos) {
    const prevPos = state.positions[id]?.[breakpoint] ?? { x: 0, y: 0 };
    patch.positions = {
      ...state.positions,
      [id]: {
        ...state.positions[id],
        [breakpoint]: { ...prevPos, ...pos },
      },
    };
  }

  if (typography?.fontSize != null) {
    patch.fontSize = {
      ...state.fontSize,
      [id]: {
        ...state.fontSize[id],
        [breakpoint]: typography.fontSize,
      },
    };
  }

  if (typography?.lineHeight != null) {
    patch.lineHeight = {
      ...state.lineHeight,
      [id]: {
        ...state.lineHeight[id],
        [breakpoint]: typography.lineHeight,
      },
    };
  }

  const normalizedSlot = normalizeBaseSlot(baseSlot);
  if (normalizedSlot && !state.baseSlots?.[id]?.[breakpoint]) {
    patch.baseSlots = {
      ...state.baseSlots,
      [id]: {
        ...state.baseSlots?.[id],
        [breakpoint]: normalizedSlot,
      },
    };
  }

  return patch;
}
