"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import {
  BoldIcon,
  CaseSensitiveIcon,
  CheckIcon,
  ChevronDownIcon,
  CopyIcon,
  EditIcon,
  EyeIcon,
  EyeOffIcon,
  ItalicIcon,
  LineHeightIcon,
  LinkIcon,
  MinusIcon,
  PlusIcon,
  RefreshCwIcon,
  SquareDashedIcon,
  Trash2Icon,
  UnderlineIcon,
  XIcon,
} from "@/src/components/icons";
import {
  getOS2SectionDynamicSchema,
  resolveOS2SubSectionSchema,
} from "@/src/builder/os2/os2-store-bridge";
import {
  useBuilderStore,
  type TextTransform,
} from "@/src/builder/store/use-builder-store";
import {
  cssColorToHex,
  getNodeRuntimeMetrics,
  subscribeNodeRuntime,
} from "@/src/builder/store/node-runtime-registry";
import ColorPickerPopover from "@/src/builder/utils/color-picker-popover";
import IconPickerPopover from "@/src/builder/utils/icon-picker-popover";
import { getTemplateManifest } from "@/src/templates/manifests";
import type { OS2PageTemplateJson, OS2Scope } from "@/src/templates/os2.types";
import { isOS2Manifest } from "@/src/templates/template.types";

const EMPTY_OS2_PAGE: OS2PageTemplateJson = { sections: {}, order: [] };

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

function getCaseTriggerGlyph(value: TextTransform): string {
  if (value === "uppercase") return "AA";
  if (value === "lowercase") return "aa";
  return "Aa";
}

function getCaseLabel(value: TextTransform): string {
  return TEXT_CASE_OPTIONS.find((o) => o.value === value)?.label ?? "Default";
}

interface TextCasePopoverProps {
  popoverRef: React.RefObject<HTMLDivElement | null>;
  coords: { top: number; left: number };
  value: TextTransform;
  onChange: (val: TextTransform) => void;
  onClose: () => void;
}

function TextCasePopover({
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
const MIN_LINE_HEIGHT = 0.7;
const MAX_LINE_HEIGHT = 2.5;
const MIN_LETTER_SPACING = -4;
const MAX_LETTER_SPACING = 12;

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

interface TextSpacingPopoverProps {
  popoverRef: React.RefObject<HTMLDivElement | null>;
  coords: { top: number; left: number };
  lineHeight: number;
  letterSpacing: number;
  onChangeLineHeight: (val: number) => void;
  onChangeLetterSpacing: (val: number) => void;
  onClose: () => void;
}

function TextSpacingPopover({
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

function parseRadiusPx(raw?: string): number {
  if (!raw) return 40;
  const trimmed = raw.trim();
  if (trimmed === "9999px") return 40;
  const match = trimmed.match(/^(\d+(?:\.\d+)?)/);
  if (!match) return 12;
  const n = parseFloat(match[1]);
  if (!Number.isFinite(n)) return 12;
  return n >= 999 ? 40 : Math.min(48, Math.max(0, Math.round(n)));
}

function isPillRadius(raw?: string): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (trimmed === "9999px") return true;
  const match = trimmed.match(/^(\d+(?:\.\d+)?)/);
  if (!match) return false;
  return parseFloat(match[1]) >= 999;
}

interface FloatingQuickBarProps {
  onOpenInspector?: () => void;
}

export default function FloatingQuickBar({
  onOpenInspector,
}: FloatingQuickBarProps) {
  const selectedBlockId = useBuilderStore((s) => s.selectedBlockId);
  const selectedSectionId = useBuilderStore((s) => s.selectedSectionId);
  const selectedOS2Block = useBuilderStore((s) => s.selectedOS2Block);
  const os2Mode = useBuilderStore((s) => s.os2Mode);
  const os2HeaderGroup = useBuilderStore((s) => s.os2HeaderGroup);
  const os2FooterGroup = useBuilderStore((s) => s.os2FooterGroup);
  const os2PagesByKey = useBuilderStore((s) => s.os2PagesByKey);
  const activePageKey = useBuilderStore((s) => s.activePageKey);
  const activeBreakpoint = useBuilderStore((s) => s.activeBreakpoint);
  const globalBrand = useBuilderStore((s) => s.globalBrand);
  const pageSections = useBuilderStore((s) => s.pageSections);
  const activeTemplateId = useBuilderStore((s) => s.activeTemplateId);

  const fontSize = useBuilderStore((s) =>
    selectedBlockId ? s.fontSize[selectedBlockId] : undefined,
  );
  const lineHeight = useBuilderStore((s) =>
    selectedBlockId ? s.lineHeight[selectedBlockId] : undefined,
  );
  const letterSpacing = useBuilderStore((s) =>
    selectedBlockId ? s.letterSpacing[selectedBlockId] : undefined,
  );
  const textTransform = useBuilderStore((s) =>
    selectedBlockId ? s.textTransform[selectedBlockId] : undefined,
  );
  const textColor = useBuilderStore((s) =>
    selectedBlockId ? s.textColor[selectedBlockId] : undefined,
  );
  const buttonBackground = useBuilderStore((s) =>
    selectedBlockId ? s.buttonBackgrounds?.[selectedBlockId] : undefined,
  );
  const buttonBorderWidth = useBuilderStore((s) =>
    selectedBlockId ? s.buttonBorderWidths?.[selectedBlockId] : undefined,
  );
  const buttonBorderColor = useBuilderStore((s) =>
    selectedBlockId ? s.buttonBorderColors?.[selectedBlockId] : undefined,
  );
  const buttonRadius = useBuilderStore((s) =>
    selectedBlockId ? s.buttonRadii?.[selectedBlockId] : undefined,
  );
  const buttonLink = useBuilderStore((s) =>
    selectedBlockId ? s.buttonLinks?.[selectedBlockId] : undefined,
  );
  const iconConfig = useBuilderStore((s) =>
    selectedBlockId ? s.iconProps?.[selectedBlockId] : undefined,
  );
  const pendingIconPickerId = useBuilderStore((s) => s.pendingIconPickerId);

  const setTextFormat = useBuilderStore((s) => s.setTextFormat);
  const updateFontSize = useBuilderStore((s) => s.updateFontSize);
  const updateLineHeight = useBuilderStore((s) => s.updateLineHeight);
  const updateLetterSpacing = useBuilderStore((s) => s.updateLetterSpacing);
  const updateTextTransform = useBuilderStore((s) => s.updateTextTransform);
  const updateTextColor = useBuilderStore((s) => s.updateTextColor);
  const updateButtonBackground = useBuilderStore(
    (s) => s.updateButtonBackground,
  );
  const updateButtonBorderWidth = useBuilderStore(
    (s) => s.updateButtonBorderWidth,
  );
  const updateButtonBorderColor = useBuilderStore(
    (s) => s.updateButtonBorderColor,
  );
  const updateButtonRadius = useBuilderStore((s) => s.updateButtonRadius);
  const updateButtonLink = useBuilderStore((s) => s.updateButtonLink);
  const updateIconProp = useBuilderStore((s) => s.updateIconProp);
  const updateIconSize = useBuilderStore((s) => s.updateIconSize);
  const requestOpenIconPicker = useBuilderStore(
    (s) => s.requestOpenIconPicker,
  );
  const resetElementGeometry = useBuilderStore((s) => s.resetElementGeometry);
  const deleteElement = useBuilderStore((s) => s.deleteElement);
  const setSelectedBlockId = useBuilderStore((s) => s.setSelectedBlockId);
  const setSelectedSectionId = useBuilderStore((s) => s.setSelectedSectionId);
  const setSelectedOS2Block = useBuilderStore((s) => s.setSelectedOS2Block);
  const setIsEditingText = useBuilderStore((s) => s.setIsEditingText);
  const moveSection = useBuilderStore((s) => s.moveSection);
  const toggleSectionHidden = useBuilderStore((s) => s.toggleSectionHidden);
  const moveOS2Section = useBuilderStore((s) => s.moveOS2Section);
  const duplicateOS2Section = useBuilderStore((s) => s.duplicateOS2Section);
  const toggleOS2SectionDisabled = useBuilderStore(
    (s) => s.toggleOS2SectionDisabled,
  );
  const removeOS2Section = useBuilderStore((s) => s.removeOS2Section);
  const moveOS2Block = useBuilderStore((s) => s.moveOS2Block);
  const duplicateOS2Block = useBuilderStore((s) => s.duplicateOS2Block);
  const toggleOS2BlockDisabled = useBuilderStore(
    (s) => s.toggleOS2BlockDisabled,
  );
  const removeOS2Block = useBuilderStore((s) => s.removeOS2Block);
  const updateOS2BlockStyle = useBuilderStore((s) => s.updateOS2BlockStyle);
  const updateOS2BlockSetting = useBuilderStore((s) => s.updateOS2BlockSetting);

  const [linkPopoverOpen, setLinkPopoverOpen] = useState(false);
  const [borderPopoverOpen, setBorderPopoverOpen] = useState(false);
  const [spacingPopoverOpen, setSpacingPopoverOpen] = useState(false);
  const [casePopoverOpen, setCasePopoverOpen] = useState(false);
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [os2IconPickerKey, setOs2IconPickerKey] = useState<string | null>(null);
  const [popoverCoords, setPopoverCoords] = useState<{
    top: number;
    left: number;
  }>({ top: 0, left: 12 });
  const [borderPopoverCoords, setBorderPopoverCoords] = useState<{
    top: number;
    left: number;
  }>({ top: 0, left: 12 });
  const [spacingPopoverCoords, setSpacingPopoverCoords] = useState<{
    top: number;
    left: number;
  }>({ top: 0, left: 12 });
  const [casePopoverCoords, setCasePopoverCoords] = useState<{
    top: number;
    left: number;
  }>({ top: 0, left: 12 });
  const linkTriggerRef = useRef<HTMLButtonElement>(null);
  const linkPopoverRef = useRef<HTMLDivElement>(null);
  const borderTriggerRef = useRef<HTMLButtonElement>(null);
  const borderPopoverRef = useRef<HTMLDivElement>(null);
  const spacingTriggerRef = useRef<HTMLButtonElement>(null);
  const spacingPopoverRef = useRef<HTMLDivElement>(null);
  const caseTriggerRef = useRef<HTMLButtonElement>(null);
  const casePopoverRef = useRef<HTMLDivElement>(null);

  const metrics = useSyncExternalStore(
    subscribeNodeRuntime,
    () => (selectedBlockId ? getNodeRuntimeMetrics(selectedBlockId) : undefined),
    () => undefined,
  );

  const [prevSelectedBlockId, setPrevSelectedBlockId] =
    useState(selectedBlockId);
  if (prevSelectedBlockId !== selectedBlockId) {
    setPrevSelectedBlockId(selectedBlockId);
    setLinkPopoverOpen(false);
    setBorderPopoverOpen(false);
    setSpacingPopoverOpen(false);
    setCasePopoverOpen(false);
    setIconPickerOpen(false);
  }

  const activeOS2Key = selectedOS2Block
    ? `${selectedOS2Block.scope}:${selectedOS2Block.sectionId}:${selectedOS2Block.blockId}`
    : null;
  const [prevOS2Key, setPrevOS2Key] = useState(activeOS2Key);
  if (prevOS2Key !== activeOS2Key) {
    setPrevOS2Key(activeOS2Key);
    setBorderPopoverOpen(false);
    setSpacingPopoverOpen(false);
    setCasePopoverOpen(false);
  }

  const effectiveIconPickerOpen =
    iconPickerOpen ||
    Boolean(selectedBlockId && pendingIconPickerId === selectedBlockId);
  const effectiveOs2IconPickerOpen =
    (activeOS2Key !== null && os2IconPickerKey === activeOS2Key) ||
    Boolean(activeOS2Key && pendingIconPickerId === activeOS2Key);

  const handleCanvasIconOpenChange = (open: boolean) => {
    if (open) {
      setLinkPopoverOpen(false);
      setBorderPopoverOpen(false);
      setSpacingPopoverOpen(false);
      setCasePopoverOpen(false);
    }
    setIconPickerOpen(open);
    if (pendingIconPickerId) {
      requestOpenIconPicker(null);
    }
  };

  useEffect(() => {
    const handleOpenPicker = (e: Event) => {
      const detail = (e as CustomEvent<{ id?: string }>).detail;
      if (detail?.id && detail.id === selectedBlockId) {
        setIconPickerOpen(true);
      }
    };
    window.addEventListener("builder:open-icon-picker", handleOpenPicker);
    return () =>
      window.removeEventListener("builder:open-icon-picker", handleOpenPicker);
  }, [selectedBlockId]);

  useEffect(() => {
    if (!linkPopoverOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        linkTriggerRef.current?.contains(target) ||
        linkPopoverRef.current?.contains(target)
      ) {
        return;
      }
      setLinkPopoverOpen(false);
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLinkPopoverOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [linkPopoverOpen]);

  useEffect(() => {
    if (!borderPopoverOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        borderTriggerRef.current?.contains(target) ||
        borderPopoverRef.current?.contains(target) ||
        (target instanceof Element &&
          Boolean(target.closest("[data-color-picker-portal='true']")))
      ) {
        return;
      }
      setBorderPopoverOpen(false);
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setBorderPopoverOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [borderPopoverOpen]);

  useEffect(() => {
    if (!spacingPopoverOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        spacingTriggerRef.current?.contains(target) ||
        spacingPopoverRef.current?.contains(target)
      ) {
        return;
      }
      setSpacingPopoverOpen(false);
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSpacingPopoverOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [spacingPopoverOpen]);

  useEffect(() => {
    if (!casePopoverOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        caseTriggerRef.current?.contains(target) ||
        casePopoverRef.current?.contains(target)
      ) {
        return;
      }
      setCasePopoverOpen(false);
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCasePopoverOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [casePopoverOpen]);

  const toggleBorderPopover = () => {
    if (!borderPopoverOpen && borderTriggerRef.current) {
      const rect = borderTriggerRef.current.getBoundingClientRect();
      const popW = Math.min(280, window.innerWidth - 24);
      const popH = 230;
      const left = Math.max(
        12,
        Math.min(window.innerWidth - popW - 12, rect.left),
      );
      const top =
        rect.bottom + popH + 12 < window.innerHeight
          ? rect.bottom + 8
          : Math.max(12, rect.top - popH - 8);
      setBorderPopoverCoords({ top, left });
      setLinkPopoverOpen(false);
      setSpacingPopoverOpen(false);
      setCasePopoverOpen(false);
    }
    setBorderPopoverOpen((prev) => !prev);
  };

  const toggleSpacingPopover = () => {
    if (!spacingPopoverOpen && spacingTriggerRef.current) {
      const rect = spacingTriggerRef.current.getBoundingClientRect();
      const popW = Math.min(280, window.innerWidth - 24);
      const popH = 276;
      const left = Math.max(
        12,
        Math.min(window.innerWidth - popW - 12, rect.left),
      );
      const top =
        rect.bottom + popH + 12 < window.innerHeight
          ? rect.bottom + 8
          : Math.max(12, rect.top - popH - 8);
      setSpacingPopoverCoords({ top, left });
      setLinkPopoverOpen(false);
      setBorderPopoverOpen(false);
      setCasePopoverOpen(false);
      setIconPickerOpen(false);
      setOs2IconPickerKey(null);
    }
    setSpacingPopoverOpen((prev) => !prev);
  };

  const toggleCasePopover = () => {
    if (!casePopoverOpen && caseTriggerRef.current) {
      const rect = caseTriggerRef.current.getBoundingClientRect();
      const popW = Math.min(216, window.innerWidth - 24);
      const popH = 200;
      const left = Math.max(
        12,
        Math.min(window.innerWidth - popW - 12, rect.left),
      );
      const top =
        rect.bottom + popH + 12 < window.innerHeight
          ? rect.bottom + 8
          : Math.max(12, rect.top - popH - 8);
      setCasePopoverCoords({ top, left });
      setLinkPopoverOpen(false);
      setBorderPopoverOpen(false);
      setSpacingPopoverOpen(false);
      setIconPickerOpen(false);
      setOs2IconPickerKey(null);
    }
    setCasePopoverOpen((prev) => !prev);
  };

  // ── SECTION CONTEXTUAL ACTION BAR (when a section is selected, no block active) ──
  const manifest = getTemplateManifest(activeTemplateId);
  const os2Manifest = os2Mode && isOS2Manifest(manifest) ? manifest : null;
  const pageTemplate =
    os2PagesByKey[activePageKey]?.templateJson ?? EMPTY_OS2_PAGE;

  if (!selectedBlockId && !selectedOS2Block && selectedSectionId) {
    if (os2Manifest) {
      const scope: OS2Scope | null = os2HeaderGroup.sections[selectedSectionId]
        ? "header"
        : os2FooterGroup.sections[selectedSectionId]
          ? "footer"
          : pageTemplate.sections[selectedSectionId]
            ? "page"
            : null;
      const scopeContainer =
        scope === "header"
          ? os2HeaderGroup
          : scope === "footer"
            ? os2FooterGroup
            : scope === "page"
              ? pageTemplate
              : null;
      const inst = scopeContainer?.sections[selectedSectionId];
      const dyn = inst
        ? getOS2SectionDynamicSchema(selectedSectionId, inst, os2Manifest)
        : null;
      const subSchema = !dyn
        ? resolveOS2SubSectionSchema(selectedSectionId, os2Manifest, {
            headerGroup: os2HeaderGroup,
            pageTemplate,
            footerGroup: os2FooterGroup,
          })
        : null;
      const sectionLabel =
        dyn?.label || subSchema?.label || selectedSectionId;
      const order = scopeContainer?.order ?? [];
      const index = order.indexOf(selectedSectionId);
      const canReorder = Boolean(
        scope && dyn?.reorderable && index !== -1 && order.length > 1,
      );
      const canDuplicate = Boolean(scope === "page" && dyn?.duplicatable);
      const canDelete = Boolean(
        scope === "page" && order.length > 1 && dyn?.removable !== false,
      );
      const isHiddenSection = Boolean(inst?.disabled);
      const canToggleHide =
        selectedSectionId !== "navbar-1" && inst?.type !== "header-navbar";

      return (
        <div
          data-builder-ui="true"
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          className="sticky top-2 sm:top-2.5 z-[60] mx-auto w-fit max-w-[calc(100vw-16px)] pointer-events-auto"
        >
          <div className="flex flex-nowrap items-center gap-1 px-2 py-1 rounded-[12px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] shadow-md overflow-x-auto no-scrollbar">
            <span className="px-1.5 text-[11.5px] font-semibold text-[var(--dash-ink)] max-w-[130px] truncate shrink-0">
              {sectionLabel}
            </span>

            {canReorder && scope && (
              <>
                <div className="h-4 w-px bg-[var(--dash-border)] mx-0.5 shrink-0" />
                <button
                  type="button"
                  disabled={index <= 0}
                  onClick={() => moveOS2Section(scope, index, index - 1)}
                  title="Move section up"
                  aria-label="Move section up"
                  className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-inset)] hover:text-[var(--dash-ink)] disabled:opacity-35 active:scale-[0.96] transition-[background-color,color,transform] duration-150"
                >
                  <ChevronDownIcon className="w-3.5 h-3.5 rotate-180" />
                </button>
                <button
                  type="button"
                  disabled={index >= order.length - 1}
                  onClick={() => moveOS2Section(scope, index, index + 1)}
                  title="Move section down"
                  aria-label="Move section down"
                  className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-inset)] hover:text-[var(--dash-ink)] disabled:opacity-35 active:scale-[0.96] transition-[background-color,color,transform] duration-150"
                >
                  <ChevronDownIcon className="w-3.5 h-3.5" />
                </button>
              </>
            )}

            {(canDuplicate || canToggleHide || canDelete) && (
              <div className="h-4 w-px bg-[var(--dash-border)] mx-0.5 shrink-0" />
            )}

            {canDuplicate && scope && (
              <button
                type="button"
                onClick={() =>
                  duplicateOS2Section(scope, selectedSectionId, os2Manifest)
                }
                title="Duplicate section"
                aria-label="Duplicate section"
                className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-inset)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
              >
                <CopyIcon className="w-3.5 h-3.5" />
              </button>
            )}

            {canToggleHide && (
              <button
                type="button"
                onClick={() => {
                  if (scope && inst) {
                    toggleOS2SectionDisabled(scope, selectedSectionId);
                  } else {
                    toggleSectionHidden(selectedSectionId);
                  }
                }}
                title={isHiddenSection ? "Show section" : "Hide section"}
                aria-label="Toggle section visibility"
                className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-inset)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
              >
                {isHiddenSection ? (
                  <EyeIcon className="w-3.5 h-3.5" />
                ) : (
                  <EyeOffIcon className="w-3.5 h-3.5" />
                )}
              </button>
            )}

            {onOpenInspector && (
              <button
                type="button"
                onClick={onOpenInspector}
                className="lg:hidden h-8 px-2.5 rounded-[8px] bg-[var(--dash-brand)] hover:bg-[var(--dash-brand-hover)] text-white inline-flex items-center gap-1 text-[11px] font-semibold shrink-0 active:scale-[0.96] transition-[background-color,transform] duration-150"
              >
                <EditIcon className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
            )}

            {canDelete && scope && (
              <span className="ml-0.5 pl-1 border-l border-[var(--dash-border)] inline-flex items-center shrink-0">
                <button
                  type="button"
                  onClick={() => removeOS2Section(scope, selectedSectionId)}
                  title="Remove section"
                  aria-label="Remove section"
                  className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-danger)] hover:bg-[var(--dash-danger)] hover:text-white active:scale-[0.96] transition-[background-color,color,transform] duration-150"
                >
                  <Trash2Icon className="w-3.5 h-3.5" />
                </button>
              </span>
            )}

            <button
              type="button"
              title="Deselect section"
              aria-label="Deselect section"
              onClick={() => setSelectedSectionId(null)}
              className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
            >
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      );
    }

    const schema = manifest.sectionSchemas[selectedSectionId];
    const sectionLabel = schema?.label || selectedSectionId;
    const homeSections = pageSections.home ?? [];
    const index = homeSections.indexOf(selectedSectionId);
    const canReorder = Boolean(schema?.reorderable && index !== -1);

    return (
      <div
        data-builder-ui="true"
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className="sticky top-2 sm:top-2.5 z-[60] mx-auto w-fit max-w-[calc(100vw-16px)] pointer-events-auto"
      >
        <div className="flex flex-nowrap items-center gap-1 px-2 py-1 rounded-[12px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] shadow-md overflow-x-auto no-scrollbar">
          <span className="px-1.5 text-[11.5px] font-semibold text-[var(--dash-ink)] max-w-[130px] truncate shrink-0">
            {sectionLabel}
          </span>

          {canReorder && (
            <>
              <div className="h-4 w-px bg-[var(--dash-border)] mx-0.5 shrink-0" />
              <button
                type="button"
                disabled={index <= 0}
                onClick={() => moveSection("home", index, index - 1)}
                title="Move section up"
                aria-label="Move section up"
                className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-inset)] hover:text-[var(--dash-ink)] disabled:opacity-35 active:scale-[0.96] transition-[background-color,color,transform] duration-150"
              >
                <ChevronDownIcon className="w-3.5 h-3.5 rotate-180" />
              </button>
              <button
                type="button"
                disabled={index >= homeSections.length - 1}
                onClick={() => moveSection("home", index, index + 1)}
                title="Move section down"
                aria-label="Move section down"
                className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-inset)] hover:text-[var(--dash-ink)] disabled:opacity-35 active:scale-[0.96] transition-[background-color,color,transform] duration-150"
              >
                <ChevronDownIcon className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          <div className="h-4 w-px bg-[var(--dash-border)] mx-0.5 shrink-0" />

          {selectedSectionId !== "navbar-1" && (
            <button
              type="button"
              onClick={() => toggleSectionHidden(selectedSectionId)}
              title="Hide or show section"
              aria-label="Toggle section visibility"
              className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-inset)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
            >
              <EyeOffIcon className="w-3.5 h-3.5" />
            </button>
          )}

          {onOpenInspector && (
            <button
              type="button"
              onClick={onOpenInspector}
              className="lg:hidden h-8 px-2.5 rounded-[8px] bg-[var(--dash-brand)] hover:bg-[var(--dash-brand-hover)] text-white inline-flex items-center gap-1 text-[11px] font-semibold shrink-0 active:scale-[0.96] transition-[background-color,transform] duration-150"
            >
              <EditIcon className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
          )}

          <button
            type="button"
            title="Deselect section"
            aria-label="Deselect section"
            onClick={() => setSelectedSectionId(null)}
            className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
          >
            <XIcon className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  // ── OS 2.0 BLOCK CONTEXTUAL ACTION BAR (when an OS 2.0 block is selected) ──
  if (os2Manifest && !selectedBlockId && selectedOS2Block) {
    const scopeContainer =
      selectedOS2Block.scope === "header"
        ? os2HeaderGroup
        : selectedOS2Block.scope === "footer"
          ? os2FooterGroup
          : pageTemplate;
    const section = scopeContainer.sections[selectedOS2Block.sectionId];
    const block = section?.blocks?.[selectedOS2Block.blockId];
    if (!section || !block) return null;

    const secSchema = os2Manifest.os2Sections[section.type];
    const blockSchema = secSchema?.blocks?.find((b) => b.type === block.type);
    const blockLabel = blockSchema?.name || block.type;
    const order = section.blockOrder ?? [];
    const blockIdx = order.indexOf(selectedOS2Block.blockId);
    const blockStyle = block.style ?? {};
    const selectedOS2BlockKey = `${selectedOS2Block.scope}:${selectedOS2Block.sectionId}:${selectedOS2Block.blockId}`;

    const isBold =
      blockStyle.fontWeight === "700" || blockStyle.fontWeight === "600";
    const isItalic = blockStyle.fontStyle === "italic";
    const isUnderline = blockStyle.textDecoration === "underline";
    const currentFontSize =
      typeof blockStyle.fontSize === "number" ? blockStyle.fontSize : 16;
    const currentOS2LineHeight =
      typeof blockStyle.lineHeight === "number" &&
      Number.isFinite(blockStyle.lineHeight)
        ? blockStyle.lineHeight
        : 1.3;
    const currentOS2LetterSpacing =
      typeof blockStyle.letterSpacing === "number" &&
      Number.isFinite(blockStyle.letterSpacing)
        ? blockStyle.letterSpacing
        : 0;
    const currentOS2TextTransform: TextTransform =
      blockStyle.textTransform ?? "none";
    const currentColorHex = cssColorToHex(
      blockStyle.color,
      globalBrand.textColor,
    );
    const isOS2Button = block.type.includes("button");
    const hasIconSetting = Boolean(
      blockSchema?.settings.some(
        (s) => s.id === "icon" || s.type === "icon_picker",
      ),
    );
    const supportsIcon =
      hasIconSetting ||
      typeof blockStyle.iconName === "string" ||
      isOS2Button ||
      block.type.includes("badge") ||
      block.type.includes("feature");
    const activeIconName = String(
      blockStyle.iconName ||
        block.settings?.icon ||
        (isOS2Button ? "none" : "sparkles"),
    );
    const os2BgHex = cssColorToHex(
      blockStyle.backgroundColor,
      cssColorToHex(globalBrand.primaryColor, "#BC5633"),
    );
    const os2BorderColorHex = cssColorToHex(
      blockStyle.borderColor,
      cssColorToHex(globalBrand.primaryColor, "#BC5633"),
    );
    const os2RadiusRaw = blockStyle.borderRadius || "12px";
    const os2RadiusPx = parseRadiusPx(os2RadiusRaw);
    const os2IsPill = isPillRadius(os2RadiusRaw);
    const os2BorderWidth =
      blockStyle.borderWidth ?? (blockStyle.borderColor ? "1px" : "0px");

    return (
      <div
        data-builder-ui="true"
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className="sticky top-2 sm:top-2.5 z-[60] mx-auto w-fit max-w-[calc(100vw-16px)] pointer-events-auto"
      >
        <div className="flex flex-nowrap items-center gap-1 px-2 py-1 rounded-[12px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] shadow-md overflow-x-auto no-scrollbar">
          <span className="px-1.5 text-[11.5px] font-semibold text-[var(--dash-ink)] max-w-[110px] truncate shrink-0">
            {blockLabel}
          </span>

          <div className="h-4 w-px bg-[var(--dash-border)] mx-0.5 shrink-0" />

          <button
            type="button"
            onClick={() =>
              updateOS2BlockStyle(
                selectedOS2Block.scope,
                selectedOS2Block.sectionId,
                selectedOS2Block.blockId,
                { fontWeight: isBold ? "400" : "700" },
              )
            }
            title="Bold"
            aria-label="Toggle bold"
            className={`w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 active:scale-[0.96] transition-[background-color,color,transform] duration-150 ${
              isBold
                ? "bg-[var(--dash-brand)] text-white"
                : "text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-inset)]"
            }`}
          >
            <BoldIcon className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() =>
              updateOS2BlockStyle(
                selectedOS2Block.scope,
                selectedOS2Block.sectionId,
                selectedOS2Block.blockId,
                { fontStyle: isItalic ? "normal" : "italic" },
              )
            }
            title="Italic"
            aria-label="Toggle italic"
            className={`w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 active:scale-[0.96] transition-[background-color,color,transform] duration-150 ${
              isItalic
                ? "bg-[var(--dash-brand)] text-white"
                : "text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-inset)]"
            }`}
          >
            <ItalicIcon className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() =>
              updateOS2BlockStyle(
                selectedOS2Block.scope,
                selectedOS2Block.sectionId,
                selectedOS2Block.blockId,
                { textDecoration: isUnderline ? "none" : "underline" },
              )
            }
            title="Underline"
            aria-label="Toggle underline"
            className={`w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 active:scale-[0.96] transition-[background-color,color,transform] duration-150 ${
              isUnderline
                ? "bg-[var(--dash-brand)] text-white"
                : "text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-inset)]"
            }`}
          >
            <UnderlineIcon className="w-3.5 h-3.5" />
          </button>

          <div className="h-4 w-px bg-[var(--dash-border)] mx-0.5 shrink-0" />

          <button
            type="button"
            onClick={() =>
              updateOS2BlockStyle(
                selectedOS2Block.scope,
                selectedOS2Block.sectionId,
                selectedOS2Block.blockId,
                { fontSize: Math.max(10, currentFontSize - 1) },
              )
            }
            title="Decrease font size"
            aria-label="Decrease font size"
            className="w-7 h-8 sm:w-6 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96]"
          >
            <MinusIcon className="w-3.5 h-3.5" />
          </button>
          <span className="text-[11px] font-mono tabular-nums text-[var(--dash-ink-secondary)] px-1 shrink-0">
            {currentFontSize}px
          </span>
          <button
            type="button"
            onClick={() =>
              updateOS2BlockStyle(
                selectedOS2Block.scope,
                selectedOS2Block.sectionId,
                selectedOS2Block.blockId,
                { fontSize: Math.min(96, currentFontSize + 1) },
              )
            }
            title="Increase font size"
            aria-label="Increase font size"
            className="w-7 h-8 sm:w-6 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96]"
          >
            <PlusIcon className="w-3.5 h-3.5" />
          </button>

          {!isOS2Button && (
            <button
              ref={spacingTriggerRef}
              type="button"
              title="Line height & letter spacing"
              aria-label="Line height and letter spacing"
              aria-haspopup="dialog"
              aria-expanded={spacingPopoverOpen}
              onMouseDown={(e) => e.preventDefault()}
              onClick={toggleSpacingPopover}
              className={`h-8 sm:h-7 px-2 rounded-[7px] inline-flex items-center gap-1 text-[11px] font-medium border shrink-0 active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 ${
                spacingPopoverOpen
                  ? "bg-[var(--dash-brand)] text-white border-[var(--dash-brand)]"
                  : "border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)]"
              }`}
            >
              <LineHeightIcon className="w-3.5 h-3.5" />
              <span className="tabular-nums">
                {currentOS2LineHeight.toFixed(2)}
              </span>
            </button>
          )}

          <button
            ref={caseTriggerRef}
            type="button"
            title={`Text case: ${getCaseLabel(currentOS2TextTransform)}`}
            aria-label={`Text case: ${getCaseLabel(currentOS2TextTransform)}`}
            aria-haspopup="dialog"
            aria-expanded={casePopoverOpen}
            onMouseDown={(e) => e.preventDefault()}
            onClick={toggleCasePopover}
            className={`h-8 sm:h-7 px-2 rounded-[7px] inline-flex items-center gap-0.5 text-[11px] font-semibold border shrink-0 active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 ${
              casePopoverOpen || currentOS2TextTransform !== "none"
                ? "bg-[var(--dash-brand)] text-white border-[var(--dash-brand)]"
                : "border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)]"
            }`}
          >
            <span>{getCaseTriggerGlyph(currentOS2TextTransform)}</span>
            <ChevronDownIcon className="w-3 h-3 opacity-75" />
          </button>

          <ColorPickerPopover
            label="Text color"
            currentColor={currentColorHex}
            onChange={(color) =>
              updateOS2BlockStyle(
                selectedOS2Block.scope,
                selectedOS2Block.sectionId,
                selectedOS2Block.blockId,
                { color },
              )
            }
          />

          {isOS2Button && (
            <>
              <ColorPickerPopover
                label="Button fill"
                currentColor={os2BgHex}
                onChange={(backgroundColor) =>
                  updateOS2BlockStyle(
                    selectedOS2Block.scope,
                    selectedOS2Block.sectionId,
                    selectedOS2Block.blockId,
                    { backgroundColor },
                  )
                }
              />
              <button
                ref={borderTriggerRef}
                type="button"
                title="Button border & corner roundness"
                aria-label="Button border & corner roundness"
                onClick={toggleBorderPopover}
                className={`h-8 sm:h-7 px-2 rounded-[7px] inline-flex items-center gap-1 text-[11px] font-medium border shrink-0 active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 ${
                  borderPopoverOpen
                    ? "bg-[var(--dash-brand)] text-white border-[var(--dash-brand)]"
                    : "border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)]"
                }`}
              >
                <SquareDashedIcon className="w-3.5 h-3.5" />
                <span className="tabular-nums">
                  {os2IsPill ? "Pill" : `${os2RadiusPx}px`}
                </span>
              </button>
            </>
          )}

          {supportsIcon && (
            <IconPickerPopover
              variant="compact"
              allowNone={true}
              label="Icon"
              value={activeIconName}
              open={effectiveOs2IconPickerOpen}
              onOpenChange={(open) => {
                if (open) {
                  setBorderPopoverOpen(false);
                  setSpacingPopoverOpen(false);
                  setCasePopoverOpen(false);
                }
                setOs2IconPickerKey(open ? selectedOS2BlockKey : null);
                if (pendingIconPickerId) requestOpenIconPicker(null);
              }}
              onChange={(name) => {
                if (hasIconSetting) {
                  updateOS2BlockSetting(
                    selectedOS2Block.scope,
                    selectedOS2Block.sectionId,
                    selectedOS2Block.blockId,
                    "icon",
                    name,
                  );
                }
                updateOS2BlockStyle(
                  selectedOS2Block.scope,
                  selectedOS2Block.sectionId,
                  selectedOS2Block.blockId,
                  { iconName: name },
                );
              }}
            />
          )}

          <div className="h-4 w-px bg-[var(--dash-border)] mx-0.5 shrink-0" />

          {blockIdx !== -1 && (
            <>
              <button
                type="button"
                disabled={blockIdx <= 0}
                onClick={() =>
                  moveOS2Block(
                    selectedOS2Block.scope,
                    selectedOS2Block.sectionId,
                    blockIdx,
                    blockIdx - 1,
                  )
                }
                title="Move block up"
                aria-label="Move block up"
                className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-inset)] disabled:opacity-35 active:scale-[0.96]"
              >
                <ChevronDownIcon className="w-3.5 h-3.5 rotate-180" />
              </button>
              <button
                type="button"
                disabled={blockIdx >= order.length - 1}
                onClick={() =>
                  moveOS2Block(
                    selectedOS2Block.scope,
                    selectedOS2Block.sectionId,
                    blockIdx,
                    blockIdx + 1,
                  )
                }
                title="Move block down"
                aria-label="Move block down"
                className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-inset)] disabled:opacity-35 active:scale-[0.96]"
              >
                <ChevronDownIcon className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() =>
              duplicateOS2Block(
                selectedOS2Block.scope,
                selectedOS2Block.sectionId,
                selectedOS2Block.blockId,
              )
            }
            title="Duplicate block"
            aria-label="Duplicate block"
            className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96]"
          >
            <CopyIcon className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() =>
              toggleOS2BlockDisabled(
                selectedOS2Block.scope,
                selectedOS2Block.sectionId,
                selectedOS2Block.blockId,
              )
            }
            title={block.disabled ? "Show block" : "Hide block"}
            aria-label="Toggle block visibility"
            className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96]"
          >
            {block.disabled ? (
              <EyeIcon className="w-3.5 h-3.5" />
            ) : (
              <EyeOffIcon className="w-3.5 h-3.5" />
            )}
          </button>

          {onOpenInspector && (
            <button
              type="button"
              onClick={onOpenInspector}
              className="lg:hidden h-8 px-2.5 rounded-[8px] bg-[var(--dash-brand)] hover:bg-[var(--dash-brand-hover)] text-white inline-flex items-center gap-1 text-[11px] font-semibold shrink-0 active:scale-[0.96] transition-[background-color,transform]"
            >
              <EditIcon className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
          )}

          <span className="ml-0.5 pl-1 border-l border-[var(--dash-border)] inline-flex items-center shrink-0">
            <button
              type="button"
              onClick={() =>
                removeOS2Block(
                  selectedOS2Block.scope,
                  selectedOS2Block.sectionId,
                  selectedOS2Block.blockId,
                )
              }
              title="Delete block"
              aria-label="Delete block"
              className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-danger)] hover:bg-[var(--dash-danger)] hover:text-white active:scale-[0.96] transition-[background-color,color,transform] duration-150"
            >
              <Trash2Icon className="w-3.5 h-3.5" />
            </button>
          </span>

          <button
            type="button"
            title="Deselect block"
            aria-label="Deselect block"
            onClick={() => {
              setSelectedOS2Block(null);
              setBorderPopoverOpen(false);
              setSpacingPopoverOpen(false);
              setCasePopoverOpen(false);
              setOs2IconPickerKey(null);
              if (pendingIconPickerId) requestOpenIconPicker(null);
            }}
            className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96]"
          >
            <XIcon className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Portaled OS 2.0 Text Line Height & Spacing Popover */}
        {!isOS2Button &&
          spacingPopoverOpen &&
          typeof document !== "undefined" &&
          createPortal(
            <TextSpacingPopover
              popoverRef={spacingPopoverRef}
              coords={spacingPopoverCoords}
              lineHeight={currentOS2LineHeight}
              letterSpacing={currentOS2LetterSpacing}
              onChangeLineHeight={(val) =>
                updateOS2BlockStyle(
                  selectedOS2Block.scope,
                  selectedOS2Block.sectionId,
                  selectedOS2Block.blockId,
                  { lineHeight: val },
                )
              }
              onChangeLetterSpacing={(val) =>
                updateOS2BlockStyle(
                  selectedOS2Block.scope,
                  selectedOS2Block.sectionId,
                  selectedOS2Block.blockId,
                  { letterSpacing: val },
                )
              }
              onClose={() => setSpacingPopoverOpen(false)}
            />,
            document.body,
          )}

        {/* Portaled OS 2.0 Text Case Popover */}
        {casePopoverOpen &&
          typeof document !== "undefined" &&
          createPortal(
            <TextCasePopover
              popoverRef={casePopoverRef}
              coords={casePopoverCoords}
              value={currentOS2TextTransform}
              onChange={(val) =>
                updateOS2BlockStyle(
                  selectedOS2Block.scope,
                  selectedOS2Block.sectionId,
                  selectedOS2Block.blockId,
                  { textTransform: val },
                )
              }
              onClose={() => setCasePopoverOpen(false)}
            />,
            document.body,
          )}

        {/* Portaled OS 2.0 Button Border & Roundness Popover */}
        {isOS2Button &&
          borderPopoverOpen &&
          typeof document !== "undefined" &&
          createPortal(
            <div
              ref={borderPopoverRef}
              data-builder-ui="true"
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              style={{
                top: `${borderPopoverCoords.top}px`,
                left: `${borderPopoverCoords.left}px`,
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
                  onClick={() => setBorderPopoverOpen(false)}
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
                    {os2IsPill ? "Pill" : `${os2RadiusPx}px`}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-0.5 p-0.5 rounded-[8px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
                  {RADIUS_PRESETS.map((rad) => {
                    const active =
                      rad.val === "9999px"
                        ? os2IsPill
                        : !os2IsPill && os2RadiusPx === parseRadiusPx(rad.val);
                    return (
                      <button
                        key={rad.val}
                        type="button"
                        onClick={() =>
                          updateOS2BlockStyle(
                            selectedOS2Block.scope,
                            selectedOS2Block.sectionId,
                            selectedOS2Block.blockId,
                            { borderRadius: rad.val },
                          )
                        }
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
                  value={os2IsPill ? 40 : Math.min(40, os2RadiusPx)}
                  onChange={(e) => {
                    const px = Number(e.target.value);
                    updateOS2BlockStyle(
                      selectedOS2Block.scope,
                      selectedOS2Block.sectionId,
                      selectedOS2Block.blockId,
                      { borderRadius: px >= 40 ? "9999px" : `${px}px` },
                    );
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
                      onClick={() =>
                        updateOS2BlockStyle(
                          selectedOS2Block.scope,
                          selectedOS2Block.sectionId,
                          selectedOS2Block.blockId,
                          {
                            borderWidth: w,
                            ...(w !== "0px" && !blockStyle.borderColor
                              ? { borderColor: os2BorderColorHex }
                              : {}),
                          },
                        )
                      }
                      className={`h-7 rounded-[6px] text-[10.5px] font-medium tabular-nums transition-colors ${
                        os2BorderWidth === w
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
                  currentColor={os2BorderColorHex}
                  onChange={(borderColor) =>
                    updateOS2BlockStyle(
                      selectedOS2Block.scope,
                      selectedOS2Block.sectionId,
                      selectedOS2Block.blockId,
                      {
                        borderColor,
                        ...(os2BorderWidth === "0px"
                          ? { borderWidth: "1px" }
                          : {}),
                      },
                    )
                  }
                />
              </div>
            </div>,
            document.body,
          )}
      </div>
    );
  }

  if (!selectedBlockId) return null;

  const isIcon = metrics?.kind === "icon";
  if (isIcon) {
    const activeIconName =
      iconConfig?.name ?? metrics?.iconName ?? metrics?.defaultIconName ?? "sparkles";
    const currentIconSize =
      iconConfig?.size?.[activeBreakpoint] ??
      iconConfig?.size?.desktop ??
      metrics?.iconSize ??
      20;
    const currentIconColor = cssColorToHex(
      iconConfig?.color ?? metrics?.color,
      cssColorToHex(globalBrand.textColor, "#0F0E0D"),
    );
    const currentIconBg =
      iconConfig?.backgroundColor ?? metrics?.backgroundColor ?? "transparent";
    const currentIconBgHex =
      currentIconBg === "transparent"
        ? "transparent"
        : cssColorToHex(currentIconBg, "#FFFFFF");
    const currentRotation = iconConfig?.rotation ?? metrics?.iconRotation ?? 0;

    return (
      <div
        data-builder-ui="true"
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className="sticky top-2 sm:top-2.5 z-[60] mx-auto w-fit max-w-[calc(100vw-16px)] pointer-events-auto"
      >
        <div className="relative flex flex-nowrap items-center gap-1 px-2 py-1 rounded-[12px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] shadow-md overflow-x-auto no-scrollbar">
          <span className="hidden sm:inline-block px-1.5 text-[11px] font-medium text-[var(--dash-ink-tertiary)] max-w-[110px] truncate shrink-0">
            {metrics?.label || selectedBlockId}
          </span>

          <div className="hidden sm:block h-4 w-px bg-[var(--dash-border)] shrink-0" />

          <IconPickerPopover
            variant="compact"
            label="Change Icon"
            value={activeIconName}
            open={effectiveIconPickerOpen}
            onOpenChange={handleCanvasIconOpenChange}
            onChange={(name) => updateIconProp(selectedBlockId, { name })}
          />

          <div className="h-4 w-px bg-[var(--dash-border)] mx-0.5 shrink-0" />

          {/* Icon Size Stepper */}
          <div className="flex items-center gap-0.5 bg-[var(--dash-surface-subtle)] border border-[var(--dash-border-strong)] rounded-[7px] px-1 h-8 sm:h-7 shrink-0">
            <button
              type="button"
              title="Decrease icon size"
              aria-label="Decrease icon size"
              onMouseDown={(e) => {
                e.preventDefault();
                updateIconSize(
                  selectedBlockId,
                  activeBreakpoint,
                  Math.max(12, Math.round(currentIconSize) - 2),
                );
              }}
              className="w-6 h-6 sm:w-5 sm:h-5 flex items-center justify-center rounded text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-transform"
            >
              <MinusIcon className="w-3 h-3" />
            </button>
            <span className="px-1 text-[11px] font-medium tabular-nums text-[var(--dash-ink)]">
              {Math.round(currentIconSize)}
            </span>
            <button
              type="button"
              title="Increase icon size"
              aria-label="Increase icon size"
              onMouseDown={(e) => {
                e.preventDefault();
                updateIconSize(
                  selectedBlockId,
                  activeBreakpoint,
                  Math.min(128, Math.round(currentIconSize) + 2),
                );
              }}
              className="w-6 h-6 sm:w-5 sm:h-5 flex items-center justify-center rounded text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-transform"
            >
              <PlusIcon className="w-3 h-3" />
            </button>
          </div>

          <ColorPickerPopover
            label="Icon color"
            currentColor={currentIconColor}
            onChange={(color) => updateIconProp(selectedBlockId, { color })}
          />

          <ColorPickerPopover
            label="Badge fill"
            currentColor={currentIconBgHex}
            onChange={(backgroundColor) =>
              updateIconProp(selectedBlockId, { backgroundColor })
            }
          />

          <button
            type="button"
            title={`Rotate +45° (currently ${currentRotation}°)`}
            aria-label="Rotate icon 45 degrees"
            onClick={() =>
              updateIconProp(selectedBlockId, {
                rotation: (currentRotation + 45) % 360,
              })
            }
            className="h-8 sm:h-7 px-2 rounded-[7px] inline-flex items-center gap-1 text-[11px] font-medium tabular-nums text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-inset)] hover:text-[var(--dash-ink)] shrink-0 active:scale-[0.96] transition-[background-color,color,transform] duration-150"
          >
            <RefreshCwIcon className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{currentRotation}°</span>
          </button>

          {onOpenInspector && (
            <button
              type="button"
              onClick={onOpenInspector}
              title="Open icon inspector"
              className="lg:hidden h-8 px-2.5 rounded-[8px] bg-[var(--dash-brand)] hover:bg-[var(--dash-brand-hover)] text-white inline-flex items-center gap-1 text-[11px] font-semibold shrink-0 active:scale-[0.96] transition-[background-color,transform]"
            >
              <EditIcon className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
          )}

          <div className="h-4 w-px bg-[var(--dash-border)] mx-0.5 shrink-0" />

          <button
            type="button"
            title="Reset position & size"
            aria-label="Reset position & size"
            onClick={() =>
              resetElementGeometry(selectedBlockId, activeBreakpoint)
            }
            className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
          >
            <RefreshCwIcon className="w-3.5 h-3.5" />
          </button>

          <span className="ml-0.5 pl-1 border-l border-[var(--dash-border)] inline-flex items-center shrink-0">
            <button
              type="button"
              title="Hide icon"
              aria-label="Hide icon"
              onClick={() => deleteElement(selectedBlockId)}
              className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-danger)] hover:bg-[var(--dash-danger)] hover:text-white active:scale-[0.96] transition-[background-color,color,transform] duration-150"
            >
              <Trash2Icon className="w-3.5 h-3.5" />
            </button>
          </span>

          <button
            type="button"
            title="Close bar"
            aria-label="Close bar"
            onClick={() => {
              setSelectedBlockId(null);
              setIconPickerOpen(false);
              if (pendingIconPickerId) requestOpenIconPicker(null);
            }}
            className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
          >
            <XIcon className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  const isButton =
    metrics?.kind === "button" ||
    selectedBlockId.includes("button") ||
    selectedBlockId.includes("cta") ||
    selectedBlockId.includes("btn");
  const formats = metrics?.formats ?? [];
  const currentFontSize =
    fontSize?.[activeBreakpoint] ??
    fontSize?.desktop ??
    metrics?.fontSize ??
    16;
  const currentLineHeight =
    lineHeight?.[activeBreakpoint] ??
    lineHeight?.desktop ??
    metrics?.lineHeight ??
    1.3;
  const currentLetterSpacing =
    letterSpacing?.[activeBreakpoint] ??
    letterSpacing?.desktop ??
    metrics?.letterSpacing ??
    0;
  const currentTextTransform: TextTransform =
    textTransform?.[activeBreakpoint] ?? textTransform?.desktop ?? "none";
  const currentHex = cssColorToHex(
    textColor || metrics?.color,
    cssColorToHex(globalBrand.textColor, "#0F0E0D"),
  );
  const currentButtonBgHex = cssColorToHex(
    buttonBackground || metrics?.backgroundColor,
    cssColorToHex(globalBrand.primaryColor, "#BC5633"),
  );
  const effectiveBorderColorHex = cssColorToHex(
    buttonBorderColor || metrics?.borderColor,
    cssColorToHex(globalBrand.primaryColor, "#BC5633"),
  );
  const effectiveBorderWidth =
    buttonBorderWidth || metrics?.borderWidth || "0px";
  const effectiveButtonRadius =
    buttonRadius || metrics?.borderRadius || "9999px";
  const buttonRadiusPx = parseRadiusPx(effectiveButtonRadius);
  const buttonIsPill = isPillRadius(effectiveButtonRadius);
  const activeButtonIcon =
    iconConfig?.name ?? metrics?.iconName ?? metrics?.defaultIconName ?? "none";

  const toggleLinkPopover = () => {
    if (!linkPopoverOpen && linkTriggerRef.current) {
      const rect = linkTriggerRef.current.getBoundingClientRect();
      const popW = 260;
      const popH = 190;
      const left = Math.max(
        12,
        Math.min(window.innerWidth - popW - 12, rect.left),
      );
      const top =
        rect.bottom + popH + 12 < window.innerHeight
          ? rect.bottom + 8
          : Math.max(12, rect.top - popH - 8);
      setPopoverCoords({ top, left });
      setBorderPopoverOpen(false);
      setSpacingPopoverOpen(false);
      setCasePopoverOpen(false);
    }
    setLinkPopoverOpen((prev) => !prev);
  };

  return (
    <div
      data-builder-ui="true"
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className="sticky top-2 sm:top-2.5 z-[60] mx-auto w-fit max-w-[calc(100vw-16px)] pointer-events-auto"
    >
      <div className="relative flex flex-nowrap items-center gap-1 px-2 py-1 rounded-[12px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] shadow-md overflow-x-auto no-scrollbar">
        <span className="hidden sm:inline-block px-1.5 text-[11px] font-medium text-[var(--dash-ink-tertiary)] max-w-[110px] truncate shrink-0">
          {metrics?.label || selectedBlockId}
        </span>

        <div className="hidden sm:block h-4 w-px bg-[var(--dash-border)] shrink-0" />

        {/* 1-tap Edit Copy */}
        <button
          type="button"
          title="Edit text"
          aria-label="Edit text"
          onClick={() => {
            if (typeof window !== "undefined" && window.innerWidth < 1024 && onOpenInspector) {
              onOpenInspector();
            } else {
              setIsEditingText(true);
            }
          }}
          className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-inset)] hover:text-[var(--dash-brand)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
        >
          <CaseSensitiveIcon className="w-3.5 h-3.5" />
        </button>

        {/* B / I / U */}
        {(
          [
            { fmt: "bold", icon: BoldIcon, title: "Bold" },
            { fmt: "italic", icon: ItalicIcon, title: "Italic" },
            { fmt: "underline", icon: UnderlineIcon, title: "Underline" },
          ] as const
        ).map(({ fmt, icon: Icon, title }) => {
          const active = formats.includes(fmt);
          return (
            <button
              key={fmt}
              type="button"
              title={title}
              aria-label={title}
              onMouseDown={(e) => {
                e.preventDefault();
                setTextFormat(selectedBlockId, fmt, !active);
              }}
              className={`w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 active:scale-[0.96] transition-[background-color,color,transform] duration-150 ${
                active
                  ? "bg-[var(--dash-brand)] text-white"
                  : "text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-inset)] hover:text-[var(--dash-ink)]"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
            </button>
          );
        })}

        <div className="h-4 w-px bg-[var(--dash-border)] mx-0.5 shrink-0" />

        {/* Font size stepper */}
        <div className="flex items-center gap-0.5 bg-[var(--dash-surface-subtle)] border border-[var(--dash-border-strong)] rounded-[7px] px-1 h-8 sm:h-7 shrink-0">
          <button
            type="button"
            title="Decrease font size"
            aria-label="Decrease font size"
            onMouseDown={(e) => {
              e.preventDefault();
              updateFontSize(
                selectedBlockId,
                activeBreakpoint,
                Math.max(10, Math.round(currentFontSize) - 2),
              );
            }}
            className="w-6 h-6 sm:w-5 sm:h-5 flex items-center justify-center rounded text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-transform"
          >
            <MinusIcon className="w-3 h-3" />
          </button>
          <span className="px-1 text-[11px] font-medium tabular-nums text-[var(--dash-ink)]">
            {Math.round(currentFontSize)}
          </span>
          <button
            type="button"
            title="Increase font size"
            aria-label="Increase font size"
            onMouseDown={(e) => {
              e.preventDefault();
              updateFontSize(
                selectedBlockId,
                activeBreakpoint,
                Math.min(120, Math.round(currentFontSize) + 2),
              );
            }}
            className="w-6 h-6 sm:w-5 sm:h-5 flex items-center justify-center rounded text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-transform"
          >
            <PlusIcon className="w-3 h-3" />
          </button>
        </div>

        {/* Line height & letter spacing */}
        {!isButton && (
          <button
            ref={spacingTriggerRef}
            type="button"
            title="Line height & letter spacing"
            aria-label="Line height and letter spacing"
            aria-haspopup="dialog"
            aria-expanded={spacingPopoverOpen}
            onMouseDown={(e) => e.preventDefault()}
            onClick={toggleSpacingPopover}
            className={`h-8 sm:h-7 px-2 rounded-[7px] inline-flex items-center gap-1 text-[11px] font-medium border shrink-0 active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 ${
              spacingPopoverOpen
                ? "bg-[var(--dash-brand)] text-white border-[var(--dash-brand)]"
                : "border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)]"
            }`}
          >
            <LineHeightIcon className="w-3.5 h-3.5" />
            <span className="tabular-nums">{currentLineHeight.toFixed(2)}</span>
          </button>
        )}

        {/* Text case (Uppercase / Title case / Lowercase / Default) */}
        <button
          ref={caseTriggerRef}
          type="button"
          title={`Text case: ${getCaseLabel(currentTextTransform)}`}
          aria-label={`Text case: ${getCaseLabel(currentTextTransform)}`}
          aria-haspopup="dialog"
          aria-expanded={casePopoverOpen}
          onMouseDown={(e) => e.preventDefault()}
          onClick={toggleCasePopover}
          className={`h-8 sm:h-7 px-2 rounded-[7px] inline-flex items-center gap-0.5 text-[11px] font-semibold border shrink-0 active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 ${
            casePopoverOpen || currentTextTransform !== "none"
              ? "bg-[var(--dash-brand)] text-white border-[var(--dash-brand)]"
              : "border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)]"
          }`}
        >
          <span>{getCaseTriggerGlyph(currentTextTransform)}</span>
          <ChevronDownIcon className="w-3 h-3 opacity-75" />
        </button>

        {/* Text color */}
        <ColorPickerPopover
          label="Text color"
          currentColor={currentHex}
          onChange={(color) => updateTextColor(selectedBlockId, color)}
        />

        {/* Button Quick Controls: Fill Color, Border & Roundness, Icon, Link */}
        {isButton && (
          <>
            <ColorPickerPopover
              label="Button fill"
              currentColor={currentButtonBgHex}
              onChange={(color) =>
                updateButtonBackground(selectedBlockId, color)
              }
            />

            <button
              ref={borderTriggerRef}
              type="button"
              title="Button border & corner roundness"
              aria-label="Button border & corner roundness"
              onClick={toggleBorderPopover}
              className={`h-8 sm:h-7 px-2 rounded-[7px] inline-flex items-center gap-1 text-[11px] font-medium border shrink-0 active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 ${
                borderPopoverOpen
                  ? "bg-[var(--dash-brand)] text-white border-[var(--dash-brand)]"
                  : "border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)]"
              }`}
            >
              <SquareDashedIcon className="w-3.5 h-3.5" />
              <span className="tabular-nums">
                {buttonIsPill ? "Pill" : `${buttonRadiusPx}px`}
              </span>
            </button>

            <IconPickerPopover
              variant="compact"
              allowNone={true}
              label="Button icon"
              value={activeButtonIcon}
              open={effectiveIconPickerOpen}
              onOpenChange={handleCanvasIconOpenChange}
              onChange={(name) => updateIconProp(selectedBlockId, { name })}
            />

            {metrics?.supportsLink !== false && (
              <button
                ref={linkTriggerRef}
                type="button"
                title="Edit button destination link"
                onClick={toggleLinkPopover}
                className={`h-8 sm:h-7 px-2 rounded-[7px] inline-flex items-center gap-1 text-[11px] font-medium border shrink-0 active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 ${
                  linkPopoverOpen || buttonLink
                    ? "bg-[var(--dash-brand)] text-white border-[var(--dash-brand)]"
                    : "border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)]"
                }`}
              >
                <LinkIcon className="w-3.5 h-3.5" />
                <span className="hidden md:inline max-w-[80px] truncate">
                  {buttonLink || "Link"}
                </span>
              </button>
            )}
          </>
        )}

        {/* Open Inspector Sheet */}
        {onOpenInspector && (
          <button
            type="button"
            onClick={onOpenInspector}
            title="Open element inspector"
            className="lg:hidden h-8 px-2.5 rounded-[8px] bg-[var(--dash-brand)] hover:bg-[var(--dash-brand-hover)] text-white inline-flex items-center gap-1 text-[11px] font-semibold shrink-0 active:scale-[0.96] transition-[background-color,transform]"
          >
            <EditIcon className="w-3.5 h-3.5" />
            <span>Edit</span>
          </button>
        )}

        <div className="h-4 w-px bg-[var(--dash-border)] mx-0.5 shrink-0" />

        <button
          type="button"
          title="Reset position & size"
          aria-label="Reset position & size"
          onClick={() =>
            resetElementGeometry(selectedBlockId, activeBreakpoint)
          }
          className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
        >
          <RefreshCwIcon className="w-3.5 h-3.5" />
        </button>

        <span className="ml-0.5 pl-1 border-l border-[var(--dash-border)] inline-flex items-center shrink-0">
          <button
            type="button"
            title="Hide element"
            aria-label="Hide element"
            onClick={() => deleteElement(selectedBlockId)}
            className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-danger)] hover:bg-[var(--dash-danger)] hover:text-white active:scale-[0.96] transition-[background-color,color,transform] duration-150"
          >
            <Trash2Icon className="w-3.5 h-3.5" />
          </button>
        </span>

        <button
          type="button"
          title="Close bar"
          aria-label="Close bar"
          onClick={() => {
            setIsEditingText(false);
            setSelectedBlockId(null);
            setLinkPopoverOpen(false);
            setBorderPopoverOpen(false);
            setSpacingPopoverOpen(false);
            setCasePopoverOpen(false);
            setIconPickerOpen(false);
            if (pendingIconPickerId) requestOpenIconPicker(null);
          }}
          className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
        >
          <XIcon className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Portaled Text Line Height & Spacing Popover */}
      {!isButton &&
        spacingPopoverOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <TextSpacingPopover
            popoverRef={spacingPopoverRef}
            coords={spacingPopoverCoords}
            lineHeight={currentLineHeight}
            letterSpacing={currentLetterSpacing}
            onChangeLineHeight={(val) =>
              updateLineHeight(selectedBlockId, activeBreakpoint, val)
            }
            onChangeLetterSpacing={(val) =>
              updateLetterSpacing(selectedBlockId, activeBreakpoint, val)
            }
            onClose={() => setSpacingPopoverOpen(false)}
          />,
          document.body,
        )}

      {/* Portaled Text Case Popover */}
      {casePopoverOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <TextCasePopover
            popoverRef={casePopoverRef}
            coords={casePopoverCoords}
            value={currentTextTransform}
            onChange={(val) =>
              updateTextTransform(selectedBlockId, activeBreakpoint, val)
            }
            onClose={() => setCasePopoverOpen(false)}
          />,
          document.body,
        )}

      {/* Portaled Button Border & Roundness Popover */}
      {isButton &&
        borderPopoverOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={borderPopoverRef}
            data-builder-ui="true"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            style={{
              top: `${borderPopoverCoords.top}px`,
              left: `${borderPopoverCoords.left}px`,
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
                onClick={() => setBorderPopoverOpen(false)}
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
                  {buttonIsPill ? "Pill" : `${buttonRadiusPx}px`}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-0.5 p-0.5 rounded-[8px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
                {RADIUS_PRESETS.map((r) => {
                  const active =
                    r.val === "9999px"
                      ? buttonIsPill
                      : !buttonIsPill && buttonRadiusPx === parseRadiusPx(r.val);
                  return (
                    <button
                      key={r.val}
                      type="button"
                      onClick={() => updateButtonRadius(selectedBlockId, r.val)}
                      className={`h-7 rounded-[6px] text-[10.5px] font-medium tabular-nums transition-colors ${
                        active
                          ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                          : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                      }`}
                    >
                      {r.label}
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
                value={buttonIsPill ? 40 : Math.min(40, buttonRadiusPx)}
                onChange={(e) => {
                  const px = Number(e.target.value);
                  updateButtonRadius(
                    selectedBlockId,
                    px >= 40 ? "9999px" : `${px}px`,
                  );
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
                    onClick={() => {
                      updateButtonBorderWidth(selectedBlockId, w);
                      if (w !== "0px" && !buttonBorderColor) {
                        updateButtonBorderColor(
                          selectedBlockId,
                          effectiveBorderColorHex,
                        );
                      }
                    }}
                    className={`h-7 rounded-[6px] text-[10.5px] font-medium tabular-nums transition-colors ${
                      effectiveBorderWidth === w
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
                currentColor={effectiveBorderColorHex}
                onChange={(c) => {
                  updateButtonBorderColor(selectedBlockId, c);
                  if (effectiveBorderWidth === "0px") {
                    updateButtonBorderWidth(selectedBlockId, "1px");
                  }
                }}
              />
            </div>
          </div>,
          document.body,
        )}

      {/* Portaled Button Link Popover (viewport-clamped, never clipped on mobile) */}
      {isButton &&
        linkPopoverOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={linkPopoverRef}
            data-builder-ui="true"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            style={{
              top: `${popoverCoords.top}px`,
              left: `${popoverCoords.left}px`,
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
                onClick={() => setLinkPopoverOpen(false)}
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
              value={buttonLink || ""}
              onChange={(e) =>
                updateButtonLink(selectedBlockId, e.target.value)
              }
              className="w-full h-9 sm:h-7 px-2.5 rounded-[7px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[16px] sm:text-[11.5px] font-mono text-[var(--dash-ink)] outline-none focus:border-[var(--dash-brand)]"
            />
            <div className="flex flex-wrap gap-1">
              {QUICK_LINKS.map((q) => (
                <button
                  key={q.href}
                  type="button"
                  onClick={() => {
                    updateButtonLink(selectedBlockId, q.href);
                    setLinkPopoverOpen(false);
                  }}
                  className="px-2 py-1 rounded-[6px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border-strong)] text-[10.5px] font-medium text-[var(--dash-ink-secondary)] hover:border-[var(--dash-brand)] hover:text-[var(--dash-brand)] transition-colors duration-150"
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
