"use client";

import React, { useId, useState } from "react";
import FloatingLabelInput from "@/src/components/floating-label-input";
import { LockIcon, PlusIcon, XIcon } from "@/src/components/icons";

export interface TagChipInputProps {
  id?: string;
  label: string;
  description?: string;
  values: string[];
  onChange: (next: string[]) => void;
  lockedValues?: readonly string[];
  placeholder?: string;
  normalize?: (raw: string) => string;
  maxItems?: number;
  disabled?: boolean;
  error?: string;
}

const defaultNormalize = (raw: string): string => raw.trim().toLowerCase();

/**
 * Multi-value chip input supporting Enter/comma entry, paste splitting,
 * deduplication, optional `maxItems` limit, and non-removable `lockedValues`.
 */
export function TagChipInput({
  id,
  label,
  description,
  values,
  onChange,
  lockedValues = [],
  placeholder = "Add entry and press Enter",
  normalize = defaultNormalize,
  maxItems,
  disabled = false,
  error,
}: TagChipInputProps) {
  const autoId = useId();
  const inputId = id ?? `${autoId}-input`;
  const [draft, setDraft] = useState("");

  const totalCount = values.length + lockedValues.length;
  const lockedSet = new Set(lockedValues.map((item) => normalize(item)));

  const commitTokens = (rawTokens: string[]) => {
    if (disabled) return;
    const seen = new Set(values);
    const next = [...values];

    for (const token of rawTokens) {
      if (maxItems !== undefined && next.length + lockedValues.length >= maxItems) {
        break;
      }
      const normalized = normalize(token);
      if (!normalized || lockedSet.has(normalized) || seen.has(normalized)) {
        continue;
      }
      seen.add(normalized);
      next.push(normalized);
    }

    if (next.length !== values.length) {
      onChange(next);
    }
  };

  const handleAddDraft = () => {
    if (!draft.trim()) return;
    commitTokens(draft.split(/[,\n]/));
    setDraft("");
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      handleAddDraft();
      return;
    }
    if (event.key === "Backspace" && draft === "" && values.length > 0 && !disabled) {
      onChange(values.slice(0, -1));
    }
  };

  const handlePaste = (event: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData("text");
    if (/[,\n]/.test(pasted)) {
      event.preventDefault();
      commitTokens(pasted.split(/[,\n]/));
      setDraft("");
    }
  };

  const removeChip = (target: string) => {
    if (disabled) return;
    onChange(values.filter((item) => item !== target));
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="dash-item-title">{label}</span>
        <span className="dash-caption tabular-nums">
          {totalCount}
          {maxItems !== undefined ? ` / ${maxItems}` : ""}
        </span>
      </div>

      {description && <p className="dash-body-sm -mt-1.5">{description}</p>}

      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0">
          <FloatingLabelInput
            id={inputId}
            type="text"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            disabled={disabled}
            placeholder={placeholder || label}
            error={error}
          />
        </div>

        <button
          type="button"
          onClick={handleAddDraft}
          disabled={disabled || !draft.trim()}
          className="dash-btn-secondary h-12 min-h-[44px] px-4 shrink-0 inline-flex items-center gap-1.5 disabled:opacity-45 disabled:cursor-not-allowed"
        >
          <PlusIcon className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>Add</span>
        </button>
      </div>

      {lockedValues.length > 0 && (
        <div className="space-y-1.5">
          <p className="dash-overline tabular-nums">
            System protected ({lockedValues.length})
          </p>
          <div className="flex flex-wrap gap-1.5">
            {lockedValues.map((chip) => (
              <span
                key={`locked-${chip}`}
                title="System-reserved (locked)"
                className="bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] border border-[var(--dash-border-strong)] rounded-full px-2.5 py-1 text-[12px] font-medium inline-flex items-center gap-1.5"
              >
                <LockIcon className="w-3 h-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>{chip}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-1.5">
        {lockedValues.length > 0 && (
          <p className="dash-overline tabular-nums">
            Custom entries ({values.length})
          </p>
        )}

        {values.length === 0 ? (
          <p className="rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] px-3 py-2.5 text-[12.5px] text-[var(--dash-ink-tertiary)]">
            No custom entries added yet — type above or paste a comma-separated list.
          </p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {values.map((chip) => (
              <span
                key={chip}
                className="bg-[var(--dash-surface-subtle)] text-[var(--dash-ink)] border border-[var(--dash-border-strong)] rounded-full pl-3 pr-1 py-0.5 text-[12px] font-medium inline-flex items-center gap-1"
              >
                <span>{chip}</span>
                <button
                  type="button"
                  onClick={() => removeChip(chip)}
                  disabled={disabled}
                  aria-label={`Remove ${chip}`}
                  className="w-7 h-7 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 cursor-pointer disabled:opacity-45"
                >
                  <XIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default TagChipInput;
