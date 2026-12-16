"use client";

import React, { useState, useCallback, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  useBuilderStore,
  type BoundingBox,
} from "@/src/builder/store/use-builder-store";
import {
  clampResizedRectToMinSize,
  type AutofitRect,
  type ResizeActiveEdges,
} from "@/src/storefront-core/text-box-autofit";
import { calculateSnapping, snapResizeRect } from "./utils/snapping";
import {
  CONTENT_FRAME_WIDTH,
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

// Every drag measurement is relative to #builder-canvas — the page origin in
// design pixels. Sections used to mark their own `data-layout-frame` (e.g. the
// hero's centered container) and measure against it, which mixed two coordinate
// spaces in the snapping engine (frame-relative hero bounds vs canvas-relative
// section bounds). Placement is now reproduce by translate offsets, which are
// frame-independent, so all drag/snap math is anchored to the page origin.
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

interface DragOrigin {
  x: number;
  y: number;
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

// ============================================================================
// 2. MATH ENGINE
// ============================================================================

function snapValue(value: number, increment: number): number {
  if (!increment) return value;
  return Math.round(value / increment) * increment;
}

function computeCornerResize(
  handle: HandleKey,
  dx: number,
  origin: DragOrigin,
  bounds: ResizeBounds,
  snapIncrement: number,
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
    const fontScale = Math.max(
      bounds.minFontScale,
      Math.min(bounds.maxFontScale, origin.fontScale * ratio),
    );
    const effectiveRatio = fontScale / origin.fontScale;
    const impliedWidth = origin.width * effectiveRatio;
    const impliedHeight = origin.height * effectiveRatio;
    const snappedWidth = snapValue(impliedWidth, snapIncrement);
    const snapped = Math.abs(snappedWidth - impliedWidth) < 0.5;
    const offsetX = origin.centerMode
      ? origin.offsetX - (impliedWidth - origin.width) / 2
      : isRightSide
        ? origin.offsetX
        : origin.offsetX - (impliedWidth - origin.width);
    const offsetY = origin.centerMode
      ? origin.offsetY - (impliedHeight - origin.height) / 2
      : isBottomSide
        ? origin.offsetY
        : origin.offsetY - (impliedHeight - origin.height);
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
  let snapped = Math.abs(snappedWidth - newWidth) < 0.5;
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
  newWidth = clamped.width;
  newHeight = clamped.height;
  const offsetX = origin.centerMode
    ? origin.offsetX - (newWidth - origin.width) / 2
    : clamped.x;
  const offsetY = origin.centerMode
    ? origin.offsetY - (newHeight - origin.height) / 2
    : clamped.y;
  return {
    fontScale: origin.fontScale,
    width: newWidth,
    height: newHeight,
    offsetX,
    offsetY,
    snapped,
  };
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

const DRAG_THRESHOLD_PX = 4;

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
  const gridSize = useBuilderStore((state) => state.gridSize);
  const canvasVisualScale = useBuilderStore((state) => state.canvasVisualScale);

  const resetSizeInStore = useBuilderStore((state) => state.resetSize);
  const updatePosition = useBuilderStore((state) => state.updatePosition);
  const resetPositionInStore = useBuilderStore((state) => state.resetPosition);
  const updateZIndex = useBuilderStore((state) => state.updateZIndex);
  const deleteElement = useBuilderStore((state) => state.deleteElement);

  const storeWidth = useBuilderStore(
    (state) =>
      state.sizes[id]?.[activeBreakpoint]?.width ??
      state.sizes[id]?.desktop?.width,
  );
  const storeHeight = useBuilderStore(
    (state) =>
      state.sizes[id]?.[activeBreakpoint]?.height ??
      state.sizes[id]?.desktop?.height,
  );
  const storeFontScale = useBuilderStore(
    (state) =>
      state.sizes[id]?.[activeBreakpoint]?.fontScale ??
      state.sizes[id]?.desktop?.fontScale ??
      1,
  );
  const storeX = useBuilderStore(
    (state) =>
      state.positions[id]?.[activeBreakpoint]?.x ??
      state.positions[id]?.desktop?.x ??
      0,
  );
  const storeY = useBuilderStore(
    (state) =>
      state.positions[id]?.[activeBreakpoint]?.y ??
      state.positions[id]?.desktop?.y ??
      0,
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
  const [isPendingMove, setIsPendingMove] = useState(false);
  const [isMoving, setIsMoving] = useState(false);
  const [snapped, setSnapped] = useState(false);
  const [isHovering, setIsHovering] = useState(false);

  const elementRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const didDragMoveRef = useRef(false);
  const suppressNextClickRef = useRef(false);
  const dragOrigin = useRef<DragOrigin>({
    x: 0,
    y: 0,
    width: 0,
    height: 0,
    fontScale: 1,
    offsetX: 0,
    offsetY: 0,
    centerMode: false,
    freeMode: false,
  });
  const moveOrigin = useRef({ x: 0, y: 0, offsetX: 0, offsetY: 0 });
  const preDragSnapshot = useRef({
    width,
    height,
    fontScale,
    offsetX,
    offsetY,
  });

  const latestPosRef = useRef({ x: offsetX, y: offsetY });
  const latestSizeRef = useRef({ width, height, fontScale });
  const baseCoords = useRef({ x: 0, y: 0 });
  const minWidthForFixedHeightRef = useRef<number | null>(null);

  const isInteracting = activeHandle !== null || isMoving;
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

  // Keep imperative drag refs aligned with store primitives when not actively dragging
  useEffect(() => {
    if (activeHandle !== null || isMoving) return;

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
    activeHandle,
    isMoving,
  ]);

  const zIndex = useBuilderStore(
    (state) => state.zIndex[id] ?? style?.zIndex ?? 10,
  );
  const isHidden = useBuilderStore((state) => state.isHidden[id] ?? false);

  // Snapping logic
  const updateElementBounds = useBuilderStore(
    (state) => state.updateElementBounds,
  );
  const setActiveSnapLines = useBuilderStore(
    (state) => state.setActiveSnapLines,
  );
  const elementBounds = useBuilderStore((state) => state.elementBounds);

  const isSelected = selectedBlockId === id;
  const isMobilePreview = activeBreakpoint === "mobile";
  const resolvedMaxWidth = maxWidth ?? (isMobilePreview ? 420 : 1000);
  const effectiveSnapIncrement = snapEnabled ? gridSize : 1;
  const invScale = 1 / Math.max(0.3, Math.min(2, canvasVisualScale || 1));

  // ── KEYBOARD SHORTCUTS (Nudge, Delete, Layering) ──
  useEffect(() => {
    if (!isSelected || isEditingText) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      // 1. Deletion
      if (e.key === "Backspace" || e.key === "Delete") {
        e.preventDefault();
        deleteElement(id);
        return;
      }

      // 1b. Enter starts inline editing (or opens icon picker for non-text nodes)
      if (e.key === "Enter" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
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
      }

      // 3. Nudging (Arrows)
      if (e.key.startsWith("Arrow")) {
        e.preventDefault();
        const amount = e.shiftKey ? 10 : 1;

        let dx = 0;
        let dy = 0;
        if (e.key === "ArrowUp") dy = -amount;
        if (e.key === "ArrowDown") dy = amount;
        if (e.key === "ArrowLeft") dx = -amount;
        if (e.key === "ArrowRight") dx = amount;

        const nextX = latestPosRef.current.x + dx;
        const nextY = latestPosRef.current.y + dy;

        setOffsetX(nextX);
        setOffsetY(nextY);
        latestPosRef.current = { x: nextX, y: nextY };
        updatePosition(id, activeBreakpoint, { x: nextX, y: nextY });
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    isSelected,
    isEditingText,
    allowInlineEdit,
    id,
    deleteElement,
    updateZIndex,
    activeBreakpoint,
    updatePosition,
  ]);
  // ── CONSTANT BOUNDS REPORTING ──
  // Sends the true page-relative (canvas-origin) coordinates to the store so
  // snapping compares every element in one shared space. The Public UI
  // reproduces placement via positions (translate), so these bounds feed the
  // snapping engine rather than layout directly.
  const reportBounds = useCallback(() => {
    const el = elementRef.current;
    const frame = getCanvasFrame();
    if (!el || !frame) return;

    const cRect = frame.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    const scale = cRect.width / frame.offsetWidth || 1;

    updateElementBounds(id, activeBreakpoint, {
      x: (elRect.left - cRect.left) / scale,
      y: (elRect.top - cRect.top) / scale,
      width: elRect.width / scale,
      height: elRect.height / scale,
    });
  }, [id, activeBreakpoint, updateElementBounds]);

  // Update bounds slightly after layout changes (or window resizes)
  // Update bounds slightly after layout changes (or window resizes)
  useEffect(() => {
    // FIX: Exit early if the user is dragging or resizing.
    // This stops the element from leaving a "trail" that the snapping engine tries to snap to.
    if (isMoving || activeHandle !== null) return;

    const timer = setTimeout(reportBounds, 50);
    return () => clearTimeout(timer);
  }, [
    offsetX,
    offsetY,
    width,
    height,
    fontScale,
    reportBounds,
    isMoving,
    activeHandle,
  ]);

  const startMove = useCallback(
    (e: React.PointerEvent) => {
      const target = e.target as HTMLElement;

      // An unselected element can be grabbed and dragged in one fluid motion
      if (!movable) return;
      if (target.closest('[role="slider"]')) return;

      const isDragHandle = target.closest('[data-drag-handle="true"]');
      const isContentEditable = target.closest('[contenteditable="true"]');

      // On touch devices, tapping an unselected element should select (and
      // allow page scrolling) rather than immediately dragging it around.
      if (e.pointerType === "touch" && !isSelected && !isDragHandle) return;
      if (isContentEditable && !isDragHandle) return;

      // No preventDefault here: this lets the browser register native double
      // clicks so the user can still enter text-edit mode.
      e.stopPropagation();

      // 1. Calculate Base Coordinates before moving. Measured against the page
      // origin so the drop x/y match the coordinate space the storefront
      // re-applies via positions (translate).
      const frame = getCanvasFrame();
      if (frame && elementRef.current) {
        const cRect = frame.getBoundingClientRect();
        const elRect = elementRef.current.getBoundingClientRect();
        const scale = cRect.width / frame.offsetWidth || 1;

        // Actual current X/Y minus the transform offset gives us the base DOM layout position
        baseCoords.current = {
          x: (elRect.left - cRect.left) / scale - offsetX,
          y: (elRect.top - cRect.top) / scale - offsetY,
        };
      }

      preDragSnapshot.current = { width, height, fontScale, offsetX, offsetY };
      moveOrigin.current = { x: e.clientX, y: e.clientY, offsetX, offsetY };
      didDragMoveRef.current = Boolean(isDragHandle);
      if (isDragHandle) {
        setIsMoving(true);
      } else {
        setIsPendingMove(true);
      }
    },
    [movable, isSelected, offsetX, offsetY, width, height, fontScale],
  );

  const startResize = useCallback(
    (handle: HandleKey) => (e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (!elementRef.current) return;
      try {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } catch {}
      preDragSnapshot.current = { width, height, fontScale, offsetX, offsetY };
      minWidthForFixedHeightRef.current = null;
      setMeasuredWidth(elementRef.current.offsetWidth);
      dragOrigin.current = {
        x: e.clientX,
        y: e.clientY,
        width: elementRef.current.offsetWidth,
        height: elementRef.current.offsetHeight,
        fontScale,
        offsetX,
        offsetY,
        centerMode: e.altKey,
        freeMode: e.shiftKey,
      };
      setActiveHandle(handle);
    },
    [width, height, fontScale, offsetX, offsetY],
  );

  useEffect(() => {
    if (!activeHandle && !isMoving && !isPendingMove) return;

    const bounds: ResizeBounds = {
      minWidth,
      maxWidth: resolvedMaxWidth,
      minFontScale,
      maxFontScale,
    };

    const applyMove = (e: PointerEvent) => {
      // ── GATE BEHIND MOVEMENT THRESHOLD SO CLICKS NEVER DRAG ──
      if (isPendingMove && !isMoving) {
        const dist = Math.hypot(
          e.clientX - moveOrigin.current.x,
          e.clientY - moveOrigin.current.y,
        );
        if (dist < DRAG_THRESHOLD_PX) return;
        didDragMoveRef.current = true;
        setIsPendingMove(false);
        setIsMoving(true);
      }

      // ── GET CURRENT CANVAS ZOOM SCALE ──
      const frame = getCanvasFrame();
      const scale = frame
        ? frame.getBoundingClientRect().width / frame.offsetWidth
        : 1;

      // ── HANDLE MOVE & SNAPPING ──
      if (isMoving || didDragMoveRef.current) {
        const origin = moveOrigin.current;

        // Divide mouse movement by scale (so dragging at 50% zoom feels 1:1)
        let dx = (e.clientX - origin.x) / scale;
        let dy = (e.clientY - origin.y) / scale;

        // Shift locks drag to horizontal or vertical axis
        if (e.shiftKey) {
          if (Math.abs(dx) >= Math.abs(dy)) dy = 0;
          else dx = 0;
        }

        const rawOffsetX = origin.offsetX + dx;
        const rawOffsetY = origin.offsetY + dy;

        // Alt temporarily disables magnetic snap for 1px micro-placement
        if (!snapEnabled || e.altKey) {
          const nextX = Math.round(rawOffsetX);
          const nextY = Math.round(rawOffsetY);
          setOffsetX(nextX);
          setOffsetY(nextY);
          latestPosRef.current = { x: nextX, y: nextY };
          setActiveSnapLines([]);
          return;
        }

        const rawCanvasX = baseCoords.current.x + rawOffsetX;
        const rawCanvasY = baseCoords.current.y + rawOffsetY;

        const currentBreakpointBounds = Object.entries(elementBounds).reduce(
          (acc, [elId, bpData]) => {
            if (bpData[activeBreakpoint]) acc[elId] = bpData[activeBreakpoint]!;
            return acc;
          },
          {} as Record<string, BoundingBox>,
        );

        const canvasWidth = frame ? frame.offsetWidth : undefined;
        const canvasHeight = frame ? frame.offsetHeight : undefined;

        let sectionBounds: BoundingBox | null = null;
        const sectionEl = elementRef.current?.closest(
          "[data-section-id]",
        ) as HTMLElement | null;
        if (sectionEl && frame) {
          const cRect = frame.getBoundingClientRect();
          const sRect = sectionEl.getBoundingClientRect();
          sectionBounds = {
            x: (sRect.left - cRect.left) / scale,
            y: (sRect.top - cRect.top) / scale,
            width: sRect.width / scale,
            height: sRect.height / scale,
          };
        }

        const { snappedX, snappedY, lines } = calculateSnapping(
          id,
          rawCanvasX,
          rawCanvasY,
          elementRef.current!.offsetWidth,
          elementRef.current!.offsetHeight,
          currentBreakpointBounds,
          canvasWidth,
          canvasHeight,
          {
            contentFrameWidth: isMobilePreview
              ? MOBILE_DESIGN_WIDTH
              : CONTENT_FRAME_WIDTH,
            sectionBounds,
          },
        );

        const nextX = snappedX - baseCoords.current.x;
        const nextY = snappedY - baseCoords.current.y;

        setOffsetX(nextX);
        setOffsetY(nextY);
        latestPosRef.current = { x: nextX, y: nextY };
        setActiveSnapLines(lines);

        return;
      }

      // ── HANDLE RESIZE ──
      if (!activeHandle) return;
      const origin = dragOrigin.current;

      // Divide resize movement by scale too!
      let dx = (e.clientX - origin.x) / scale;
      let dy = (e.clientY - origin.y) / scale;

      const isCenterMode = e.altKey || origin.centerMode;
      if (isCenterMode) {
        dx *= 2;
        dy *= 2;
      }

      const effectiveOrigin =
        isCenterMode === origin.centerMode
          ? origin
          : { ...origin, centerMode: isCenterMode };

      const activeIncrement = e.altKey ? 1 : effectiveSnapIncrement;

      if (
        cornerMode !== "free" &&
        isCorner(activeHandle) &&
        !(e.shiftKey || origin.freeMode)
      ) {
        const result = computeCornerResize(
          activeHandle,
          dx,
          effectiveOrigin,
          bounds,
          activeIncrement,
          cornerMode,
          measureMinSize,
        );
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
        onResizeFrame?.({
          width: result.width,
          height: result.height,
          fontScale: result.fontScale,
        });
      } else {
        const startRect: AutofitRect = {
          x: effectiveOrigin.offsetX,
          y: effectiveOrigin.offsetY,
          width: effectiveOrigin.width,
          height: effectiveOrigin.height,
        };
        const activeEdges: ResizeActiveEdges = {
          top: activeHandle.includes("n"),
          right: activeHandle.includes("e"),
          bottom: activeHandle.includes("s"),
          left: activeHandle.includes("w"),
        };
        const resizedX = Boolean(activeEdges.left || activeEdges.right);
        const resizedY = Boolean(activeEdges.top || activeEdges.bottom);

        const rawWidth = activeEdges.right
          ? startRect.width + dx
          : activeEdges.left
            ? startRect.width - dx
            : startRect.width;
        const rawHeight = activeEdges.bottom
          ? startRect.height + dy
          : activeEdges.top
            ? startRect.height - dy
            : startRect.height;

        const cappedRawWidth = resizedX
          ? Math.min(bounds.maxWidth, Math.max(0, rawWidth))
          : startRect.width;
        const cappedRawHeight = resizedY
          ? Math.max(0, rawHeight)
          : startRect.height;

        const rawCandidate: AutofitRect = {
          x: activeEdges.left
            ? startRect.x + (startRect.width - cappedRawWidth)
            : startRect.x,
          y: activeEdges.top
            ? startRect.y + (startRect.height - cappedRawHeight)
            : startRect.y,
          width: cappedRawWidth,
          height: cappedRawHeight,
        };

        const snapResult = snapResizeRect({
          startRect,
          candidateRect: rawCandidate,
          activeEdges,
          gridSize: activeIncrement,
          maxWidth: bounds.maxWidth,
        });
        const snappedCandidate = snapResult.rect;

        let effectiveMinWidth = bounds.minWidth;
        let effectiveMinHeight = 24;

        if (measureMinSize) {
          const probeWidth = resizedX
            ? Math.max(bounds.minWidth, snappedCandidate.width)
            : Math.max(1, startRect.width);
          const measured = measureMinSize(probeWidth);
          effectiveMinWidth = Math.min(
            bounds.maxWidth,
            Math.max(bounds.minWidth, measured.minWidth),
          );
          effectiveMinHeight =
            measured.minHeight > 0 ? measured.minHeight : 24;

          const fixedHeight = preDragSnapshot.current.height;
          if (
            resizedX &&
            !resizedY &&
            fixedHeight != null &&
            measured.minHeight > fixedHeight
          ) {
            if (minWidthForFixedHeightRef.current === null) {
              let lo = effectiveMinWidth;
              let hi = Math.max(effectiveMinWidth, startRect.width);
              let best = hi;
              for (let i = 0; i < 8; i += 1) {
                const mid = (lo + hi) / 2;
                if (measureMinSize(mid).minHeight <= fixedHeight) {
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

          if (resizedX && snappedCandidate.width < effectiveMinWidth) {
            const remeasured = measureMinSize(effectiveMinWidth);
            effectiveMinHeight =
              remeasured.minHeight > 0 ? remeasured.minHeight : 24;
          }
        }

        const clamped = clampResizedRectToMinSize(
          startRect,
          snappedCandidate,
          activeEdges,
          resizedX ? effectiveMinWidth : 0,
          resizedY ? effectiveMinHeight : 0,
        );

        const didSnap =
          snapResult.snapped &&
          (!resizedX || Math.abs(clamped.width - snappedCandidate.width) < 0.01) &&
          (!resizedY || Math.abs(clamped.height - snappedCandidate.height) < 0.01);

        const finalOffsetX = effectiveOrigin.centerMode
          ? effectiveOrigin.offsetX - (clamped.width - startRect.width) / 2
          : clamped.x;
        const finalOffsetY = effectiveOrigin.centerMode
          ? effectiveOrigin.offsetY - (clamped.height - startRect.height) / 2
          : clamped.y;

        const finalWidth = resizedX
          ? clamped.width
          : preDragSnapshot.current.width;
        const finalHeight = resizedY
          ? clamped.height
          : preDragSnapshot.current.height;

        setWidth(finalWidth);
        setHeight(finalHeight);
        setOffsetX(finalOffsetX);
        setOffsetY(finalOffsetY);
        setSnapped(didSnap);
        latestPosRef.current = { x: finalOffsetX, y: finalOffsetY };
        latestSizeRef.current = {
          width: finalWidth,
          height: finalHeight,
          fontScale: origin.fontScale,
        };
        onResizeFrame?.({
          width: finalWidth,
          height: finalHeight,
          fontScale: origin.fontScale,
        });
      }
    };

    let latestMoveEvent: PointerEvent | null = null;
    const handlePointerMove = (e: PointerEvent) => {
      latestMoveEvent = e;
      if (rafRef.current !== null) return;
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        const nextEvent = latestMoveEvent;
        latestMoveEvent = null;
        if (nextEvent) applyMove(nextEvent);
      });
    };

    const handlePointerUp = () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }

      // Save to the global store from our refs so the element stays where dropped
      if (isMoving && didDragMoveRef.current) {
        updatePosition(id, activeBreakpoint, {
          x: latestPosRef.current.x,
          y: latestPosRef.current.y,
        });
        suppressNextClickRef.current = true;
        setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 0);
      } else if (activeHandle) {
        const movedAnchor =
          latestPosRef.current.x !== preDragSnapshot.current.offsetX ||
          latestPosRef.current.y !== preDragSnapshot.current.offsetY;
        const sizeChanged =
          latestSizeRef.current.width !== preDragSnapshot.current.width ||
          latestSizeRef.current.height !== preDragSnapshot.current.height ||
          latestSizeRef.current.fontScale !== preDragSnapshot.current.fontScale;

        if (movedAnchor) {
          updateGeometry(
            id,
            activeBreakpoint,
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
          updateSize(id, activeBreakpoint, {
            width: latestSizeRef.current.width,
            height: latestSizeRef.current.height,
            fontScale: latestSizeRef.current.fontScale,
          });
        }
      }

      didDragMoveRef.current = false;
      setActiveHandle(null);
      setIsPendingMove(false);
      setIsMoving(false);
      setSnapped(false);
      setActiveSnapLines([]); // Clear snap lines on drop
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setWidth(preDragSnapshot.current.width);
      setHeight(preDragSnapshot.current.height);
      setFontScale(preDragSnapshot.current.fontScale);
      setOffsetX(preDragSnapshot.current.offsetX);
      setOffsetY(preDragSnapshot.current.offsetY);
      onResizeFrame?.({
        width: preDragSnapshot.current.width,
        height: preDragSnapshot.current.height,
        fontScale: preDragSnapshot.current.fontScale,
      });
      didDragMoveRef.current = false;
      setActiveHandle(null);
      setIsPendingMove(false);
      setIsMoving(false);
      setSnapped(false);
      setActiveSnapLines([]); // Clear snap lines on cancel
    };

    document.addEventListener("pointermove", handlePointerMove);
    document.addEventListener("pointerup", handlePointerUp);
    document.addEventListener("pointercancel", handlePointerUp);
    document.addEventListener("keydown", handleKeyDown);

    if (isMoving || activeHandle) {
      document.body.style.cursor = isMoving
        ? "move"
        : activeHandle
          ? HANDLE_CURSOR[activeHandle]
          : "";
      document.body.style.userSelect = "none";
    }

    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      document.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("pointerup", handlePointerUp);
      document.removeEventListener("pointercancel", handlePointerUp);
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
  }, [
    activeHandle,
    isMoving,
    isPendingMove,

    minWidth,
    resolvedMaxWidth,
    minFontScale,
    maxFontScale,
    effectiveSnapIncrement,
    snapEnabled,
    isMobilePreview,
    cornerMode,
    activeBreakpoint,
    elementBounds,
    id,
    setActiveSnapLines,
    updatePosition,
    updateSize,
    updateGeometry,
    measureMinSize,
    onResizeFrame,
  ]);
  const isBusy = activeHandle !== null || isMoving;
  const isFullWidth = style?.width === "100%";
  const shouldBeBlock =
    style?.display === "block" ||
    isFullWidth ||
    (isMobilePreview && !preserveInlineOnMobile);
  const showHighlight = isSelected || isHovering || hoveredBlockId === id;
  const boxExtensionX = selectionPaddingX;
  const boxExtensionY = selectionPaddingY;
  const displayWidth = width ?? measuredWidth ?? storeWidth;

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
        minWidth: width ? minWidth : undefined,
        verticalAlign: "top",
        transform: `translate(${offsetX}px, ${offsetY}px)`,
        boxShadow: isMoving
          ? "0 10px 20px -10px rgba(15,23,42,0.25)"
          : undefined,
        willChange: isBusy ? "transform" : undefined,
      }}
      className={`group outline-none ${isBusy ? "" : "transition-[width,height,min-height,transform,box-shadow] duration-150 ease-out"} ${shouldBeBlock ? "block" : "inline-block"} ${className} ${isBusy ? "select-none" : ""} ${movable && isSelected && !activeHandle ? "cursor-move" : ""}`}
    >
      {/* Dynamic Injection of the Child Component (The Picture) */}
      {children({ fontScale, isBusy, isSelected, width, height })}

      {/* Editor UI: Zoom-Invariant Bounding Box */}
      {showHighlight && (
        <span
          className={`absolute z-10 pointer-events-none block ${isMoving ? "" : "transition-[border-color] duration-150"}`}
          style={{
            top: -boxExtensionY,
            left: -boxExtensionX,
            right: -boxExtensionX,
            bottom: -boxExtensionY,
            border: `${(isSelected ? 1.5 : 1) * invScale}px solid ${isSelected ? "#BC5633" : "#6E6A68"}`,
          }}
        />
      )}

      {/* Editor UI: Zoom-Invariant Label */}
      {isSelected && (
        <span
          className="absolute bottom-full left-0 z-40 origin-bottom-left whitespace-nowrap rounded-t-[4px] bg-[#BC5633] px-1.5 py-[1px] text-[10.5px] font-semibold tracking-wide text-white pointer-events-none block"
          style={{ transform: `scale(${invScale})` }}
        >
          {label}
        </span>
      )}

      {/* Editor UI: Zoom-Invariant Resize Handles & Live Geometry HUD */}
      {resizable && (isSelected || isBusy) && (
        <span className="absolute inset-0 pointer-events-none z-50 block">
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
                    {height ? ` × H ${Math.round(height)}` : ""}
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
          style={{ transform: `translateX(-50%) scale(${invScale})` }}
          className="absolute -bottom-9 sm:-bottom-8 left-1/2 origin-top z-50 flex items-center justify-center w-9 h-9 sm:w-7 sm:h-7 bg-white rounded-full shadow-md border border-[var(--dash-border-strong,#dddddd)] text-[#332f2d] hover:text-[#BC5633] cursor-move pointer-events-auto touch-none active:scale-[0.96] transition-[color,transform]"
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
