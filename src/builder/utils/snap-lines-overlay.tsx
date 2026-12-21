"use client";

import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
} from "react";
import { useBuilderStore } from "@/src/builder/store/use-builder-store";
import {
  CONTENT_FRAME_WIDTH,
  DESIGN_WIDTH,
} from "@/src/storefront-core/design-constants";
import type {
  SizeGuide,
  SnapGuide,
  SpacingGuide,
} from "@/src/builder/utils/snapping";
import {
  computeVisibleCanvasSlice,
  type DomRectLike,
} from "@/src/builder/utils/canvas-coordinates";

export interface SnapGuidePayload {
  guides: readonly SnapGuide[];
  spacingGuides?: readonly SpacingGuide[];
  sizeGuides?: readonly SizeGuide[];
}

export interface SnapOverlayHandle {
  setGuides: (payload: SnapGuidePayload) => void;
  clear: () => void;
}

export interface SnapLinesOverlayProps {
  className?: string;
}

const ACCENT_COLOR = "#BC5633";
const BADGE_TEXT_COLOR = "#FFFFFF";
const BADGE_FONT = '500 11px Inter, system-ui, -apple-system, sans-serif';

// Imperative bridge so drag/resize hot paths draw guides via ref + rAF
// with zero Zustand writes and zero React re-renders on pointermove.
let activeOverlayHandle: SnapOverlayHandle | null = null;

export const snapOverlayController = {
  register(handle: SnapOverlayHandle | null): void {
    activeOverlayHandle = handle;
  },
  setGuides(payload: SnapGuidePayload): void {
    activeOverlayHandle?.setGuides(payload);
  },
  clear(): void {
    activeOverlayHandle?.clear();
  },
};

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawSolidBadge(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  centerY: number,
  maxWidth: number,
  maxHeight: number,
): void {
  ctx.save();
  ctx.font = BADGE_FONT;
  const metrics = ctx.measureText(text);
  const padX = 5;
  const badgeW = Math.ceil(metrics.width) + padX * 2;
  const badgeH = 18;
  const clampedX = Math.max(2, Math.min(maxWidth - badgeW - 2, Math.round(centerX - badgeW / 2)));
  const clampedY = Math.max(2, Math.min(maxHeight - badgeH - 2, Math.round(centerY - badgeH / 2)));

  drawRoundedRectPath(ctx, clampedX, clampedY, badgeW, badgeH, 4);
  ctx.fillStyle = ACCENT_COLOR;
  ctx.fill();

  ctx.fillStyle = BADGE_TEXT_COLOR;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, clampedX + badgeW / 2, clampedY + badgeH / 2 + 0.5);
  ctx.restore();
}

const SnapLinesOverlay = forwardRef<SnapOverlayHandle, SnapLinesOverlayProps>(
  function SnapLinesOverlay({ className = "" }, ref) {
    const showGrid = useBuilderStore((state) => state.showGrid);
    const snapEnabled = useBuilderStore((state) => state.snapEnabled);
    const activeBreakpoint = useBuilderStore((state) => state.activeBreakpoint);
    const canvasVisualScale = useBuilderStore((state) => state.canvasVisualScale);

    const containerRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const payloadRef = useRef<SnapGuidePayload | null>(null);
    const rafIdRef = useRef<number | null>(null);
    const scaleRef = useRef<number>(canvasVisualScale || 1);
    const snapEnabledRef = useRef<boolean>(snapEnabled);

    useEffect(() => {
      scaleRef.current = canvasVisualScale || 1;
    }, [canvasVisualScale]);

    const clearCanvas = useCallback(() => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      payloadRef.current = null;
      const canvas = canvasRef.current;
      if (!canvas) return;
      if (canvas.width !== 0 || canvas.height !== 0) {
        canvas.width = 0;
        canvas.height = 0;
      }
      canvas.style.display = "none";
    }, []);

    const drawGuides = useCallback(() => {
      rafIdRef.current = null;
      const canvas = canvasRef.current;
      const host = containerRef.current;
      if (!canvas || !host) return;

      const payload = payloadRef.current;
      if (
        !snapEnabledRef.current ||
        !payload ||
        (payload.guides.length === 0 &&
          (!payload.spacingGuides || payload.spacingGuides.length === 0) &&
          (!payload.sizeGuides || payload.sizeGuides.length === 0))
      ) {
        if (canvas.width !== 0 || canvas.height !== 0) {
          canvas.width = 0;
          canvas.height = 0;
        }
        canvas.style.display = "none";
        return;
      }

      const logicalW = host.offsetWidth;
      const logicalH = host.offsetHeight;
      if (logicalW <= 0 || logicalH <= 0) return;

      const scale = Math.max(0.05, Math.min(4, scaleRef.current || 1));
      const rawDpr =
        typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
      const hostRect = host.getBoundingClientRect();
      const workspaceEl = host.closest<HTMLElement>(
        '[data-builder-workspace="true"]',
      );
      const viewportRect: DomRectLike = workspaceEl
        ? workspaceEl.getBoundingClientRect()
        : {
            left: 0,
            top: 0,
            width: typeof window !== "undefined" ? window.innerWidth : logicalW,
            height:
              typeof window !== "undefined" ? window.innerHeight : logicalH,
          };

      const slice = computeVisibleCanvasSlice({
        logicalWidth: logicalW,
        logicalHeight: logicalH,
        hostRect,
        viewportRect,
        scale,
        rawDpr,
      });

      if (!slice) {
        if (canvas.width !== 0 || canvas.height !== 0) {
          canvas.width = 0;
          canvas.height = 0;
        }
        canvas.style.display = "none";
        return;
      }

      canvas.style.display = "block";
      canvas.style.left = `${slice.left}px`;
      canvas.style.top = `${slice.top}px`;
      canvas.style.width = `${slice.width}px`;
      canvas.style.height = `${slice.height}px`;

      if (
        canvas.width !== slice.backingWidth ||
        canvas.height !== slice.backingHeight
      ) {
        canvas.width = slice.backingWidth;
        canvas.height = slice.backingHeight;
      }

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const cssW = slice.width * scale;
      const cssH = slice.height * scale;
      const dpr = slice.dpr;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);

      const snapX = (logicalCoord: number) =>
        (Math.round((logicalCoord - slice.left) * scale * dpr) + 0.5) / dpr;
      const snapY = (logicalCoord: number) =>
        (Math.round((logicalCoord - slice.top) * scale * dpr) + 0.5) / dpr;
      const spanX = (logicalCoord: number) =>
        Math.round((logicalCoord - slice.left) * scale * dpr) / dpr;
      const spanY = (logicalCoord: number) =>
        Math.round((logicalCoord - slice.top) * scale * dpr) / dpr;

      // 1. Crisp 1px alignment guides
      ctx.strokeStyle = ACCENT_COLOR;
      ctx.lineWidth = 1;
      for (let i = 0; i < payload.guides.length; i += 1) {
        const g = payload.guides[i];
        ctx.setLineDash(g.source === "grid" ? [4, 3] : []);
        ctx.beginPath();
        if (g.axis === "x") {
          const x = snapX(g.position);
          const y1 = Math.max(0, spanY(g.start));
          const y2 = Math.min(cssH, spanY(g.end));
          ctx.moveTo(x, y1);
          ctx.lineTo(x, y2);
          if (g.source === "element") {
            ctx.moveTo(x - 3, snapY(g.start));
            ctx.lineTo(x + 3, snapY(g.start));
            ctx.moveTo(x - 3, snapY(g.end));
            ctx.lineTo(x + 3, snapY(g.end));
          }
        } else {
          const y = snapY(g.position);
          const x1 = Math.max(0, spanX(g.start));
          const x2 = Math.min(cssW, spanX(g.end));
          ctx.moveTo(x1, y);
          ctx.lineTo(x2, y);
          if (g.source === "element") {
            ctx.moveTo(snapX(g.start), y - 3);
            ctx.lineTo(snapX(g.start), y + 3);
            ctx.moveTo(snapX(g.end), y - 3);
            ctx.lineTo(snapX(g.end), y + 3);
          }
        }
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // 2. Equal-spacing measurement lines + solid tabular-nums badges
      const spacingGuides = payload.spacingGuides ?? [];
      for (let i = 0; i < spacingGuides.length; i += 1) {
        const sg = spacingGuides[i];
        ctx.strokeStyle = ACCENT_COLOR;
        ctx.lineWidth = 1;
        ctx.beginPath();
        if (sg.axis === "x") {
          const y = snapY(sg.crossPosition);
          const x1 = snapX(sg.startX);
          const x2 = snapX(sg.endX);
          ctx.moveTo(x1, y);
          ctx.lineTo(x2, y);
          ctx.moveTo(x1, y - 4);
          ctx.lineTo(x1, y + 4);
          ctx.moveTo(x2, y - 4);
          ctx.lineTo(x2, y + 4);
          ctx.stroke();
          drawSolidBadge(ctx, `${sg.distance}px`, (x1 + x2) / 2, y, cssW, cssH);
        } else {
          const x = snapX(sg.crossPosition);
          const y1 = snapY(sg.startY);
          const y2 = snapY(sg.endY);
          ctx.moveTo(x, y1);
          ctx.lineTo(x, y2);
          ctx.moveTo(x - 4, y1);
          ctx.lineTo(x + 4, y1);
          ctx.moveTo(x - 4, y2);
          ctx.lineTo(x + 4, y2);
          ctx.stroke();
          drawSolidBadge(ctx, `${sg.distance}px`, x, (y1 + y2) / 2, cssW, cssH);
        }
      }

      // 3. Resize width/height match indicators + solid badges
      const sizeGuides = payload.sizeGuides ?? [];
      for (let i = 0; i < sizeGuides.length; i += 1) {
        const sg = sizeGuides[i];
        ctx.strokeStyle = ACCENT_COLOR;
        ctx.lineWidth = 1;
        const rects = [sg.movingRect, sg.matchedRect];
        for (let rIdx = 0; rIdx < rects.length; rIdx += 1) {
          const r = rects[rIdx];
          ctx.beginPath();
          if (sg.axis === "x") {
            const y = snapY(r.y + r.height + 8 / scale);
            const x1 = snapX(r.x);
            const x2 = snapX(r.x + r.width);
            ctx.moveTo(x1, y);
            ctx.lineTo(x2, y);
            ctx.moveTo(x1, y - 3);
            ctx.lineTo(x1, y + 3);
            ctx.moveTo(x2, y - 3);
            ctx.lineTo(x2, y + 3);
            ctx.stroke();
            if (rIdx === 0 || Math.abs(x2 - x1) >= 36) {
              drawSolidBadge(
                ctx,
                `W ${sg.roundedSize}px`,
                (x1 + x2) / 2,
                y,
                cssW,
                cssH,
              );
            }
          } else {
            const x = snapX(r.x + r.width + 8 / scale);
            const y1 = snapY(r.y);
            const y2 = snapY(r.y + r.height);
            ctx.moveTo(x, y1);
            ctx.lineTo(x, y2);
            ctx.moveTo(x - 3, y1);
            ctx.lineTo(x + 3, y1);
            ctx.moveTo(x - 3, y2);
            ctx.lineTo(x + 3, y2);
            ctx.stroke();
            if (rIdx === 0 || Math.abs(y2 - y1) >= 24) {
              drawSolidBadge(
                ctx,
                `H ${sg.roundedSize}px`,
                x,
                (y1 + y2) / 2,
                cssW,
                cssH,
              );
            }
          }
        }
      }
    }, []);

    const scheduleDraw = useCallback(
      (payload: SnapGuidePayload) => {
        payloadRef.current = payload;
        if (rafIdRef.current !== null) return;
        rafIdRef.current = requestAnimationFrame(drawGuides);
      },
      [drawGuides],
    );

    const handle = useMemo<SnapOverlayHandle>(
      () => ({
        setGuides: scheduleDraw,
        clear: clearCanvas,
      }),
      [scheduleDraw, clearCanvas],
    );

    useImperativeHandle(ref, () => handle, [handle]);

    useEffect(() => {
      snapEnabledRef.current = snapEnabled;
      if (!snapEnabled) {
        clearCanvas();
      }
    }, [snapEnabled, clearCanvas]);

    useEffect(() => {
      snapOverlayController.register(handle);
      return () => {
        clearCanvas();
        snapOverlayController.register(null);
      };
    }, [handle, clearCanvas]);

    const isDesktop = activeBreakpoint === "desktop";
    const colCount = isDesktop ? 12 : 4;
    const frameWidth = isDesktop ? CONTENT_FRAME_WIDTH : 375;
    const sideOffset = isDesktop ? (DESIGN_WIDTH - CONTENT_FRAME_WIDTH) / 2 : 0;

    return (
      <div
        ref={containerRef}
        className={`absolute inset-0 pointer-events-none z-[100] overflow-hidden ${className}`}
      >
        {/* Optional Precision Column Grid Overlay */}
        {showGrid && (
          <div
            aria-hidden="true"
            className="absolute inset-y-0 grid gap-4 px-4"
            style={{
              left: `${sideOffset}px`,
              width: `${frameWidth}px`,
              gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))`,
            }}
          >
            {Array.from({ length: colCount }).map((_, idx) => (
              <div
                key={idx}
                className="h-full border-x border-dashed border-[#E8C2B3]"
              />
            ))}
          </div>
        )}

        {/* Imperative DPR-Aligned Crisp Guide & Spacing Overlay (viewport-sliced, 0x0 when idle) */}
        <canvas
          ref={canvasRef}
          width={0}
          height={0}
          aria-hidden="true"
          style={{ display: "none" }}
          className="absolute block pointer-events-none tabular-nums"
        />
      </div>
    );
  },
);

export default SnapLinesOverlay;
