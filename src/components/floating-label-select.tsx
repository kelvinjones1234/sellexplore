"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { ChevronDownIcon } from "./icons";

interface Option {
  value: string | number;
  label: string;
  disabled?: boolean;
  image?: string;
  style?: React.CSSProperties;
}

interface FloatingLabelSelectProps {
  id?: string;
  name: string;
  value: string | number;
  onChange: (value: string | number) => void;
  placeholder: string;
  margin?: string;
  disabled?: boolean;
  options?: Option[];
  error?: string | null;
}

const DEFAULT_MAX_HEIGHT = 192; // 12rem — same as the previous max-h-48

const FloatingLabelSelect: React.FC<FloatingLabelSelectProps> = ({
  id,
  name,
  value,
  onChange,
  placeholder,
  margin,
  disabled = false,
  options = [],
  error,
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [open, setOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const [maxHeight, setMaxHeight] = useState(DEFAULT_MAX_HEIGHT);
  const [highlightIndex, setHighlightIndex] = useState<number | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  // Use provided ID or fallback to name for accessibility association
  const fieldId = id || name;
  const listId = `${fieldId}-listbox`;
  const selectedIndex = options.findIndex((opt) => opt.value === value);
  const selected = selectedIndex >= 0 ? options[selectedIndex] : undefined;

  // Measure how much space is available below the field and pick a direction
  const measurePlacement = useCallback(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const shouldOpenUp =
      spaceBelow < DEFAULT_MAX_HEIGHT + 16 && spaceAbove > spaceBelow;
    setOpenUp(shouldOpenUp);
    const available = shouldOpenUp ? spaceAbove : spaceBelow;
    setMaxHeight(Math.min(DEFAULT_MAX_HEIGHT, Math.max(96, available - 12)));
  }, []);

  const openDropdown = useCallback(() => {
    if (disabled) return;
    measurePlacement();
    setHighlightIndex(selectedIndex >= 0 ? selectedIndex : 0);
    setOpen(true);
  }, [disabled, measurePlacement, selectedIndex]);

  const closeDropdown = useCallback(() => {
    setOpen(false);
    setHighlightIndex(null);
  }, []);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Keep the highlighted option in view as the user arrows through the list
  useEffect(() => {
    if (!open || highlightIndex === null) return;
    const el = document.getElementById(`${listId}-option-${highlightIndex}`);
    el?.scrollIntoView({ block: "nearest" });
  }, [open, highlightIndex, listId]);

  const moveHighlight = (dir: 1 | -1) => {
    if (options.length === 0) return;
    setHighlightIndex((current) => {
      let next = (current ?? (dir === 1 ? -1 : options.length)) + dir;
      for (let i = 0; i < options.length; i++) {
        if (next < 0) next = options.length - 1;
        if (next >= options.length) next = 0;
        if (!options[next].disabled) return next;
        next += dir;
      }
      return current;
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === "Escape") {
      e.preventDefault();
      closeDropdown();
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        openDropdown();
        return;
      }
      moveHighlight(e.key === "ArrowDown" ? 1 : -1);
      return;
    }
    if (e.key === "Home" && open) {
      e.preventDefault();
      setHighlightIndex(0);
      return;
    }
    if (e.key === "End" && open) {
      e.preventDefault();
      setHighlightIndex(options.length - 1);
      return;
    }
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (!open) {
        openDropdown();
      } else if (
        highlightIndex !== null &&
        options[highlightIndex] &&
        !options[highlightIndex].disabled
      ) {
        onChange(options[highlightIndex].value);
        closeDropdown();
      }
    }
  };

  return (
    <div ref={wrapperRef} className={`relative ${margin || ""}`}>
      <div
        className={`relative border rounded-lg bg-[var(--color-bg-primary)] transition-colors duration-200 ${
          error
            ? "border-[var(--color-danger)]"
            : isFocused || open
              ? "border-[var(--color-brand-primary)]"
              : "border-[var(--color-border-strong)] hover:border-[var(--color-text-muted)]"
        }`}
      >
        {/* Trigger */}
        <button
          type="button"
          role="combobox"
          id={fieldId}
          disabled={disabled}
          onClick={() => (open ? closeDropdown() : openDropdown())}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          onKeyDown={handleKeyDown}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={
            open && highlightIndex !== null
              ? `${listId}-option-${highlightIndex}`
              : undefined
          }
          className={`block w-full h-12 pt-5 pl-4 pr-10 pb-1.5 bg-transparent rounded-lg text-left text-sm outline-none ${
            disabled ? "opacity-70 cursor-not-allowed" : ""
          }`}
        >
          {selected ? (
            <span className="flex items-center gap-2 text-[var(--color-text-primary)]">
              {selected.image && (
                <img
                  src={selected.image}
                  alt=""
                  className="w-5 h-5 rounded object-cover border border-[var(--color-border-default)] flex-shrink-0"
                />
              )}
              <span className="truncate" style={selected.style}>
                {selected.label}
              </span>
            </span>
          ) : null}
        </button>

        {/* Floating label */}
        <label
          htmlFor={fieldId}
          className={`absolute left-4 top-1/2 origin-top-left pointer-events-none select-none text-sm leading-none transition-[transform,color] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-colors ${
            isFocused || selected || open
              ? "-translate-y-[18px] scale-[0.78] font-medium"
              : "-translate-y-1/2 scale-100"
          } ${
            error
              ? "text-[var(--color-danger)]"
              : isFocused || open
                ? "text-[var(--color-brand-primary)]"
                : "text-[var(--color-text-secondary)]"
          }`}
        >
          {placeholder}
        </label>

        {/* Chevron */}
        <div className="absolute inset-y-0 right-0 flex items-center pr-4 pointer-events-none">
          <ChevronDownIcon
            className={`w-4 h-4 text-[var(--color-text-secondary)] transition-transform duration-200 ${
              open ? "rotate-180" : ""
            }`}
          />
        </div>

        {/* Dropdown menu */}
        {open && (
          <ul
            id={listId}
            role="listbox"
            aria-label={placeholder}
            style={{ maxHeight }}
            className={`absolute z-50 w-full bg-[var(--color-bg-primary)] border border-[var(--color-border-default)] rounded-xl shadow-lg overflow-y-auto ${
              openUp ? "bottom-full mb-1.5" : "top-full mt-1.5"
            }`}
          >
            {options.map((opt, index) => {
              const isSelected = opt.value === value;
              const isActive = highlightIndex === index;
              return (
                <li
                  key={opt.value}
                  id={`${listId}-option-${index}`}
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={opt.disabled || undefined}
                  className={`${
                    isActive
                      ? "bg-[var(--color-brand-light)]"
                      : "hover:bg-[var(--color-bg-secondary)]"
                  } ${isSelected ? "bg-[var(--color-bg-surface)]" : ""} ${
                    opt.disabled ? "opacity-50 cursor-not-allowed" : ""
                  }`}
                >
                  <button
                    type="button"
                    disabled={opt.disabled}
                    onClick={() => {
                      onChange(opt.value);
                      closeDropdown();
                    }}
                    className={`w-full text-left px-4 py-2 text-sm flex items-center gap-2 ${
                      isSelected ? "font-medium" : ""
                    }`}
                  >
                    {opt.image && (
                      <img
                        src={opt.image}
                        alt=""
                        className="w-6 h-6 rounded object-cover border border-[var(--color-border-default)] flex-shrink-0"
                      />
                    )}
                    <span className="truncate" style={opt.style}>
                      {opt.label}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {error && (
        <p className="text-[var(--color-danger)] text-[11px] leading-[1.3] tracking-[-0.01em] mt-1">{error}</p>
      )}
    </div>
  );
};

export default FloatingLabelSelect;
