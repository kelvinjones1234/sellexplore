"use client";

import React, { useState, forwardRef } from "react";

interface FloatingLabelInputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  margin?: string;
  error?: string;
  /** Optional leading icon (e.g. a search glyph). Shifts the input and label right. */
  icon?: React.ReactNode;
}

const FloatingLabelInput = forwardRef<HTMLInputElement, FloatingLabelInputProps>(
  (
    {
      type = "text",
      id,
      name,
      value,
      onChange,
      onFocus,
      onBlur,
      placeholder,
      disabled = false,
      margin,
      error,
      autoFocus,
      className,
      icon,
      ...rest
    },
    ref,
  ) => {
    const [isFocused, setIsFocused] = useState(false);
    const inputId = id ?? name;
    const hasValue =
      value !== undefined && value !== null && String(value).length > 0;
    // Date/time inputs always show a native format string, so the label must stay raised.
    const alwaysFloat = ["date", "datetime-local", "time", "month", "week"].includes(type);
    const isFloating = isFocused || hasValue || alwaysFloat;

    return (
      <div className={`relative ${margin || ""}`}>
        <div
          className={`relative rounded-lg border bg-[var(--color-bg-primary)] transition-colors duration-200 ${
            error
              ? "border-[var(--color-danger)]"
              : isFocused
                ? "border-[var(--color-brand-primary)]"
                : "border-[var(--color-border-strong)] hover:border-[var(--color-text-muted)]"
          }`}
        >
          {icon && (
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)] [&>svg]:h-4 [&>svg]:w-4">
              {icon}
            </span>
          )}
          <input
            {...rest}
            ref={ref}
            type={type}
            name={name}
            id={inputId}
            value={value ?? ""}
            placeholder=" "
            onChange={onChange}
            onFocus={(e) => {
              setIsFocused(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              setIsFocused(false);
              onBlur?.(e);
            }}
            disabled={disabled}
            autoFocus={autoFocus}
            className={`peer block w-full h-12 pt-5 ${icon ? "pl-10" : "pl-4"} pr-4 pb-1.5 bg-transparent rounded-lg text-sm text-[var(--color-text-primary)] outline-none ${
              disabled ? "opacity-60 cursor-not-allowed" : ""
            } ${className || ""}`}
          />
          <label
            htmlFor={inputId}
            className={`absolute ${icon ? "left-10" : "left-4"} top-1/2 origin-top-left pointer-events-none select-none text-sm leading-none transition-[transform,color] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-colors peer-focus:-translate-y-[18px] peer-focus:scale-[0.78] peer-focus:font-medium peer-[:not(:placeholder-shown)]:-translate-y-[18px] peer-[:not(:placeholder-shown)]:scale-[0.78] peer-[:not(:placeholder-shown)]:font-medium ${
              isFloating
                ? "-translate-y-[18px] scale-[0.78] font-medium"
                : "-translate-y-1/2 scale-100"
            } ${
              error
                ? "text-[var(--color-danger)]"
                : isFocused
                  ? "text-[var(--color-brand-primary)]"
                  : "text-[var(--color-text-secondary)] peer-focus:text-[var(--color-brand-primary)]"
            }`}
          >
            {placeholder}
          </label>
        </div>
        {error && (
          <p className="text-[var(--color-danger)] text-[11px] leading-[1.3] tracking-[-0.01em] mt-1">{error}</p>
        )}
      </div>
    );
  },
);

FloatingLabelInput.displayName = "FloatingLabelInput";

export default FloatingLabelInput;
