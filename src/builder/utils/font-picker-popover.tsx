"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  CheckIcon,
  ChevronDownIcon,
  SearchIcon,
  XIcon,
} from "@/src/components/icons";
import {
  STOREFRONT_FONTS,
  STOREFRONT_FONT_CATEGORIES,
  resolveFontEntry,
  resolveFontCssFamily,
  type StorefrontFontCategory,
  type StorefrontFontEntry,
} from "@/src/templates/font-registry";

export interface FontPickerPopoverProps {
  value: string;
  onChange: (cssFamily: string) => void;
  label?: string;
  allowInherit?: boolean;
  inheritLabel?: string;
  variant?: "field" | "compact";
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

const POPOVER_WIDTH = 288;
const POPOVER_MAX_HEIGHT = 368;
const SHORT_CATEGORY_LABELS: Record<StorefrontFontCategory, string> = {
  sans: "Sans",
  serif: "Serif",
  display: "Display",
  mono: "Mono",
};

function computeCoords(trigger: HTMLElement): { top: number; left: number } {
  const rect = trigger.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = Math.min(POPOVER_WIDTH, vw - 24);
  const left = Math.max(12, Math.min(rect.left, vw - width - 12));
  const spaceBelow = vh - rect.bottom;
  const top =
    spaceBelow >= POPOVER_MAX_HEIGHT || spaceBelow >= rect.top
      ? Math.min(rect.bottom + 6, Math.max(12, vh - POPOVER_MAX_HEIGHT - 12))
      : Math.max(12, rect.top - POPOVER_MAX_HEIGHT - 6);
  return { top, left };
}

function getLegacyFontDisplayLabel(rawValue: string): string {
  const trimmed = rawValue.trim();
  if (!trimmed) return "Inherit";
  const lower = trimmed.toLowerCase();
  if (lower.startsWith("system-ui") || lower.startsWith("-apple-system")) {
    return "System UI";
  }
  if (lower.startsWith("ui-monospace") || lower === "monospace") {
    return "Monospace";
  }
  const first = trimmed.split(",")[0]?.replace(/['"]/g, "").trim();
  return first || trimmed;
}

export default function FontPickerPopover({
  value,
  onChange,
  label = "Font family",
  allowInherit = false,
  inheritLabel = "Inherit Brand Font",
  variant = "field",
  open: controlledOpen,
  onOpenChange,
}: FontPickerPopoverProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<
    "all" | StorefrontFontCategory
  >("all");
  const [coords, setCoords] = useState({ top: 0, left: 12 });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : uncontrolledOpen;

  const setOpen = useCallback(
    (next: boolean) => {
      if (!isControlled) setUncontrolledOpen(next);
      onOpenChange?.(next);
    },
    [isControlled, onOpenChange],
  );

  const handleToggle = () => {
    if (!isOpen && triggerRef.current) {
      setCoords(computeCoords(triggerRef.current));
      setQuery("");
      setActiveCategory("all");
    }
    setOpen(!isOpen);
  };

  useEffect(() => {
    if (!isOpen) return;
    if (triggerRef.current) {
      setCoords(computeCoords(triggerRef.current));
    }
    const raf = requestAnimationFrame(() => {
      if (window.innerWidth >= 1024) {
        searchInputRef.current?.focus();
      }
    });

    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, setOpen]);

  const resolvedEntry = useMemo(() => resolveFontEntry(value), [value]);
  const isInheritSelected = allowInherit && !value.trim();
  const isCustomLegacyValue =
    Boolean(value.trim()) && !resolvedEntry;

  const triggerLabel = isInheritSelected
    ? variant === "compact"
      ? "Brand Font"
      : inheritLabel
    : resolvedEntry
      ? resolvedEntry.label
      : getLegacyFontDisplayLabel(value);

  const triggerFontFamily = isInheritSelected
    ? undefined
    : resolvedEntry
      ? resolvedEntry.cssFamily
      : resolveFontCssFamily(value);

  const normalizedQuery = query.trim().toLowerCase();

  const groupedFonts = useMemo(() => {
    const groups: {
      category: StorefrontFontCategory;
      title: string;
      fonts: StorefrontFontEntry[];
    }[] = [];

    for (const cat of STOREFRONT_FONT_CATEGORIES) {
      if (activeCategory !== "all" && activeCategory !== cat.id) continue;
      const matching = STOREFRONT_FONTS.filter((font) => {
        if (font.category !== cat.id) return false;
        if (!normalizedQuery) return true;
        return (
          font.label.toLowerCase().includes(normalizedQuery) ||
          font.id.includes(normalizedQuery) ||
          font.category.includes(normalizedQuery)
        );
      });
      if (matching.length > 0) {
        groups.push({ category: cat.id, title: cat.label, fonts: matching });
      }
    }
    return groups;
  }, [activeCategory, normalizedQuery]);

  const handleSelect = (nextCssFamily: string) => {
    onChange(nextCssFamily);
    setOpen(false);
  };

  return (
    <>
      {variant === "compact" ? (
        <button
          ref={triggerRef}
          type="button"
          title={`${label}: ${triggerLabel}`}
          aria-label={`${label}: ${triggerLabel}`}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          onMouseDown={(e) => e.preventDefault()}
          onClick={handleToggle}
          className={`h-8 sm:h-7 px-2 rounded-[7px] inline-flex items-center gap-1 text-[11px] font-medium border shrink-0 max-w-[124px] active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 cursor-pointer ${
            isOpen
              ? "bg-[var(--dash-brand)] text-white border-[var(--dash-brand)]"
              : "border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] text-[var(--dash-ink)] hover:border-[var(--dash-brand)]"
          }`}
        >
          <span
            className="truncate"
            style={
              triggerFontFamily ? { fontFamily: triggerFontFamily } : undefined
            }
          >
            {triggerLabel}
          </span>
          <ChevronDownIcon className="w-3 h-3 shrink-0 opacity-75" />
        </button>
      ) : (
        <button
          ref={triggerRef}
          type="button"
          aria-label={label}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          onClick={handleToggle}
          className={`w-full h-9 lg:h-8 px-2.5 rounded-[8px] border bg-[var(--dash-surface)] text-left flex items-center justify-between gap-2 active:scale-[0.99] transition-[border-color,background-color,transform] duration-150 cursor-pointer focus:outline-none ${
            isOpen
              ? "border-[var(--dash-brand)]"
              : "border-[var(--dash-border-strong)] hover:border-[var(--dash-ink-tertiary)] focus:border-[var(--dash-brand)]"
          }`}
        >
          <span
            className="text-[13px] lg:text-[12.5px] text-[var(--dash-ink)] truncate"
            style={
              triggerFontFamily ? { fontFamily: triggerFontFamily } : undefined
            }
          >
            {triggerLabel}
          </span>
          <ChevronDownIcon
            className={`w-3.5 h-3.5 text-[var(--dash-ink-tertiary)] shrink-0 transition-transform duration-150 ${
              isOpen ? "rotate-180" : ""
            }`}
          />
        </button>
      )}

      {isOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label={label}
            data-builder-ui="true"
            data-font-picker-portal="true"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            style={{
              top: `${coords.top}px`,
              left: `${coords.left}px`,
            }}
            className="fixed w-[min(288px,calc(100vw-24px))] rounded-[12px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] shadow-xl z-[9999] flex flex-col overflow-hidden"
          >
            {/* Header + Search */}
            <div className="p-2.5 pb-2 border-b border-[var(--dash-border)] bg-[var(--dash-surface)] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[var(--dash-ink)] truncate">
                  {label}
                </span>
                <button
                  type="button"
                  aria-label={`Close ${label}`}
                  onClick={() => setOpen(false)}
                  className="w-6 h-6 rounded-[6px] flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 cursor-pointer"
                >
                  <XIcon className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="relative flex items-center">
                <SearchIcon className="w-3.5 h-3.5 text-[var(--dash-ink-tertiary)] absolute left-2.5 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search fonts…"
                  aria-label="Search fonts"
                  className="w-full h-9 lg:h-8 pl-8 pr-7 rounded-[8px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] text-[16px] lg:text-[12px] text-[var(--dash-ink)] placeholder:text-[var(--dash-ink-muted)] outline-none focus:bg-[var(--dash-surface)] focus:border-[var(--dash-brand)]"
                />
                {query && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setQuery("")}
                    className="absolute right-2 w-5 h-5 rounded flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] cursor-pointer"
                  >
                    <XIcon className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* Category Filter Chips */}
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                <button
                  type="button"
                  onClick={() => setActiveCategory("all")}
                  className={`h-6 px-2 rounded-[6px] text-[10.5px] font-medium shrink-0 transition-[background-color,color] duration-150 cursor-pointer ${
                    activeCategory === "all"
                      ? "bg-[var(--dash-brand)] text-white"
                      : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)]"
                  }`}
                >
                  All
                </button>
                {STOREFRONT_FONT_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategory(cat.id)}
                    className={`h-6 px-2 rounded-[6px] text-[10.5px] font-medium shrink-0 transition-[background-color,color] duration-150 cursor-pointer ${
                      activeCategory === cat.id
                        ? "bg-[var(--dash-brand)] text-white"
                        : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)]"
                    }`}
                  >
                    {SHORT_CATEGORY_LABELS[cat.id]}
                  </button>
                ))}
              </div>
            </div>

            {/* Grouped Font List */}
            <div
              role="listbox"
              aria-label={label}
              className="max-h-[252px] overflow-y-auto p-1.5 space-y-2 bg-[var(--dash-surface)]"
            >
              {allowInherit &&
                (!normalizedQuery ||
                  inheritLabel.toLowerCase().includes(normalizedQuery)) && (
                  <button
                    type="button"
                    role="option"
                    aria-selected={isInheritSelected}
                    onClick={() => handleSelect("")}
                    className={`w-full min-h-[36px] lg:min-h-[32px] px-2.5 py-1.5 rounded-[8px] flex items-center justify-between gap-2 text-left active:scale-[0.99] transition-[background-color,color,transform] duration-150 cursor-pointer ${
                      isInheritSelected
                        ? "bg-[var(--dash-surface-inset)] text-[var(--dash-ink)] font-semibold"
                        : "text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] hover:text-[var(--dash-ink)]"
                    }`}
                  >
                    <span className="text-[12px] truncate">{inheritLabel}</span>
                    {isInheritSelected && (
                      <CheckIcon className="w-3.5 h-3.5 text-[var(--dash-brand)] shrink-0" />
                    )}
                  </button>
                )}

              {isCustomLegacyValue && !normalizedQuery && (
                <button
                  type="button"
                  role="option"
                  aria-selected={true}
                  onClick={() => handleSelect(value)}
                  className="w-full min-h-[36px] lg:min-h-[32px] px-2.5 py-1.5 rounded-[8px] flex items-center justify-between gap-2 text-left bg-[var(--dash-surface-inset)] text-[var(--dash-ink)] font-semibold cursor-pointer"
                >
                  <span
                    className="text-[13px] truncate"
                    style={
                      triggerFontFamily
                        ? { fontFamily: triggerFontFamily }
                        : undefined
                    }
                  >
                    {getLegacyFontDisplayLabel(value)}
                  </span>
                  <CheckIcon className="w-3.5 h-3.5 text-[var(--dash-brand)] shrink-0" />
                </button>
              )}

              {groupedFonts.length === 0 ? (
                <p className="py-6 text-center text-[11.5px] text-[var(--dash-ink-tertiary)]">
                  No fonts match &ldquo;{query}&rdquo;
                </p>
              ) : (
                groupedFonts.map((group) => (
                  <div key={group.category} className="space-y-0.5">
                    <div className="px-2 pt-1 pb-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--dash-ink-tertiary)]">
                      {group.title}
                    </div>
                    {group.fonts.map((font) => {
                      const active = resolvedEntry?.id === font.id;
                      return (
                        <button
                          key={font.id}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onClick={() => handleSelect(font.cssFamily)}
                          className={`w-full min-h-[36px] lg:min-h-[32px] px-2.5 py-1.5 rounded-[8px] flex items-center justify-between gap-2 text-left active:scale-[0.99] transition-[background-color,color,transform] duration-150 cursor-pointer ${
                            active
                              ? "bg-[var(--dash-surface-inset)] text-[var(--dash-ink)]"
                              : "text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] hover:text-[var(--dash-ink)]"
                          }`}
                        >
                          <span
                            className="text-[13.5px] leading-snug truncate"
                            style={{ fontFamily: font.cssFamily }}
                          >
                            {font.label}
                          </span>
                          {active && (
                            <CheckIcon className="w-3.5 h-3.5 text-[var(--dash-brand)] shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
