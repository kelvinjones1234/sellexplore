"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useBuilderStore } from "@/src/builder/store/use-builder-store";
import { cssColorToHex } from "@/src/builder/store/node-runtime-registry";

interface ColorPickerPopoverProps {
  currentColor: string;
  onChange: (color: string) => void;
  label?: string;
}

const PRESET_COLORS = [
  "#0F0E0D",
  "#332F2D",
  "#6E6A68",
  "#FFFFFF",
  "#BC5633",
  "#F97316",
  "#EF4444",
  "#F59E0B",
  "#16794F",
  "#10B981",
  "#3B82F6",
  "#6366F1",
  "#8B5CF6",
  "#EC4899",
  "#F1F5F9",
  "#1E293B",
];

export default function ColorPickerPopover({
  currentColor,
  onChange,
  label = "Color",
}: ColorPickerPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });
  const [hexDraft, setHexDraft] = useState(
    cssColorToHex(currentColor, "#000000"),
  );
  const [prevColor, setPrevColor] = useState(currentColor);
  if (prevColor !== currentColor) {
    setPrevColor(currentColor);
    setHexDraft(cssColorToHex(currentColor, "#000000"));
  }
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const globalBrand = useBuilderStore((state) => state.globalBrand);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setIsOpen(false);
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen]);

  const handleToggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isOpen && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const popW = Math.min(264, window.innerWidth - 24);
      const popH = 290;
      const left = Math.max(
        12,
        Math.min(window.innerWidth - popW - 12, rect.right - popW),
      );
      const top =
        rect.bottom + popH + 12 < window.innerHeight
          ? rect.bottom + 8
          : Math.max(12, rect.top - popH - 8);
      setCoords({ top, left });
    }
    setIsOpen((prev) => !prev);
  };

  const brandSwatches = [
    globalBrand.primaryColor,
    globalBrand.secondaryColor,
    globalBrand.backgroundColor,
    globalBrand.textColor,
  ].filter(Boolean);

  const normalizedCurrent = cssColorToHex(currentColor, "#000000");

  const handleHexChange = (val: string) => {
    setHexDraft(val);
    const cleaned = val.trim().startsWith("#") ? val.trim() : `#${val.trim()}`;
    if (/^#[0-9a-fA-F]{6}$/.test(cleaned)) {
      onChange(cleaned.toUpperCase());
    }
  };

  return (
    <div className="relative flex items-center shrink-0">
      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggle}
        aria-label={`Choose ${label}`}
        title={label}
        className="w-7 h-7 lg:w-6 lg:h-6 rounded-full border border-[var(--dash-border-strong)] shadow-xs hover:scale-105 active:scale-[0.96] transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
        style={{
          backgroundColor:
            currentColor === "transparent" ? "#ffffff" : currentColor,
          backgroundImage:
            currentColor === "transparent"
              ? "linear-gradient(45deg, #e5e7eb 25%, transparent 25%), linear-gradient(-45deg, #e5e7eb 25%, transparent 25%)"
              : undefined,
          backgroundSize: "6px 6px",
        }}
      />

      {isOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popoverRef}
            data-builder-ui="true"
            data-color-picker-portal="true"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            style={{ top: `${coords.top}px`, left: `${coords.left}px` }}
            className="fixed z-[9999] w-[min(256px,calc(100vw-24px))] rounded-[12px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] shadow-xl p-2.5 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.04em] text-[var(--dash-ink-tertiary)] truncate">
                {label}
              </span>
              <span className="text-[10.5px] font-mono tabular-nums text-[var(--dash-ink-secondary)] shrink-0">
                {normalizedCurrent}
              </span>
            </div>

            {/* Brand Palette */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-medium text-[var(--dash-ink-tertiary)]">
                Brand palette
              </span>
              <div className="flex items-center gap-2 sm:gap-1.5">
                {brandSwatches.map((color, i) => {
                  const hex = cssColorToHex(color);
                  return (
                    <button
                      key={`${hex}-${i}`}
                      type="button"
                      onClick={() => onChange(hex)}
                      title={hex}
                      className={`w-7 h-7 sm:w-6 sm:h-6 rounded-full border transition-transform hover:scale-110 ${
                        normalizedCurrent === hex
                          ? "ring-2 ring-[var(--dash-brand)] border-white"
                          : "border-[var(--dash-border-strong)]"
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  );
                })}
              </div>
            </div>

            {/* Presets */}
            <div className="grid grid-cols-6 sm:grid-cols-8 gap-1.5">
              {PRESET_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => onChange(color)}
                  title={color}
                  className={`w-7 h-7 sm:w-5 sm:h-5 rounded-[6px] border transition-transform hover:scale-110 ${
                    normalizedCurrent === color
                      ? "ring-2 ring-[var(--dash-brand)] border-white z-10"
                      : "border-[var(--dash-border-strong)]"
                  }`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>

            {/* Custom Wheel + Hex Input */}
            <div className="pt-2 border-t border-[var(--dash-border)] flex items-center gap-2">
              <input
                type="color"
                aria-label="Custom color wheel"
                value={normalizedCurrent}
                onChange={(e) => onChange(e.target.value.toUpperCase())}
                className="w-8 h-8 sm:w-7 sm:h-7 p-0.5 border border-[var(--dash-border-strong)] rounded-[6px] cursor-pointer shrink-0 bg-[var(--dash-surface)]"
              />
              <input
                type="text"
                aria-label="Hex color code"
                value={hexDraft}
                onChange={(e) => handleHexChange(e.target.value)}
                maxLength={7}
                className="flex-1 min-w-0 h-8 sm:h-7 px-2 rounded-[7px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border-strong)] focus:border-[var(--dash-brand)] focus:bg-[var(--dash-surface)] focus:outline-none text-[16px] sm:text-[11px] font-mono uppercase tabular-nums text-[var(--dash-ink)]"
              />
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
