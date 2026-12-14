"use client";

import React, { useId } from "react";

export interface ToggleRowProps {
  id?: string;
  label: string;
  description?: string;
  icon?: React.ReactNode;
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  danger?: boolean;
  badge?: React.ReactNode;
}

/**
 * Accessible switch row (`role="switch"`) with a 44px minimum tap target,
 * Tailwind v3.4-safe track translation, and solid surface/track colors.
 */
export function ToggleRow({
  id,
  label,
  description,
  icon,
  checked,
  onChange,
  disabled = false,
  danger = false,
  badge,
}: ToggleRowProps) {
  const autoId = useId();
  const labelId = `${autoId}-label`;
  const descId = `${autoId}-desc`;

  const trackColor = checked
    ? danger
      ? "bg-[var(--dash-danger)]"
      : "bg-[var(--dash-brand)]"
    : "bg-[#d6d4d2]";

  return (
    <div className="flex items-center justify-between gap-3 sm:gap-4 py-3.5 min-h-[44px]">
      <div className="flex items-start gap-3 min-w-0 flex-1">
        {icon && (
          <span
            aria-hidden="true"
            className={`w-9 h-9 rounded-[10px] border inline-flex items-center justify-center shrink-0 mt-0.5 ${
              danger && checked
                ? "bg-[var(--dash-danger-soft)] border-[var(--dash-danger-border)] text-[var(--dash-danger)]"
                : "bg-[var(--dash-surface-subtle)] border-[var(--dash-border)] text-[var(--dash-ink-secondary)]"
            }`}
          >
            {icon}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span id={labelId} className="dash-item-title">
              {label}
            </span>
            {badge}
          </div>
          {description && (
            <p id={descId} className="dash-body-sm mt-0.5">
              {description}
            </p>
          )}
        </div>
      </div>

      <button
        type="button"
        id={id}
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        aria-describedby={description ? descId : undefined}
        disabled={disabled}
        onClick={() => {
          if (!disabled) onChange(!checked);
        }}
        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-end shrink-0 cursor-pointer disabled:cursor-not-allowed disabled:opacity-55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] focus-visible:ring-offset-2 rounded-[10px]"
      >
        <span
          aria-hidden="true"
          className={`relative inline-flex items-center w-11 h-6 rounded-full transition-[background-color] duration-150 ease-out ${trackColor}`}
        >
          <span
            className={`inline-block w-5 h-5 rounded-full bg-white shadow-[0_1px_2px_rgba(15,14,13,0.2)] transition-transform duration-150 ease-out ${
              checked ? "translate-x-[22px]" : "translate-x-[2px]"
            }`}
          />
        </span>
      </button>
    </div>
  );
}

export default ToggleRow;
