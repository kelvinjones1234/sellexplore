"use client";

import React from "react";

export interface DecoupledNodeBaseSlot {
  width: number;
  height: number;
}

interface DecoupledNodeProps {
  hidden?: boolean;
  display?: "block" | "inline-block";
  wrapperClassName?: string;
  baseSlot?: DecoupledNodeBaseSlot;
  alignSelf?: React.CSSProperties["alignSelf"];
  placeholder: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Reserves the node's un-resized natural flow slot while letting the
 * interactive/styled node position absolutely at (0, 0) inside it so resizing
 * or translating never reflows siblings.
 *
 * - Untouched elements (no `baseSlot`): render the invisible `placeholder` in
 *   normal responsive CSS flow.
 * - Edited elements (`baseSlot` set for the active breakpoint): lock the outer
 *   wrapper strictly to `baseSlot.width × baseSlot.height` (`position: relative`,
 *   `flexShrink: 0`) so growing/shrinking font size or box dimensions never
 *   pushes neighboring elements in flex/block flow.
 */
export function DecoupledNode({
  hidden = false,
  display = "block",
  wrapperClassName = "",
  baseSlot,
  alignSelf,
  placeholder,
  children,
}: DecoupledNodeProps) {
  const hasFixedSlot =
    baseSlot != null &&
    Number.isFinite(baseSlot.width) &&
    baseSlot.width > 0 &&
    Number.isFinite(baseSlot.height) &&
    baseSlot.height > 0;

  const baseClass = hasFixedSlot
    ? display === "block"
      ? "block max-w-full"
      : "inline-block max-w-full"
    : display === "block"
      ? "block w-full"
      : "inline-block w-fit";

  const wrapperStyle: React.CSSProperties | undefined = hidden
    ? { display: "none" }
    : hasFixedSlot
      ? {
          width: `${baseSlot.width}px`,
          height: `${baseSlot.height}px`,
          maxWidth: "100%",
          flexShrink: 0,
          ...(alignSelf ? { alignSelf } : {}),
        }
      : undefined;

  return (
    <div
      className={`relative shrink-0 ${baseClass} ${wrapperClassName}`.trim()}
      style={wrapperStyle}
    >
      {!hasFixedSlot && (
        <div
          aria-hidden="true"
          className="invisible pointer-events-none select-none"
        >
          {placeholder}
        </div>
      )}
      {children}
    </div>
  );
}
