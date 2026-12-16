/**
 * Pure, deterministic smart-snapping engine for canvas drag and resize operations.
 *
 * Zero DOM, zero React, zero store imports. All intermediate math stays in exact
 * floating-point coordinates and rounds the returned rectangle ONCE at the end.
 */

import type { CanvasRect } from "./canvas-coordinates";

export const EPSILON = 0.01;
export const DEFAULT_SNAP_THRESHOLD_PX = 6;
export const DEFAULT_RELEASE_THRESHOLD_PX = 10;
export const DEFAULT_TOUCH_SNAP_THRESHOLD_PX = 10;
export const DEFAULT_TOUCH_RELEASE_THRESHOLD_PX = 14;
export const DEFAULT_GRID_SIZE = 8;

export type SnapAxis = "x" | "y";
export type SnapAnchorX = "left" | "center" | "right";
export type SnapAnchorY = "top" | "middle" | "bottom";
export type SnapAnchor = SnapAnchorX | SnapAnchorY;
export type SnapSourceKind = "element" | "container" | "grid" | "spacing" | "size";
export type GuideSourceKind = "element" | "container" | "grid";

export interface SnapRectInput extends CanvasRect {
  id?: string;
}

export interface ResizeActiveEdges {
  top?: boolean;
  right?: boolean;
  bottom?: boolean;
  left?: boolean;
}

export interface SnapOptions {
  /** Effective visual zoom/scale factor (e.g. `0.5`, `1`, `2`). */
  zoom: number;
  /** Master toggle; when `false`, disables all snapping and emits no guides. */
  snapEnabled: boolean;
  /** When `true`, snaps to grid multiples of `gridSize` as lowest-priority fallback. */
  showGrid: boolean;
  /** Logical canvas grid step in px (default `8`). */
  gridSize?: number;
  /** Screen-pixel distance to engage a snap (default `6`, or `10` for touch). */
  thresholdPx?: number;
  /** Screen-pixel distance to release an active sticky lock (default `10`, or `14` for touch). */
  releaseThresholdPx?: number;
  /** Optional axis constraint: `"x"` snaps X only, `"y"` snaps Y only, `null`/`undefined` snaps both. */
  lockAxis?: SnapAxis | null;
  /** Pointer modality hint used to pick touch vs mouse default thresholds when omitted. */
  pointerType?: "mouse" | "pen" | "touch";
  /** Optional additional vertical container guide lines (e.g. content-frame margins/columns). */
  extraContainerLinesX?: readonly number[];
  /** Optional additional horizontal container guide lines. */
  extraContainerLinesY?: readonly number[];
}

export interface SnapGuide {
  axis: SnapAxis;
  /** Guide coordinate along `axis` (`x` for vertical guides, `y` for horizontal guides). */
  position: number;
  /** Span start on the perpendicular axis (`y1` for `axis="x"`, `x1` for `axis="y"`). */
  start: number;
  /** Span end on the perpendicular axis (`y2` for `axis="x"`, `x2` for `axis="y"`). */
  end: number;
  /** Highest-priority target source aligned with this guide. */
  source: GuideSourceKind;
  /** Moving-rect anchor that aligned with this guide. */
  anchor: SnapAnchor;
  /** Optional IDs of aligned sibling rects. */
  targetIds?: string[];
}

export interface SpacingGuide {
  axis: SnapAxis;
  /** Start coordinate along `axis`. */
  start: number;
  /** End coordinate along `axis`. */
  end: number;
  /** Perpendicular coordinate at which the spacing indicator sits. */
  crossPosition: number;
  /** Exact floating-point gap distance in logical canvas px. */
  exactDistance: number;
  /** Rounded pixel distance for displaying the pill badge. */
  distance: number;
  /** Explicit segment endpoints for direct rendering. */
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

export interface SizeGuide {
  axis: SnapAxis;
  /** Exact matched dimension (width for `axis="x"`, height for `axis="y"`). */
  size: number;
  /** Rounded pixel dimension for badge display. */
  roundedSize: number;
  /** Moving rect snapshot at the snapped state. */
  movingRect: CanvasRect;
  /** Sibling rect whose width or height matched. */
  matchedRect: CanvasRect;
  matchedId?: string;
}

export interface AxisSnapLock {
  /** Locked target coordinate in logical canvas space. */
  targetValue: number;
  /** Moving anchor (or `"spacing"` / `"size"`) held by this lock. */
  anchor: SnapAnchor | "spacing" | "size";
  /** Target source priority of the held lock. */
  source: SnapSourceKind;
  /** Exact unrounded snapped coordinate (rect origin for drag; edge coordinate for resize). */
  snappedCoord: number;
}

export interface SnapLockState {
  x: AxisSnapLock | null;
  y: AxisSnapLock | null;
}

export const EMPTY_SNAP_LOCK: SnapLockState = {
  x: null,
  y: null,
};

export interface SnapRectResult {
  rect: CanvasRect;
  guides: SnapGuide[];
  spacingGuides: SpacingGuide[];
  nextLock: SnapLockState;
}

export interface SnapResizeResult {
  rect: CanvasRect;
  guides: SnapGuide[];
  sizeGuides: SizeGuide[];
  nextLock: SnapLockState;
}

interface AxisCandidate {
  snappedCoord: number;
  targetValue: number;
  distance: number;
  source: SnapSourceKind;
  anchor: SnapAnchor | "spacing" | "size";
}

interface AxisSnapResolution {
  snappedCoord: number;
  snapped: boolean;
  winningSource: SnapSourceKind | null;
  winningAnchor: SnapAnchor | "spacing" | "size" | null;
  nextLock: AxisSnapLock | null;
}

interface ResolvedThresholds {
  engage: number;
  release: number;
  gridSize: number;
}

const SOURCE_PRIORITY: Record<SnapSourceKind, number> = {
  element: 0,
  spacing: 1,
  size: 1,
  container: 2,
  grid: 3,
};

function normalizeZero(value: number): number {
  return Object.is(value, -0) ? 0 : value;
}

/**
 * Rounds a canvas rectangle to nearest integer pixels in a single pass.
 */
export function roundRect(rect: CanvasRect): CanvasRect {
  return {
    x: normalizeZero(Math.round(rect.x)),
    y: normalizeZero(Math.round(rect.y)),
    width: normalizeZero(Math.round(rect.width)),
    height: normalizeZero(Math.round(rect.height)),
  };
}

function resolveThresholds(options: SnapOptions): ResolvedThresholds {
  const safeZoom = Number.isFinite(options.zoom) && options.zoom > 0 ? options.zoom : 1;
  const isTouch = options.pointerType === "touch";
  const thresholdPx =
    options.thresholdPx !== undefined &&
    Number.isFinite(options.thresholdPx) &&
    options.thresholdPx >= 0
      ? options.thresholdPx
      : isTouch
        ? DEFAULT_TOUCH_SNAP_THRESHOLD_PX
        : DEFAULT_SNAP_THRESHOLD_PX;
  const rawReleasePx =
    options.releaseThresholdPx !== undefined &&
    Number.isFinite(options.releaseThresholdPx) &&
    options.releaseThresholdPx >= 0
      ? options.releaseThresholdPx
      : isTouch
        ? DEFAULT_TOUCH_RELEASE_THRESHOLD_PX
        : DEFAULT_RELEASE_THRESHOLD_PX;
  const releasePx = Math.max(rawReleasePx, thresholdPx);
  const gridSize =
    options.gridSize !== undefined && Number.isFinite(options.gridSize) && options.gridSize > 0
      ? options.gridSize
      : DEFAULT_GRID_SIZE;

  return {
    engage: thresholdPx / safeZoom,
    release: releasePx / safeZoom,
    gridSize,
  };
}

function isBetterCandidate(next: AxisCandidate, current: AxisCandidate | null): boolean {
  if (!current) return true;
  const diff = next.distance - current.distance;
  if (Math.abs(diff) <= EPSILON) {
    const nextPriority = SOURCE_PRIORITY[next.source];
    const currentPriority = SOURCE_PRIORITY[current.source];
    if (nextPriority !== currentPriority) {
      return nextPriority < currentPriority;
    }
    if (next.distance !== current.distance) {
      return next.distance < current.distance;
    }
    return next.snappedCoord < current.snappedCoord;
  }
  return diff < 0;
}

function resolveAxisWithHysteresis(
  rawCoord: number,
  bestCandidate: AxisCandidate | null,
  prevLock: AxisSnapLock | null,
  release: number,
): AxisSnapResolution {
  if (prevLock) {
    const lockDist = Math.abs(rawCoord - prevLock.snappedCoord);
    if (lockDist <= release + EPSILON) {
      if (
        bestCandidate &&
        bestCandidate.source !== "grid" &&
        Math.abs(bestCandidate.snappedCoord - prevLock.snappedCoord) > EPSILON
      ) {
        const shouldOverride =
          prevLock.source === "grid"
            ? bestCandidate.distance <= lockDist + EPSILON
            : bestCandidate.distance < lockDist - EPSILON;
        if (shouldOverride) {
          return {
            snappedCoord: bestCandidate.snappedCoord,
            snapped: true,
            winningSource: bestCandidate.source,
            winningAnchor: bestCandidate.anchor,
            nextLock: {
              targetValue: bestCandidate.targetValue,
              anchor: bestCandidate.anchor,
              source: bestCandidate.source,
              snappedCoord: bestCandidate.snappedCoord,
            },
          };
        }
      }

      return {
        snappedCoord: prevLock.snappedCoord,
        snapped: true,
        winningSource: prevLock.source,
        winningAnchor: prevLock.anchor,
        nextLock: prevLock,
      };
    }
  }

  if (bestCandidate) {
    return {
      snappedCoord: bestCandidate.snappedCoord,
      snapped: true,
      winningSource: bestCandidate.source,
      winningAnchor: bestCandidate.anchor,
      nextLock: {
        targetValue: bestCandidate.targetValue,
        anchor: bestCandidate.anchor,
        source: bestCandidate.source,
        snappedCoord: bestCandidate.snappedCoord,
      },
    };
  }

  return {
    snappedCoord: rawCoord,
    snapped: false,
    winningSource: null,
    winningAnchor: null,
    nextLock: null,
  };
}

function getRectAnchorsX(rect: CanvasRect): readonly [number, number, number] {
  return [rect.x, rect.x + rect.width / 2, rect.x + rect.width];
}

function getRectAnchorsY(rect: CanvasRect): readonly [number, number, number] {
  return [rect.y, rect.y + rect.height / 2, rect.y + rect.height];
}

function rectsOverlapY(a: CanvasRect, b: CanvasRect): boolean {
  return Math.min(a.y + a.height, b.y + b.height) > Math.max(a.y, b.y) + EPSILON;
}

function rectsOverlapX(a: CanvasRect, b: CanvasRect): boolean {
  return Math.min(a.x + a.width, b.x + b.width) > Math.max(a.x, b.x) + EPSILON;
}

function overlapMidpointY(a: CanvasRect, b: CanvasRect): number {
  const top = Math.max(a.y, b.y);
  const bottom = Math.min(a.y + a.height, b.y + b.height);
  return (top + bottom) / 2;
}

function overlapMidpointX(a: CanvasRect, b: CanvasRect): number {
  const left = Math.max(a.x, b.x);
  const right = Math.min(a.x + a.width, b.x + b.width);
  return (left + right) / 2;
}

function hasInterveningHorizontal(
  neighbors: readonly CanvasRect[],
  gapStart: number,
  gapEnd: number,
  excludeA?: CanvasRect,
  excludeB?: CanvasRect,
): boolean {
  for (let i = 0; i < neighbors.length; i += 1) {
    const r = neighbors[i];
    if (r === excludeA || r === excludeB) continue;
    const rRight = r.x + r.width;
    if (rRight > gapStart + EPSILON && r.x < gapEnd - EPSILON) {
      return true;
    }
  }
  return false;
}

function hasInterveningVertical(
  neighbors: readonly CanvasRect[],
  gapStart: number,
  gapEnd: number,
  excludeA?: CanvasRect,
  excludeB?: CanvasRect,
): boolean {
  for (let i = 0; i < neighbors.length; i += 1) {
    const r = neighbors[i];
    if (r === excludeA || r === excludeB) continue;
    const rBottom = r.y + r.height;
    if (rBottom > gapStart + EPSILON && r.y < gapEnd - EPSILON) {
      return true;
    }
  }
  return false;
}

function findEqualSpacingCandidateX(
  movingRect: CanvasRect,
  otherRects: readonly SnapRectInput[],
  engage: number,
): AxisCandidate | null {
  const neighbors = otherRects
    .filter((r) => rectsOverlapY(movingRect, r))
    .sort((a, b) => a.x - b.x);

  if (neighbors.length < 2) return null;

  let best: AxisCandidate | null = null;
  const consider = (idealX: number) => {
    const distance = Math.abs(movingRect.x - idealX);
    if (distance <= engage + EPSILON) {
      const candidate: AxisCandidate = {
        snappedCoord: idealX,
        targetValue: idealX,
        distance,
        source: "spacing",
        anchor: "spacing",
      };
      if (isBetterCandidate(candidate, best)) {
        best = candidate;
      }
    }
  };

  for (let i = 0; i < neighbors.length; i += 1) {
    const first = neighbors[i];
    const firstRight = first.x + first.width;
    for (let j = i + 1; j < neighbors.length; j += 1) {
      const second = neighbors[j];
      const gap = second.x - firstRight;
      if (gap <= EPSILON) continue;
      if (hasInterveningHorizontal(neighbors, firstRight, second.x, first, second)) {
        continue;
      }

      // Case (a): moving element centered between `first` and `second`
      if (gap > movingRect.width + EPSILON) {
        const centeredGap = (gap - movingRect.width) / 2;
        if (centeredGap > EPSILON) {
          consider(firstRight + centeredGap);
        }
      }

      // Case (b): moving element adjacent to pair `(first, second)` matching their gap
      if (rectsOverlapY(first, second)) {
        const secondRight = second.x + second.width;
        const rightCandidateX = secondRight + gap;
        if (!hasInterveningHorizontal(neighbors, secondRight, rightCandidateX + movingRect.width, first, second)) {
          consider(rightCandidateX);
        }

        const leftCandidateX = first.x - gap - movingRect.width;
        if (!hasInterveningHorizontal(neighbors, leftCandidateX, first.x, first, second)) {
          consider(leftCandidateX);
        }
      }
    }
  }

  return best;
}

function findEqualSpacingCandidateY(
  movingRect: CanvasRect,
  otherRects: readonly SnapRectInput[],
  engage: number,
): AxisCandidate | null {
  const neighbors = otherRects
    .filter((r) => rectsOverlapX(movingRect, r))
    .sort((a, b) => a.y - b.y);

  if (neighbors.length < 2) return null;

  let best: AxisCandidate | null = null;
  const consider = (idealY: number) => {
    const distance = Math.abs(movingRect.y - idealY);
    if (distance <= engage + EPSILON) {
      const candidate: AxisCandidate = {
        snappedCoord: idealY,
        targetValue: idealY,
        distance,
        source: "spacing",
        anchor: "spacing",
      };
      if (isBetterCandidate(candidate, best)) {
        best = candidate;
      }
    }
  };

  for (let i = 0; i < neighbors.length; i += 1) {
    const first = neighbors[i];
    const firstBottom = first.y + first.height;
    for (let j = i + 1; j < neighbors.length; j += 1) {
      const second = neighbors[j];
      const gap = second.y - firstBottom;
      if (gap <= EPSILON) continue;
      if (hasInterveningVertical(neighbors, firstBottom, second.y, first, second)) {
        continue;
      }

      // Case (a): moving element centered between `first` and `second`
      if (gap > movingRect.height + EPSILON) {
        const centeredGap = (gap - movingRect.height) / 2;
        if (centeredGap > EPSILON) {
          consider(firstBottom + centeredGap);
        }
      }

      // Case (b): moving element adjacent to pair `(first, second)` matching their gap
      if (rectsOverlapX(first, second)) {
        const secondBottom = second.y + second.height;
        const bottomCandidateY = secondBottom + gap;
        if (!hasInterveningVertical(neighbors, secondBottom, bottomCandidateY + movingRect.height, first, second)) {
          consider(bottomCandidateY);
        }

        const topCandidateY = first.y - gap - movingRect.height;
        if (!hasInterveningVertical(neighbors, topCandidateY, first.y, first, second)) {
          consider(topCandidateY);
        }
      }
    }
  }

  return best;
}

function pushUniqueSpacingGuide(guides: SpacingGuide[], guide: SpacingGuide): void {
  const exists = guides.some(
    (g) =>
      g.axis === guide.axis &&
      Math.abs(g.start - guide.start) <= EPSILON &&
      Math.abs(g.end - guide.end) <= EPSILON &&
      Math.abs(g.crossPosition - guide.crossPosition) <= EPSILON,
  );
  if (!exists) {
    guides.push(guide);
  }
}

function makeHorizontalSpacingGuide(start: number, end: number, crossY: number): SpacingGuide {
  const exactDistance = end - start;
  return {
    axis: "x",
    start,
    end,
    crossPosition: crossY,
    exactDistance,
    distance: normalizeZero(Math.round(exactDistance)),
    startX: start,
    startY: crossY,
    endX: end,
    endY: crossY,
  };
}

function makeVerticalSpacingGuide(start: number, end: number, crossX: number): SpacingGuide {
  const exactDistance = end - start;
  return {
    axis: "y",
    start,
    end,
    crossPosition: crossX,
    exactDistance,
    distance: normalizeZero(Math.round(exactDistance)),
    startX: crossX,
    startY: start,
    endX: crossX,
    endY: end,
  };
}

function collectPostSnapSpacingGuidesX(
  snappedRect: CanvasRect,
  otherRects: readonly SnapRectInput[],
): SpacingGuide[] {
  const neighbors = otherRects
    .filter((r) => rectsOverlapY(snappedRect, r))
    .sort((a, b) => a.x - b.x);
  if (neighbors.length < 2) return [];

  const guides: SpacingGuide[] = [];
  const movingLeft = snappedRect.x;
  const movingRight = snappedRect.x + snappedRect.width;

  for (let i = 0; i < neighbors.length; i += 1) {
    const first = neighbors[i];
    const firstRight = first.x + first.width;
    for (let j = i + 1; j < neighbors.length; j += 1) {
      const second = neighbors[j];
      const pairGap = second.x - firstRight;
      if (pairGap <= EPSILON) continue;
      if (hasInterveningHorizontal(neighbors, firstRight, second.x, first, second)) {
        continue;
      }

      // Case (a): moving rect centered between `first` and `second`
      const gapBefore = movingLeft - firstRight;
      const gapAfter = second.x - movingRight;
      if (
        gapBefore > EPSILON &&
        gapAfter > EPSILON &&
        Math.abs(gapBefore - gapAfter) <= EPSILON
      ) {
        pushUniqueSpacingGuide(
          guides,
          makeHorizontalSpacingGuide(firstRight, movingLeft, overlapMidpointY(first, snappedRect)),
        );
        pushUniqueSpacingGuide(
          guides,
          makeHorizontalSpacingGuide(movingRight, second.x, overlapMidpointY(snappedRect, second)),
        );
      }

      // Case (b): moving rect adjacent to pair `(first, second)` matching `pairGap`
      if (rectsOverlapY(first, second)) {
        const secondRight = second.x + second.width;
        const rightGap = movingLeft - secondRight;
        if (
          rightGap > EPSILON &&
          Math.abs(rightGap - pairGap) <= EPSILON &&
          !hasInterveningHorizontal(neighbors, secondRight, movingLeft, first, second)
        ) {
          pushUniqueSpacingGuide(
            guides,
            makeHorizontalSpacingGuide(firstRight, second.x, overlapMidpointY(first, second)),
          );
          pushUniqueSpacingGuide(
            guides,
            makeHorizontalSpacingGuide(secondRight, movingLeft, overlapMidpointY(second, snappedRect)),
          );
        }

        const leftGap = first.x - movingRight;
        if (
          leftGap > EPSILON &&
          Math.abs(leftGap - pairGap) <= EPSILON &&
          !hasInterveningHorizontal(neighbors, movingRight, first.x, first, second)
        ) {
          pushUniqueSpacingGuide(
            guides,
            makeHorizontalSpacingGuide(movingRight, first.x, overlapMidpointY(snappedRect, first)),
          );
          pushUniqueSpacingGuide(
            guides,
            makeHorizontalSpacingGuide(firstRight, second.x, overlapMidpointY(first, second)),
          );
        }
      }
    }
  }

  return guides;
}

function collectPostSnapSpacingGuidesY(
  snappedRect: CanvasRect,
  otherRects: readonly SnapRectInput[],
): SpacingGuide[] {
  const neighbors = otherRects
    .filter((r) => rectsOverlapX(snappedRect, r))
    .sort((a, b) => a.y - b.y);
  if (neighbors.length < 2) return [];

  const guides: SpacingGuide[] = [];
  const movingTop = snappedRect.y;
  const movingBottom = snappedRect.y + snappedRect.height;

  for (let i = 0; i < neighbors.length; i += 1) {
    const first = neighbors[i];
    const firstBottom = first.y + first.height;
    for (let j = i + 1; j < neighbors.length; j += 1) {
      const second = neighbors[j];
      const pairGap = second.y - firstBottom;
      if (pairGap <= EPSILON) continue;
      if (hasInterveningVertical(neighbors, firstBottom, second.y, first, second)) {
        continue;
      }

      // Case (a): moving rect centered between `first` and `second`
      const gapBefore = movingTop - firstBottom;
      const gapAfter = second.y - movingBottom;
      if (
        gapBefore > EPSILON &&
        gapAfter > EPSILON &&
        Math.abs(gapBefore - gapAfter) <= EPSILON
      ) {
        pushUniqueSpacingGuide(
          guides,
          makeVerticalSpacingGuide(firstBottom, movingTop, overlapMidpointX(first, snappedRect)),
        );
        pushUniqueSpacingGuide(
          guides,
          makeVerticalSpacingGuide(movingBottom, second.y, overlapMidpointX(snappedRect, second)),
        );
      }

      // Case (b): moving rect adjacent to pair `(first, second)` matching `pairGap`
      if (rectsOverlapX(first, second)) {
        const secondBottom = second.y + second.height;
        const bottomGap = movingTop - secondBottom;
        if (
          bottomGap > EPSILON &&
          Math.abs(bottomGap - pairGap) <= EPSILON &&
          !hasInterveningVertical(neighbors, secondBottom, movingTop, first, second)
        ) {
          pushUniqueSpacingGuide(
            guides,
            makeVerticalSpacingGuide(firstBottom, second.y, overlapMidpointX(first, second)),
          );
          pushUniqueSpacingGuide(
            guides,
            makeVerticalSpacingGuide(secondBottom, movingTop, overlapMidpointX(second, snappedRect)),
          );
        }

        const topGap = first.y - movingBottom;
        if (
          topGap > EPSILON &&
          Math.abs(topGap - pairGap) <= EPSILON &&
          !hasInterveningVertical(neighbors, movingBottom, first.y, first, second)
        ) {
          pushUniqueSpacingGuide(
            guides,
            makeVerticalSpacingGuide(movingBottom, first.y, overlapMidpointX(snappedRect, first)),
          );
          pushUniqueSpacingGuide(
            guides,
            makeVerticalSpacingGuide(firstBottom, second.y, overlapMidpointX(first, second)),
          );
        }
      }
    }
  }

  return guides;
}

function getContainerLinesX(
  containerRect: CanvasRect | null,
  extraLines?: readonly number[],
): number[] {
  const lines: number[] = [];
  if (containerRect) {
    lines.push(
      containerRect.x,
      containerRect.x + containerRect.width / 2,
      containerRect.x + containerRect.width,
    );
  }
  if (extraLines) {
    for (let i = 0; i < extraLines.length; i += 1) {
      lines.push(extraLines[i]);
    }
  }
  return lines;
}

function getContainerLinesY(
  containerRect: CanvasRect | null,
  extraLines?: readonly number[],
): number[] {
  const lines: number[] = [];
  if (containerRect) {
    lines.push(
      containerRect.y,
      containerRect.y + containerRect.height / 2,
      containerRect.y + containerRect.height,
    );
  }
  if (extraLines) {
    for (let i = 0; i < extraLines.length; i += 1) {
      lines.push(extraLines[i]);
    }
  }
  return lines;
}

function mergeGuide(guides: SnapGuide[], next: SnapGuide): void {
  const existing = guides.find(
    (g) => g.axis === next.axis && Math.abs(g.position - next.position) <= EPSILON,
  );
  if (!existing) {
    guides.push(next);
    return;
  }
  existing.start = Math.min(existing.start, next.start);
  existing.end = Math.max(existing.end, next.end);
  if (SOURCE_PRIORITY[next.source] < SOURCE_PRIORITY[existing.source]) {
    existing.source = next.source;
  }
  if (next.targetIds && next.targetIds.length > 0) {
    const mergedIds = new Set([...(existing.targetIds ?? []), ...next.targetIds]);
    existing.targetIds = Array.from(mergedIds);
  }
}

function collectAlignedGuidesForAnchorsX(
  rect: CanvasRect,
  anchors: readonly { anchor: SnapAnchorX; value: number }[],
  otherRects: readonly SnapRectInput[],
  containerRect: CanvasRect | null,
  containerLinesX: readonly number[],
  gridWinningAnchor: SnapAnchorX | null,
): SnapGuide[] {
  const guides: SnapGuide[] = [];
  const movingTop = rect.y;
  const movingBottom = rect.y + rect.height;

  for (let a = 0; a < anchors.length; a += 1) {
    const { anchor, value: pos } = anchors[a];
    let minY = movingTop;
    let maxY = movingBottom;
    let matchedElement = false;
    let matchedContainer = false;
    const targetIds: string[] = [];

    for (let i = 0; i < otherRects.length; i += 1) {
      const other = otherRects[i];
      const otherAnchors = getRectAnchorsX(other);
      if (
        Math.abs(otherAnchors[0] - pos) <= EPSILON ||
        Math.abs(otherAnchors[1] - pos) <= EPSILON ||
        Math.abs(otherAnchors[2] - pos) <= EPSILON
      ) {
        matchedElement = true;
        minY = Math.min(minY, other.y);
        maxY = Math.max(maxY, other.y + other.height);
        if (other.id !== undefined) {
          targetIds.push(other.id);
        }
      }
    }

    for (let i = 0; i < containerLinesX.length; i += 1) {
      if (Math.abs(containerLinesX[i] - pos) <= EPSILON) {
        matchedContainer = true;
        if (containerRect) {
          minY = Math.min(minY, containerRect.y);
          maxY = Math.max(maxY, containerRect.y + containerRect.height);
        }
      }
    }

    if (matchedElement || matchedContainer) {
      mergeGuide(guides, {
        axis: "x",
        position: pos,
        start: minY,
        end: maxY,
        source: matchedElement ? "element" : "container",
        anchor,
        ...(targetIds.length > 0 ? { targetIds } : {}),
      });
    } else if (gridWinningAnchor === anchor) {
      const spanStart = containerRect ? Math.min(movingTop, containerRect.y) : movingTop;
      const spanEnd = containerRect
        ? Math.max(movingBottom, containerRect.y + containerRect.height)
        : movingBottom;
      mergeGuide(guides, {
        axis: "x",
        position: pos,
        start: spanStart,
        end: spanEnd,
        source: "grid",
        anchor,
      });
    }
  }

  return guides;
}

function collectAlignedGuidesForAnchorsY(
  rect: CanvasRect,
  anchors: readonly { anchor: SnapAnchorY; value: number }[],
  otherRects: readonly SnapRectInput[],
  containerRect: CanvasRect | null,
  containerLinesY: readonly number[],
  gridWinningAnchor: SnapAnchorY | null,
): SnapGuide[] {
  const guides: SnapGuide[] = [];
  const movingLeft = rect.x;
  const movingRight = rect.x + rect.width;

  for (let a = 0; a < anchors.length; a += 1) {
    const { anchor, value: pos } = anchors[a];
    let minX = movingLeft;
    let maxX = movingRight;
    let matchedElement = false;
    let matchedContainer = false;
    const targetIds: string[] = [];

    for (let i = 0; i < otherRects.length; i += 1) {
      const other = otherRects[i];
      const otherAnchors = getRectAnchorsY(other);
      if (
        Math.abs(otherAnchors[0] - pos) <= EPSILON ||
        Math.abs(otherAnchors[1] - pos) <= EPSILON ||
        Math.abs(otherAnchors[2] - pos) <= EPSILON
      ) {
        matchedElement = true;
        minX = Math.min(minX, other.x);
        maxX = Math.max(maxX, other.x + other.width);
        if (other.id !== undefined) {
          targetIds.push(other.id);
        }
      }
    }

    for (let i = 0; i < containerLinesY.length; i += 1) {
      if (Math.abs(containerLinesY[i] - pos) <= EPSILON) {
        matchedContainer = true;
        if (containerRect) {
          minX = Math.min(minX, containerRect.x);
          maxX = Math.max(maxX, containerRect.x + containerRect.width);
        }
      }
    }

    if (matchedElement || matchedContainer) {
      mergeGuide(guides, {
        axis: "y",
        position: pos,
        start: minX,
        end: maxX,
        source: matchedElement ? "element" : "container",
        anchor,
        ...(targetIds.length > 0 ? { targetIds } : {}),
      });
    } else if (gridWinningAnchor === anchor) {
      const spanStart = containerRect ? Math.min(movingLeft, containerRect.x) : movingLeft;
      const spanEnd = containerRect
        ? Math.max(movingRight, containerRect.x + containerRect.width)
        : movingRight;
      mergeGuide(guides, {
        axis: "y",
        position: pos,
        start: spanStart,
        end: spanEnd,
        source: "grid",
        anchor,
      });
    }
  }

  return guides;
}

function nearestGridCoordinate(value: number, origin: number, gridSize: number): number {
  return origin + Math.round((value - origin) / gridSize) * gridSize;
}

/**
 * Computes pinpoint-accurate snapped position, full post-snap alignment guides,
 * equal-spacing guides, and sticky hysteresis lock state for a dragged rectangle.
 */
export function snapRect(
  movingRect: CanvasRect,
  otherRects: readonly SnapRectInput[],
  containerRect: CanvasRect | null,
  options: SnapOptions,
  prevLock?: SnapLockState | null,
): SnapRectResult {
  if (!options.snapEnabled) {
    return {
      rect: roundRect(movingRect),
      guides: [],
      spacingGuides: [],
      nextLock: EMPTY_SNAP_LOCK,
    };
  }

  const { engage, release, gridSize } = resolveThresholds(options);
  const snapXEnabled = options.lockAxis !== "y";
  const snapYEnabled = options.lockAxis !== "x";
  const containerLinesX = getContainerLinesX(containerRect, options.extraContainerLinesX);
  const containerLinesY = getContainerLinesY(containerRect, options.extraContainerLinesY);
  const gridOriginX = containerRect?.x ?? 0;
  const gridOriginY = containerRect?.y ?? 0;

  let bestX: AxisCandidate | null = null;
  if (snapXEnabled) {
    const movingAnchorsX: readonly { anchor: SnapAnchorX; offset: number; value: number }[] = [
      { anchor: "left", offset: 0, value: movingRect.x },
      { anchor: "center", offset: movingRect.width / 2, value: movingRect.x + movingRect.width / 2 },
      { anchor: "right", offset: movingRect.width, value: movingRect.x + movingRect.width },
    ];

    const considerXTarget = (targetPos: number, source: SnapSourceKind) => {
      for (let a = 0; a < movingAnchorsX.length; a += 1) {
        const entry = movingAnchorsX[a];
        const distance = Math.abs(entry.value - targetPos);
        if (distance <= engage + EPSILON) {
          const candidate: AxisCandidate = {
            snappedCoord: targetPos - entry.offset,
            targetValue: targetPos,
            distance,
            source,
            anchor: entry.anchor,
          };
          if (isBetterCandidate(candidate, bestX)) {
            bestX = candidate;
          }
        }
      }
    };

    for (let i = 0; i < otherRects.length; i += 1) {
      const anchors = getRectAnchorsX(otherRects[i]);
      considerXTarget(anchors[0], "element");
      considerXTarget(anchors[1], "element");
      considerXTarget(anchors[2], "element");
    }

    for (let i = 0; i < containerLinesX.length; i += 1) {
      considerXTarget(containerLinesX[i], "container");
    }

    const spacingX = findEqualSpacingCandidateX(movingRect, otherRects, engage);
    if (spacingX && isBetterCandidate(spacingX, bestX)) {
      bestX = spacingX;
    }

    if (options.showGrid) {
      // Snap element origin (`left`) to grid so elements land cleanly on grid coordinates
      // without half-pixel center drift or grid aliasing overshadowing sibling snaps.
      const gridPos = nearestGridCoordinate(movingRect.x, gridOriginX, gridSize);
      const distance = Math.abs(movingRect.x - gridPos);
      if (distance <= engage + EPSILON) {
        const candidate: AxisCandidate = {
          snappedCoord: gridPos,
          targetValue: gridPos,
          distance,
          source: "grid",
          anchor: "left",
        };
        if (isBetterCandidate(candidate, bestX)) {
          bestX = candidate;
        }
      }
    }
  }

  let bestY: AxisCandidate | null = null;
  if (snapYEnabled) {
    const movingAnchorsY: readonly { anchor: SnapAnchorY; offset: number; value: number }[] = [
      { anchor: "top", offset: 0, value: movingRect.y },
      { anchor: "middle", offset: movingRect.height / 2, value: movingRect.y + movingRect.height / 2 },
      { anchor: "bottom", offset: movingRect.height, value: movingRect.y + movingRect.height },
    ];

    const considerYTarget = (targetPos: number, source: SnapSourceKind) => {
      for (let a = 0; a < movingAnchorsY.length; a += 1) {
        const entry = movingAnchorsY[a];
        const distance = Math.abs(entry.value - targetPos);
        if (distance <= engage + EPSILON) {
          const candidate: AxisCandidate = {
            snappedCoord: targetPos - entry.offset,
            targetValue: targetPos,
            distance,
            source,
            anchor: entry.anchor,
          };
          if (isBetterCandidate(candidate, bestY)) {
            bestY = candidate;
          }
        }
      }
    };

    for (let i = 0; i < otherRects.length; i += 1) {
      const anchors = getRectAnchorsY(otherRects[i]);
      considerYTarget(anchors[0], "element");
      considerYTarget(anchors[1], "element");
      considerYTarget(anchors[2], "element");
    }

    for (let i = 0; i < containerLinesY.length; i += 1) {
      considerYTarget(containerLinesY[i], "container");
    }

    const spacingY = findEqualSpacingCandidateY(movingRect, otherRects, engage);
    if (spacingY && isBetterCandidate(spacingY, bestY)) {
      bestY = spacingY;
    }

    if (options.showGrid) {
      const gridPos = nearestGridCoordinate(movingRect.y, gridOriginY, gridSize);
      const distance = Math.abs(movingRect.y - gridPos);
      if (distance <= engage + EPSILON) {
        const candidate: AxisCandidate = {
          snappedCoord: gridPos,
          targetValue: gridPos,
          distance,
          source: "grid",
          anchor: "top",
        };
        if (isBetterCandidate(candidate, bestY)) {
          bestY = candidate;
        }
      }
    }
  }

  const resX: AxisSnapResolution = snapXEnabled
    ? resolveAxisWithHysteresis(movingRect.x, bestX, prevLock?.x ?? null, release)
    : {
        snappedCoord: movingRect.x,
        snapped: false,
        winningSource: null,
        winningAnchor: null,
        nextLock: null,
      };

  const resY: AxisSnapResolution = snapYEnabled
    ? resolveAxisWithHysteresis(movingRect.y, bestY, prevLock?.y ?? null, release)
    : {
        snappedCoord: movingRect.y,
        snapped: false,
        winningSource: null,
        winningAnchor: null,
        nextLock: null,
      };

  const exactSnappedRect: CanvasRect = {
    x: resX.snappedCoord,
    y: resY.snappedCoord,
    width: movingRect.width,
    height: movingRect.height,
  };

  const guides: SnapGuide[] = [];
  if (snapXEnabled && resX.snapped) {
    const gridAnchorX: SnapAnchorX | null =
      resX.winningSource === "grid" &&
      (resX.winningAnchor === "left" ||
        resX.winningAnchor === "center" ||
        resX.winningAnchor === "right")
        ? resX.winningAnchor
        : null;
    guides.push(
      ...collectAlignedGuidesForAnchorsX(
        exactSnappedRect,
        [
          { anchor: "left", value: exactSnappedRect.x },
          { anchor: "center", value: exactSnappedRect.x + exactSnappedRect.width / 2 },
          { anchor: "right", value: exactSnappedRect.x + exactSnappedRect.width },
        ],
        otherRects,
        containerRect,
        containerLinesX,
        gridAnchorX,
      ),
    );
  }

  if (snapYEnabled && resY.snapped) {
    const gridAnchorY: SnapAnchorY | null =
      resY.winningSource === "grid" &&
      (resY.winningAnchor === "top" ||
        resY.winningAnchor === "middle" ||
        resY.winningAnchor === "bottom")
        ? resY.winningAnchor
        : null;
    guides.push(
      ...collectAlignedGuidesForAnchorsY(
        exactSnappedRect,
        [
          { anchor: "top", value: exactSnappedRect.y },
          { anchor: "middle", value: exactSnappedRect.y + exactSnappedRect.height / 2 },
          { anchor: "bottom", value: exactSnappedRect.y + exactSnappedRect.height },
        ],
        otherRects,
        containerRect,
        containerLinesY,
        gridAnchorY,
      ),
    );
  }

  const spacingGuides: SpacingGuide[] = [];
  if (snapXEnabled && resX.snapped) {
    spacingGuides.push(...collectPostSnapSpacingGuidesX(exactSnappedRect, otherRects));
  }
  if (snapYEnabled && resY.snapped) {
    spacingGuides.push(...collectPostSnapSpacingGuidesY(exactSnappedRect, otherRects));
  }

  return {
    rect: roundRect(exactSnappedRect),
    guides,
    spacingGuides,
    nextLock: {
      x: resX.nextLock,
      y: resY.nextLock,
    },
  };
}

function snapResizeRectCore(
  movingRect: CanvasRect,
  activeEdges: ResizeActiveEdges,
  otherRects: readonly SnapRectInput[],
  containerRect: CanvasRect | null,
  options: SnapOptions,
  prevLock?: SnapLockState | null,
): SnapResizeResult {
  if (!options.snapEnabled) {
    return {
      rect: roundRect(movingRect),
      guides: [],
      sizeGuides: [],
      nextLock: EMPTY_SNAP_LOCK,
    };
  }

  const { engage, release, gridSize } = resolveThresholds(options);
  const containerLinesX = getContainerLinesX(containerRect, options.extraContainerLinesX);
  const containerLinesY = getContainerLinesY(containerRect, options.extraContainerLinesY);
  const gridOriginX = containerRect?.x ?? 0;
  const gridOriginY = containerRect?.y ?? 0;

  const resizingLeft = Boolean(activeEdges.left) && !activeEdges.right;
  const resizingRight = Boolean(activeEdges.right) && !activeEdges.left;
  const resizingTop = Boolean(activeEdges.top) && !activeEdges.bottom;
  const resizingBottom = Boolean(activeEdges.bottom) && !activeEdges.top;

  const snapXEnabled = (resizingLeft || resizingRight) && options.lockAxis !== "y";
  const snapYEnabled = (resizingTop || resizingBottom) && options.lockAxis !== "x";

  const anchoredLeft = movingRect.x;
  const anchoredRight = movingRect.x + movingRect.width;
  const anchoredTop = movingRect.y;
  const anchoredBottom = movingRect.y + movingRect.height;

  let exactX = movingRect.x;
  let exactWidth = movingRect.width;
  let exactY = movingRect.y;
  let exactHeight = movingRect.height;

  let resX: AxisSnapResolution = {
    snappedCoord: resizingLeft ? anchoredLeft : anchoredRight,
    snapped: false,
    winningSource: null,
    winningAnchor: null,
    nextLock: null,
  };

  if (snapXEnabled) {
    const rawEdgeX = resizingLeft ? anchoredLeft : anchoredRight;
    const edgeAnchor: SnapAnchorX = resizingLeft ? "left" : "right";
    let bestX: AxisCandidate | null = null;

    const considerEdgeX = (
      targetEdge: number,
      source: SnapSourceKind,
      anchor: SnapAnchorX | "size",
    ) => {
      const candidateWidth = resizingLeft
        ? anchoredRight - targetEdge
        : targetEdge - anchoredLeft;
      if (candidateWidth <= EPSILON) return;

      const distance = Math.abs(rawEdgeX - targetEdge);
      if (distance <= engage + EPSILON) {
        const candidate: AxisCandidate = {
          snappedCoord: targetEdge,
          targetValue: targetEdge,
          distance,
          source,
          anchor,
        };
        if (isBetterCandidate(candidate, bestX)) {
          bestX = candidate;
        }
      }
    };

    for (let i = 0; i < otherRects.length; i += 1) {
      const other = otherRects[i];
      const anchors = getRectAnchorsX(other);
      considerEdgeX(anchors[0], "element", edgeAnchor);
      considerEdgeX(anchors[1], "element", edgeAnchor);
      considerEdgeX(anchors[2], "element", edgeAnchor);

      if (other.width > EPSILON) {
        const sizeMatchEdge = resizingLeft
          ? anchoredRight - other.width
          : anchoredLeft + other.width;
        considerEdgeX(sizeMatchEdge, "size", "size");
      }
    }

    for (let i = 0; i < containerLinesX.length; i += 1) {
      considerEdgeX(containerLinesX[i], "container", edgeAnchor);
    }

    if (options.showGrid) {
      const gridEdge = nearestGridCoordinate(rawEdgeX, gridOriginX, gridSize);
      considerEdgeX(gridEdge, "grid", edgeAnchor);
    }

    resX = resolveAxisWithHysteresis(rawEdgeX, bestX, prevLock?.x ?? null, release);
    if (resizingLeft) {
      exactX = resX.snappedCoord;
      exactWidth = Math.max(0, anchoredRight - exactX);
    } else {
      exactX = anchoredLeft;
      exactWidth = Math.max(0, resX.snappedCoord - anchoredLeft);
    }
  }

  let resY: AxisSnapResolution = {
    snappedCoord: resizingTop ? anchoredTop : anchoredBottom,
    snapped: false,
    winningSource: null,
    winningAnchor: null,
    nextLock: null,
  };

  if (snapYEnabled) {
    const rawEdgeY = resizingTop ? anchoredTop : anchoredBottom;
    const edgeAnchor: SnapAnchorY = resizingTop ? "top" : "bottom";
    let bestY: AxisCandidate | null = null;

    const considerEdgeY = (
      targetEdge: number,
      source: SnapSourceKind,
      anchor: SnapAnchorY | "size",
    ) => {
      const candidateHeight = resizingTop
        ? anchoredBottom - targetEdge
        : targetEdge - anchoredTop;
      if (candidateHeight <= EPSILON) return;

      const distance = Math.abs(rawEdgeY - targetEdge);
      if (distance <= engage + EPSILON) {
        const candidate: AxisCandidate = {
          snappedCoord: targetEdge,
          targetValue: targetEdge,
          distance,
          source,
          anchor,
        };
        if (isBetterCandidate(candidate, bestY)) {
          bestY = candidate;
        }
      }
    };

    for (let i = 0; i < otherRects.length; i += 1) {
      const other = otherRects[i];
      const anchors = getRectAnchorsY(other);
      considerEdgeY(anchors[0], "element", edgeAnchor);
      considerEdgeY(anchors[1], "element", edgeAnchor);
      considerEdgeY(anchors[2], "element", edgeAnchor);

      if (other.height > EPSILON) {
        const sizeMatchEdge = resizingTop
          ? anchoredBottom - other.height
          : anchoredTop + other.height;
        considerEdgeY(sizeMatchEdge, "size", "size");
      }
    }

    for (let i = 0; i < containerLinesY.length; i += 1) {
      considerEdgeY(containerLinesY[i], "container", edgeAnchor);
    }

    if (options.showGrid) {
      const gridEdge = nearestGridCoordinate(rawEdgeY, gridOriginY, gridSize);
      considerEdgeY(gridEdge, "grid", edgeAnchor);
    }

    resY = resolveAxisWithHysteresis(rawEdgeY, bestY, prevLock?.y ?? null, release);
    if (resizingTop) {
      exactY = resY.snappedCoord;
      exactHeight = Math.max(0, anchoredBottom - exactY);
    } else {
      exactY = anchoredTop;
      exactHeight = Math.max(0, resY.snappedCoord - anchoredTop);
    }
  }

  const exactSnappedRect: CanvasRect = {
    x: exactX,
    y: exactY,
    width: exactWidth,
    height: exactHeight,
  };

  // Single anchor-preserving round so opposite edges never drift by 1px.
  let finalX: number;
  let finalWidth: number;
  if (resizingLeft) {
    const roundedRight = normalizeZero(Math.round(anchoredRight));
    finalX = normalizeZero(Math.round(exactX));
    finalWidth = normalizeZero(Math.max(0, roundedRight - finalX));
  } else if (resizingRight) {
    finalX = normalizeZero(Math.round(anchoredLeft));
    const roundedRight = normalizeZero(Math.round(exactX + exactWidth));
    finalWidth = normalizeZero(Math.max(0, roundedRight - finalX));
  } else {
    finalX = normalizeZero(Math.round(movingRect.x));
    finalWidth = normalizeZero(Math.round(movingRect.width));
  }

  let finalY: number;
  let finalHeight: number;
  if (resizingTop) {
    const roundedBottom = normalizeZero(Math.round(anchoredBottom));
    finalY = normalizeZero(Math.round(exactY));
    finalHeight = normalizeZero(Math.max(0, roundedBottom - finalY));
  } else if (resizingBottom) {
    finalY = normalizeZero(Math.round(anchoredTop));
    const roundedBottom = normalizeZero(Math.round(exactY + exactHeight));
    finalHeight = normalizeZero(Math.max(0, roundedBottom - finalY));
  } else {
    finalY = normalizeZero(Math.round(movingRect.y));
    finalHeight = normalizeZero(Math.round(movingRect.height));
  }

  const finalRect: CanvasRect = {
    x: finalX,
    y: finalY,
    width: finalWidth,
    height: finalHeight,
  };

  const guides: SnapGuide[] = [];
  if (snapXEnabled && resX.snapped) {
    const draggedAnchor: SnapAnchorX = resizingLeft ? "left" : "right";
    const draggedValue = resizingLeft ? exactX : exactX + exactWidth;
    guides.push(
      ...collectAlignedGuidesForAnchorsX(
        exactSnappedRect,
        [{ anchor: draggedAnchor, value: draggedValue }],
        otherRects,
        containerRect,
        containerLinesX,
        resX.winningSource === "grid" ? draggedAnchor : null,
      ),
    );
  }

  if (snapYEnabled && resY.snapped) {
    const draggedAnchor: SnapAnchorY = resizingTop ? "top" : "bottom";
    const draggedValue = resizingTop ? exactY : exactY + exactHeight;
    guides.push(
      ...collectAlignedGuidesForAnchorsY(
        exactSnappedRect,
        [{ anchor: draggedAnchor, value: draggedValue }],
        otherRects,
        containerRect,
        containerLinesY,
        resY.winningSource === "grid" ? draggedAnchor : null,
      ),
    );
  }

  const sizeGuides: SizeGuide[] = [];
  if (snapXEnabled && resX.snapped) {
    for (let i = 0; i < otherRects.length; i += 1) {
      const other = otherRects[i];
      if (other.width > EPSILON && Math.abs(exactWidth - other.width) <= EPSILON) {
        sizeGuides.push({
          axis: "x",
          size: other.width,
          roundedSize: normalizeZero(Math.round(other.width)),
          movingRect: { ...exactSnappedRect },
          matchedRect: { x: other.x, y: other.y, width: other.width, height: other.height },
          ...(other.id !== undefined ? { matchedId: other.id } : {}),
        });
      }
    }
  }

  if (snapYEnabled && resY.snapped) {
    for (let i = 0; i < otherRects.length; i += 1) {
      const other = otherRects[i];
      if (other.height > EPSILON && Math.abs(exactHeight - other.height) <= EPSILON) {
        sizeGuides.push({
          axis: "y",
          size: other.height,
          roundedSize: normalizeZero(Math.round(other.height)),
          movingRect: { ...exactSnappedRect },
          matchedRect: { x: other.x, y: other.y, width: other.width, height: other.height },
          ...(other.id !== undefined ? { matchedId: other.id } : {}),
        });
      }
    }
  }

  return {
    rect: finalRect,
    guides,
    sizeGuides,
    nextLock: {
      x: resX.nextLock,
      y: resY.nextLock,
    },
  };
}

// ---------------------------------------------------------------------------
// Legacy compatibility exports (retained until Chunk 3 rewires builder callers)
// ---------------------------------------------------------------------------

export interface SnapResizeRectParams {
  startRect: CanvasRect;
  candidateRect: CanvasRect;
  activeEdges: ResizeActiveEdges;
  gridSize: number;
  maxWidth?: number;
  maxHeight?: number;
}

export interface SnapResizeRectResult {
  rect: CanvasRect;
  snapped: boolean;
}

export interface LegacySnapLine {
  axis: SnapAxis;
  position: number;
  isMeasurement?: boolean;
  gap?: number;
  startX?: number;
  startY?: number;
  endX?: number;
  endY?: number;
}

export interface SnappingOptions {
  canvasWidth?: number;
  canvasHeight?: number;
  contentFrameWidth?: number;
  sectionBounds?: CanvasRect | null;
}

function isLegacySnapResizeParams(
  arg: CanvasRect | SnapResizeRectParams,
): arg is SnapResizeRectParams {
  return "startRect" in arg && "candidateRect" in arg;
}

function legacySnapResizeRect({
  startRect,
  candidateRect,
  activeEdges,
  gridSize,
  maxWidth,
  maxHeight,
}: SnapResizeRectParams): SnapResizeRectResult {
  const rightAnchor = startRect.x + startRect.width;
  const bottomAnchor = startRect.y + startRect.height;

  let width = candidateRect.width;
  let height = candidateRect.height;
  let x = candidateRect.x;
  let y = candidateRect.y;
  let snappedX = false;
  let snappedY = false;

  const capMaxWidth = (w: number) =>
    maxWidth != null && Number.isFinite(maxWidth) ? Math.min(maxWidth, w) : w;
  const capMaxHeight = (h: number) =>
    maxHeight != null && Number.isFinite(maxHeight) ? Math.min(maxHeight, h) : h;

  if (gridSize <= 1) {
    if (activeEdges.left || activeEdges.right) {
      width = capMaxWidth(width);
      x = activeEdges.left ? rightAnchor - width : startRect.x;
    }
    if (activeEdges.top || activeEdges.bottom) {
      height = capMaxHeight(height);
      y = activeEdges.top ? bottomAnchor - height : startRect.y;
    }
    return { rect: { x, y, width, height }, snapped: false };
  }

  if (activeEdges.left || activeEdges.right) {
    const rawSnappedWidth = Math.round(candidateRect.width / gridSize) * gridSize;
    width = capMaxWidth(rawSnappedWidth);
    x = activeEdges.left ? rightAnchor - width : startRect.x;
    snappedX = Math.abs(width - candidateRect.width) < 1;
  }

  if (activeEdges.top || activeEdges.bottom) {
    const rawSnappedHeight = Math.round(candidateRect.height / gridSize) * gridSize;
    height = capMaxHeight(rawSnappedHeight);
    y = activeEdges.top ? bottomAnchor - height : startRect.y;
    snappedY = Math.abs(height - candidateRect.height) < 1;
  }

  return {
    rect: { x, y, width, height },
    snapped: snappedX || snappedY,
  };
}

/**
 * Snaps ONLY the actively dragged resize edges against sibling edges/centers,
 * container edges/center, grid lines, and sibling widths/heights while keeping
 * opposite edges strictly anchored.
 *
 * Also supports the legacy 1-argument object signature until Chunk 3 completes migration.
 */
export function snapResizeRect(
  movingRect: CanvasRect,
  activeEdges: ResizeActiveEdges,
  otherRects: readonly SnapRectInput[],
  containerRect: CanvasRect | null,
  options: SnapOptions,
  prevLock?: SnapLockState | null,
): SnapResizeResult;
export function snapResizeRect(params: SnapResizeRectParams): SnapResizeRectResult;
export function snapResizeRect(
  first: CanvasRect | SnapResizeRectParams,
  activeEdges?: ResizeActiveEdges,
  otherRects?: readonly SnapRectInput[],
  containerRect?: CanvasRect | null,
  options?: SnapOptions,
  prevLock?: SnapLockState | null,
): SnapResizeResult | SnapResizeRectResult {
  if (isLegacySnapResizeParams(first)) {
    return legacySnapResizeRect(first);
  }
  return snapResizeRectCore(
    first,
    activeEdges ?? {},
    otherRects ?? [],
    containerRect ?? null,
    options ?? { zoom: 1, snapEnabled: true, showGrid: false },
    prevLock ?? null,
  );
}

/**
 * Legacy drag-snapping adapter delegating to `snapRect`.
 * Retained for compatibility until Chunk 3 rewires `CanvasNode` directly to `snapRect`.
 */
export function calculateSnapping(
  activeId: string,
  newX: number,
  newY: number,
  width: number,
  height: number,
  allBounds: Record<string, CanvasRect>,
  canvasWidth?: number,
  canvasHeight?: number,
  options?: SnappingOptions,
): { snappedX: number; snappedY: number; lines: LegacySnapLine[] } {
  const otherRects: SnapRectInput[] = [];
  const keys = Object.keys(allBounds);
  for (let i = 0; i < keys.length; i += 1) {
    const id = keys[i];
    if (id === activeId) continue;
    const b = allBounds[id];
    otherRects.push({ id, x: b.x, y: b.y, width: b.width, height: b.height });
  }

  const containerRect: CanvasRect | null =
    options?.sectionBounds ??
    (canvasWidth && canvasHeight
      ? { x: 0, y: 0, width: canvasWidth, height: canvasHeight }
      : null);

  const extraContainerLinesX: number[] = [];
  if (canvasWidth && canvasHeight) {
    if (options?.sectionBounds) {
      extraContainerLinesX.push(canvasWidth / 2);
    }
    const frameW = options?.contentFrameWidth;
    if (frameW && frameW < canvasWidth) {
      const marginLeft = (canvasWidth - frameW) / 2;
      extraContainerLinesX.push(marginLeft, marginLeft + frameW);
    }
  }

  const extraContainerLinesY: number[] = [];
  if (canvasWidth && canvasHeight && options?.sectionBounds) {
    extraContainerLinesY.push(canvasHeight / 2);
  }

  const result = snapRect(
    { x: newX, y: newY, width, height },
    otherRects,
    containerRect,
    {
      zoom: 1,
      snapEnabled: true,
      showGrid: false,
      thresholdPx: DEFAULT_SNAP_THRESHOLD_PX,
      extraContainerLinesX,
      extraContainerLinesY,
    },
  );

  const lines: LegacySnapLine[] = [];
  for (let i = 0; i < result.guides.length; i += 1) {
    const g = result.guides[i];
    lines.push({
      axis: g.axis,
      position: g.position,
      ...(g.axis === "x"
        ? { startX: g.position, endX: g.position, startY: g.start, endY: g.end }
        : { startX: g.start, endX: g.end, startY: g.position, endY: g.position }),
    });
  }
  for (let i = 0; i < result.spacingGuides.length; i += 1) {
    const sg = result.spacingGuides[i];
    lines.push({
      axis: sg.axis,
      position: sg.crossPosition,
      isMeasurement: true,
      gap: sg.distance,
      startX: sg.startX,
      startY: sg.startY,
      endX: sg.endX,
      endY: sg.endY,
    });
  }

  return {
    snappedX: result.rect.x,
    snappedY: result.rect.y,
    lines,
  };
}
