"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ChevronDownIcon,
  CircleOffIcon,
  SearchIcon,
  XIcon,
} from "@/src/components/icons";
import {
  ICON_CATEGORIES,
  ICON_LIST,
  getIconComponent,
  getIconEntry,
  type IconCategory,
} from "@/src/builder/icon-registry";
import { RegistryIcon } from "@/src/builder/registry-icon";

interface IconPickerPopoverProps {
  value?: string;
  onChange: (iconName: string) => void;
  allowNone?: boolean;
  label?: string;
  variant?: "card" | "compact";
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export default function IconPickerPopover({
  value,
  onChange,
  allowNone = false,
  label = "Choose Icon",
  variant = "card",
  open: controlledOpen,
  onOpenChange,
}: IconPickerPopoverProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : internalOpen;

  const setOpen = (next: boolean) => {
    if (!isControlled) setInternalOpen(next);
    onOpenChange?.(next);
  };

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<IconCategory>("all");
  const [coords, setCoords] = useState<{ top: number; left: number }>({
    top: 12,
    left: 12,
  });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const computeCoords = () => {
    if (!triggerRef.current || typeof window === "undefined") return;
    const rect = triggerRef.current.getBoundingClientRect();
    const popW = Math.min(320, window.innerWidth - 24);
    const popH = 380;
    const left = Math.max(
      12,
      Math.min(window.innerWidth - popW - 12, rect.left),
    );
    const top =
      rect.bottom + popH + 12 < window.innerHeight
        ? rect.bottom + 8
        : Math.max(12, rect.top - popH - 8);
    setCoords({ top, left });
  };

  useEffect(() => {
    if (!isOpen) return;
    computeCoords();
    const timer = setTimeout(() => {
      searchInputRef.current?.focus();
    }, 20);

    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const filteredIcons = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ICON_LIST.filter((entry) => {
      if (category !== "all" && entry.category !== category) return false;
      if (!q) return true;
      return (
        entry.label.toLowerCase().includes(q) ||
        entry.name.toLowerCase().includes(q) ||
        entry.keywords.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [query, category]);

  const activeEntry = getIconEntry(value);
  const hasGlyph = Boolean(getIconComponent(value));
  const isNone = value === "none";

  const handleToggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isOpen) computeCoords();
    setOpen(!isOpen);
  };

  const handleSelect = (name: string) => {
    onChange(name);
    setOpen(false);
  };

  return (
    <div className="relative flex items-center shrink-0">
      {variant === "compact" ? (
        <button
          ref={triggerRef}
          type="button"
          onClick={handleToggle}
          aria-label={label}
          title={label}
          className={`h-8 sm:h-7 px-2 rounded-lg inline-flex items-center gap-1.5 text-[11px] font-medium border shrink-0 active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 ${
            isOpen
              ? "bg-[var(--dash-surface-inset)] text-[var(--dash-brand)] border-[var(--dash-brand)]"
              : "bg-[var(--dash-surface-subtle)] text-[var(--dash-ink)] border-[var(--dash-border-strong)] hover:border-[var(--dash-brand)]"
          }`}
        >
          {isNone || !hasGlyph ? (
            <CircleOffIcon
              className={`w-3.5 h-3.5 ${isOpen ? "text-[var(--dash-brand)]" : "text-[var(--dash-ink-tertiary)]"}`}
            />
          ) : (
            <RegistryIcon name={value} className="w-3.5 h-3.5" />
          )}
          <span className="hidden md:inline max-w-[84px] truncate">
            {isNone ? "No icon" : activeEntry?.label || "Icon"}
          </span>
          <ChevronDownIcon
            className={`w-3 h-3 ${isOpen ? "text-[var(--dash-brand)]" : "text-[var(--dash-ink-tertiary)]"}`}
          />
        </button>
      ) : (
        <button
          ref={triggerRef}
          type="button"
          onClick={handleToggle}
          aria-label={label}
          title={label}
          className={`h-9 lg:h-8 px-2.5 rounded-[9px] border inline-flex items-center gap-1.5 text-[11.5px] font-medium active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 ${
            isOpen
              ? "bg-[var(--dash-surface-inset)] text-[var(--dash-brand)] border-[var(--dash-brand)]"
              : "bg-[var(--dash-surface)] text-[var(--dash-ink)] border-[var(--dash-border-strong)] hover:border-[var(--dash-brand)]"
          }`}
        >
          {isNone || !hasGlyph ? (
            <CircleOffIcon
              className={`w-3.5 h-3.5 ${isOpen ? "text-[var(--dash-brand)]" : "text-[var(--dash-ink-tertiary)]"}`}
            />
          ) : (
            <RegistryIcon name={value} className="w-3.5 h-3.5" />
          )}
          <span>Swap icon</span>
          <ChevronDownIcon
            className={`w-3 h-3 ${isOpen ? "text-[var(--dash-brand)]" : "text-[var(--dash-ink-tertiary)]"}`}
          />
        </button>
      )}

      {isOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popoverRef}
            data-builder-ui="true"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            style={{ top: `${coords.top}px`, left: `${coords.left}px` }}
            className="fixed z-[9999] w-[min(320px,calc(100vw-24px))] rounded-[14px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] shadow-xl p-2.5 space-y-2.5"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[var(--dash-ink-tertiary)]">
                  {label}
                </span>
                <p className="text-[11.5px] font-medium text-[var(--dash-ink)] truncate">
                  {isNone ? "No icon" : activeEntry?.label || "Select an icon"}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close icon picker"
                title="Close icon picker"
                onClick={() => setOpen(false)}
                className="w-8 h-8 lg:w-7 lg:h-7 rounded-[8px] inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 shrink-0"
              >
                <XIcon className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Search */}
            <div className="relative flex items-center">
              <SearchIcon className="w-3.5 h-3.5 text-[var(--dash-ink-tertiary)] absolute left-2.5 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search icons (cart, star, arrow…)"
                aria-label="Search icons"
                className="w-full h-9 sm:h-8 pl-8 pr-8 rounded-[9px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border-strong)] focus:border-[var(--dash-brand)] focus:bg-[var(--dash-surface)] focus:outline-none text-[16px] sm:text-[11.5px] text-[var(--dash-ink)] placeholder:text-[var(--dash-ink-muted)] transition-colors duration-150"
              />
              {query && (
                <button
                  type="button"
                  aria-label="Clear icon search"
                  title="Clear search"
                  onClick={() => setQuery("")}
                  className="absolute right-1.5 w-7 h-7 sm:w-5 sm:h-5 rounded-md inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                >
                  <XIcon className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Category Filter Pills */}
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
              {ICON_CATEGORIES.map((cat) => {
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`px-2.5 h-7 sm:h-6 rounded-full text-[10.5px] font-medium whitespace-nowrap shrink-0 border active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 ${
                      active
                        ? "bg-[var(--dash-brand)] text-white border-[var(--dash-brand)]"
                        : "bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] border-[var(--dash-border)] hover:border-[var(--dash-brand)]"
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            {/* Optional None Row for Buttons */}
            {allowNone && (
              <button
                type="button"
                onClick={() => handleSelect("none")}
                className={`w-full h-8 sm:h-7 px-2.5 rounded-[9px] border flex items-center justify-between text-[11px] active:scale-[0.98] transition-[background-color,color,border-color,transform] duration-150 ${
                  isNone
                    ? "bg-[var(--dash-surface-inset)] text-[var(--dash-ink)] border-[var(--dash-brand)] font-semibold"
                    : "bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] border-[var(--dash-border)] font-medium hover:border-[var(--dash-border-strong)]"
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <CircleOffIcon
                    className={`w-3.5 h-3.5 ${isNone ? "text-[var(--dash-brand)]" : ""}`}
                  />
                  <span>No icon (text only)</span>
                </span>
                {isNone && (
                  <span className="text-[10px] font-semibold text-[var(--dash-brand)]">
                    Active
                  </span>
                )}
              </button>
            )}

            {/* Icon Grid */}
            {filteredIcons.length === 0 ? (
              <div className="py-5 px-3 rounded-[10px] border border-dashed border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] text-center space-y-2">
                <p className="text-[11.5px] font-medium text-[var(--dash-ink-secondary)]">
                  No matching icons found
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setCategory("all");
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[var(--dash-brand)] hover:bg-[var(--dash-brand-hover)] text-white text-[11px] font-medium transition-colors"
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-5 sm:grid-cols-6 gap-1.5 max-h-[210px] overflow-y-auto pr-0.5">
                {filteredIcons.map((entry) => {
                  const IconComp = entry.component;
                  const active = value === entry.name;
                  return (
                    <button
                      key={entry.name}
                      type="button"
                      onClick={() => handleSelect(entry.name)}
                      aria-label={entry.label}
                      title={entry.label}
                      className={`min-h-[42px] sm:min-h-[36px] rounded-[9px] border flex items-center justify-center active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 ${
                        active
                          ? "bg-[var(--dash-brand)] text-white border-[var(--dash-brand)]"
                          : "bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] border-[var(--dash-border)] hover:border-[var(--dash-brand)] hover:text-[var(--dash-brand)]"
                      }`}
                    >
                      <IconComp className="w-[17px] h-[17px]" />
                    </button>
                  );
                })}
              </div>
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}
