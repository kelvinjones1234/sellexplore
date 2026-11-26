"use client";

import React from "react";
import { useBuilderStore } from "@/src/builder/store/useBuilderStore";
import {
  CONTENT_FRAME_WIDTH,
  DESIGN_WIDTH,
} from "@/src/templates/default-template/shared/designConstants";

export default function SnapLinesOverlay() {
  const activeSnapLines = useBuilderStore((state) => state.activeSnapLines);
  const showGrid = useBuilderStore((state) => state.showGrid);
  const activeBreakpoint = useBuilderStore((state) => state.activeBreakpoint);
  const canvasVisualScale = useBuilderStore((state) => state.canvasVisualScale);

  const invScale = 1 / Math.max(0.25, Math.min(2, canvasVisualScale || 1));

  if (!showGrid && activeSnapLines.length === 0) return null;

  const isDesktop = activeBreakpoint === "desktop";
  const colCount = isDesktop ? 12 : 4;
  const frameWidth = isDesktop ? CONTENT_FRAME_WIDTH : 375;
  const sideOffset = isDesktop ? (DESIGN_WIDTH - CONTENT_FRAME_WIDTH) / 2 : 0;

  return (
    <div className="absolute inset-0 pointer-events-none z-[100] overflow-hidden">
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
              className="h-full bg-[#BC5633]/[0.04] border-x border-[#BC5633]/[0.10]"
            />
          ))}
        </div>
      )}

      {/* Smart Snap Lines & Equidistant Gap Measurements */}
      {activeSnapLines.map((line, i) => {
        if (line.isMeasurement) {
          const isX = line.axis === "x";
          return (
            <div key={i}>
              <div
                className="absolute bg-[#BC5633] flex items-center justify-center"
                style={{
                  left: `${isX ? line.startX : line.startX! - 0.5 * invScale}px`,
                  top: `${isX ? line.startY! - 0.5 * invScale : line.startY}px`,
                  width: isX
                    ? `${Math.max(1, line.endX! - line.startX!)}px`
                    : `${invScale}px`,
                  height: isX
                    ? `${invScale}px`
                    : `${Math.max(1, line.endY! - line.startY!)}px`,
                }}
              >
                <div
                  className="absolute bg-[#BC5633] text-white text-[11px] font-medium tabular-nums px-1.5 py-0.5 rounded-[4px] whitespace-nowrap shadow-sm"
                  style={{ transform: `scale(${invScale})` }}
                >
                  {line.gap}px
                </div>
              </div>
            </div>
          );
        }

        return (
          <div
            key={i}
            className="absolute bg-[#BC5633]"
            style={
              line.axis === "x"
                ? {
                    left: `${line.position}px`,
                    top: 0,
                    bottom: 0,
                    width: `${invScale}px`,
                  }
                : {
                    top: `${line.position}px`,
                    left: 0,
                    right: 0,
                    height: `${invScale}px`,
                  }
            }
          />
        );
      })}
    </div>
  );
}
