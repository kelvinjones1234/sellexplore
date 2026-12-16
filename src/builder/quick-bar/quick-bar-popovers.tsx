"use client";

import { CheckIcon, MinusIcon, PlusIcon, XIcon } from "@/src/components/icons";
import type { TextTransform } from "@/src/builder/store/use-builder-store";
import ColorPickerPopover from "@/src/builder/utils/color-picker-popover";
import { parseRadiusPx } from "./quick-bar-shared";

const QUICK_LINKS = [
  { label: "Home", href: "/" },
  { label: "Categories", href: "/categories" },
  { label: "Featured", href: "/categories/featured" },
  { label: "About", href: "/about" },
];

const RADIUS_PRESETS = [
  { label: "0", val: "0px" },
  { label: "4", val: "4px" },
  { label: "10", val: "10px" },
  { label: "16", val: "16px" },
  { label: "Pill", val: "9999px" },
] as const;

const BORDER_WIDTH_PRESETS = ["0px", "1px", "2px", "3px"] as const;

const LINE_HEIGHT_PRESETS = [0.85, 1.0, 1.15, 1.3, 1.5, 1.8] as const;
const LETTER_SPACING_PRESETS = [-2, -1, 0, 1, 2] as const;
const MIN_LINE_HEIGHT = 0.7;
const MAX_LINE_HEIGHT = 2.5;
const MIN_LETTER_SPACING = -4;
const MAX_LETTER_SPACING = 12;

const TEXT_CASE_OPTIONS: ReadonlyArray<{
  value: TextTransform;
  glyph: string;
  label: string;
}> = [
  { value: "uppercase", glyph: "AA", label: "Uppercase" },
  { value: "capitalize", glyph: "Aa", label: "Title case" },
  { value: "lowercase", glyph: "aa", label: "Lowercase" },
  { value: "none", glyph: "—", label: "Default" },
];

export function getCaseTriggerGlyph(value: TextTransform): string {
  if (value === "uppercase") return "AA";
  if (value === "lowercase") return "aa";
  return "Aa";
}

export function getCaseLabel(value: TextTransform): string {
  return TEXT_CASE_OPTIONS.find((o) => o.value === value)?.label ?? "Default";
}

function clampLineHeight(val: number): number {
  return (
    Math.round(Math.min(MAX_LINE_HEIGHT, Math.max(MIN_LINE_HEIGHT, val)) * 100) /
    100
  );
}

function clampLetterSpacing(val: number): number {
  return (
    Math.round(
      Math.min(MAX_LETTER_SPACING, Math.max(MIN_LETTER_SPACING, val)) * 10,
    ) / 10
  );
}

function formatLetterSpacing(val: number): string {
  const rounded = Math.round(val * 10) / 10;
  const numStr = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  return rounded > 0 ? `+${numStr}px` : `${numStr}px`;
}

interface TextCasePopoverProps {
  popoverRef: React.RefObject<HTMLDivElement | null>;
  coords: { top: number; left: number };
  value: TextTransform;
  onChange: (val: TextTransform) => void;
  onClose: () => void;
}

export function TextCasePopover({
  popoverRef,
  coords,
  value,
  onChange,
  onClose,
}: TextCasePopoverProps) {
  return (
    <div
      ref={popoverRef}
      role="dialog"
      aria-label="Text case"
      data-builder-ui="true"
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{
        top: `${coords.top}px`,
        left: `${coords.left}px`,
      }}
      className="fixed w-[min(216px,calc(100vw-24px))] p-2 rounded-[12px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] shadow-xl z-[9999] space-y-1.5"
    >
      <div className="flex items-center justify-between px-1 pt-0.5">
        <span className="text-[11px] font-semibold text-[var(--dash-ink)]">
          Text Case
        </span>
        <button
          type="button"
          aria-label="Close text case menu"
          onClick={onClose}
          className="w-7 h-7 sm:w-6 sm:h-6 rounded-[6px] flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
        >
          <XIcon className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="space-y-0.5">
        {TEXT_CASE_OPTIONS.map((opt) => {
          const active = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={active}
              onClick={() => {
                onChange(
                  active && opt.value !== "none" ? "none" : opt.value,
                );
              }}
              className={`w-full h-9 sm:h-8 px-2 rounded-[8px] flex items-center justify-between gap-2 text-left active:scale-[0.98] transition-[background-color,color,transform] duration-150 ${
                active
                  ? "bg-[var(--dash-surface-inset)] text-[var(--dash-ink)] font-semibold"
                  : "text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] hover:text-[var(--dash-ink)]"
              }`}
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <span
                  className={`w-7 h-6 rounded-[6px] inline-flex items-center justify-center text-[11px] font-semibold tracking-tight shrink-0 ${
                    active
                      ? "bg-[var(--dash-brand)] text-white"
                      : "bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[var(--dash-ink-secondary)]"
                  }`}
                >
                  {opt.glyph}
                </span>
                <span className="text-[11.5px] truncate">{opt.label}</span>
              </span>
              {active && (
                <CheckIcon className="w-3.5 h-3.5 text-[var(--dash-brand)] shrink-0" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface TextSpacingPopoverProps {
  popoverRef: React.RefObject<HTMLDivElement | null>;
  coords: { top: number; left: number };
  lineHeight: number;
  letterSpacing: number;
  onChangeLineHeight: (val: number) => void;
  onChangeLetterSpacing: (val: number) => void;
  onClose: () => void;
}

export function TextSpacingPopover({
  popoverRef,
  coords,
  lineHeight,
  letterSpacing,
  onChangeLineHeight,
  onChangeLetterSpacing,
  onClose,
}: TextSpacingPopoverProps) {
  const clampedLineHeight = clampLineHeight(lineHeight);
  const clampedLetterSpacing = clampLetterSpacing(letterSpacing);

  return (
    <div
      ref={popoverRef}
      role="dialog"
      aria-label="Text line height and letter spacing"
      data-builder-ui="true"
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{
        top: `${coords.top}px`,
        left: `${coords.left}px`,
      }}
      className="fixed w-[min(280px,calc(100vw-24px))] p-3 rounded-[12px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] shadow-xl z-[9999] space-y-3"
    >
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold text-[var(--dash-ink)]">
          Line Height &amp; Spacing
        </span>
        <button
          type="button"
          aria-label="Close spacing editor"
          onClick={onClose}
          className="w-7 h-7 sm:w-6 sm:h-6 rounded-[6px] flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
        >
          <XIcon className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Line Height */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[10.5px] font-medium text-[var(--dash-ink-secondary)]">
            Line height
          </span>
          <span className="px-1.5 py-0.5 rounded-[5px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)] text-[10px] font-mono tabular-nums text-[var(--dash-ink)]">
            {lineHeight.toFixed(2)}
          </span>
        </div>

        <div className="grid grid-cols-6 gap-0.5 p-0.5 rounded-[8px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
          {LINE_HEIGHT_PRESETS.map((preset) => {
            const active = Math.abs(lineHeight - preset) < 0.015;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => onChangeLineHeight(preset)}
                className={`h-8 sm:h-7 rounded-[6px] text-[10.5px] font-medium tabular-nums active:scale-[0.96] transition-[background-color,color,transform] duration-150 ${
                  active
                    ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                    : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                }`}
              >
                {preset}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            title="Decrease line height"
            aria-label="Decrease line height"
            onClick={() =>
              onChangeLineHeight(clampLineHeight(lineHeight - 0.05))
            }
            className="w-7 h-7 sm:w-6 sm:h-6 rounded-[6px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
          >
            <MinusIcon className="w-3 h-3" />
          </button>
          <input
            type="range"
            min={MIN_LINE_HEIGHT}
            max={MAX_LINE_HEIGHT}
            step={0.05}
            aria-label="Line height"
            value={clampedLineHeight}
            onChange={(e) =>
              onChangeLineHeight(clampLineHeight(Number(e.target.value)))
            }
            className="flex-1 accent-[var(--dash-brand)] cursor-pointer"
          />
          <button
            type="button"
            title="Increase line height"
            aria-label="Increase line height"
            onClick={() =>
              onChangeLineHeight(clampLineHeight(lineHeight + 0.05))
            }
            className="w-7 h-7 sm:w-6 sm:h-6 rounded-[6px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
          >
            <PlusIcon className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Letter Spacing */}
      <div className="space-y-1.5 pt-2.5 border-t border-[var(--dash-border)]">
        <div className="flex items-center justify-between">
          <span className="text-[10.5px] font-medium text-[var(--dash-ink-secondary)]">
            Letter spacing
          </span>
          <span className="px-1.5 py-0.5 rounded-[5px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)] text-[10px] font-mono tabular-nums text-[var(--dash-ink)]">
            {formatLetterSpacing(letterSpacing)}
          </span>
        </div>

        <div className="grid grid-cols-5 gap-0.5 p-0.5 rounded-[8px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
          {LETTER_SPACING_PRESETS.map((preset) => {
            const active = Math.abs(letterSpacing - preset) < 0.1;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => onChangeLetterSpacing(preset)}
                className={`h-8 sm:h-7 rounded-[6px] text-[10.5px] font-medium tabular-nums active:scale-[0.96] transition-[background-color,color,transform] duration-150 ${
                  active
                    ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                    : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                }`}
              >
                {preset > 0 ? `+${preset}` : preset}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            title="Decrease letter spacing"
            aria-label="Decrease letter spacing"
            onClick={() =>
              onChangeLetterSpacing(clampLetterSpacing(letterSpacing - 0.5))
            }
            className="w-7 h-7 sm:w-6 sm:h-6 rounded-[6px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
          >
            <MinusIcon className="w-3 h-3" />
          </button>
          <input
            type="range"
            min={MIN_LETTER_SPACING}
            max={MAX_LETTER_SPACING}
            step={0.5}
            aria-label="Letter spacing"
            value={clampedLetterSpacing}
            onChange={(e) =>
              onChangeLetterSpacing(clampLetterSpacing(Number(e.target.value)))
            }
            className="flex-1 accent-[var(--dash-brand)] cursor-pointer"
          />
          <button
            type="button"
            title="Increase letter spacing"
            aria-label="Increase letter spacing"
            onClick={() =>
              onChangeLetterSpacing(clampLetterSpacing(letterSpacing + 0.5))
            }
            className="w-7 h-7 sm:w-6 sm:h-6 rounded-[6px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
          >
            <PlusIcon className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
}

interface ButtonBorderPopoverProps {
  popoverRef: React.RefObject<HTMLDivElement | null>;
  coords: { top: number; left: number };
  radiusPx: number;
  isPill: boolean;
  borderWidth: string;
  borderColorHex: string;
  onChangeRadius: (val: string) => void;
  onChangeBorderWidth: (val: string) => void;
  onChangeBorderColor: (color: string) => void;
  onClose: () => void;
}

export function ButtonBorderPopover({
  popoverRef,
  coords,
  radiusPx,
  isPill,
  borderWidth,
  borderColorHex,
  onChangeRadius,
  onChangeBorderWidth,
  onChangeBorderColor,
  onClose,
}: ButtonBorderPopoverProps) {
  return (
    <div
      ref={popoverRef}
      data-builder-ui="true"
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{
        top: `${coords.top}px`,
        left: `${coords.left}px`,
      }}
      className="fixed w-[min(280px,calc(100vw-24px))] p-3 rounded-[12px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] shadow-xl z-[9999] space-y-2.5"
    >
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold text-[var(--dash-ink)]">
          Button Border &amp; Shape
        </span>
        <button
          type="button"
          aria-label="Close border editor"
          onClick={onClose}
          className="p-1 text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
        >
          <XIcon className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <span className="text-[10.5px] font-medium text-[var(--dash-ink-secondary)]">
            Corner roundness
          </span>
          <span className="text-[10px] font-mono tabular-nums text-[var(--dash-ink)]">
            {isPill ? "Pill" : `${radiusPx}px`}
          </span>
        </div>
        <div className="grid grid-cols-5 gap-0.5 p-0.5 rounded-[8px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
          {RADIUS_PRESETS.map((rad) => {
            const active =
              rad.val === "9999px"
                ? isPill
                : !isPill && radiusPx === parseRadiusPx(rad.val);
            return (
              <button
                key={rad.val}
                type="button"
                onClick={() => onChangeRadius(rad.val)}
                className={`h-7 rounded-[6px] text-[10.5px] font-medium tabular-nums transition-colors ${
                  active
                    ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                    : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                }`}
              >
                {rad.label}
              </button>
            );
          })}
        </div>
        <input
          type="range"
          min={0}
          max={40}
          step={1}
          aria-label="Button corner radius"
          value={isPill ? 40 : Math.min(40, radiusPx)}
          onChange={(e) => {
            const px = Number(e.target.value);
            onChangeRadius(px >= 40 ? "9999px" : `${px}px`);
          }}
          className="w-full accent-[var(--dash-brand)] cursor-pointer"
        />
      </div>

      <div className="space-y-1">
        <span className="block text-[10.5px] font-medium text-[var(--dash-ink-secondary)]">
          Border width
        </span>
        <div className="grid grid-cols-4 gap-0.5 p-0.5 rounded-[8px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
          {BORDER_WIDTH_PRESETS.map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => onChangeBorderWidth(w)}
              className={`h-7 rounded-[6px] text-[10.5px] font-medium tabular-nums transition-colors ${
                borderWidth === w
                  ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                  : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
              }`}
            >
              {w}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between pt-1 border-t border-[var(--dash-border)]">
        <span className="text-[11px] font-medium text-[var(--dash-ink-secondary)]">
          Border color
        </span>
        <ColorPickerPopover
          label="Border color"
          currentColor={borderColorHex}
          onChange={onChangeBorderColor}
        />
      </div>
    </div>
  );
}

interface ButtonLinkPopoverProps {
  popoverRef: React.RefObject<HTMLDivElement | null>;
  coords: { top: number; left: number };
  value: string;
  onChange: (href: string) => void;
  onClose: () => void;
}

export function ButtonLinkPopover({
  popoverRef,
  coords,
  value,
  onChange,
  onClose,
}: ButtonLinkPopoverProps) {
  return (
    <div
      ref={popoverRef}
      data-builder-ui="true"
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{
        top: `${coords.top}px`,
        left: `${coords.left}px`,
      }}
      className="fixed w-[min(260px,calc(100vw-24px))] p-2.5 rounded-[12px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] shadow-xl z-[9999] space-y-2"
    >
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold text-[var(--dash-ink)]">
          Button Destination
        </span>
        <button
          type="button"
          aria-label="Close link editor"
          onClick={onClose}
          className="p-1 text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
        >
          <XIcon className="w-3.5 h-3.5" />
        </button>
      </div>
      <input
        type="text"
        name="quick-bar-button-link"
        aria-label="Button destination URL"
        placeholder="https:// or /categories"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full h-9 sm:h-7 px-2.5 rounded-[7px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[16px] sm:text-[11.5px] font-mono text-[var(--dash-ink)] outline-none focus:border-[var(--dash-brand)]"
      />
      <div className="flex flex-wrap gap-1">
        {QUICK_LINKS.map((q) => (
          <button
            key={q.href}
            type="button"
            onClick={() => {
              onChange(q.href);
              onClose();
            }}
            className="px-2 py-1 rounded-[6px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border-strong)] text-[10.5px] font-medium text-[var(--dash-ink-secondary)] hover:border-[var(--dash-brand)] hover:text-[var(--dash-brand)] transition-colors duration-150"
          >
            {q.label}
          </button>
        ))}
      </div>
    </div>
  );
}
