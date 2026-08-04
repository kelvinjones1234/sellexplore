"use client";

import React from "react";
import { useBuilderStore } from "@/src/builder/store/useBuilderStore";

export default function SnapLinesOverlay() {
  const activeSnapLines = useBuilderStore((state) => state.activeSnapLines);

  if (activeSnapLines.length === 0) return null;

  return (
    <div className="absolute inset-0 pointer-events-none z-[100]">
      {activeSnapLines.map((line, i) => {
        // 1. RENDER DISTANCE MEASUREMENTS (Equidistant Badges)
        if (line.isMeasurement) {
          const isX = line.axis === "x";
          return (
            <div key={i}>
              {/* Measurement Line */}
              <div
                className="absolute bg-[var(--color-brand-primary)] shadow-[0_0_2px_var(--color-brand-primary)] flex items-center justify-center"
                style={{
                  left: `${isX ? line.startX : line.startX! - 0.5}px`,
                  top: `${isX ? line.startY! - 0.5 : line.startY}px`,
                  width: isX ? `${line.endX! - line.startX!}px` : "1px",
                  height: isX ? "1px" : `${line.endY! - line.startY!}px`,
                }}
              >
                {/* Distance Badge */}
                <div className="absolute bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] text-xs font-bold px-1.5 py-0.5 rounded-[4px] whitespace-nowrap shadow-sm">
                  {line.gap}
                </div>
              </div>
            </div>
          );
        }

        // 2. RENDER STANDARD ALIGNMENT LINES
        return (
          <div
            key={i}
            className="absolute bg-[var(--color-brand-primary)] shadow-[0_0_2px_var(--color-brand-primary)]"
            style={
              line.axis === "x"
                ? {
                    left: `${line.position}px`,
                    top: 0,
                    bottom: 0,
                    width: "1px",
                  }
                : {
                    top: `${line.position}px`,
                    left: 0,
                    right: 0,
                    height: "1px",
                  }
            }
          />
        );
      })}
    </div>
  );
}
