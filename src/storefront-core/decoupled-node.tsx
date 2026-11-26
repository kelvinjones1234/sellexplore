"use client";

import React from "react";

interface DecoupledNodeProps {
  hidden?: boolean;
  display?: "block" | "inline-block";
  wrapperClassName?: string;
  placeholder: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Reserves the node's un-resized natural flow slot with an invisible
 * placeholder while letting the interactive/styled node position absolutely
 * at (0, 0) inside it so resizing or translating never reflows siblings.
 */
export function DecoupledNode({
  hidden = false,
  display = "block",
  wrapperClassName = "",
  placeholder,
  children,
}: DecoupledNodeProps) {
  const baseClass = display === "block" ? "block w-full" : "inline-block w-fit";
  return (
    <div
      className={`relative shrink-0 ${baseClass} ${wrapperClassName}`.trim()}
      style={hidden ? { display: "none" } : undefined}
    >
      <div aria-hidden="true" className="invisible pointer-events-none select-none">
        {placeholder}
      </div>
      {children}
    </div>
  );
}
