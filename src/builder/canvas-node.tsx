"use client";

import React, { useState, useCallback, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useBuilderStore } from "@/src/builder/store/use-builder-store";
import {
  clampResizedRectToMinSize,
  type AutofitRect,
  type ResizeActiveEdges,
} from "@/src/storefront-core/text-box-autofit";
import {
  clientToCanvasPoint,
  domRectToCanvasRect,
  measureCanvasMetrics,
  type CanvasPoint,
  type CanvasRect,
} from "./utils/canvas-coordinates";
import {
  EMPTY_SNAP_LOCK,
  snapRect,
  snapResizeRect,
  type SnapLockState,
  type SnapRectInput,
} from "./utils/snapping";
import { snapOverlayController } from "./utils/snap-lines-overlay";
import {
  computeSelectionChromeGeometry,
  type TextInkInsets,
} from "./utils/text-ink-bounds";
import {
  CONTENT_FRAME_WIDTH,
  DESIGN_WIDTH,
  MOBILE_DESIGN_WIDTH,
} from "@/src/storefront-core/design-constants";
import { MoveIcon } from "@/src/components/icons";

// ============================================================================
// 1. CONSTANTS & TYPES
// ============================================================================

type HandleKey = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

const HANDLE_CURSOR: Record<HandleKey, string> = {
  n: "ns-resize",
  s: "ns-resize",
  e: "ew-resize",
  w: "ew-resize",
  ne: "nesw-resize",
  nw: "nwse-resize",
  se: "nwse-resize",
  sw: "nwse-resize",
};

function getCanvasFrame(): HTMLElement | null {
  return document.getElementById("builder-canvas");
}

const RESIZE_HANDLES: HandleKey[] = [
  "n",
  "s",
  "e",
  "w",
  "ne",
  "nw",
  "se",
  "sw",
];
const CORNER_HANDLES = new Set<HandleKey>(["ne", "nw", "se", "sw"]);
const isCorner = (handle: HandleKey) => CORNER_HANDLES.has(handle);

const DRAG_THRESHOLD_PX = 4;
const NUDGE_COMMIT_DEBOUNCE_MS = 250;
const BOUNDS_REPORT_DELAY_MS = 180;

interface DragOrigin {
  width: number;
  height: number;
  fontScale: number;
  offsetX: number;
  offsetY: number;
  centerMode: boolean;
  freeMode: boolean;
}

interface ResizeBounds {
  minWidth: number;
  maxWidth: number;
  minFontScale: number;
  maxFontScale: number;
}

interface PointerSample {
  clientX: number;
  clientY: number;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
}

interface ActivePointerSession {
  kind: "move" | "resize";
  handle: HandleKey | null;
  pointerId: number;
  captureTarget: HTMLElement | null;
  pointerType: "mouse" | "pen" | "touch";
  pointerStart: CanvasPoint;
  clientStart: CanvasPoint;
  startRect: CanvasRect;
  startDomRect: CanvasRect;
  hasTightInsets: boolean;
  metricPadTop: number;
  metricPadRight: number;
  metricPadBottom: number;
  metricPadLeft: number;
  baseCoords: CanvasPoint;
  startOffsetX: number;
  startOffsetY: number;
  startWidth: number;
  startHeight: number;
  startFontScale: number;
  centerMode: boolean;
  freeMode: boolean;
  containerRect: CanvasRect;
  extraContainerLinesX: number[];
  extraContainerLinesY: number[];
  otherRects: SnapRectInput[];
  didMove: boolean;
}

interface LiveResizeInsets {
  top: number | null;
  right: number | null;
  bottom: number | null;
  left: number | null;
  visualWidth: number;
  visualHeight: number;
}

// ============================================================================
// 2. MATH ENGINE & SNAPSHOT HELPERS
// ============================================================================

function snapValue(value: number, increment: number): number {
  if (!increment) return value;
  return Math.round(value / increment) * increment;
}

function buildGridColumnLines(isMobile: boolean): number[] {
  const colCount = isMobile ? 4 : 12;
  const frameWidth = isMobile ? MOBILE_DESIGN_WIDTH : CONTENT_FRAME_WIDTH;
  const sideOffset = isMobile ? 0 : (DESIGN_WIDTH - CONTENT_FRAME_WIDTH) / 2;
  const pad = 16;
  const gap = 16;
  const innerWidth = frameWidth - pad * 2;
  const colWidth = (innerWidth - (colCount - 1) * gap) / colCount;
  const lines: number[] = [];
  for (let i = 0; i < colCount; i += 1) {
    const left = sideOffset + pad + i * (colWidth + gap);
    lines.push(left, left + colWidth);
  }
  return lines;
}

function getTightVisualBoundsElement(nodeEl: HTMLElement): HTMLElement {
  const direct = nodeEl.querySelector<HTMLElement>(":scope > [data-canvas-bounds='true']");
  return direct ?? nodeEl;
}

function snapshotCanvasSnapContext(
  frame: HTMLElement,
  el: HTMLElement,
  nodeId: string,
  isMobile: boolean,
  fallbackScale: number,
  showGrid: boolean,
): {
  metrics: ReturnType<typeof measureCanvasMetrics>;
  startRect: CanvasRect;
  startDomRect: CanvasRect;
  containerRect: CanvasRect;
  extraContainerLinesX: number[];
  extraContainerLinesY: number[];
  otherRects: SnapRectInput[];
} {
  const metrics = measureCanvasMetrics(frame, fallbackScale);
  const startDomRect = domRectToCanvasRect(el.getBoundingClientRect(), metrics);
  const visualBoundsEl = getTightVisualBoundsElement(el);
  const startRect =
    visualBoundsEl !== el
      ? domRectToCanvasRect(visualBoundsEl.getBoundingClientRect(), metrics)
      : startDomRect;

  const canvasRect: CanvasRect = {
    x: 0,
    y: 0,
    width: frame.offsetWidth,
    height: frame.offsetHeight,
  };

  const sectionEl = el.closest("[data-section-id]") as HTMLElement | null;
  const containerRect = sectionEl
    ? domRectToCanvasRect(sectionEl.getBoundingClientRect(), metrics)
    : canvasRect;

  const extraContainerLinesX: number[] = [];
  const extraContainerLinesY: number[] = [];

  if (sectionEl) {
    extraContainerLinesX.push(canvasRect.width / 2);
    extraContainerLinesY.push(canvasRect.height / 2);
  }

  if (!isMobile && CONTENT_FRAME_WIDTH < canvasRect.width) {
    const marginLeft = (canvasRect.width - CONTENT_FRAME_WIDTH) / 2;
    extraContainerLinesX.push(marginLeft, marginLeft + CONTENT_FRAME_WIDTH);
  }

  if (showGrid) {
    extraContainerLinesX.push(...buildGridColumnLines(isMobile));
  }

  const hiddenMap = useBuilderStore.getState().isHidden;
  const vw = typeof window !== "undefined" ? window.innerWidth : 1920;
  const vh = typeof window !== "undefined" ? window.innerHeight : 1080;
  const otherRects: SnapRectInput[] = [];

  const nodes = frame.querySelectorAll<HTMLElement>("[data-canvas-node-id]");
  for (let i = 0; i < nodes.length; i += 1) {
    const sibling = nodes[i];
    const siblingId = sibling.dataset.canvasNodeId;
    if (!siblingId || siblingId === nodeId) continue;
    if (hiddenMap[siblingId]) continue;
    if (el.contains(sibling) || sibling.contains(el)) continue;

    const siblingBoundsEl = getTightVisualBoundsElement(sibling);
    const domRect = siblingBoundsEl.getBoundingClientRect();
    if (domRect.width <= 0 || domRect.height <= 0) continue;

    // Exclude elements far outside the active viewport band
    if (
      domRect.bottom < -vh ||
      domRect.top > vh * 2 ||
      domRect.right < -vw ||
      domRect.left > vw * 2
    ) {
      continue;
    }

    const canvasSibling = domRectToCanvasRect(domRect, metrics);
    otherRects.push({
      id: siblingId,
      x: canvasSibling.x,
      y: canvasSibling.y,
      width: canvasSibling.width,
      height: canvasSibling.height,
    });
  }

  return {
    metrics,
    startRect,
    startDomRect,
    containerRect,
    extraContainerLinesX,
    extraContainerLinesY,
    otherRects,
  };
}

function computeCornerResize(
  handle: HandleKey,
  dx: number,
  origin: DragOrigin,
  bounds: ResizeBounds,
  snapIncrement: number,
  snapThreshold: number,
  cornerMode: "scale" | "resize",
  measureMinSize?: (candidateWidth: number) => {
    minWidth: number;
    minHeight: number;
  },
) {
  const isRightSide = handle === "ne" || handle === "se";
  const isBottomSide = handle === "se" || handle === "sw";
  const primaryDelta = isRightSide ? dx : -dx;
  const rawWidth = origin.width + primaryDelta;

  const ratio = Math.max(
    bounds.minWidth / origin.width,
    Math.min(bounds.maxWidth / origin.width, rawWidth / origin.width),
  );

  // If we are scaling text (fontScale)
  if (cornerMode === "scale") {
    let fontScale = Math.max(
      bounds.minFontScale,
      Math.min(bounds.maxFontScale, origin.fontScale * ratio),
    );
    let effectiveRatio = fontScale / origin.fontScale;
    let impliedWidth = origin.width * effectiveRatio;
    let impliedHeight = origin.height * effectiveRatio;
    const snappedWidth = snapValue(impliedWidth, snapIncrement);
    const snapped =
      snapIncrement > 1 && Math.abs(snappedWidth - impliedWidth) <= snapThreshold;
    if (snapped && origin.width > 0) {
      const snappedRatio = snappedWidth / origin.width;
      const clampedScale = Math.max(
        bounds.minFontScale,
        Math.min(bounds.maxFontScale, origin.fontScale * snappedRatio),
      );
      fontScale = clampedScale;
      effectiveRatio = fontScale / origin.fontScale;
      impliedWidth = origin.width * effectiveRatio;
      impliedHeight = origin.height * effectiveRatio;
    }
    const offsetX = origin.centerMode
      ? Math.round(origin.offsetX - (impliedWidth - origin.width) / 2)
      : isRightSide
        ? origin.offsetX
        : Math.round(origin.offsetX - (impliedWidth - origin.width));
    const offsetY = origin.centerMode
      ? Math.round(origin.offsetY - (impliedHeight - origin.height) / 2)
      : isBottomSide
        ? origin.offsetY
        : Math.round(origin.offsetY - (impliedHeight - origin.height));
    return {
      fontScale,
      width: undefined,
      height: undefined,
      offsetX,
      offsetY,
      snapped,
    };
  }

  // If we are resizing a physical element (like an image/shape) proportionally
  let newWidth = origin.width * ratio;
  let newHeight = origin.height * ratio;
  const snappedWidth = snapValue(newWidth, snapIncrement);
  let snapped =
    snapIncrement > 1 && Math.abs(snappedWidth - newWidth) <= snapThreshold;
  if (snapped) {
    newWidth = snappedWidth;
    newHeight = (snappedWidth / origin.width) * origin.height;
  }
  const activeEdges: ResizeActiveEdges = {
    top: !isBottomSide,
    bottom: isBottomSide,
    left: !isRightSide,
    right: isRightSide,
  };
  const startRect: AutofitRect = {
    x: origin.offsetX,
    y: origin.offsetY,
    width: origin.width,
    height: origin.height,
  };
  const candidateRect: AutofitRect = {
    x: isRightSide ? origin.offsetX : origin.offsetX - (newWidth - origin.width),
    y: isBottomSide ? origin.offsetY : origin.offsetY - (newHeight - origin.height),
    width: newWidth,
    height: newHeight,
  };
  const measured = measureMinSize?.(newWidth);
  const effectiveMinW = Math.max(bounds.minWidth, measured?.minWidth ?? 0);
  const effectiveMinH = Math.max(24, measured?.minHeight ?? 0);
  const clamped = clampResizedRectToMinSize(
    startRect,
    candidateRect,
    activeEdges,
    effectiveMinW,
    effectiveMinH,
  );
  if (
    Math.abs(clamped.width - newWidth) > 0.01 ||
    Math.abs(clamped.height - newHeight) > 0.01
  ) {
    snapped = false;
  }
  newWidth = Math.round(clamped.width);
  newHeight = Math.round(clamped.height);
  const offsetX = origin.centerMode
    ? Math.round(origin.offsetX - (newWidth - origin.width) / 2)
    : Math.round(clamped.x);
  const offsetY = origin.centerMode
    ? Math.round(origin.offsetY - (newHeight - origin.height) / 2)
    : Math.round(clamped.y);
  return {
    fontScale: origin.fontScale,
    width: newWidth,
    height: newHeight,
    offsetX,
    offsetY,
    snapped,
  };
}

function isEditableKeyboardTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT" ||
    target.isContentEditable
  ) {
    return true;
  }
  return Boolean(target.closest('[contenteditable="true"]'));
}

// ============================================================================
// 3. THE FRAME: Universal <CanvasNode>
//    Handles all drag, resize, bounding boxes, and canvas UI.
// ============================================================================

export interface CanvasNodeProps {
  id: string;
  label?: string;
  resizable?: boolean;
  movable?: boolean;
  allowInlineEdit?: boolean;
  preserveInlineOnMobile?: boolean;
  slotContent?: React.ReactNode;
  minWidth?: number;
  maxWidth?: number;
  minFontScale?: number;
  maxFontScale?: number;
  selectionPaddingX?: number;
  selectionPaddingY?: number;
  /** Tight visual ink insets (logical px relative to node box) for pixel-tight text selection chrome. */
  selectionInsets?: TextInkInsets | null;
  cornerMode?: "scale" | "resize" | "free";
  measureMinSize?: (candidateWidth: number) => {
    minWidth: number;
    minHeight: number;
  };
  onResizeFrame?: (size: {
    width: number | undefined;
    height: number | undefined;
    fontScale: number;
  }) => void;
  onClick?: (e: React.MouseEvent) => void;
  onDoubleClick?: (e: React.MouseEvent) => void;
  className?: string;
  style?: React.CSSProperties;
  children: (props: {
    fontScale: number;
    isBusy: boolean;
    isSelected: boolean;
    width: number | undefined;
    height: number | undefined;
  }) => React.ReactNode;
}

export function CanvasNode({
  id,
  label = "Element",
  resizable = true,
  movable = true,
  allowInlineEdit = true,
  preserveInlineOnMobile = false,
  slotContent,
  minWidth = 60,
  maxWidth,
  minFontScale = 0.4,
  maxFontScale = 3,
  selectionPaddingX = 0,
  selectionPaddingY = 0,
  selectionInsets = null,
  cornerMode = "scale",
  measureMinSize,
  onResizeFrame,
  onClick,
  onDoubleClick,
  className = "",
  style,
  children,
}: CanvasNodeProps) {
  const activeBreakpoint = useBuilderStore((state) => state.activeBreakpoint);
  const selectedBlockId = useBuilderStore((state) => state.selectedBlockId);
  const hoveredBlockId = useBuilderStore((state) => state.hoveredBlockId);
  const isEditingText = useBuilderStore((state) => state.isEditingText);
  const updateSize = useBuilderStore((state) => state.updateSize);
  const updateGeometry = useBuilderStore((state) => state.updateGeometry);
  const snapEnabled = useBuilderStore((state) => state.snapEnabled);
  const showGrid = useBuilderStore((state) => state.showGrid);
  const gridSize = useBuilderStore((state) => state.gridSize);
  const canvasVisualScale = useBuilderStore((state) =>
    state.selectedBlockId === id || state.hoveredBlockId === id
      ? state.canvasVisualScale
      : 1,
  );

  const resetSizeInStore = useBuilderStore((state) => state.resetSize);
  const updatePosition = useBuilderStore((state) => state.updatePosition);
  const resetPositionInStore = useBuilderStore((state) => state.resetPosition);
  const updateZIndex = useBuilderStore((state) => state.updateZIndex);
  const deleteElement = useBuilderStore((state) => state.deleteElement);

  // Strictly read activeBreakpoint geometry so Desktop 1920px offsets/sizes
  // never bleed onto the 375px Mobile canvas (matching storefront MobileLayoutStyles).
  const storeWidth = useBuilderStore(
    (state) => state.sizes[id]?.[activeBreakpoint]?.width,
  );
  const storeHeight = useBuilderStore(
    (state) => state.sizes[id]?.[activeBreakpoint]?.height,
  );
  const storeFontScale = useBuilderStore(
    (state) => state.sizes[id]?.[activeBreakpoint]?.fontScale ?? 1,
  );
  const storeX = useBuilderStore(
    (state) => state.positions[id]?.[activeBreakpoint]?.x ?? 0,
  );
  const storeY = useBuilderStore(
    (state) => state.positions[id]?.[activeBreakpoint]?.y ?? 0,
  );

  const [width, setWidth] = useState(storeWidth);
  const [height, setHeight] = useState(storeHeight);
  const [fontScale, setFontScale] = useState(storeFontScale);
  const [offsetX, setOffsetX] = useState(storeX);
  const [offsetY, setOffsetY] = useState(storeY);
  const [measuredWidth, setMeasuredWidth] = useState<number | undefined>(
    undefined,
  );

  const [activeHandle, setActiveHandle] = useState<HandleKey | null>(null);
  const [liveResizeInsets, setLiveResizeInsets] = useState<LiveResizeInsets | null>(
    null,
  );
  const [hasPointerSession, setHasPointerSession] = useState(false);
  const [isMoving, setIsMoving] = useState(false);
  const [isNudging, setIsNudging] = useState(false);
  const [snapped, setSnapped] = useState(false);
  const [isHovering, setIsHovering] = useState(false);

  const elementRef = useRef<HTMLDivElement>(null);
  const boundsRef = useRef<HTMLSpanElement>(null);
  const rafRef = useRef<number | null>(null);
  const suppressNextClickRef = useRef(false);
  const sessionRef = useRef<ActivePointerSession | null>(null);
  const prevSnapLockRef = useRef<SnapLockState>(EMPTY_SNAP_LOCK);
  const preDragSnapshot = useRef({
    width,
    height,
    fontScale,
    offsetX,
    offsetY,
  });

  const latestPosRef = useRef({ x: offsetX, y: offsetY });
  const latestSizeRef = useRef({ width, height, fontScale });
  const minWidthForFixedHeightRef = useRef<number | null>(null);

  const nudgeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingNudgeRef = useRef<{ x: number; y: number; bp: "desktop" | "mobile" } | null>(null);

  const isInteracting = activeHandle !== null || isMoving || isNudging;
  const [syncedStore, setSyncedStore] = useState({
    storeWidth,
    storeHeight,
    storeFontScale,
    storeX,
    storeY,
    wasInteracting: false,
  });
  if (
    !isInteracting &&
    (syncedStore.storeWidth !== storeWidth ||
      syncedStore.storeHeight !== storeHeight ||
      syncedStore.storeFontScale !== storeFontScale ||
      syncedStore.storeX !== storeX ||
      syncedStore.storeY !== storeY ||
      syncedStore.wasInteracting)
  ) {
    setSyncedStore({
      storeWidth,
      storeHeight,
      storeFontScale,
      storeX,
      storeY,
      wasInteracting: false,
    });
    setWidth(storeWidth);
    setHeight(storeHeight);
    setFontScale(storeFontScale);
    setOffsetX(storeX);
    setOffsetY(storeY);
  } else if (isInteracting && !syncedStore.wasInteracting) {
    setSyncedStore((prev) => ({ ...prev, wasInteracting: true }));
  }

  useEffect(() => {
    if (isInteracting) return;

    latestPosRef.current = { x: storeX, y: storeY };
    latestSizeRef.current = {
      width: storeWidth,
      height: storeHeight,
      fontScale: storeFontScale,
    };
  }, [
    storeWidth,
    storeHeight,
    storeFontScale,
    storeX,
    storeY,
    isInteracting,
  ]);

  const zIndex = useBuilderStore(
    (state) => state.zIndex[id] ?? style?.zIndex,
  );
  const isHidden = useBuilderStore((state) => state.isHidden[id] ?? false);
  const updateElementBounds = useBuilderStore(
    (state) => state.updateElementBounds,
  );

  const isSelected = selectedBlockId === id;
  const isMobilePreview = activeBreakpoint === "mobile";
  const resolvedMaxWidth = maxWidth ?? (isMobilePreview ? 420 : 1000);
  const effectiveSnapIncrement = snapEnabled ? gridSize : 1;
  const invScale = 1 / Math.max(0.25, Math.min(2, canvasVisualScale || 1));

  // Keep latest reactive values in a ref so active pointer listeners never tear down mid-gesture
  const latestPropsRef = useRef({
    snapEnabled,
    showGrid,
    gridSize,
    canvasVisualScale,
    effectiveSnapIncrement,
    minWidth,
    resolvedMaxWidth,
    minFontScale,
    maxFontScale,
    cornerMode,
    activeBreakpoint,
    isMobilePreview,
    updatePosition,
    updateSize,
    updateGeometry,
    measureMinSize,
    onResizeFrame,
  });
  useEffect(() => {
    latestPropsRef.current = {
      snapEnabled,
      showGrid,
      gridSize,
      canvasVisualScale,
      effectiveSnapIncrement,
      minWidth,
      resolvedMaxWidth,
      minFontScale,
      maxFontScale,
      cornerMode,
      activeBreakpoint,
      isMobilePreview,
      updatePosition,
      updateSize,
      updateGeometry,
      measureMinSize,
      onResizeFrame,
    };
  }, [
    snapEnabled,
    showGrid,
    gridSize,
    canvasVisualScale,
    effectiveSnapIncrement,
    minWidth,
    resolvedMaxWidth,
    minFontScale,
    maxFontScale,
    cornerMode,
    activeBreakpoint,
    isMobilePreview,
    updatePosition,
    updateSize,
    updateGeometry,
    measureMinSize,
    onResizeFrame,
  ]);

  const flushNudgeCommit = useCallback(() => {
    if (nudgeTimerRef.current !== null) {
      clearTimeout(nudgeTimerRef.current);
      nudgeTimerRef.current = null;
    }
    const pending = pendingNudgeRef.current;
    pendingNudgeRef.current = null;
    if (pending) {
      updatePosition(id, pending.bp, { x: pending.x, y: pending.y });
    }
    setIsNudging(false);
  }, [id, updatePosition]);

  // ── KEYBOARD SHORTCUTS (Nudge, Delete, Layering) ──
  useEffect(() => {
    if (!isSelected || isEditingText) return;

    const handleKeyDownCapture = (e: KeyboardEvent) => {
      // Flush any pending debounced nudge before Cmd/Ctrl+Z undo runs
      if (
        pendingNudgeRef.current &&
        (e.metaKey || e.ctrlKey) &&
        (e.key.toLowerCase() === "z" || e.key.toLowerCase() === "y")
      ) {
        flushNudgeCommit();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEditableKeyboardTarget(e.target)) {
        return;
      }

      // 1. Deletion
      if (e.key === "Backspace" || e.key === "Delete") {
        e.preventDefault();
        flushNudgeCommit();
        deleteElement(id);
        return;
      }

      // 1b. Enter starts inline editing (or opens icon picker for non-text nodes)
      if (e.key === "Enter" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        flushNudgeCommit();
        if (allowInlineEdit) {
          useBuilderStore.getState().setIsEditingText(true);
        } else {
          window.dispatchEvent(
            new CustomEvent("builder:open-icon-picker", { detail: { id } }),
          );
        }
        return;
      }

      // 2. Layering (Cmd/Ctrl + [ or ])
      if (e.metaKey || e.ctrlKey) {
        if (e.key === "]") {
          e.preventDefault();
          updateZIndex(id, 1);
        }
        if (e.key === "[") {
          e.preventDefault();
          updateZIndex(id, -1);
        }
        return;
      }

      // 3. Nudging (Arrow keys: 1px, Shift+Arrow: 10px, debounced into 1 history entry per burst)
      if (
        movable &&
        !e.altKey &&
        (e.key === "ArrowUp" ||
          e.key === "ArrowDown" ||
          e.key === "ArrowLeft" ||
          e.key === "ArrowRight")
      ) {
        e.preventDefault();
        const amount = e.shiftKey ? 10 : 1;

        let dx = 0;
        let dy = 0;
        if (e.key === "ArrowUp") dy = -amount;
        if (e.key === "ArrowDown") dy = amount;
        if (e.key === "ArrowLeft") dx = -amount;
        if (e.key === "ArrowRight") dx = amount;

        const nextX = Math.round(latestPosRef.current.x + dx);
        const nextY = Math.round(latestPosRef.current.y + dy);

        setIsNudging(true);
        setOffsetX(nextX);
        setOffsetY(nextY);
        latestPosRef.current = { x: nextX, y: nextY };
        pendingNudgeRef.current = { x: nextX, y: nextY, bp: activeBreakpoint };

        if (nudgeTimerRef.current !== null) {
          clearTimeout(nudgeTimerRef.current);
        }
        nudgeTimerRef.current = setTimeout(
          flushNudgeCommit,
          NUDGE_COMMIT_DEBOUNCE_MS,
        );
      }
    };

    const handleWindowBlur = () => {
      if (pendingNudgeRef.current) {
        flushNudgeCommit();
      }
    };

    window.addEventListener("keydown", handleKeyDownCapture, true);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("blur", handleWindowBlur);
    return () => {
      window.removeEventListener("keydown", handleKeyDownCapture, true);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("blur", handleWindowBlur);
      if (pendingNudgeRef.current) {
        flushNudgeCommit();
      }
    };
  }, [
    isSelected,
    isEditingText,
    allowInlineEdit,
    movable,
    id,
    deleteElement,
    updateZIndex,
    activeBreakpoint,
    flushNudgeCommit,
  ]);

  // ── BOUNDS REPORTING (post-transition, canonical coordinate helper) ──
  const reportBounds = useCallback(() => {
    const el = elementRef.current;
    const frame = getCanvasFrame();
    if (!el || !frame) return;

    const targetEl = boundsRef.current ?? el;
    const metrics = measureCanvasMetrics(
      frame,
      useBuilderStore.getState().canvasVisualScale,
    );
    const rect = domRectToCanvasRect(targetEl.getBoundingClientRect(), metrics);
    updateElementBounds(id, activeBreakpoint, rect);
  }, [id, activeBreakpoint, updateElementBounds]);

  useEffect(() => {
    if (isMoving || activeHandle !== null) return;

    const timer = setTimeout(reportBounds, BOUNDS_REPORT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [
    offsetX,
    offsetY,
    width,
    height,
    fontScale,
    activeBreakpoint,
    selectionInsets,
    reportBounds,
    isMoving,
    activeHandle,
  ]);

  const startMove = useCallback(
    (e: React.PointerEvent) => {
      if (!e.isPrimary || sessionRef.current) return;
      const target = e.target as HTMLElement;

      if (!movable) return;
      if (target.closest('[role="slider"]')) return;

      const isDragHandle = Boolean(target.closest('[data-drag-handle="true"]'));
      const isContentEditable = target.closest('[contenteditable="true"]');

      // On touch devices, tapping an unselected element should select (and
      // allow page scrolling) rather than immediately dragging it around.
      if (e.pointerType === "touch" && !isSelected && !isDragHandle) return;
      if (isContentEditable && !isDragHandle) return;

      e.stopPropagation();
      flushNudgeCommit();

      const frame = getCanvasFrame();
      const el = elementRef.current;
      if (!frame || !el) return;

      const captureTarget = e.currentTarget as HTMLElement;
      try {
        captureTarget.setPointerCapture(e.pointerId);
      } catch {}

      const snapCtx = snapshotCanvasSnapContext(
        frame,
        el,
        id,
        isMobilePreview,
        useBuilderStore.getState().canvasVisualScale,
        showGrid,
      );
      const pointerStart = clientToCanvasPoint(
        e.clientX,
        e.clientY,
        snapCtx.metrics,
      );

      preDragSnapshot.current = { width, height, fontScale, offsetX, offsetY };
      prevSnapLockRef.current = EMPTY_SNAP_LOCK;

      sessionRef.current = {
        kind: "move",
        handle: null,
        pointerId: e.pointerId,
        captureTarget,
        pointerType:
          e.pointerType === "touch"
            ? "touch"
            : e.pointerType === "pen"
              ? "pen"
              : "mouse",
        pointerStart,
        clientStart: { x: e.clientX, y: e.clientY },
        startRect: snapCtx.startRect,
        startDomRect: snapCtx.startDomRect,
        hasTightInsets: selectionInsets != null,
        metricPadTop: selectionInsets?.leadingTop ?? 0,
        metricPadRight: selectionInsets?.sidebearingRight ?? 0,
        metricPadBottom: selectionInsets?.leadingBottom ?? 0,
        metricPadLeft: selectionInsets?.sidebearingLeft ?? 0,
        baseCoords: {
          x: snapCtx.startRect.x - offsetX,
          y: snapCtx.startRect.y - offsetY,
        },
        startOffsetX: offsetX,
        startOffsetY: offsetY,
        startWidth: snapCtx.startRect.width,
        startHeight: snapCtx.startRect.height,
        startFontScale: fontScale,
        centerMode: false,
        freeMode: false,
        containerRect: snapCtx.containerRect,
        extraContainerLinesX: snapCtx.extraContainerLinesX,
        extraContainerLinesY: snapCtx.extraContainerLinesY,
        otherRects: snapCtx.otherRects,
        didMove: isDragHandle,
      };

      setHasPointerSession(true);
      if (isDragHandle) {
        setIsMoving(true);
      }
    },
    [
      movable,
      isSelected,
      flushNudgeCommit,
      id,
      isMobilePreview,
      showGrid,
      width,
      height,
      fontScale,
      offsetX,
      offsetY,
      selectionInsets,
    ],
  );

  const startResize = useCallback(
    (handle: HandleKey) => (e: React.PointerEvent) => {
      if (!e.isPrimary || sessionRef.current) return;
      e.preventDefault();
      e.stopPropagation();
      flushNudgeCommit();

      const frame = getCanvasFrame();
      const el = elementRef.current;
      if (!frame || !el) return;

      const captureTarget = e.currentTarget as HTMLElement;
      try {
        captureTarget.setPointerCapture(e.pointerId);
      } catch {}

      const snapCtx = snapshotCanvasSnapContext(
        frame,
        el,
        id,
        isMobilePreview,
        useBuilderStore.getState().canvasVisualScale,
        showGrid,
      );
      const pointerStart = clientToCanvasPoint(
        e.clientX,
        e.clientY,
        snapCtx.metrics,
      );

      preDragSnapshot.current = { width, height, fontScale, offsetX, offsetY };
      minWidthForFixedHeightRef.current = null;
      prevSnapLockRef.current = EMPTY_SNAP_LOCK;
      setMeasuredWidth(Math.round(snapCtx.startRect.width));

      sessionRef.current = {
        kind: "resize",
        handle,
        pointerId: e.pointerId,
        captureTarget,
        pointerType:
          e.pointerType === "touch"
            ? "touch"
            : e.pointerType === "pen"
              ? "pen"
              : "mouse",
        pointerStart,
        clientStart: { x: e.clientX, y: e.clientY },
        startRect: snapCtx.startRect,
        startDomRect: snapCtx.startDomRect,
        hasTightInsets: selectionInsets != null,
        metricPadTop: selectionInsets?.leadingTop ?? 0,
        metricPadRight: selectionInsets?.sidebearingRight ?? 0,
        metricPadBottom: selectionInsets?.leadingBottom ?? 0,
        metricPadLeft: selectionInsets?.sidebearingLeft ?? 0,
        baseCoords: {
          x: snapCtx.startRect.x - offsetX,
          y: snapCtx.startRect.y - offsetY,
        },
        startOffsetX: offsetX,
        startOffsetY: offsetY,
        startWidth: snapCtx.startRect.width,
        startHeight: snapCtx.startRect.height,
        startFontScale: fontScale,
        centerMode: e.altKey,
        freeMode: e.shiftKey,
        containerRect: snapCtx.containerRect,
        extraContainerLinesX: snapCtx.extraContainerLinesX,
        extraContainerLinesY: snapCtx.extraContainerLinesY,
        otherRects: snapCtx.otherRects,
        didMove: true,
      };

      setActiveHandle(handle);
      setHasPointerSession(true);
    },
    [
      flushNudgeCommit,
      id,
      isMobilePreview,
      showGrid,
      width,
      height,
      fontScale,
      offsetX,
      offsetY,
      selectionInsets,
    ],
  );

  // Active pointer drag/resize session (attached once per gesture; never thrashes mid-drag)
  useEffect(() => {
    if (!hasPointerSession) return;

    let latestQueuedSample: PointerSample | null = null;
    let lastAppliedSample: PointerSample | null = null;

    const releaseCapture = () => {
      const session = sessionRef.current;
      if (!session?.captureTarget) return;
      try {
        if (session.captureTarget.hasPointerCapture(session.pointerId)) {
          session.captureTarget.releasePointerCapture(session.pointerId);
        }
      } catch {}
    };

    const applySample = (sample: PointerSample) => {
      const session = sessionRef.current;
      const frame = getCanvasFrame();
      if (!session || !frame) return;

      lastAppliedSample = sample;
      const cfg = latestPropsRef.current;
      const metrics = measureCanvasMetrics(frame, cfg.canvasVisualScale);

      // ── MOVE PIPELINE ──
      if (session.kind === "move") {
        if (!session.didMove) {
          const dist = Math.hypot(
            sample.clientX - session.clientStart.x,
            sample.clientY - session.clientStart.y,
          );
          if (dist < DRAG_THRESHOLD_PX) return;
          session.didMove = true;
          setIsMoving(true);
          document.body.style.cursor = "move";
          document.body.style.userSelect = "none";
        }

        const pointerNow = clientToCanvasPoint(
          sample.clientX,
          sample.clientY,
          metrics,
        );
        let deltaX = pointerNow.x - session.pointerStart.x;
        let deltaY = pointerNow.y - session.pointerStart.y;

        // Live Shift dominant-axis lock relative to pointerStart
        let lockAxis: "x" | "y" | null = null;
        if (sample.shiftKey) {
          if (Math.abs(deltaX) >= Math.abs(deltaY)) {
            lockAxis = "x";
            deltaY = 0;
          } else {
            lockAxis = "y";
            deltaX = 0;
          }
        }

        // Live Alt / Ctrl / Cmd disables snapping immediately and clears guides
        const disableSnap =
          !cfg.snapEnabled || sample.altKey || sample.ctrlKey || sample.metaKey;

        const rawRect: CanvasRect = {
          x: session.startRect.x + deltaX,
          y: session.startRect.y + deltaY,
          width: session.startRect.width,
          height: session.startRect.height,
        };

        const result = snapRect(
          rawRect,
          session.otherRects,
          session.containerRect,
          {
            zoom: metrics.scale,
            snapEnabled: !disableSnap,
            showGrid: cfg.showGrid,
            gridSize: cfg.gridSize,
            pointerType: session.pointerType,
            lockAxis,
            extraContainerLinesX: session.extraContainerLinesX,
            extraContainerLinesY: session.extraContainerLinesY,
          },
          prevSnapLockRef.current,
        );
        prevSnapLockRef.current = result.nextLock;

        const snappedX = !disableSnap && result.nextLock.x !== null;
        const snappedY = !disableSnap && result.nextLock.y !== null;

        const nextX = snappedX
          ? Math.round((result.rect.x - session.baseCoords.x) * 100) / 100
          : Math.round(session.startOffsetX + deltaX);
        const nextY = snappedY
          ? Math.round((result.rect.y - session.baseCoords.y) * 100) / 100
          : Math.round(session.startOffsetY + deltaY);

        if (nextX !== latestPosRef.current.x) setOffsetX(nextX);
        if (nextY !== latestPosRef.current.y) setOffsetY(nextY);
        setSnapped(snappedX || snappedY);
        latestPosRef.current = { x: nextX, y: nextY };

        if (
          disableSnap ||
          (result.guides.length === 0 && result.spacingGuides.length === 0)
        ) {
          snapOverlayController.clear();
        } else {
          snapOverlayController.setGuides({
            guides: result.guides,
            spacingGuides: result.spacingGuides,
          });
        }
        return;
      }

      // ── RESIZE PIPELINE ──
      const handle = session.handle;
      if (!handle) return;

      const pointerNow = clientToCanvasPoint(
        sample.clientX,
        sample.clientY,
        metrics,
      );
      let dx = pointerNow.x - session.pointerStart.x;
      let dy = pointerNow.y - session.pointerStart.y;

      const isCenterMode = sample.altKey || session.centerMode;
      if (isCenterMode) {
        dx *= 2;
        dy *= 2;
      }

      const disableSnap =
        !cfg.snapEnabled || sample.altKey || sample.ctrlKey || sample.metaKey;
      const bounds: ResizeBounds = {
        minWidth: cfg.minWidth,
        maxWidth: cfg.resolvedMaxWidth,
        minFontScale: cfg.minFontScale,
        maxFontScale: cfg.maxFontScale,
      };
      const effectiveOrigin: DragOrigin = {
        width: session.startWidth,
        height: session.startHeight,
        fontScale: session.startFontScale,
        offsetX: session.startOffsetX,
        offsetY: session.startOffsetY,
        centerMode: isCenterMode,
        freeMode: session.freeMode,
      };

      if (
        cfg.cornerMode !== "free" &&
        isCorner(handle) &&
        !(sample.shiftKey || session.freeMode)
      ) {
        const activeIncrement = disableSnap ? 1 : cfg.effectiveSnapIncrement;
        const snapThreshold =
          (session.pointerType === "touch" ? 10 : 6) / metrics.scale;
        const result = computeCornerResize(
          handle,
          dx,
          effectiveOrigin,
          bounds,
          activeIncrement,
          snapThreshold,
          cfg.cornerMode,
          cfg.measureMinSize,
        );
        snapOverlayController.clear();
        setFontScale(result.fontScale);
        setWidth(result.width);
        setHeight(result.height);
        setOffsetX(result.offsetX);
        setOffsetY(result.offsetY);
        setSnapped(result.snapped);
        latestPosRef.current = { x: result.offsetX, y: result.offsetY };
        latestSizeRef.current = {
          width: result.width,
          height: result.height,
          fontScale: result.fontScale,
        };
        cfg.onResizeFrame?.({
          width: result.width,
          height: result.height,
          fontScale: result.fontScale,
        });
        return;
      }

      // Edge / free resize using pure Chunk 2 snapResizeRect in canonical canvas space
      const activeEdges: ResizeActiveEdges = {
        top: handle.includes("n"),
        right: handle.includes("e"),
        bottom: handle.includes("s"),
        left: handle.includes("w"),
      };
      const resizedX = Boolean(activeEdges.left || activeEdges.right);
      const resizedY = Boolean(activeEdges.top || activeEdges.bottom);

      const rawWidth = activeEdges.right
        ? session.startRect.width + dx
        : activeEdges.left
          ? session.startRect.width - dx
          : session.startRect.width;
      const rawHeight = activeEdges.bottom
        ? session.startRect.height + dy
        : activeEdges.top
          ? session.startRect.height - dy
          : session.startRect.height;

      const cappedRawWidth = resizedX
        ? Math.min(bounds.maxWidth, Math.max(0, rawWidth))
        : session.startRect.width;
      const cappedRawHeight = resizedY
        ? Math.max(0, rawHeight)
        : session.startRect.height;

      const rawCanvasCandidate: CanvasRect = {
        x: activeEdges.left
          ? session.startRect.x + (session.startRect.width - cappedRawWidth)
          : session.startRect.x,
        y: activeEdges.top
          ? session.startRect.y + (session.startRect.height - cappedRawHeight)
          : session.startRect.y,
        width: cappedRawWidth,
        height: cappedRawHeight,
      };

      const snapResult = snapResizeRect(
        rawCanvasCandidate,
        activeEdges,
        session.otherRects,
        session.containerRect,
        {
          zoom: metrics.scale,
          snapEnabled: !disableSnap,
          showGrid: cfg.showGrid,
          gridSize: cfg.gridSize,
          pointerType: session.pointerType,
          extraContainerLinesX: session.extraContainerLinesX,
          extraContainerLinesY: session.extraContainerLinesY,
        },
        prevSnapLockRef.current,
      );
      prevSnapLockRef.current = snapResult.nextLock;

      // Enforce maxWidth cap after snap while keeping opposite edge anchored
      let snappedWidth = resizedX
        ? Math.min(bounds.maxWidth, snapResult.rect.width)
        : session.startRect.width;
      let snappedHeight = resizedY
        ? snapResult.rect.height
        : session.startRect.height;

      let finalWidth: number | undefined;
      let finalHeight: number | undefined;
      let finalOffsetX: number;
      let finalOffsetY: number;
      let xUnclamped: boolean;
      let yUnclamped: boolean;

      if (session.hasTightInsets) {
        const padLeft = session.metricPadLeft;
        const padRight = session.metricPadRight;
        const padX = padLeft + padRight;
        const yScale =
          session.startRect.height > 0
            ? Math.min(1, Math.max(0, snappedHeight / session.startRect.height))
            : 1;
        const padTop = session.metricPadTop * yScale;
        const padBottom = session.metricPadBottom * yScale;
        const padY = padTop + padBottom;

        const minWidthFloor = Math.min(bounds.minWidth, session.startRect.width);
        let effectiveMinWidth = Math.max(8, minWidthFloor);
        let effectiveMinHeight = Math.min(24, Math.max(8, session.startRect.height));

        if (cfg.measureMinSize) {
          const probeDomWidth = resizedX
            ? Math.max(1, snappedWidth + padX)
            : Math.max(1, session.startDomRect.width);
          const measured = cfg.measureMinSize(probeDomWidth);
          effectiveMinWidth = Math.min(
            bounds.maxWidth,
            Math.max(minWidthFloor, Math.max(8, measured.minWidth - padX)),
          );
          effectiveMinHeight =
            measured.minHeight > 0
              ? Math.max(8, measured.minHeight - padY)
              : Math.min(24, Math.max(8, session.startRect.height));

          const fixedHeight = preDragSnapshot.current.height;
          if (
            resizedX &&
            !resizedY &&
            fixedHeight != null &&
            measured.minHeight > fixedHeight
          ) {
            if (minWidthForFixedHeightRef.current === null) {
              let lo = effectiveMinWidth + padX;
              let hi = Math.max(lo, session.startDomRect.width);
              let best = hi;
              for (let i = 0; i < 8; i += 1) {
                const mid = (lo + hi) / 2;
                if (cfg.measureMinSize(mid).minHeight <= fixedHeight) {
                  best = mid;
                  hi = mid;
                } else {
                  lo = mid;
                }
              }
              minWidthForFixedHeightRef.current = Math.max(8, Math.ceil(best) - padX);
            }
            effectiveMinWidth = Math.min(
              bounds.maxWidth,
              Math.max(effectiveMinWidth, minWidthForFixedHeightRef.current),
            );
          }

          if (resizedX && snappedWidth < effectiveMinWidth) {
            const remeasured = cfg.measureMinSize(effectiveMinWidth + padX);
            effectiveMinHeight =
              remeasured.minHeight > 0
                ? Math.max(8, remeasured.minHeight - padY)
                : Math.min(24, Math.max(8, session.startRect.height));
          }
        }

        const startVisualRect: AutofitRect = {
          x: session.startRect.x,
          y: session.startRect.y,
          width: session.startRect.width,
          height: session.startRect.height,
        };
        const snappedVisualCandidate: AutofitRect = {
          x: activeEdges.left
            ? session.startRect.x + (session.startRect.width - snappedWidth)
            : session.startRect.x,
          y: activeEdges.top
            ? session.startRect.y + (session.startRect.height - snappedHeight)
            : session.startRect.y,
          width: snappedWidth,
          height: snappedHeight,
        };

        const clamped = clampResizedRectToMinSize(
          startVisualRect,
          snappedVisualCandidate,
          activeEdges,
          resizedX ? effectiveMinWidth : 0,
          resizedY ? effectiveMinHeight : 0,
        );

        xUnclamped =
          !resizedX || Math.abs(clamped.width - snappedWidth) < 0.01;
        yUnclamped =
          !resizedY || Math.abs(clamped.height - snappedHeight) < 0.01;

        const finalYScale =
          session.startRect.height > 0
            ? Math.min(1, Math.max(0, clamped.height / session.startRect.height))
            : 1;
        const finalPadTop = session.metricPadTop * finalYScale;
        const finalPadBottom = session.metricPadBottom * finalYScale;

        const targetDomW = Math.round(clamped.width + padLeft + padRight);
        const targetDomH = Math.round(clamped.height + finalPadTop + finalPadBottom);

        const targetDomX = isCenterMode
          ? session.startDomRect.x + (session.startDomRect.width - targetDomW) / 2
          : clamped.x - padLeft;
        const targetDomY = isCenterMode
          ? session.startDomRect.y + (session.startDomRect.height - targetDomH) / 2
          : clamped.y - finalPadTop;

        finalOffsetX = resizedX
          ? Math.round(session.startOffsetX + (targetDomX - session.startDomRect.x))
          : session.startOffsetX;
        finalOffsetY = resizedY
          ? Math.round(session.startOffsetY + (targetDomY - session.startDomRect.y))
          : session.startOffsetY;

        finalWidth = resizedX ? targetDomW : preDragSnapshot.current.width;
        finalHeight = resizedY ? targetDomH : preDragSnapshot.current.height;

        setLiveResizeInsets({
          top: resizedY ? finalPadTop : null,
          bottom: resizedY ? finalPadBottom : null,
          left: resizedX ? padLeft : null,
          right: resizedX ? padRight : null,
          visualWidth: Math.round(clamped.width),
          visualHeight: Math.round(clamped.height),
        });
      } else {
        const snappedOffsetX = activeEdges.left
          ? session.startOffsetX + (session.startWidth - snappedWidth)
          : session.startOffsetX;
        const snappedOffsetY = activeEdges.top
          ? session.startOffsetY + (session.startHeight - snappedHeight)
          : session.startOffsetY;

        const startOffsetRect: AutofitRect = {
          x: session.startOffsetX,
          y: session.startOffsetY,
          width: session.startWidth,
          height: session.startHeight,
        };
        const snappedOffsetCandidate: AutofitRect = {
          x: snappedOffsetX,
          y: snappedOffsetY,
          width: snappedWidth,
          height: snappedHeight,
        };

        let effectiveMinWidth = bounds.minWidth;
        let effectiveMinHeight = 24;

        if (cfg.measureMinSize) {
          const probeWidth = resizedX
            ? Math.max(bounds.minWidth, snappedWidth)
            : Math.max(1, session.startWidth);
          const measured = cfg.measureMinSize(probeWidth);
          effectiveMinWidth = Math.min(
            bounds.maxWidth,
            Math.max(bounds.minWidth, measured.minWidth),
          );
          effectiveMinHeight = measured.minHeight > 0 ? measured.minHeight : 24;

          const fixedHeight = preDragSnapshot.current.height;
          if (
            resizedX &&
            !resizedY &&
            fixedHeight != null &&
            measured.minHeight > fixedHeight
          ) {
            if (minWidthForFixedHeightRef.current === null) {
              let lo = effectiveMinWidth;
              let hi = Math.max(effectiveMinWidth, session.startWidth);
              let best = hi;
              for (let i = 0; i < 8; i += 1) {
                const mid = (lo + hi) / 2;
                if (cfg.measureMinSize(mid).minHeight <= fixedHeight) {
                  best = mid;
                  hi = mid;
                } else {
                  lo = mid;
                }
              }
              minWidthForFixedHeightRef.current = Math.ceil(best);
            }
            effectiveMinWidth = Math.min(
              bounds.maxWidth,
              Math.max(effectiveMinWidth, minWidthForFixedHeightRef.current),
            );
          }

          if (resizedX && snappedWidth < effectiveMinWidth) {
            const remeasured = cfg.measureMinSize(effectiveMinWidth);
            effectiveMinHeight =
              remeasured.minHeight > 0 ? remeasured.minHeight : 24;
          }
        }

        const clamped = clampResizedRectToMinSize(
          startOffsetRect,
          snappedOffsetCandidate,
          activeEdges,
          resizedX ? effectiveMinWidth : 0,
          resizedY ? effectiveMinHeight : 0,
        );

        xUnclamped =
          !resizedX || Math.abs(clamped.width - snappedWidth) < 0.01;
        yUnclamped =
          !resizedY || Math.abs(clamped.height - snappedHeight) < 0.01;

        snappedWidth = Math.round(clamped.width);
        snappedHeight = Math.round(clamped.height);

        finalOffsetX = isCenterMode
          ? Math.round(
              session.startOffsetX - (snappedWidth - session.startWidth) / 2,
            )
          : Math.round(clamped.x);
        finalOffsetY = isCenterMode
          ? Math.round(
              session.startOffsetY - (snappedHeight - session.startHeight) / 2,
            )
          : Math.round(clamped.y);

        finalWidth = resizedX ? snappedWidth : preDragSnapshot.current.width;
        finalHeight = resizedY ? snappedHeight : preDragSnapshot.current.height;
      }

      const filteredGuides = snapResult.guides.filter((g) =>
        g.axis === "x" ? xUnclamped : yUnclamped,
      );
      const filteredSizeGuides = snapResult.sizeGuides.filter((g) =>
        g.axis === "x" ? xUnclamped : yUnclamped,
      );
      const didSnap =
        !disableSnap &&
        (filteredGuides.length > 0 || filteredSizeGuides.length > 0);

      if (didSnap) {
        snapOverlayController.setGuides({
          guides: filteredGuides,
          sizeGuides: filteredSizeGuides,
        });
      } else {
        snapOverlayController.clear();
      }

      setWidth(finalWidth);
      setHeight(finalHeight);
      setOffsetX(finalOffsetX);
      setOffsetY(finalOffsetY);
      setSnapped(didSnap);
      latestPosRef.current = { x: finalOffsetX, y: finalOffsetY };
      latestSizeRef.current = {
        width: finalWidth,
        height: finalHeight,
        fontScale: session.startFontScale,
      };
      cfg.onResizeFrame?.({
        width: finalWidth,
        height: finalHeight,
        fontScale: session.startFontScale,
      });
    };

    const scheduleSample = (sample: PointerSample) => {
      latestQueuedSample = sample;
      if (rafRef.current !== null) return;
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        const next = latestQueuedSample;
        latestQueuedSample = null;
        if (next) applySample(next);
      });
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (sessionRef.current && e.pointerId !== sessionRef.current.pointerId) {
        return;
      }
      scheduleSample({
        clientX: e.clientX,
        clientY: e.clientY,
        altKey: e.altKey,
        ctrlKey: e.ctrlKey,
        metaKey: e.metaKey,
        shiftKey: e.shiftKey,
      });
    };

    const finishGesture = (commit: boolean) => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }

      // Flush final queued pointer move on drop so last frame is never dropped
      if (commit && latestQueuedSample) {
        const finalSample = latestQueuedSample;
        latestQueuedSample = null;
        applySample(finalSample);
      } else {
        latestQueuedSample = null;
      }

      snapOverlayController.clear();
      prevSnapLockRef.current = EMPTY_SNAP_LOCK;
      releaseCapture();

      const session = sessionRef.current;
      const cfg = latestPropsRef.current;

      if (!commit) {
        setWidth(preDragSnapshot.current.width);
        setHeight(preDragSnapshot.current.height);
        setFontScale(preDragSnapshot.current.fontScale);
        setOffsetX(preDragSnapshot.current.offsetX);
        setOffsetY(preDragSnapshot.current.offsetY);
        latestPosRef.current = {
          x: preDragSnapshot.current.offsetX,
          y: preDragSnapshot.current.offsetY,
        };
        latestSizeRef.current = {
          width: preDragSnapshot.current.width,
          height: preDragSnapshot.current.height,
          fontScale: preDragSnapshot.current.fontScale,
        };
        cfg.onResizeFrame?.({
          width: preDragSnapshot.current.width,
          height: preDragSnapshot.current.height,
          fontScale: preDragSnapshot.current.fontScale,
        });
      } else if (session?.kind === "move" && session.didMove) {
        const posChanged =
          latestPosRef.current.x !== preDragSnapshot.current.offsetX ||
          latestPosRef.current.y !== preDragSnapshot.current.offsetY;
        if (posChanged) {
          cfg.updatePosition(id, cfg.activeBreakpoint, {
            x: latestPosRef.current.x,
            y: latestPosRef.current.y,
          });
        }
        suppressNextClickRef.current = true;
        setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 0);
      } else if (session?.kind === "resize") {
        const movedAnchor =
          latestPosRef.current.x !== preDragSnapshot.current.offsetX ||
          latestPosRef.current.y !== preDragSnapshot.current.offsetY;
        const sizeChanged =
          latestSizeRef.current.width !== preDragSnapshot.current.width ||
          latestSizeRef.current.height !== preDragSnapshot.current.height ||
          latestSizeRef.current.fontScale !== preDragSnapshot.current.fontScale;

        if (movedAnchor) {
          cfg.updateGeometry(
            id,
            cfg.activeBreakpoint,
            {
              width: latestSizeRef.current.width,
              height: latestSizeRef.current.height,
              fontScale: latestSizeRef.current.fontScale,
            },
            {
              x: latestPosRef.current.x,
              y: latestPosRef.current.y,
            },
          );
        } else if (sizeChanged) {
          cfg.updateSize(id, cfg.activeBreakpoint, {
            width: latestSizeRef.current.width,
            height: latestSizeRef.current.height,
            fontScale: latestSizeRef.current.fontScale,
          });
        }
      }

      sessionRef.current = null;
      setActiveHandle(null);
      setLiveResizeInsets(null);
      setIsMoving(false);
      setSnapped(false);
      setHasPointerSession(false);
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (sessionRef.current && e.pointerId !== sessionRef.current.pointerId) {
        return;
      }
      finishGesture(true);
    };
    const handlePointerCancel = (e: PointerEvent) => {
      if (sessionRef.current && e.pointerId !== sessionRef.current.pointerId) {
        return;
      }
      finishGesture(false);
    };
    const handleMultiTouchCancel = (e: TouchEvent) => {
      if (e.touches.length >= 2) {
        finishGesture(false);
      }
    };

    const handleModifierKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        finishGesture(false);
        return;
      }
      if (
        (e.key === "Alt" ||
          e.key === "Shift" ||
          e.key === "Control" ||
          e.key === "Meta") &&
        lastAppliedSample
      ) {
        scheduleSample({
          ...lastAppliedSample,
          altKey: e.altKey,
          ctrlKey: e.ctrlKey,
          metaKey: e.metaKey,
          shiftKey: e.shiftKey,
        });
      }
    };

    document.addEventListener("pointermove", handlePointerMove);
    document.addEventListener("pointerup", handlePointerUp);
    document.addEventListener("pointercancel", handlePointerCancel);
    document.addEventListener("touchstart", handleMultiTouchCancel, {
      capture: true,
      passive: true,
    });
    document.addEventListener("keydown", handleModifierKey);
    document.addEventListener("keyup", handleModifierKey);

    const initialSession = sessionRef.current;
    if (initialSession?.kind === "resize" && initialSession.handle) {
      document.body.style.cursor = HANDLE_CURSOR[initialSession.handle];
      document.body.style.userSelect = "none";
    } else if (initialSession?.kind === "move" && initialSession.didMove) {
      document.body.style.cursor = "move";
      document.body.style.userSelect = "none";
    }

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      snapOverlayController.clear();
      document.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("pointerup", handlePointerUp);
      document.removeEventListener("pointercancel", handlePointerCancel);
      document.removeEventListener("touchstart", handleMultiTouchCancel, true);
      document.removeEventListener("keydown", handleModifierKey);
      document.removeEventListener("keyup", handleModifierKey);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
  }, [hasPointerSession, id]);

  const isBusy = activeHandle !== null || isMoving;
  const isFullWidth = style?.width === "100%";
  const shouldBeBlock =
    style?.display === "block" ||
    isFullWidth ||
    (isMobilePreview && !preserveInlineOnMobile);
  const showHighlight = isSelected || isHovering || hoveredBlockId === id;
  const baseInsetTop = selectionInsets ? selectionInsets.top : -selectionPaddingY;
  const baseInsetRight = selectionInsets ? selectionInsets.right : -selectionPaddingX;
  const baseInsetBottom = selectionInsets ? selectionInsets.bottom : -selectionPaddingY;
  const baseInsetLeft = selectionInsets ? selectionInsets.left : -selectionPaddingX;

  const activeInsetTop =
    activeHandle !== null && liveResizeInsets?.top != null
      ? liveResizeInsets.top
      : baseInsetTop;
  const activeInsetRight =
    activeHandle !== null && liveResizeInsets?.right != null
      ? liveResizeInsets.right
      : baseInsetRight;
  const activeInsetBottom =
    activeHandle !== null && liveResizeInsets?.bottom != null
      ? liveResizeInsets.bottom
      : baseInsetBottom;
  const activeInsetLeft =
    activeHandle !== null && liveResizeInsets?.left != null
      ? liveResizeInsets.left
      : baseInsetLeft;

  const borderPx = (isSelected ? 1.5 : 1) * invScale;
  const chrome = computeSelectionChromeGeometry(
    activeInsetTop,
    activeInsetRight,
    activeInsetBottom,
    activeInsetLeft,
    borderPx,
  );
  const displayWidth =
    activeHandle !== null && liveResizeInsets
      ? liveResizeInsets.visualWidth
      : selectionInsets
        ? selectionInsets.inkWidth
        : (width ?? measuredWidth ?? storeWidth);
  const displayHeight =
    activeHandle !== null && liveResizeInsets
      ? liveResizeInsets.visualHeight
      : selectionInsets
        ? selectionInsets.inkHeight
        : height;

  const handleNodeClick = useCallback(
    (e: React.MouseEvent) => {
      if (suppressNextClickRef.current) {
        suppressNextClickRef.current = false;
        e.stopPropagation();
        return;
      }
      onClick?.(e);
    },
    [onClick],
  );

  const isDecoupled = slotContent != null;

  const interactiveNode = (
    <div
      ref={elementRef}
      data-canvas-node-id={id}
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
      onPointerDown={startMove}
      onClick={handleNodeClick}
      onDoubleClick={onDoubleClick}
      style={{
        ...style,
        alignSelf: undefined,
        position: isDecoupled ? "absolute" : "relative",
        ...(isDecoupled ? { top: 0, left: 0 } : {}),
        display: !isDecoupled && isHidden
          ? "none"
          : (style?.display ?? (shouldBeBlock ? "block" : "inline-block")),
        zIndex: isSelected ? 999 : zIndex,
        width: width
          ? `${width}px`
          : isDecoupled
            ? fontScale !== 1
              ? "max-content"
              : "100%"
            : (style?.width ?? "fit-content"),
        maxWidth:
          !width && isDecoupled && fontScale !== 1
            ? `${resolvedMaxWidth}px`
            : !width && !isDecoupled
              ? "100%"
              : undefined,
        height: height ? `${height}px` : undefined,
        minHeight: height ? `${height}px` : undefined,
        minWidth: width ? Math.min(minWidth, width) : undefined,
        verticalAlign: "top",
        transform:
          offsetX !== 0 || offsetY !== 0
            ? `translate(${offsetX}px, ${offsetY}px)`
            : undefined,
        boxShadow:
          isMoving && !selectionInsets
            ? "0 10px 20px -10px rgba(15,23,42,0.25)"
            : undefined,
        willChange: isBusy ? "transform" : undefined,
      }}
      className={`group outline-none ${isBusy || isNudging ? "" : "transition-[width,height,min-height,transform,box-shadow] duration-150 ease-out"} ${shouldBeBlock ? "block" : "inline-block"} ${className} ${isBusy ? "select-none" : ""} ${movable && isSelected && !activeHandle ? "cursor-move" : ""}`}
    >
      {/* Dynamic Injection of the Child Component (The Picture) */}
      {children({ fontScale, isBusy, isSelected, width, height })}

      {/* Tight Visual Bounds Anchor (used by snap guides, sibling snap targets & bounds reporting) */}
      <span
        ref={boundsRef}
        data-canvas-bounds="true"
        aria-hidden="true"
        className="absolute pointer-events-none block"
        style={{
          top: activeInsetTop,
          right: activeInsetRight,
          bottom: activeInsetBottom,
          left: activeInsetLeft,
        }}
      />

      {/* Editor UI: Zoom-Invariant Bounding Box (inner face touches exact ink corners with 0px gap) */}
      {showHighlight && (
        <span
          className={`absolute z-10 pointer-events-none block ${isMoving ? "" : "transition-[border-color] duration-150"}`}
          style={{
            top: chrome.borderTop,
            left: chrome.borderLeft,
            right: chrome.borderRight,
            bottom: chrome.borderBottom,
            border: `${borderPx}px solid ${isSelected ? "#BC5633" : "#6E6A68"}`,
            boxSizing: "border-box",
          }}
        />
      )}

      {/* Editor UI: Zoom-Invariant Label */}
      {isSelected && (
        <span
          className="absolute z-40 origin-bottom-left whitespace-nowrap rounded-t-[4px] bg-[#BC5633] px-1.5 py-[1px] text-[10.5px] font-semibold tracking-wide text-white pointer-events-none block"
          style={{
            bottom: `calc(100% - ${chrome.labelBottomOffset}px)`,
            left: chrome.labelLeft,
            transform: `scale(${invScale})`,
          }}
        >
          {label}
        </span>
      )}

      {/* Editor UI: Zoom-Invariant Resize Handles & Live Geometry HUD */}
      {resizable && (isSelected || isBusy) && (
        <span
          className="absolute pointer-events-none z-50 block"
          style={{
            top: chrome.handleTop,
            right: chrome.handleRight,
            bottom: chrome.handleBottom,
            left: chrome.handleLeft,
          }}
        >
          {RESIZE_HANDLES.map((handle) => (
            <span
              key={handle}
              role="slider"
              aria-label={`Resize ${handle}`}
              aria-valuenow={Math.round(displayWidth ?? 0)}
              tabIndex={0}
              onPointerDown={startResize(handle)}
              onDoubleClick={() => {
                if (handle === "nw") resetPositionInStore(id, activeBreakpoint);
                else resetSizeInStore(id, activeBreakpoint);
              }}
              className={`absolute z-50 flex items-center justify-center transition-opacity duration-150 block w-8 h-8 sm:w-5 sm:h-5 pointer-events-auto touch-none
                ${handle.includes("n") ? "top-0 -translate-y-1/2" : handle.includes("s") ? "bottom-0 translate-y-1/2" : "top-1/2 -translate-y-1/2"}
                ${handle.includes("w") ? "left-0 -translate-x-1/2" : handle.includes("e") ? "right-0 translate-x-1/2" : "left-1/2 -translate-x-1/2"}
              `}
              style={{
                cursor: HANDLE_CURSOR[handle],
                transform: `translate(${
                  handle.includes("w")
                    ? "-50%"
                    : handle.includes("e")
                      ? "50%"
                      : "-50%"
                }, ${
                  handle.includes("n")
                    ? "-50%"
                    : handle.includes("s")
                      ? "50%"
                      : "-50%"
                }) scale(${invScale})`,
              }}
            >
              <span
                className={`bg-white border-[1.5px] border-[#BC5633] shadow-sm transition-transform duration-100 ease-out block ${isCorner(handle) ? "w-[10px] h-[10px] rounded-full" : handle === "n" || handle === "s" ? "w-[16px] h-[6px] rounded-full" : "w-[6px] h-[16px] rounded-full"} ${activeHandle === handle ? "scale-110" : "scale-100 hover:scale-110"}`}
              />
            </span>
          ))}

          <AnimatePresence>
            {isBusy && (
              <motion.span
                initial={{ opacity: 0, y: 4, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.95 }}
                transition={{ duration: 0.14 }}
                style={{ transform: `translateX(-50%) scale(${invScale})` }}
                className={`absolute -bottom-9 left-1/2 origin-top text-[11px] font-medium tabular-nums px-2 py-0.5 rounded-[6px] shadow-md whitespace-nowrap pointer-events-none z-50 flex items-center gap-1.5 border ${snapped ? "bg-[#BC5633] border-[#BC5633] text-white" : "bg-[#0f0e0d] border-[#0f0e0d] text-white"}`}
              >
                {isMoving ? (
                  <span>
                    X {Math.round(offsetX)} · Y {Math.round(offsetY)}
                  </span>
                ) : cornerMode === "scale" && isCorner(activeHandle!) ? (
                  <span>{Math.round(fontScale * 100)}%</span>
                ) : (
                  <span>
                    W {Math.round(displayWidth ?? 0)}
                    {displayHeight ? ` × H ${Math.round(displayHeight)}` : ""}
                  </span>
                )}
              </motion.span>
            )}
          </AnimatePresence>
        </span>
      )}

      {/* Drag handle */}
      {isSelected && movable && !isMoving && (
        <div
          data-drag-handle="true"
          onPointerDown={startMove}
          style={{
            top: `calc(100% - ${chrome.borderBottom}px + ${8 * invScale}px)`,
            left: chrome.centerXExpr,
            transform: `translateX(-50%) scale(${invScale})`,
          }}
          className="absolute origin-top z-50 flex items-center justify-center w-9 h-9 sm:w-7 sm:h-7 bg-white rounded-full shadow-md border border-[var(--dash-border-strong,#dddddd)] text-[#332f2d] hover:text-[#BC5633] cursor-move pointer-events-auto touch-none active:scale-[0.96] transition-[color,transform]"
        >
          <MoveIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
        </div>
      )}
    </div>
  );

  if (!isDecoupled) return interactiveNode;

  return (
    <div
      style={{
        display: isHidden
          ? "none"
          : (style?.display ?? (shouldBeBlock ? "block" : "inline-block")),
        width: style?.width ?? "fit-content",
        maxWidth: "100%",
        ...(style?.alignSelf ? { alignSelf: style.alignSelf } : {}),
        verticalAlign: "top",
      }}
      className={`relative shrink-0 max-w-full ${shouldBeBlock ? "block" : "inline-block"}${isFullWidth ? " w-full" : ""}`}
    >
      <div
        aria-hidden="true"
        className="invisible pointer-events-none select-none"
      >
        {slotContent}
      </div>
      {interactiveNode}
    </div>
  );
}
