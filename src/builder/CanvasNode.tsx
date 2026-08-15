"use client";

import React, { useState, useCallback, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  useBuilderStore,
  type BoundingBox,
} from "@/src/builder/store/useBuilderStore";
import { calculateSnapping } from "./utils/snapping"; // Adjust path if needed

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

// The coordinate frame every drag measurement is relative to. Sections mark
// their rigid content wrapper with `data-layout-frame` (e.g. the hero's
// `max-w-[1000px]` container). Falling back to #builder-canvas keeps
// sections without a frame working as before, but the reference FRAME is what
// guarantees Canvas ↔ Public UI 1:1 parity: both anchor absolute coordinates
// to the exact same box.
function getLayoutFrame(el: HTMLElement | null): HTMLElement | null {
  if (!el) return null;
  const frame = el.closest("[data-layout-frame]") as HTMLElement | null;
  return frame || document.getElementById("builder-canvas");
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
) {
  const isRightSide = handle === "ne" || handle === "se";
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
    const impliedWidth = origin.width * (fontScale / origin.fontScale);
    const snappedWidth = snapValue(impliedWidth, snapIncrement);
    const snapped = Math.abs(snappedWidth - impliedWidth) < 0.5;
    return { fontScale, width: undefined, height: undefined, snapped };
  }

  // If we are resizing a physical element (like an image/shape) proportionally
  let newWidth = origin.width * ratio;
  let newHeight = origin.height * ratio;
  const snappedWidth = snapValue(newWidth, snapIncrement);
  const snapped = Math.abs(snappedWidth - newWidth) < 0.5;
  if (snapped) {
    newWidth = snappedWidth;
    newHeight = (snappedWidth / origin.width) * origin.height;
  }
  return {
    fontScale: origin.fontScale,
    width: newWidth,
    height: newHeight,
    snapped,
  };
}

function computeEdgeResize(
  handle: HandleKey,
  dx: number,
  dy: number,
  origin: DragOrigin,
  current: { width?: number; height?: number },
  bounds: Pick<ResizeBounds, "minWidth" | "maxWidth">,
  snapIncrement: number,
) {
  let width = current.width;
  let height = current.height;
  let snapped = false;

  if (handle.includes("e"))
    width = Math.max(
      bounds.minWidth,
      Math.min(bounds.maxWidth, origin.width + dx),
    );
  if (handle.includes("w"))
    width = Math.max(
      bounds.minWidth,
      Math.min(bounds.maxWidth, origin.width - dx),
    );
  if (handle.includes("s")) height = Math.max(24, origin.height + dy);
  if (handle.includes("n")) height = Math.max(24, origin.height - dy);

  if (width !== undefined) {
    const snappedWidth = snapValue(width, snapIncrement);
    snapped = Math.abs(snappedWidth - width) < 1;
    width = snappedWidth;
  }
  if (height !== undefined) height = snapValue(height, snapIncrement);

  return { width, height, snapped };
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
  minWidth?: number;
  maxWidth?: number;
  minFontScale?: number;
  maxFontScale?: number;
  snapIncrement?: number;
  selectionPaddingX?: number;
  selectionPaddingY?: number;
  cornerMode?: "scale" | "resize";
  onClick?: (e: React.MouseEvent) => void;
  onDoubleClick?: (e: React.MouseEvent) => void;
  className?: string;
  style?: React.CSSProperties;
  children: (props: {
    fontScale: number;
    isBusy: boolean;
    isSelected: boolean;
  }) => React.ReactNode;
}

export function CanvasNode({
  id,
  label = "Element",
  resizable = true,
  movable = true,
  minWidth = 60,
  maxWidth,
  minFontScale = 0.4,
  maxFontScale = 3,
  snapIncrement = 8,
  selectionPaddingX = 0,
  selectionPaddingY = 0,
  cornerMode = "scale",
  onClick,
  onDoubleClick,
  className = "",
  style,
  children,
}: CanvasNodeProps) {
  const activeBreakpoint = useBuilderStore((state) => state.activeBreakpoint);
  const selectedBlockId = useBuilderStore((state) => state.selectedBlockId);
  const isEditingText = useBuilderStore((state) => state.isEditingText);
  const updateSize = useBuilderStore((state) => state.updateSize);

  const storePos = useBuilderStore(
    (state) =>
      state.positions[id]?.[activeBreakpoint] ?? state.positions[id]?.desktop,
  );
  const storeSize = useBuilderStore(
    (state) => state.sizes[id]?.[activeBreakpoint] ?? state.sizes[id]?.desktop,
  );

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

  const [activeHandle, setActiveHandle] = useState<HandleKey | null>(null);
  const [isMoving, setIsMoving] = useState(false);
  const [snapped, setSnapped] = useState(false);
  const [isHovering, setIsHovering] = useState(false);

  const elementRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const dragOrigin = useRef<DragOrigin>({
    x: 0,
    y: 0,
    width: 0,
    height: 0,
    fontScale: 1,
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

  // Watch only the primitive numbers so we don't sync on every store update
  useEffect(() => {
    if (activeHandle !== null || isMoving) return;

    setWidth(storeWidth);
    setHeight(storeHeight);
    setFontScale(storeFontScale);
    setOffsetX(storeX);
    setOffsetY(storeY);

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

  useEffect(() => {
    if (activeHandle !== null || isMoving) return;

    setWidth(storeSize?.width);
    setHeight(storeSize?.height);
    setFontScale(storeSize?.fontScale ?? 1);
    setOffsetX(storePos?.x ?? 0);
    setOffsetY(storePos?.y ?? 0);

    // Also keep refs in sync
    latestPosRef.current = { x: storePos?.x ?? 0, y: storePos?.y ?? 0 };
    latestSizeRef.current = {
      width: storeSize?.width,
      height: storeSize?.height,
      fontScale: storeSize?.fontScale ?? 1,
    };
  }, [storeSize, storePos, activeHandle, isMoving]);

  // ── KEYBOARD SHORTCUTS (Nudge, Delete, Layering) ──
  // ── KEYBOARD SHORTCUTS (Nudge, Delete, Layering) ──
  useEffect(() => {
    if (!isSelected || isEditingText) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // 1. Deletion
      if (e.key === "Backspace" || e.key === "Delete") {
        e.preventDefault();
        deleteElement(id);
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

        // ✅ FIX: Calculate from the ref to avoid stale state closures
        const nextX = latestPosRef.current.x + dx;
        const nextY = latestPosRef.current.y + dy;

        // ✅ FIX: Update local state immediately for visual feedback
        setOffsetX(nextX);
        setOffsetY(nextY);

        // ✅ FIX: Keep the ref in sync
        latestPosRef.current = { x: nextX, y: nextY };

        // ✅ FIX: Update global store safely OUTSIDE the render cycle
        updatePosition(id, activeBreakpoint, { x: nextX, y: nextY });
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    isSelected,
    isEditingText,
    id,
    deleteElement,
    updateZIndex,
    activeBreakpoint,
    updatePosition,
  ]); // Added activeBreakpoint and updatePosition to ensure they are never stale
  // ── CONSTANT BOUNDS REPORTING ──
  // Sends the true frame-absolute Canvas coordinates to the store so snapping
  // works and so the Public UI can reproduce the exact same placement. All
  // coordinates are measured relative to the section's `data-layout-frame`
  // (the max-w-[1000px] content wrapper), NOT the 1200px screen canvas.
  const reportBounds = useCallback(() => {
    const el = elementRef.current;
    const frame = getLayoutFrame(el);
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

      if (isContentEditable && !isDragHandle) return;

      // No preventDefault here: this lets the browser register native double
      // clicks so the user can still enter text-edit mode.
      e.stopPropagation();

      // 1. Calculate Base Coordinates before moving. Measured against the
      // section's layout frame (max-w-[1000px]) so the drop x/y match the
      // coordinate space the storefront resolves percentages from.
      const frame = getLayoutFrame(elementRef.current);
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
      setIsMoving(true);
    },
    [movable, offsetX, offsetY, width, height, fontScale], // Removed isSelected from dependencies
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
      dragOrigin.current = {
        x: e.clientX,
        y: e.clientY,
        width: elementRef.current.offsetWidth,
        height: elementRef.current.offsetHeight,
        fontScale,
        centerMode: e.altKey,
        freeMode: e.shiftKey,
      };
      setActiveHandle(handle);
    },
    [width, height, fontScale, offsetX, offsetY],
  );

  useEffect(() => {
    if (!activeHandle && !isMoving) return;

    const bounds: ResizeBounds = {
      minWidth,
      maxWidth: resolvedMaxWidth,
      minFontScale,
      maxFontScale,
    };

    const applyMove = (e: PointerEvent) => {
      // ── GET CURRENT CANVAS ZOOM SCALE (relative to the layout frame) ──
      const frame = getLayoutFrame(elementRef.current);
      const scale = frame
        ? frame.getBoundingClientRect().width / frame.offsetWidth
        : 1;

      // ── HANDLE MOVE & SNAPPING ──
      if (isMoving) {
        const origin = moveOrigin.current;

        // Divide mouse movement by scale (so dragging at 50% zoom feels 1:1)
        const dx = (e.clientX - origin.x) / scale;
        const dy = (e.clientY - origin.y) / scale;

        const rawOffsetX = origin.offsetX + dx;
        const rawOffsetY = origin.offsetY + dy;

        // Calculate absolute Frame X/Y to feed into snapping engine
        const rawCanvasX = baseCoords.current.x + rawOffsetX;
        const rawCanvasY = baseCoords.current.y + rawOffsetY;

        const currentBreakpointBounds = Object.entries(elementBounds).reduce(
          (acc, [elId, bpData]) => {
            if (bpData[activeBreakpoint]) acc[elId] = bpData[activeBreakpoint]!;
            return acc;
          },
          {} as Record<string, BoundingBox>,
        );

        // Grab the frame dimensions so we can snap to the center
        const canvasWidth = frame ? frame.offsetWidth : undefined;
        const canvasHeight = frame ? frame.offsetHeight : undefined;

        // Pass the frame dimensions to calculateSnapping
        const { snappedX, snappedY, lines } = calculateSnapping(
          id,
          rawCanvasX,
          rawCanvasY,
          elementRef.current!.offsetWidth,
          elementRef.current!.offsetHeight,
          currentBreakpointBounds,
          canvasWidth,
          canvasHeight,
        );

        // Instant 1:1 tracking: set the state immediately
        setOffsetX(snappedX - baseCoords.current.x);
        setOffsetY(snappedY - baseCoords.current.y);

        const nextX = snappedX - baseCoords.current.x;
        const nextY = snappedY - baseCoords.current.y;

        setOffsetX(nextX);
        setOffsetY(nextY);
        latestPosRef.current = { x: nextX, y: nextY }; // Saved for the drop

        setActiveSnapLines(lines);

        return;
      }

      // ── HANDLE RESIZE ──
      if (!activeHandle) return;
      const origin = dragOrigin.current;

      // Divide resize movement by scale too!
      let dx = (e.clientX - origin.x) / scale;
      let dy = (e.clientY - origin.y) / scale;

      if (e.altKey || origin.centerMode) {
        dx *= 2;
        dy *= 2;
      }

      if (isCorner(activeHandle) && !(e.shiftKey || origin.freeMode)) {
        const result = computeCornerResize(
          activeHandle,
          dx,
          origin,
          bounds,
          snapIncrement,
          cornerMode,
        );
        setFontScale(result.fontScale);
        setWidth(result.width);
        setHeight(result.height);
        setSnapped(result.snapped);
        // Save for the drop
        latestSizeRef.current = {
          width: result.width,
          height: result.height,
          fontScale: result.fontScale,
        };
      } else {
        const result = computeEdgeResize(
          activeHandle,
          dx,
          dy,
          origin,
          {
            width: preDragSnapshot.current.width,
            height: preDragSnapshot.current.height,
          },
          bounds,
          snapIncrement,
        );
        setWidth(result.width);
        setHeight(result.height);
        setSnapped(result.snapped);
        // Save for the drop
        latestSizeRef.current = {
          width: result.width,
          height: result.height,
          fontScale: fontScale,
        };
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (rafRef.current !== null) return;
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        applyMove(e);
      });
    };

    const handlePointerUp = () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }

      // Save to the global store from our refs so the element stays where dropped
      if (isMoving) {
        updatePosition(id, activeBreakpoint, {
          x: latestPosRef.current.x,
          y: latestPosRef.current.y,
        });
      } else if (activeHandle) {
        updateSize(id, activeBreakpoint, {
          width: latestSizeRef.current.width,
          height: latestSizeRef.current.height,
          fontScale: latestSizeRef.current.fontScale,
        });
      }

      setActiveHandle(null);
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
      setActiveHandle(null);
      setIsMoving(false);
      setSnapped(false);
      setActiveSnapLines([]); // Clear snap lines on cancel
    };

    document.addEventListener("pointermove", handlePointerMove);
    document.addEventListener("pointerup", handlePointerUp);
    document.addEventListener("pointercancel", handlePointerUp);
    document.addEventListener("keydown", handleKeyDown);

    document.body.style.cursor = isMoving
      ? "move"
      : activeHandle
        ? HANDLE_CURSOR[activeHandle]
        : "";
    document.body.style.userSelect = "none";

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

    minWidth,
    resolvedMaxWidth,
    minFontScale,
    maxFontScale,
    snapIncrement,
    cornerMode,
    activeBreakpoint,
    elementBounds,
    id,
    setActiveSnapLines,
  ]);
  // ── MOVE EASING ──
  // The pointer's resolved (post-snap) position is written to moveTargetRef
  // on every pointermove. It's rendered through a very light exponential
  // smoothing pass (time-based, not a flat per-frame multiplier, so it
  // behaves the same regardless of refresh rate) purely to take the edge
  // off raw pointer jitter — it settles fast enough that it never gets in
  // the way of nudging an element into alignment with another.

  const isBusy = activeHandle !== null || isMoving;
  const showHighlight = isSelected || isHovering;
  const boxExtensionX = selectionPaddingX;
  const boxExtensionY = selectionPaddingY;
  const displayWidth = width ?? elementRef.current?.offsetWidth;

  return (
    <div
      ref={elementRef}
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
      onPointerDown={startMove}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      style={{
        ...style,
        display: isHidden ? "none" : isMobilePreview ? "block" : "inline-block",
        zIndex: isSelected ? 999 : zIndex,
        width: width ? `${width}px` : isMobilePreview ? "100%" : "fit-content",
        minHeight: height ? `${height}px` : undefined,
        minWidth,
        verticalAlign: "top",
        transform: `translate(${offsetX}px, ${offsetY}px)`,
        boxShadow: isMoving
          ? "0 10px 20px -10px rgba(15,23,42,0.25)"
          : undefined,
        willChange: isBusy ? "transform" : undefined,
      }}
      className={`relative group outline-none ${isBusy ? "" : "transition-[width,min-height,transform,box-shadow] duration-150 ease-out"} ${isMobilePreview ? "block w-full" : "inline-block"} ${className} ${isBusy ? "select-none" : ""} ${movable && isSelected && !activeHandle ? "cursor-move" : ""}`}
    >
      {/* Dynamic Injection of the Child Component (The Picture) */}
      {children({ fontScale, isBusy, isSelected })}

      {/* Editor UI: Bounding Box */}
      {showHighlight && (
        <span
          className={`absolute z-10 pointer-events-none block ${isMoving ? "" : "transition-[border-color,box-shadow,opacity] duration-150"}`}
          style={{
            top: -boxExtensionY,
            left: -boxExtensionX,
            right: -boxExtensionX,
            bottom: -boxExtensionY,
            border: isSelected
              ? "1.5px solid var(--color-brand-primary)"
              : "1px solid var(--color-brand-primary)",
            opacity: isSelected ? 1 : 0.5,
            boxShadow: isMoving
              ? "0 0 0 3px color-mix(in srgb, var(--color-brand-primary) 18%, transparent)"
              : undefined,
          }}
        />
      )}

      {/* Editor UI: Label */}
      {isSelected && (
        <span className="absolute bottom-full left-[-1.5px] z-40 whitespace-nowrap rounded-t-[4px] bg-[var(--color-brand-primary)] px-2 py-[3px] text-xs font-semibold tracking-wide text-[var(--color-on-brand)] pointer-events-none block">
          {label}
        </span>
      )}

      {/* Editor UI: Resize Handles & Tooltips */}
      {/* Editor UI: Resize Handles & Tooltips */}
      {resizable && (isSelected || isBusy) && (
        <span className="absolute inset-0 pointer-events-none z-50 block">
          {RESIZE_HANDLES.map((handle) => (
            <span
              key={handle}
              role="slider"
              tabIndex={0}
              onPointerDown={startResize(handle)}
              onDoubleClick={() => {
                if (handle === "nw") resetPositionInStore(id, activeBreakpoint);
                else resetSizeInStore(id, activeBreakpoint);
              }}
              className={`absolute z-50 flex items-center justify-center transition-opacity duration-150 block w-6 h-6 sm:w-5 sm:h-5 pointer-events-auto touch-none
                ${handle.includes("n") ? "top-0 -translate-y-1/2" : handle.includes("s") ? "bottom-0 translate-y-1/2" : "top-1/2 -translate-y-1/2"}
                ${handle.includes("w") ? "left-0 -translate-x-1/2" : handle.includes("e") ? "right-0 translate-x-1/2" : "left-1/2 -translate-x-1/2"}
              `}
              style={{ cursor: HANDLE_CURSOR[handle] }}
            >
              <span
                className={`bg-white border-[1.5px] border-[var(--color-brand-primary)] shadow-sm transition-transform duration-100 ease-out block ${isCorner(handle) ? "w-[11px] h-[11px] rounded-full" : handle === "n" || handle === "s" ? "w-[18px] h-[7px] rounded-full" : "w-[7px] h-[18px] rounded-full"} ${activeHandle === handle ? "scale-110" : "scale-100 hover:scale-110"}`}
              />
            </span>
          ))}

          <AnimatePresence>
            {isBusy && (
              <motion.span
                initial={{ opacity: 0, y: 5, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 5, scale: 0.95 }}
                transition={{ duration: 0.15 }}
                className={`absolute -bottom-10 left-1/2 -translate-x-1/2 text-xs font-sans font-medium px-2.5 py-1 rounded-[4px] shadow-md whitespace-nowrap pointer-events-none z-50 flex items-center gap-1.5 tracking-wide border border-[var(--color-border-default)] ${snapped ? "bg-[var(--color-brand-primary)] border-[var(--color-brand-primary)] text-[var(--color-on-brand)]" : "bg-[var(--color-bg-surface)] text-[var(--color-text-primary)]"}`}
              >
                {isMoving ? (
                  <span>
                    {Math.round(offsetX)}, {Math.round(offsetY)}px
                  </span>
                ) : cornerMode === "scale" && isCorner(activeHandle!) ? (
                  <span>{Math.round(fontScale * 100)}%</span>
                ) : (
                  <span>
                    {Math.round(displayWidth ?? 0)}
                    {height ? ` × ${Math.round(height)}` : ""}px
                  </span>
                )}
              </motion.span>
            )}
          </AnimatePresence>
        </span>
      )}

      {/* Canva-style drag handle */}
      {isSelected && movable && !isMoving && (
        <div
          data-drag-handle="true"
          onPointerDown={startMove}
          className="absolute -bottom-8 left-1/2 -translate-x-1/2 z-50 flex items-center justify-center w-7 h-7 bg-[var(--color-bg-surface)] rounded-full shadow-md border border-[var(--color-border-default)] text-[var(--color-text-secondary)] hover:text-[var(--color-brand-primary)] cursor-move pointer-events-auto transition-colors"
        >
          {/* 4-way move arrow SVG */}
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="5 9 2 12 5 15"></polyline>
            <polyline points="9 5 12 2 15 5"></polyline>
            <polyline points="19 9 22 12 19 15"></polyline>
            <polyline points="9 19 12 22 15 19"></polyline>
            <line x1="2" y1="12" x2="22" y2="12"></line>
            <line x1="12" y1="2" x2="12" y2="22"></line>
          </svg>
        </div>
      )}
    </div>
  );
}
