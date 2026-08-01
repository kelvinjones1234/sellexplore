"use client";

import React, { useState, useRef, useEffect } from "react";

interface ColorPickerPopoverProps {
  currentColor: string;
  onChange: (color: string) => void;
}

const PRESET_COLORS = [
  "#000000",
  "#FFFFFF",
  "#9CA3AF",
  "#EF4444",
  "#F97316",
  "#F59E0B",
  "#84CC16",
  "#22C55E",
  "#10B981",
  "#06B6D4",
  "#3B82F6",
  "#6366F1",
  "#8B5CF6",
  "#A855F7",
  "#D946EF",
  "#F43F5E",
  "#475569",
  "#1E293B",
];

export default function ColorPickerPopover({
  currentColor,
  onChange,
}: ColorPickerPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  // Close the popover when clicking outside of it
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  return (
    <div className="relative flex items-center shrink-0 mx-1" ref={popoverRef}>
      {/* The Trigger Button */}
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          console.log("Color button clicked! Changing state to:", !isOpen); // <-- ADD THIS
          setIsOpen(!isOpen);
        }}
        className="w-5 h-5 rounded-full border border-[var(--color-border-default)] shadow-sm focus:outline-none hover:scale-110 transition-transform"
        style={{ backgroundColor: currentColor }}
        title="Change text color"
      />

      {/* The Popover Menu */}
      {isOpen && (
        <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[9999] bg-[var(--color-bg-primary)] border border-[var(--color-border-default)] rounded-xl shadow-2xl p-3 w-52">
          {" "}
          <div className="text-[11px] font-medium mb-2 text-[var(--color-text-secondary)]">
            Text Color
          </div>
          {/* Preset Colors Grid */}
          <div className="grid grid-cols-6 gap-1.5">
            {PRESET_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => {
                  onChange(color);
                  // Optional: keep it open so they can rapidly test colors,
                  // or uncomment the next line to close on click
                  // setIsOpen(false);
                }}
                className={`w-6 h-6 rounded-md border ${
                  currentColor.toUpperCase() === color
                    ? "border-blue-500 scale-110 shadow-sm z-10"
                    : "border-[var(--color-border-default)] hover:scale-110"
                } transition-transform`}
                style={{ backgroundColor: color }}
                title={color}
              />
            ))}
          </div>
          {/* Custom Native Color Picker */}
          <div className="mt-3 flex items-center gap-2 border-t border-[var(--color-border-default)] pt-3">
            <input
              type="color"
              value={currentColor}
              onChange={(e) => onChange(e.target.value)}
              className="w-6 h-6 p-0 border-0 rounded cursor-pointer shrink-0 bg-transparent"
            />
            <span className="text-[11px] text-[var(--color-text-secondary)] font-mono uppercase tracking-wider">
              {currentColor}
            </span>
          </div>
          {/* Little triangle pointing down at the button */}
          <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-[var(--color-bg-primary)] rotate-45 border-r border-b border-[var(--color-border-default)]" />
        </div>
      )}
    </div>
  );
}
