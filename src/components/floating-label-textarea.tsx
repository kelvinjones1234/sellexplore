// components/fields/Textarea.tsx
"use client";

import React, { useState } from "react";

interface FloatingLabelTextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  placeholder: string;
  error?: string;
}

const FloatingLabelTextarea: React.FC<FloatingLabelTextareaProps> = ({
  id,
  placeholder,
  error,
  value,
  onFocus,
  onBlur,
  disabled,
  className,
  ...props
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const textareaId = id || props.name || placeholder;
  const hasValue =
    value !== undefined && value !== null && String(value).length > 0;
  const isFloating = isFocused || hasValue;

  return (
    <div className="relative w-full">
      <div
        className={`relative rounded-lg border bg-[var(--color-bg-primary)] transition-colors duration-200 ${
          error
            ? "border-[var(--color-danger)]"
            : isFocused
              ? "border-[var(--color-brand-primary)]"
              : "border-[var(--color-border-strong)] hover:border-[var(--color-text-muted)]"
        }`}
      >
        <textarea
          {...props}
          id={textareaId}
          value={value ?? ""}
          placeholder=" "
          disabled={disabled}
          onFocus={(e) => {
            setIsFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setIsFocused(false);
            onBlur?.(e);
          }}
          className={`peer block w-full resize-none rounded-lg bg-transparent px-4 pb-2 pt-6 text-sm text-[var(--color-text-primary)] outline-none ${
            disabled ? "opacity-60 cursor-not-allowed" : ""
          } ${className || ""}`}
        />
        <label
          htmlFor={textareaId}
          className={`absolute left-4 top-4 origin-top-left cursor-text pointer-events-none select-none text-sm leading-none transition-[transform,color] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-colors peer-focus:-translate-y-[10px] peer-focus:scale-[0.78] peer-focus:font-medium peer-[:not(:placeholder-shown)]:-translate-y-[10px] peer-[:not(:placeholder-shown)]:scale-[0.78] peer-[:not(:placeholder-shown)]:font-medium ${
            isFloating
              ? "-translate-y-[10px] scale-[0.78] font-medium"
              : "translate-y-0 scale-100"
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
        <p className="mt-1 text-[11px] leading-[1.3] tracking-[-0.01em] text-[var(--color-danger)]">{error}</p>
      )}
    </div>
  );
};

export default FloatingLabelTextarea;
