"use client";

import { useState, useRef, useEffect } from "react";
import { ChevronDownIcon } from "./icons";

interface Option {
  value: string | number;
  label: string;
  disabled?: boolean;
  image?: string;
}

interface FloatingLabelSelectProps {
  id?: string; // ✅ Added id property
  name: string;
  value: string | number;
  onChange: (value: string | number) => void;
  placeholder: string;
  margin?: string;
  disabled?: boolean;
  options?: Option[];
  error?: string | null; // ✅ Allow null for easier integration
}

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
  const wrapperRef = useRef<HTMLDivElement>(null);

  const selected = options.find((opt) => opt.value === value);

  // Use provided ID or fallback to name for accessibility association
  const fieldId = id || name;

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

  return (
    <div ref={wrapperRef} className={`relative ${margin || ""}`}>
      <div
        className={`relative border border-[var(--color-border-strong)] rounded-2xl ${
          error
            ? "border-red-500"
            : isFocused || open
              ? "border-[var(--color-brand-primary)]"
              : "border-[var(--color-border-strong)]"
        }`}
      >
        {/* Trigger */}
        <button
          type="button"
          id={fieldId} // ✅ Added ID here
          disabled={disabled}
          onClick={() => setOpen(!open)}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          className={`block w-full h-[3rem] pt-6 pl-4 pr-10 pb-2 bg-transparent rounded-2xl text-left text-sm ${
            disabled ? "opacity-70 cursor-not-allowed" : ""
          }`}
        >
          {selected ? (
            <span className="flex items-center gap-2 text-[var(--color-body)]">
              {selected.image && (
                <img
                  src={selected.image}
                  alt=""
                  className="w-5 h-5 rounded object-cover border border-[var(--color-border-default)] flex-shrink-0"
                />
              )}
              <span className="truncate">{selected.label}</span>
            </span>
          ) : null}
        </button>

        {/* Floating label */}
        <label
          htmlFor={fieldId} // ✅ Link label to button via ID
          className={`absolute left-4 transition-all duration-200 pointer-events-none ${
            isFocused || selected || open // Added 'open' check to keep label floating while selecting
              ? "text-xs top-1 text-[var(--color-brand-primary)]"
              : "text-sm top-1/2 -translate-y-1/2 text-[var(--color-text-secondary)]"
          }`}
        >
          {placeholder}
        </label>

        {/* Chevron */}
        <div className="absolute inset-y-0 right-0 flex items-center pr-4 pointer-events-none">
          <ChevronDownIcon
            className={`w-5 h-5 text-[var(--color-text-secondary)] transition-transform ${
              open ? "rotate-180" : ""
            }`}
          />
        </div>

        {/* Dropdown menu */}
        {open && (
          <ul className="absolute z-20 mt-1 w-full bg-[var(--color-bg-primary)] border border-[var(--color-border-default)] rounded-xl shadow-lg max-h-48 overflow-y-auto">
            {options.map((opt) => (
              <li key={opt.value}>
                <button
                  type="button"
                  disabled={opt.disabled}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full text-left px-4 py-2 text-sm flex items-center gap-2 hover:bg-[var(--color-bg-secondary)] ${
                    value === opt.value
                      ? "bg-[var(--color-bg-surface)] font-medium"
                      : ""
                  } ${opt.disabled ? "opacity-50 cursor-not-allowed" : ""}`}
                >
                  {opt.image && (
                    <img
                      src={opt.image}
                      alt=""
                      className="w-6 h-6 rounded object-cover border border-[var(--color-border-default)] flex-shrink-0"
                    />
                  )}
                  <span className="truncate">{opt.label}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {error && <p className="text-red-500 text-sm mt-1">{error}</p>}
    </div>
  );
};

export default FloatingLabelSelect;
