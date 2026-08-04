"use client";

import React, { useState, forwardRef } from "react";

interface FloatingLabelInputProps 
  extends React.InputHTMLAttributes<HTMLInputElement> {
  margin?: string;
  error?: string;
}

// 1. Wrap in forwardRef
const FloatingLabelInput = forwardRef<HTMLInputElement, FloatingLabelInputProps>(
  (
    {
      type = "text",
      name,
      value,
      onChange,
      placeholder,
      disabled = false,
      margin,
      error,
      autoFocus,
      ...rest
    },
    ref // 2. Receive ref here
  ) => {
    const [isFocused, setIsFocused] = useState(false);

    return (
      <div className={`relative ${margin || ""}`}>
        <div
          className={`relative border border-[var(--color-border-strong)] rounded-lg ${
            error
              ? "border-[var(--color-danger)]"
              : isFocused
              ? "border-[var(--color-brand-primary)]"
              : "border-[var(--color-border-default)]"
          }`}
        >
          <input
            // 3. Attach ref here
            ref={ref}
            type={type}
            name={name}
            id={name}
            value={value ?? ""}
            onChange={onChange}
            onFocus={(e) => {
              setIsFocused(true);
              if (rest.onFocus) rest.onFocus(e);
            }}
            onBlur={(e) => {
              setIsFocused(false);
              if (rest.onBlur) rest.onBlur(e);
            }}
            disabled={disabled}
            autoFocus={autoFocus}
            className={`block w-full h-[3rem] pt-6 px-4 pb-2 bg-transparent rounded-lg outline-none transition-all ${
              disabled ? "opacity-70" : ""
            }`}
            {...rest}
          />
          <label
            htmlFor={name}
            className={`absolute duration-300 transform ${
              isFocused || value
                ? "text-xs top-2 scale-75 -translate-y-1 z-10"
                : "text-sm text-[var(--color-text-secondary)] top-1/2 -translate-y-1/2"
            } left-4 origin-[0] pointer-events-none`}
          >
            {placeholder}
          </label>
        </div>
        {error && <p className="text-[var(--color-danger)] text-sm mt-1">{error}</p>}
      </div>
    );
  }
);

FloatingLabelInput.displayName = "FloatingLabelInput";

export default FloatingLabelInput;