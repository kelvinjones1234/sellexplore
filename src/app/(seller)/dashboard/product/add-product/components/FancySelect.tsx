"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  CheckIcon,
  ChevronDownIcon,
  PlusIcon,
  SearchIcon,
  XIcon,
} from "@/src/components/icons";
import FloatingLabelInput from "@/src/components/FloatingLabelInput";
import CreateCategoryModal from "./CreateCategoryModal";

export interface FancySelectProps {
  name: string;
  options: { label: string; value: string; options?: string[] }[];
  value: string;
  onChange: (value: string) => void;
  onCreateCategory?: (name: string, image: File | null) => void;
  placeholder?: string;
  margin?: string;
  disabled?: boolean;
  error?: string;
  /** When set, the trigger renders with a floating label, matching FloatingLabelInput. */
  floatingLabel?: string;
}

export default function FancySelect({
  name,
  options,
  value,
  onChange,
  onCreateCategory,
  placeholder = "Select category",
  margin,
  disabled = false,
  error,
  floatingLabel,
}: FancySelectProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalSession, setModalSession] = useState(0);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  const filtered = options.filter((opt) =>
    opt.label.toLowerCase().includes(search.toLowerCase()),
  );

  const selectedLabel = options.find((opt) => opt.value === value)?.label || "";

  const handleCreateCategory = (catName: string, image: File | null) => {
    if (onCreateCategory) {
      onCreateCategory(catName, image);
    }
  };

  return (
    <div ref={wrapperRef} className={`relative ${margin ?? ""}`}>
      {floatingLabel ? (
        <button
          type="button"
          id={name}
          aria-label={floatingLabel}
          onClick={() => !disabled && setOpen((prev) => !prev)}
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
          className={`relative w-full h-12 px-4 pr-3 rounded-lg border bg-[var(--color-bg-primary)] text-left flex items-center justify-between gap-2 transition-colors duration-200 outline-none ${
            error
              ? "border-[var(--color-danger)]"
              : open
                ? "border-[var(--color-brand-primary)]"
                : "border-[var(--color-border-strong)] hover:border-[var(--color-text-muted)] focus-visible:border-[var(--color-brand-primary)]"
          } ${disabled ? "opacity-60 cursor-not-allowed" : "cursor-pointer"}`}
        >
          <span
            className={`block flex-1 min-w-0 truncate text-sm text-[var(--color-text-primary)] ${
              selectedLabel ? "pt-5" : ""
            }`}
          >
            {selectedLabel}
          </span>
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute left-4 top-1/2 origin-top-left select-none text-sm leading-none transition-[transform,color] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-colors ${
              open || selectedLabel
                ? "-translate-y-[18px] scale-[0.78] font-medium"
                : "-translate-y-1/2 scale-100"
            } ${
              error
                ? "text-[var(--color-danger)]"
                : open
                  ? "text-[var(--color-brand-primary)]"
                  : "text-[var(--color-text-secondary)]"
            }`}
          >
            {floatingLabel}
          </span>
          <ChevronDownIcon
            strokeWidth={1.6}
            className={`w-4 h-4 shrink-0 text-[var(--color-text-secondary)] transition-transform duration-150 ${
              open ? "rotate-180" : ""
            }`}
          />
        </button>
      ) : (
      <button
        type="button"
        id={name}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`w-full h-10 px-3 rounded-[10px] border text-left flex items-center justify-between gap-2 transition-[background-color,border-color,box-shadow] duration-150 focus:outline-none ${
          error
            ? "bg-[var(--dash-surface-subtle)] border-[var(--dash-danger)] focus:ring-2 focus:ring-[var(--dash-danger)]/15"
            : open
              ? "bg-[var(--dash-surface)] border-[var(--dash-brand)] ring-2 ring-[var(--dash-brand)]/15"
              : "bg-[var(--dash-surface-subtle)] hover:bg-[var(--dash-surface)] border-[var(--dash-border-strong)] focus:border-[var(--dash-brand)] focus:ring-2 focus:ring-[var(--dash-brand)]/15"
        } ${disabled ? "opacity-60 cursor-not-allowed" : "cursor-pointer"}`}
      >
        <span
          className={`text-[16px] sm:text-[14px] truncate ${
            selectedLabel
              ? "text-[var(--dash-ink)]"
              : "text-[var(--dash-ink-muted)]"
          }`}
        >
          {selectedLabel || placeholder}
        </span>
        <ChevronDownIcon
          strokeWidth={1.6}
          className={`w-4 h-4 shrink-0 text-[var(--dash-ink-tertiary)] transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>
      )}

      {error && (
        <p className="text-[12px] text-[var(--dash-danger)] mt-1">{error}</p>
      )}

      {open && (
        <div
          role="listbox"
          className="absolute left-0 right-0 mt-1.5 z-30 rounded-[12px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] overflow-hidden"
        >
          <div className="p-2 border-b border-[var(--dash-border)] bg-[var(--dash-surface-subtle)]">
            <div className="relative">
              <FloatingLabelInput
                type="search"
                name={`${name}-search`}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search"
                aria-label="Search options"
                icon={<SearchIcon strokeWidth={1.6} />}
                className="pr-9 [&::-webkit-search-cancel-button]:hidden"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 inline-flex items-center justify-center rounded-full text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] transition-colors"
                >
                  <XIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              )}
            </div>
          </div>

          <div className="max-h-48 overflow-y-auto p-1">
            {filtered.length > 0 ? (
              filtered.map((opt) => {
                const isSelected = value === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                      setSearch("");
                    }}
                    className={`w-full flex items-center justify-between gap-2 text-left px-2.5 py-2 rounded-[8px] text-[13px] transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-[var(--dash-brand-soft)] text-[var(--dash-ink)] font-medium"
                        : "text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] hover:text-[var(--dash-ink)]"
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isSelected && (
                      <CheckIcon
                        className="w-3.5 h-3.5 text-[var(--dash-brand)] shrink-0"
                        strokeWidth={2}
                      />
                    )}
                  </button>
                );
              })
            ) : (
              <p className="px-3 py-3 text-center text-[12.5px] text-[var(--dash-ink-muted)]">
                No results
              </p>
            )}
          </div>

          {onCreateCategory && (
            <button
              type="button"
              onClick={() => {
                setModalSession((s) => s + 1);
                setIsModalOpen(true);
                setOpen(false);
              }}
              className="w-full px-3 py-2.5 text-[13px] font-medium text-[var(--dash-brand)] hover:bg-[var(--dash-brand-soft)]/60 border-t border-[var(--dash-border)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <PlusIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Create new category</span>
            </button>
          )}
        </div>
      )}

      <CreateCategoryModal
        key={modalSession}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleCreateCategory}
      />
    </div>
  );
}
