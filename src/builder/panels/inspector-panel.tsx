"use client";

import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  AlignCenterIcon,
  AlignLeftIcon,
  AlignRightIcon,
  BoldIcon,
  ChevronDownIcon,
  CopyIcon,
  EyeIcon,
  EyeOffIcon,
  ImageIcon,
  ItalicIcon,
  LinkIcon,
  Loader2Icon,
  MinusIcon,
  PlusIcon,
  RefreshCwIcon,
  Trash2Icon,
  UnderlineIcon,
  UploadIcon,
  XIcon,
} from "@/src/components/icons";
import type { StoreCatalogData } from "@/src/actions/store-catalog.actions";
import { SettingFieldControl } from "@/src/builder/os2/os2-schema-inspector";
import {
  getOS2SectionDynamicSchema,
  resolveOS2SubSectionSchema,
  type OS2SelectedBlockTarget,
} from "@/src/builder/os2/os2-store-bridge";
import { useBuilderStore } from "@/src/builder/store/use-builder-store";
import {
  cssColorToHex,
  getNodeRuntimeMetrics,
  subscribeNodeRuntime,
} from "@/src/builder/store/node-runtime-registry";
import type {
  OS2PageTemplateJson,
  OS2Scope,
  OS2SectionInstance,
} from "@/src/templates/os2.types";
import {
  isOS2Manifest,
  type SectionControlDef,
  type SectionSchema,
  type SectionSubSectionDef,
} from "@/src/templates/template.types";
import { getTemplateManifest } from "@/src/templates/manifests";
import {
  OVERLAY_SETTING_KEYS,
  type OverlayHoverEffect,
  type OverlayType,
} from "@/src/storefront-core/overlay-config";
import OverlaySettingsControl from "@/src/builder/utils/overlay-settings-control";
import { PAGE_REGISTRY } from "@/src/builder/page-registry";
import ColorPickerPopover from "@/src/builder/utils/color-picker-popover";
import IconPickerPopover from "@/src/builder/utils/icon-picker-popover";
import NavbarHeightControl from "@/src/builder/utils/navbar-height-control";
import { NAVBAR_HEIGHT_DEFAULT } from "@/src/storefront-core/layout-utils";
import { getIconComponent, getIconEntry } from "@/src/builder/icon-registry";
import { RegistryIcon } from "@/src/builder/registry-icon";
import { useToast } from "@/src/context/toast-context";

const EMPTY_OS2_CONTAINER: OS2PageTemplateJson = { sections: {}, order: [] };

interface InspectorPanelProps {
  activePage: string;
  onCollapse?: () => void;
  catalog?: StoreCatalogData | null;
  customPageRoutes?: { label: string; href: string }[];
  focusedField?: { key: string; nonce: number } | null;
}

const FONT_FAMILY_OPTIONS = [
  { value: "", label: "Inherit Brand Font" },
  { value: "Inter, sans-serif", label: "Inter" },
  {
    value: "'Plus Jakarta Sans', Inter, sans-serif",
    label: "Plus Jakarta Sans",
  },
  { value: "'Playfair Display', serif", label: "Playfair Display" },
  { value: "'DM Sans', Inter, sans-serif", label: "DM Sans" },
  { value: "'Space Grotesk', sans-serif", label: "Space Grotesk" },
  { value: "'Merriweather', serif", label: "Merriweather" },
  { value: "system-ui, -apple-system, sans-serif", label: "System UI" },
  { value: "ui-monospace, SFMono-Regular, monospace", label: "Monospace" },
];

const QUICK_ROUTES = [
  { label: "Home", href: "/" },
  { label: "Categories", href: "/categories" },
  { label: "Featured", href: "/categories/featured" },
  { label: "New Arrivals", href: "/categories/new-arrivals" },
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

const NOOP_METRICS = undefined;
const EMPTY_SECTION_PROPS = {} as NonNullable<
  ReturnType<typeof useBuilderStore.getState>["sectionProps"][string]
>;

function SubSectionTabs({
  subSections,
  activeCardId,
  onSelect,
}: {
  subSections: SectionSubSectionDef[];
  activeCardId: string;
  onSelect: (cardId: string) => void;
}) {
  return (
    <div
      className="grid gap-1 p-0.5 rounded-[8px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]"
      style={{
        gridTemplateColumns: `repeat(${Math.min(Math.max(subSections.length, 1), 4)}, minmax(0, 1fr))`,
      }}
    >
      {subSections.map((card) => {
        const active = activeCardId === card.id;
        return (
          <button
            key={card.id}
            type="button"
            onClick={() => onSelect(card.id)}
            className={`h-8 lg:h-7 rounded-[6px] text-[11px] font-medium active:scale-[0.96] transition-[background-color,color,transform] duration-150 ${
              active
                ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
            }`}
          >
            {card.shortLabel}
          </button>
        );
      })}
    </div>
  );
}

function SectionHeader({
  title,
  action,
}: {
  title: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-2 pb-1">
      <span className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--dash-ink-tertiary)]">
        {title}
      </span>
      {action}
    </div>
  );
}

function NumericField({
  label,
  value,
  placeholder,
  step = 1,
  min,
  max,
  suffix,
  onChange,
}: {
  label: string;
  value: number | "";
  placeholder?: string;
  step?: number;
  min?: number;
  max?: number;
  suffix?: string;
  onChange: (val: number) => void;
}) {
  return (
    <label className="flex items-center gap-1.5 h-9 lg:h-8 px-2.5 lg:px-2 rounded-[8px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] focus-within:border-[var(--dash-brand)] transition-colors duration-150">
      <span className="text-[10.5px] font-medium text-[var(--dash-ink-tertiary)] select-none shrink-0">
        {label}
      </span>
      <input
        type="number"
        step={step}
        min={min}
        max={max}
        value={value}
        placeholder={placeholder}
        onChange={(e) => {
          const parsed = parseFloat(e.target.value);
          if (Number.isFinite(parsed)) {
            onChange(parsed);
          }
        }}
        className="w-full min-w-0 bg-[var(--dash-surface)] text-right text-[16px] lg:text-[11.5px] font-medium tabular-nums text-[var(--dash-ink)] outline-none placeholder:text-[var(--dash-ink-tertiary)]"
      />
      {suffix && (
        <span className="text-[10px] text-[var(--dash-ink-tertiary)] shrink-0">
          {suffix}
        </span>
      )}
    </label>
  );
}

function ElementInspector({ blockId }: { blockId: string }) {
  const { showToast } = useToast();
  const activeBreakpoint = useBuilderStore((s) => s.activeBreakpoint);
  const globalBrand = useBuilderStore((s) => s.globalBrand);

  const positions = useBuilderStore((s) => s.positions[blockId]);
  const sizes = useBuilderStore((s) => s.sizes[blockId]);
  const textAlign = useBuilderStore((s) => s.textAlign[blockId]);
  const zIndex = useBuilderStore((s) => s.zIndex[blockId]);
  const fontFamily = useBuilderStore((s) => s.fontFamily[blockId]);
  const fontSize = useBuilderStore((s) => s.fontSize[blockId]);
  const textTransform = useBuilderStore((s) => s.textTransform[blockId]);
  const lineHeight = useBuilderStore((s) => s.lineHeight[blockId]);
  const letterSpacing = useBuilderStore((s) => s.letterSpacing[blockId]);
  const textColor = useBuilderStore((s) => s.textColor[blockId]);
  const buttonBackground = useBuilderStore(
    (s) => s.buttonBackgrounds?.[blockId],
  );
  const buttonBorderWidth = useBuilderStore(
    (s) => s.buttonBorderWidths?.[blockId],
  );
  const buttonBorderColor = useBuilderStore(
    (s) => s.buttonBorderColors?.[blockId],
  );
  const buttonRadius = useBuilderStore((s) => s.buttonRadii?.[blockId]);
  const buttonLink = useBuilderStore((s) => s.buttonLinks?.[blockId]);
  const iconConfig = useBuilderStore((s) => s.iconProps?.[blockId]);

  const setSelectedBlockId = useBuilderStore((s) => s.setSelectedBlockId);
  const storedContent = useBuilderStore((s) => {
    if (s.activeBreakpoint === "mobile" && blockId in s.mobileContent) {
      return s.mobileContent[blockId];
    }
    return s.content[blockId];
  });
  const hasMobileCopyOverride = useBuilderStore(
    (s) => s.activeBreakpoint === "mobile" && blockId in s.mobileContent,
  );
  const updateContent = useBuilderStore((s) => s.updateContent);
  const clearMobileContent = useBuilderStore((s) => s.clearMobileContent);
  const updatePosition = useBuilderStore((s) => s.updatePosition);
  const updateSize = useBuilderStore((s) => s.updateSize);
  const updateTextAlign = useBuilderStore((s) => s.updateTextAlign);
  const updateZIndex = useBuilderStore((s) => s.updateZIndex);
  const setZIndex = useBuilderStore((s) => s.setZIndex);
  const updateFontFamily = useBuilderStore((s) => s.updateFontFamily);
  const updateFontSize = useBuilderStore((s) => s.updateFontSize);
  const setTextFormat = useBuilderStore((s) => s.setTextFormat);
  const updateTextTransform = useBuilderStore((s) => s.updateTextTransform);
  const updateLineHeight = useBuilderStore((s) => s.updateLineHeight);
  const updateLetterSpacing = useBuilderStore((s) => s.updateLetterSpacing);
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
  const deleteElement = useBuilderStore((s) => s.deleteElement);
  const resetElementGeometry = useBuilderStore((s) => s.resetElementGeometry);
  const resetElementStyles = useBuilderStore((s) => s.resetElementStyles);

  const [showAdvancedType, setShowAdvancedType] = useState(false);
  const [showLayoutControls, setShowLayoutControls] = useState(false);

  const metrics = useSyncExternalStore(
    subscribeNodeRuntime,
    () => getNodeRuntimeMetrics(blockId),
    () => NOOP_METRICS,
  );

  const schemaReadOnly = useBuilderStore((s) => {
    const manifest = getTemplateManifest(s.activeTemplateId);
    if (s.os2Mode && isOS2Manifest(manifest)) {
      const containers = [
        s.os2HeaderGroup,
        s.os2PagesByKey[s.activePageKey]?.templateJson,
        s.os2FooterGroup,
      ];
      for (const c of containers) {
        if (!c) continue;
        for (const secId of c.order) {
          const dyn = getOS2SectionDynamicSchema(secId, c.sections[secId], manifest);
          const match = dyn?.editableNodes.find((n) => n.id === blockId);
          if (match) return Boolean(match.readOnly);
        }
      }
    }
    return false;
  });

  const isReadOnly = Boolean(metrics?.readOnly || schemaReadOnly);
  const blockContent = isReadOnly
    ? (metrics?.defaultText ?? "")
    : (storedContent ?? metrics?.defaultText ?? "");
  const isIcon = metrics?.kind === "icon";
  const isButton =
    !isIcon &&
    (metrics?.kind === "button" ||
      blockId.includes("button") ||
      blockId.includes("cta") ||
      blockId.includes("btn"));
  const supportsLink = isButton && metrics?.supportsLink !== false;
  const pos = positions?.[activeBreakpoint];
  const size = sizes?.[activeBreakpoint];
  const align =
    textAlign?.[activeBreakpoint] ?? textAlign?.desktop ?? "left";
  const currentSize =
    fontSize?.[activeBreakpoint] ??
    fontSize?.desktop ??
    metrics?.fontSize ??
    16;
  const currentTransform =
    textTransform?.[activeBreakpoint] ?? textTransform?.desktop ?? "none";
  const currentLineHeight =
    lineHeight?.[activeBreakpoint] ??
    lineHeight?.desktop ??
    metrics?.lineHeight ??
    1.4;
  const currentLetterSpacing =
    letterSpacing?.[activeBreakpoint] ??
    letterSpacing?.desktop ??
    metrics?.letterSpacing ??
    0;
  const effectiveFormats = metrics?.formats ?? [];
  const brandPrimaryHex = cssColorToHex(globalBrand.primaryColor, "#BC5633");
  const brandInkHex = cssColorToHex(globalBrand.textColor, "#0F0E0D");
  const currentColorHex = cssColorToHex(
    textColor || metrics?.color,
    isButton ? "#FFFFFF" : brandInkHex,
  );
  const currentButtonBgHex = cssColorToHex(
    buttonBackground || metrics?.backgroundColor,
    brandPrimaryHex,
  );
  const effectiveBorderColorHex = cssColorToHex(
    buttonBorderColor || metrics?.borderColor,
    brandPrimaryHex,
  );
  const effectiveBorderWidth = buttonBorderWidth || metrics?.borderWidth || "0px";
  const effectiveButtonRadius = buttonRadius || metrics?.borderRadius || "9999px";
  const buttonRadiusPx = parseRadiusPx(effectiveButtonRadius);
  const buttonIsPill = isPillRadius(effectiveButtonRadius);
  const activeButtonIcon =
    iconConfig?.name ?? metrics?.iconName ?? metrics?.defaultIconName ?? "none";
  const currentZ = zIndex ?? 20;

  const applyButtonPreset = (
    preset: "solid" | "outline" | "soft" | "ghost",
  ) => {
    if (preset === "solid") {
      updateButtonBackground(blockId, brandPrimaryHex);
      updateTextColor(blockId, "#FFFFFF");
      updateButtonBorderWidth(blockId, "0px");
      updateButtonBorderColor(blockId, brandPrimaryHex);
      return;
    }
    if (preset === "outline") {
      updateButtonBackground(blockId, "transparent");
      updateTextColor(blockId, brandPrimaryHex);
      updateButtonBorderWidth(blockId, "2px");
      updateButtonBorderColor(blockId, brandPrimaryHex);
      return;
    }
    if (preset === "soft") {
      updateButtonBackground(blockId, "#F5E9E3");
      updateTextColor(blockId, brandPrimaryHex);
      updateButtonBorderWidth(blockId, "0px");
      updateButtonBorderColor(blockId, brandPrimaryHex);
      return;
    }
    updateButtonBackground(blockId, "transparent");
    updateTextColor(blockId, brandInkHex);
    updateButtonBorderWidth(blockId, "1px");
    updateButtonBorderColor(blockId, "#D1D5DB");
  };

  const buttonSection = isButton ? (
    <div className="p-3 space-y-3">
      <SectionHeader
        title={supportsLink ? "Button Style & Link" : "Button Style"}
        action={
          <button
            type="button"
            onClick={() => resetElementStyles(blockId)}
            title="Reset custom button styling"
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-brand)] transition-colors duration-150"
          >
            <RefreshCwIcon className="w-3 h-3" />
            <span>Reset</span>
          </button>
        }
      />

      {supportsLink && (
        <div className="space-y-1.5">
          <label className="block space-y-1">
            <span className="text-[10.5px] font-medium text-[var(--dash-ink-tertiary)]">
              Destination URL
            </span>
            <div className="relative flex items-center">
              <LinkIcon className="w-3.5 h-3.5 text-[var(--dash-ink-tertiary)] absolute left-2.5 pointer-events-none" />
              <input
                type="text"
                name={`button-link-${blockId}`}
                placeholder="/categories or https://…"
                value={buttonLink || ""}
                onChange={(e) => updateButtonLink(blockId, e.target.value)}
                className="w-full h-9 lg:h-8 pl-8 pr-2.5 rounded-[8px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[16px] lg:text-[11.5px] font-mono text-[var(--dash-ink)] outline-none focus:border-[var(--dash-brand)]"
              />
            </div>
          </label>

          <div className="flex flex-wrap gap-1">
            {QUICK_ROUTES.map((route) => {
              const active = buttonLink === route.href;
              return (
                <button
                  key={route.href}
                  type="button"
                  onClick={() => updateButtonLink(blockId, route.href)}
                  className={`px-2 py-1 lg:py-0.5 rounded-[6px] text-[10.5px] font-medium border active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 ${
                    active
                      ? "bg-[var(--dash-brand)] text-white border-[var(--dash-brand)]"
                      : "bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)] hover:border-[var(--dash-brand)] hover:text-[var(--dash-brand)]"
                  }`}
                >
                  {route.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 1-Tap Style Presets */}
      <div className="space-y-1">
        <span className="block text-[10.5px] text-[var(--dash-ink-tertiary)]">
          Quick Style Preset
        </span>
        <div className="grid grid-cols-4 gap-1">
          {(
            [
              { id: "solid", label: "Solid" },
              { id: "outline", label: "Outline" },
              { id: "soft", label: "Soft" },
              { id: "ghost", label: "Ghost" },
            ] as const
          ).map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyButtonPreset(preset.id)}
              className="h-8 lg:h-7 rounded-[7px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] hover:border-[var(--dash-brand)] hover:bg-[var(--dash-surface-subtle)] text-[11px] font-medium text-[var(--dash-ink-secondary)] active:scale-[0.96] transition-[border-color,color,transform] duration-150"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Button Colors */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11.5px] font-medium text-[var(--dash-ink-secondary)]">
            Fill color
          </span>
          <div className="flex items-center gap-1.5">
            {buttonBackground === "transparent" ? (
              <span className="text-[10.5px] text-[var(--dash-ink-tertiary)]">
                Transparent
              </span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  updateButtonBackground(blockId, "transparent");
                  if (effectiveBorderWidth === "0px") {
                    updateButtonBorderWidth(blockId, "1px");
                    updateButtonBorderColor(blockId, brandInkHex);
                  }
                }}
                className="text-[10.5px] font-medium text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
              >
                Make outline
              </button>
            )}
            <ColorPickerPopover
              label="Button fill"
              currentColor={currentButtonBgHex}
              onChange={(c) => updateButtonBackground(blockId, c)}
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-[11.5px] font-medium text-[var(--dash-ink-secondary)]">
            Label color
          </span>
          <div className="flex items-center gap-1.5">
            <span className="text-[10.5px] font-mono tabular-nums text-[var(--dash-ink-tertiary)]">
              {currentColorHex}
            </span>
            <ColorPickerPopover
              label="Label color"
              currentColor={currentColorHex}
              onChange={(c) => updateTextColor(blockId, c)}
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-[11.5px] font-medium text-[var(--dash-ink-secondary)]">
            Border color
          </span>
          <div className="flex items-center gap-1.5">
            <span className="text-[10.5px] font-mono tabular-nums text-[var(--dash-ink-tertiary)]">
              {effectiveBorderColorHex}
            </span>
            <ColorPickerPopover
              label="Border color"
              currentColor={effectiveBorderColorHex}
              onChange={(c) => {
                updateButtonBorderColor(blockId, c);
                if (effectiveBorderWidth === "0px") {
                  updateButtonBorderWidth(blockId, "1px");
                }
              }}
            />
          </div>
        </div>
      </div>

      {/* Border width */}
      <div className="space-y-1">
        <span className="block text-[10.5px] font-medium text-[var(--dash-ink-tertiary)]">
          Border Width
        </span>
        <div className="grid grid-cols-4 gap-0.5 p-0.5 rounded-[8px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
          {BORDER_WIDTH_PRESETS.map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => {
                updateButtonBorderWidth(blockId, w);
                if (w !== "0px" && !buttonBorderColor) {
                  updateButtonBorderColor(blockId, effectiveBorderColorHex);
                }
              }}
              className={`h-8 lg:h-6 rounded-[6px] text-[10.5px] font-medium tabular-nums transition-colors duration-150 ${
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

      {/* Corner Roundness (presets + continuous slider) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10.5px] font-medium text-[var(--dash-ink-tertiary)]">
            Corner Roundness
          </span>
          <span className="px-1.5 py-0.5 rounded bg-[var(--dash-surface-inset)] border border-[var(--dash-border)] font-mono tabular-nums text-[10px] font-medium text-[var(--dash-ink)]">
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
                onClick={() => updateButtonRadius(blockId, r.val)}
                className={`h-8 lg:h-6 rounded-[6px] text-[10.5px] font-medium tabular-nums transition-colors duration-150 ${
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

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Decrease corner radius"
            onClick={() => {
              const base = buttonIsPill ? 40 : buttonRadiusPx;
              updateButtonRadius(blockId, `${Math.max(0, base - 2)}px`);
            }}
            className="w-7 h-7 lg:w-6 lg:h-6 rounded-[6px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] inline-flex items-center justify-center text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] shrink-0"
          >
            <MinusIcon className="w-3 h-3" />
          </button>
          <input
            type="range"
            min={0}
            max={40}
            step={1}
            aria-label="Button corner radius"
            value={buttonIsPill ? 40 : Math.min(40, buttonRadiusPx)}
            onChange={(e) => {
              const px = Number(e.target.value);
              updateButtonRadius(blockId, px >= 40 ? "9999px" : `${px}px`);
            }}
            className="flex-1 min-w-0 accent-[var(--dash-brand)] cursor-pointer"
          />
          <button
            type="button"
            aria-label="Increase corner radius"
            onClick={() => {
              const base = buttonIsPill ? 40 : buttonRadiusPx;
              const next = Math.min(48, base + 2);
              updateButtonRadius(blockId, next >= 40 ? "9999px" : `${next}px`);
            }}
            className="w-7 h-7 lg:w-6 lg:h-6 rounded-[6px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] inline-flex items-center justify-center text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] shrink-0"
          >
            <PlusIcon className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Button Icon Controls (always available for every button) */}
      <div className="pt-2.5 border-t border-[var(--dash-border)] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[var(--dash-ink-tertiary)]">
            Button Icon
          </span>
          <IconPickerPopover
            variant="compact"
            allowNone={true}
            label="Button Icon"
            value={activeButtonIcon}
            onChange={(name) => updateIconProp(blockId, { name })}
          />
        </div>

        {activeButtonIcon !== "none" && (
          <>
            <div className="grid grid-cols-2 gap-2 items-center">
              <div>
                <span className="block text-[10px] text-[var(--dash-ink-tertiary)] mb-1">
                  Placement
                </span>
                <div className="grid grid-cols-2 gap-0.5 p-0.5 rounded-[8px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
                  {(["left", "right"] as const).map((posOpt) => {
                    const activePos =
                      iconConfig?.position ?? metrics?.iconPosition ?? "left";
                    return (
                      <button
                        key={posOpt}
                        type="button"
                        onClick={() =>
                          updateIconProp(blockId, { position: posOpt })
                        }
                        className={`h-8 lg:h-6 rounded-[6px] text-[10.5px] font-medium capitalize transition-colors duration-150 ${
                          activePos === posOpt
                            ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                            : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                        }`}
                      >
                        {posOpt}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="block text-[10px] text-[var(--dash-ink-tertiary)] mb-1">
                  Icon Size (px)
                </span>
                <div className="flex items-center h-9 lg:h-7 rounded-[8px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] overflow-hidden">
                  <button
                    type="button"
                    aria-label="Decrease button icon size"
                    onClick={() =>
                      updateIconSize(
                        blockId,
                        activeBreakpoint,
                        Math.max(
                          10,
                          Math.round(
                            (iconConfig?.size?.[activeBreakpoint] ??
                              iconConfig?.size?.desktop ??
                              metrics?.iconSize ??
                              20) - 1,
                          ),
                        ),
                      )
                    }
                    className="w-8 lg:w-6 h-full flex items-center justify-center text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)]"
                  >
                    <MinusIcon className="w-3 h-3" />
                  </button>
                  <span className="flex-1 text-center text-[11px] font-medium tabular-nums text-[var(--dash-ink)]">
                    {Math.round(
                      iconConfig?.size?.[activeBreakpoint] ??
                        iconConfig?.size?.desktop ??
                        metrics?.iconSize ??
                        20,
                    )}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase button icon size"
                    onClick={() =>
                      updateIconSize(
                        blockId,
                        activeBreakpoint,
                        Math.min(
                          36,
                          Math.round(
                            (iconConfig?.size?.[activeBreakpoint] ??
                              iconConfig?.size?.desktop ??
                              metrics?.iconSize ??
                              20) + 1,
                          ),
                        ),
                      )
                    }
                    className="w-8 lg:w-6 h-full flex items-center justify-center text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)]"
                  >
                    <PlusIcon className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>

            <div>
              <span className="block text-[10px] text-[var(--dash-ink-tertiary)] mb-1">
                Icon Rotation
              </span>
              <div className="grid grid-cols-5 gap-0.5 p-0.5 rounded-[8px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
                {[0, 45, 90, 180, 270].map((deg) => {
                  const activeRot =
                    iconConfig?.rotation ?? metrics?.iconRotation ?? 0;
                  return (
                    <button
                      key={deg}
                      type="button"
                      onClick={() => updateIconProp(blockId, { rotation: deg })}
                      className={`h-7 lg:h-6 rounded-[6px] text-[10px] font-medium tabular-nums transition-colors duration-150 ${
                        activeRot === deg
                          ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                          : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                      }`}
                    >
                      {deg}°
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-[11.5px] font-medium text-[var(--dash-ink-secondary)]">
                Icon tint
              </span>
              <div className="flex items-center gap-1.5">
                {iconConfig?.color ? (
                  <button
                    type="button"
                    onClick={() => updateIconProp(blockId, { color: undefined })}
                    className="text-[10.5px] font-medium text-[var(--dash-brand)] hover:underline"
                  >
                    Match label
                  </button>
                ) : (
                  <span className="text-[10.5px] text-[var(--dash-ink-tertiary)]">
                    Matches label
                  </span>
                )}
                <ColorPickerPopover
                  label="Button icon color"
                  currentColor={cssColorToHex(
                    iconConfig?.color || currentColorHex,
                    currentColorHex,
                  )}
                  onChange={(color) => updateIconProp(blockId, { color })}
                />
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  ) : null;

  const currentIconName =
    iconConfig?.name ?? metrics?.iconName ?? metrics?.defaultIconName ?? "sparkles";
  const currentIconEntry = getIconEntry(currentIconName);
  const hasCurrentIcon = Boolean(
    getIconComponent(currentIconName, metrics?.defaultIconName),
  );
  const currentIconSize =
    iconConfig?.size?.[activeBreakpoint] ??
    iconConfig?.size?.desktop ??
    metrics?.iconSize ??
    20;
  const currentIconPadding = iconConfig?.padding ?? metrics?.iconPadding ?? 0;
  const currentIconRotation =
    iconConfig?.rotation ?? metrics?.iconRotation ?? 0;
  const currentIconOpacity = iconConfig?.opacity ?? metrics?.iconOpacity ?? 1;
  const currentIconColorHex = cssColorToHex(
    iconConfig?.color ?? metrics?.color,
    brandInkHex,
  );
  const currentIconBg =
    iconConfig?.backgroundColor ?? metrics?.backgroundColor ?? "transparent";
  const currentIconBgHex =
    currentIconBg === "transparent"
      ? "transparent"
      : cssColorToHex(currentIconBg, "#FFFFFF");
  const currentIconRadius =
    iconConfig?.borderRadius ?? metrics?.borderRadius ?? "0px";
  const currentIconBorderWidth =
    iconConfig?.borderWidth ?? metrics?.borderWidth ?? "0px";
  const currentIconBorderColorHex = cssColorToHex(
    iconConfig?.borderColor ?? metrics?.borderColor,
    brandInkHex,
  );

  const applyIconPreset = (
    preset: "bare" | "soft" | "solid" | "glass" | "outline",
  ) => {
    if (preset === "bare") {
      updateIconProp(blockId, {
        backgroundColor: "transparent",
        padding: 0,
        borderWidth: "0px",
        borderRadius: "0px",
      });
      return;
    }
    if (preset === "soft") {
      updateIconProp(blockId, {
        color: brandPrimaryHex,
        backgroundColor: "#FAF0EC",
        padding: 12,
        borderWidth: "0px",
        borderRadius: "9999px",
      });
      return;
    }
    if (preset === "solid") {
      updateIconProp(blockId, {
        color: "#FFFFFF",
        backgroundColor: brandPrimaryHex,
        padding: 12,
        borderWidth: "0px",
        borderRadius: "9999px",
      });
      return;
    }
    if (preset === "glass") {
      updateIconProp(blockId, {
        color: "#0F0E0D",
        backgroundColor: "#FFFFFF",
        padding: 12,
        borderWidth: "1px",
        borderColor: "#E5E7EB",
        borderRadius: "9999px",
      });
      return;
    }
    updateIconProp(blockId, {
      color: brandInkHex,
      backgroundColor: "transparent",
      padding: 10,
      borderWidth: "1.5px",
      borderColor: brandInkHex,
      borderRadius: "12px",
    });
  };

  const iconInspectorSections = isIcon ? (
    <>
      {/* Icon Picker Card */}
      <div className="p-3 space-y-3">
        <SectionHeader
          title="Icon & Style"
          action={
            <button
              type="button"
              onClick={() => resetElementStyles(blockId)}
              title="Reset icon styling to template default"
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-brand)] transition-colors duration-150"
            >
              <RefreshCwIcon className="w-3 h-3" />
              <span>Reset</span>
            </button>
          }
        />

        <div className="flex items-center justify-between gap-2.5 p-2.5 rounded-[11px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-10 h-10 rounded-[9px] border border-[var(--dash-border-strong)] flex items-center justify-center shrink-0"
              style={{
                backgroundColor:
                  currentIconBg === "transparent" ? "#ffffff" : currentIconBgHex,
                backgroundImage:
                  currentIconBg === "transparent"
                    ? "linear-gradient(45deg, #f2f4f5 25%, transparent 25%), linear-gradient(-45deg, #f2f4f5 25%, transparent 25%)"
                    : undefined,
                backgroundSize: "10px 10px",
              }}
            >
              {hasCurrentIcon && (
                <div
                  className="inline-flex items-center justify-center"
                  style={{
                    color: currentIconColorHex,
                    backgroundColor:
                      currentIconBg === "transparent"
                        ? "transparent"
                        : currentIconBgHex,
                    borderRadius: currentIconRadius,
                    padding: "5px",
                    opacity: currentIconOpacity,
                  }}
                >
                  <RegistryIcon
                    name={currentIconName}
                    fallback={metrics?.defaultIconName}
                    className="w-4 h-4"
                    style={{
                      transform: currentIconRotation
                        ? `rotate(${currentIconRotation}deg)`
                        : undefined,
                    }}
                  />
                </div>
              )}
            </div>
            <div className="min-w-0">
              <p className="text-[12px] font-medium text-[var(--dash-ink)] truncate">
                {currentIconEntry?.label || currentIconName}
              </p>
              <p className="text-[10.5px] tabular-nums text-[var(--dash-ink-tertiary)] capitalize">
                {currentIconEntry?.category || "icon"} · {Math.round(currentIconSize)}px
              </p>
            </div>
          </div>

          <IconPickerPopover
            label="Choose Icon"
            value={currentIconName}
            onChange={(name) => updateIconProp(blockId, { name })}
          />
        </div>

        {/* 1-Tap Style Presets */}
        <div className="space-y-1">
          <span className="block text-[10px] text-[var(--dash-ink-tertiary)]">
            Quick Style Preset
          </span>
          <div className="grid grid-cols-5 gap-1">
            {(
              [
                { id: "bare", label: "Bare" },
                { id: "soft", label: "Soft" },
                { id: "solid", label: "Solid" },
                { id: "glass", label: "Glass" },
                { id: "outline", label: "Ring" },
              ] as const
            ).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyIconPreset(preset.id)}
                className="h-8 lg:h-7 rounded-[7px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] hover:border-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] text-[10.5px] font-medium text-[var(--dash-ink-secondary)] active:scale-[0.96] transition-[border-color,color,transform] duration-150"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Appearance: Size, Colors, Opacity, Rotation */}
      <div className="p-3 space-y-3">
        <SectionHeader title="Appearance" />

        <div className="grid grid-cols-2 gap-2 items-center">
          <div>
            <span className="block text-[10px] text-[var(--dash-ink-tertiary)] mb-1">
              Glyph Size (px)
            </span>
            <div className="flex items-center h-9 lg:h-8 rounded-[8px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] overflow-hidden">
              <button
                type="button"
                aria-label="Decrease icon size"
                onClick={() =>
                  updateIconSize(
                    blockId,
                    activeBreakpoint,
                    Math.max(4, Math.round(currentIconSize) - 2),
                  )
                }
                className="w-8 lg:w-7 h-full flex items-center justify-center text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150"
              >
                <MinusIcon className="w-3 h-3" />
              </button>
              <input
                type="number"
                min={4}
                max={128}
                value={Math.round(currentIconSize)}
                onChange={(e) => {
                  const n = parseFloat(e.target.value);
                  if (Number.isFinite(n)) {
                    updateIconSize(
                      blockId,
                      activeBreakpoint,
                      Math.max(4, Math.min(128, n)),
                    );
                  }
                }}
                className="w-full min-w-0 bg-[var(--dash-surface)] text-center text-[16px] lg:text-[11.5px] font-medium tabular-nums text-[var(--dash-ink)] outline-none"
              />
              <button
                type="button"
                aria-label="Increase icon size"
                onClick={() =>
                  updateIconSize(
                    blockId,
                    activeBreakpoint,
                    Math.min(128, Math.round(currentIconSize) + 2),
                  )
                }
                className="w-8 lg:w-7 h-full flex items-center justify-center text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150"
              >
                <PlusIcon className="w-3 h-3" />
              </button>
            </div>
          </div>

          <div>
            <span className="block text-[10px] text-[var(--dash-ink-tertiary)] mb-1">
              Rotation (deg)
            </span>
            <NumericField
              label="°"
              step={15}
              min={-180}
              max={360}
              value={Math.round(currentIconRotation)}
              onChange={(val) =>
                updateIconProp(blockId, {
                  rotation: Math.max(-180, Math.min(360, val)),
                })
              }
            />
          </div>
        </div>

        {/* Quick Angles */}
        <div className="grid grid-cols-4 gap-0.5 p-0.5 rounded-[8px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
          {[0, 45, 90, 180].map((deg) => (
            <button
              key={deg}
              type="button"
              onClick={() => updateIconProp(blockId, { rotation: deg })}
              className={`h-8 lg:h-6 rounded-[6px] text-[10.5px] font-medium tabular-nums transition-colors duration-150 ${
                currentIconRotation === deg
                  ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                  : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
              }`}
            >
              {deg}°
            </button>
          ))}
        </div>

        {/* Colors */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11.5px] font-medium text-[var(--dash-ink-secondary)]">
              Icon color
            </span>
            <div className="flex items-center gap-1.5">
              <span className="text-[10.5px] font-mono tabular-nums text-[var(--dash-ink-tertiary)]">
                {currentIconColorHex}
              </span>
              <ColorPickerPopover
                label="Icon color"
                currentColor={currentIconColorHex}
                onChange={(color) => updateIconProp(blockId, { color })}
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11.5px] font-medium text-[var(--dash-ink-secondary)]">
              Badge fill
            </span>
            <div className="flex items-center gap-1.5">
              {currentIconBg === "transparent" ? (
                <span className="text-[10.5px] text-[var(--dash-ink-tertiary)]">
                  None
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    updateIconProp(blockId, { backgroundColor: "transparent" })
                  }
                  className="text-[10.5px] font-medium text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                >
                  Clear fill
                </button>
              )}
              <ColorPickerPopover
                label="Badge fill"
                currentColor={currentIconBgHex}
                onChange={(backgroundColor) =>
                  updateIconProp(blockId, { backgroundColor })
                }
              />
            </div>
          </div>
        </div>

        {/* Opacity */}
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-[var(--dash-ink-tertiary)]">
              Opacity
            </span>
            <span className="text-[10.5px] font-medium tabular-nums text-[var(--dash-ink-secondary)]">
              {Math.round(currentIconOpacity * 100)}%
            </span>
          </div>
          <div className="grid grid-cols-4 gap-0.5 p-0.5 rounded-[8px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
            {[0.25, 0.5, 0.75, 1].map((op) => (
              <button
                key={op}
                type="button"
                onClick={() => updateIconProp(blockId, { opacity: op })}
                className={`h-8 lg:h-6 rounded-[6px] text-[10.5px] font-medium tabular-nums transition-colors duration-150 ${
                  Math.abs(currentIconOpacity - op) < 0.05
                    ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                    : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                }`}
              >
                {Math.round(op * 100)}%
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Container & Border */}
      <div className="p-3 space-y-3">
        <SectionHeader title="Container & Border" />

        <div className="grid grid-cols-2 gap-2">
          <div>
            <span className="block text-[10px] text-[var(--dash-ink-tertiary)] mb-1">
              Padding (px)
            </span>
            <div className="grid grid-cols-4 gap-0.5 p-0.5 rounded-[8px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
              {[0, 6, 12, 16].map((pad) => (
                <button
                  key={pad}
                  type="button"
                  onClick={() => updateIconProp(blockId, { padding: pad })}
                  className={`h-8 lg:h-6 rounded-[6px] text-[10.5px] font-medium tabular-nums transition-colors duration-150 ${
                    currentIconPadding === pad
                      ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                      : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                  }`}
                >
                  {pad}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-[10px] text-[var(--dash-ink-tertiary)] mb-1">
              Corner Radius
            </span>
            <div className="grid grid-cols-4 gap-0.5 p-0.5 rounded-[8px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
              {[
                { label: "0", val: "0px" },
                { label: "4", val: "4px" },
                { label: "12", val: "12px" },
                { label: "Full", val: "9999px" },
              ].map((r) => (
                <button
                  key={r.val}
                  type="button"
                  onClick={() =>
                    updateIconProp(blockId, { borderRadius: r.val })
                  }
                  className={`h-8 lg:h-6 rounded-[6px] text-[10.5px] font-medium transition-colors duration-150 ${
                    currentIconRadius === r.val
                      ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                      : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 items-center">
          <div>
            <span className="block text-[10px] text-[var(--dash-ink-tertiary)] mb-1">
              Border Width
            </span>
            <div className="grid grid-cols-3 gap-0.5 p-0.5 rounded-[8px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
              {["0px", "1px", "2px"].map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => updateIconProp(blockId, { borderWidth: w })}
                  className={`h-8 lg:h-6 rounded-[6px] text-[10.5px] font-medium transition-colors duration-150 ${
                    currentIconBorderWidth === w
                      ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                      : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                  }`}
                >
                  {w}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-1.5 pt-4">
            <span className="text-[10.5px] font-mono tabular-nums text-[var(--dash-ink-tertiary)]">
              {currentIconBorderColorHex}
            </span>
            <ColorPickerPopover
              label="Icon border color"
              currentColor={currentIconBorderColorHex}
              onChange={(borderColor) => {
                updateIconProp(blockId, {
                  borderColor,
                  ...(currentIconBorderWidth === "0px"
                    ? { borderWidth: "1px" }
                    : {}),
                });
              }}
            />
          </div>
        </div>
      </div>
    </>
  ) : null;

  return (
    <div className="divide-y divide-[var(--dash-border)]">
      {/* Header + Inline Copy / Label Editor */}
      <div className="p-3 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="px-1.5 py-0.5 rounded bg-[var(--dash-surface-inset)] border border-[var(--dash-border)] text-[var(--dash-ink)] text-[9.5px] font-semibold uppercase tracking-wider">
                {metrics?.kind ?? (isButton ? "button" : "text")}
              </span>
              {isReadOnly && (
                <span className="px-1.5 py-0.5 rounded bg-[var(--dash-surface-inset)] border border-[var(--dash-border)] text-[var(--dash-ink-tertiary)] text-[9.5px] font-medium">
                  Dynamic
                </span>
              )}
              <span className="text-[10px] font-medium text-[var(--dash-ink-tertiary)] capitalize">
                {activeBreakpoint}
              </span>
            </div>
            <h3 className="mt-1 text-[13px] font-semibold text-[var(--dash-ink)] truncate">
              {metrics?.label || blockId}
            </h3>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                deleteElement(blockId);
                showToast(
                  "Element hidden",
                  "Restore it anytime from the Layers panel.",
                  "info",
                );
              }}
              title="Hide element"
              aria-label="Hide element"
              className="w-9 h-9 lg:w-7 lg:h-7 inline-flex items-center justify-center rounded-[8px] text-[var(--dash-danger)] hover:bg-[var(--dash-danger)] hover:text-white active:scale-[0.96] transition-[background-color,color,transform] duration-150"
            >
              <Trash2Icon className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setSelectedBlockId(null)}
              title="Deselect"
              aria-label="Deselect element"
              className="w-9 h-9 lg:w-7 lg:h-7 inline-flex items-center justify-center rounded-[8px] text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
            >
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {!isIcon && (
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor={isReadOnly ? undefined : `inspector-copy-${blockId}`}
                className="block text-[11px] font-medium text-[var(--dash-ink-secondary)]"
              >
                {isReadOnly
                  ? "Dynamic text"
                  : `${activeBreakpoint === "mobile" ? "Mobile" : "Desktop"} ${
                      isButton ? "button label" : "text copy"
                    }`}
              </label>
              {!isReadOnly && hasMobileCopyOverride && (
                <button
                  type="button"
                  onClick={() => clearMobileContent(blockId)}
                  className="text-[10.5px] font-medium text-[var(--dash-brand)] hover:underline"
                >
                  Use desktop copy
                </button>
              )}
            </div>
            {isReadOnly ? (
              <div className="space-y-1">
                <div className="w-full rounded-[8px] border border-[var(--dash-border)] bg-[var(--dash-surface-inset)] px-2.5 py-1.5 text-[12px] text-[var(--dash-ink-secondary)] break-words select-text">
                  {blockContent || "Dynamic storefront text"}
                </div>
                <p className="text-[10.5px] text-[var(--dash-ink-tertiary)] leading-snug">
                  Text updates automatically from store data. Style color, font,
                  and layout below.
                </p>
              </div>
            ) : (
              <textarea
                id={`inspector-copy-${blockId}`}
                rows={isButton ? 1 : 2}
                value={blockContent}
                placeholder={
                  isButton ? "Enter button label…" : "Edit text directly…"
                }
                onChange={(e) =>
                  updateContent(blockId, e.target.value, activeBreakpoint)
                }
                className="w-full rounded-[8px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] focus:border-[var(--dash-brand)] focus:outline-none px-2.5 py-1.5 text-[16px] lg:text-[12px] text-[var(--dash-ink)] placeholder:text-[var(--dash-ink-muted)] resize-y transition-colors duration-150"
              />
            )}
          </div>
        )}
      </div>

      {/* Icon Inspector (when an icon node is selected) */}
      {iconInspectorSections}

      {/* Button Style & Destination FIRST when a button is selected */}
      {buttonSection}

      {/* Typography (only for text & button nodes) */}
      {!isIcon && (
        <div className="p-3 space-y-3">
        <SectionHeader
          title="Typography"
          action={
            <button
              type="button"
              onClick={() => resetElementStyles(blockId)}
              title="Clear custom styling on this element"
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-brand)] transition-colors duration-150"
            >
              <RefreshCwIcon className="w-3 h-3" />
              <span>Clear styles</span>
            </button>
          }
        />

        <label className="block space-y-1">
          <span className="text-[10px] text-[var(--dash-ink-tertiary)]">
            Typeface
          </span>
          <select
            name={`font-family-${blockId}`}
            aria-label="Typeface"
            value={fontFamily || ""}
            onChange={(e) => updateFontFamily(blockId, e.target.value)}
            className="w-full h-9 lg:h-8 px-2.5 rounded-[8px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[16px] lg:text-[12px] text-[var(--dash-ink)] focus:outline-none focus:border-[var(--dash-brand)]"
          >
            {FONT_FAMILY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-2 gap-2 items-center">
          <div>
            <span className="block text-[10px] text-[var(--dash-ink-tertiary)] mb-1">
              Size (px)
            </span>
            <div className="flex items-center h-9 lg:h-7 rounded-[8px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] overflow-hidden">
              <button
                type="button"
                aria-label="Decrease font size"
                onClick={() =>
                  updateFontSize(
                    blockId,
                    activeBreakpoint,
                    Math.max(10, Math.round(currentSize) - 1),
                  )
                }
                className="w-8 lg:w-7 h-full flex items-center justify-center text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150"
              >
                <MinusIcon className="w-3 h-3" />
              </button>
              <input
                type="number"
                min={10}
                max={120}
                value={Math.round(currentSize)}
                onChange={(e) => {
                  const n = parseFloat(e.target.value);
                  if (Number.isFinite(n)) {
                    updateFontSize(
                      blockId,
                      activeBreakpoint,
                      Math.max(10, Math.min(120, n)),
                    );
                  }
                }}
                className="w-full min-w-0 bg-[var(--dash-surface)] text-center text-[16px] lg:text-[11.5px] font-medium tabular-nums text-[var(--dash-ink)] outline-none"
              />
              <button
                type="button"
                aria-label="Increase font size"
                onClick={() =>
                  updateFontSize(
                    blockId,
                    activeBreakpoint,
                    Math.min(120, Math.round(currentSize) + 1),
                  )
                }
                className="w-8 lg:w-7 h-full flex items-center justify-center text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150"
              >
                <PlusIcon className="w-3 h-3" />
              </button>
            </div>
          </div>

          <div>
            <span className="block text-[10px] text-[var(--dash-ink-tertiary)] mb-1">
              Weight &amp; Style
            </span>
            <div className="grid grid-cols-3 gap-0.5 p-0.5 rounded-[8px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
              {(
                [
                  { id: "bold", icon: BoldIcon, label: "Bold" },
                  { id: "italic", icon: ItalicIcon, label: "Italic" },
                  { id: "underline", icon: UnderlineIcon, label: "Underline" },
                ] as const
              ).map(({ id: fmt, icon: Icon, label }) => {
                const active = effectiveFormats.includes(fmt);
                return (
                  <button
                    key={fmt}
                    type="button"
                    title={label}
                    onClick={() => setTextFormat(blockId, fmt, !active)}
                    className={`h-8 lg:h-6 flex items-center justify-center rounded-[6px] transition-colors duration-150 ${
                      active
                        ? "bg-[var(--dash-brand)] text-white"
                        : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Alignment & Text Color */}
        <div className="grid grid-cols-2 gap-2 items-end">
          <div>
            <span className="block text-[10px] text-[var(--dash-ink-tertiary)] mb-1">
              {isButton ? "Button Align" : "Text Align"}
            </span>
            <div className="grid grid-cols-3 gap-0.5 p-0.5 rounded-[8px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
              {(["left", "center", "right"] as const).map((a) => {
                const Icon =
                  a === "left"
                    ? AlignLeftIcon
                    : a === "center"
                      ? AlignCenterIcon
                      : AlignRightIcon;
                const active = align === a;
                return (
                  <button
                    key={a}
                    type="button"
                    onClick={() => updateTextAlign(blockId, activeBreakpoint, a)}
                    title={`Align ${a}`}
                    className={`h-8 lg:h-6 flex items-center justify-center rounded-[6px] transition-colors duration-150 ${
                      active
                        ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                        : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </button>
                );
              })}
            </div>
          </div>

          {!isButton && (
            <div className="flex items-center justify-end gap-1.5 h-9 lg:h-7">
              <span className="text-[10.5px] font-mono tabular-nums text-[var(--dash-ink-tertiary)] truncate">
                {currentColorHex}
              </span>
              <ColorPickerPopover
                label="Text color"
                currentColor={currentColorHex}
                onChange={(color) => updateTextColor(blockId, color)}
              />
            </div>
          )}
        </div>

        {/* Collapsible Fine Typography */}
        <div>
          <button
            type="button"
            onClick={() => setShowAdvancedType((v) => !v)}
            className="w-full flex items-center justify-between py-1 text-[11px] font-medium text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
          >
            <span>Fine type controls (case &amp; spacing)</span>
            <ChevronDownIcon
              className={`w-3.5 h-3.5 transition-transform duration-150 ${
                showAdvancedType ? "rotate-180" : ""
              }`}
            />
          </button>

          {showAdvancedType && (
            <div className="space-y-2.5 pt-2">
              <div>
                <span className="block text-[10px] text-[var(--dash-ink-tertiary)] mb-1">
                  Letter Case
                </span>
                <div className="grid grid-cols-4 gap-0.5 p-0.5 rounded-[8px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
                  {(
                    [
                      { value: "none", label: "Auto" },
                      { value: "uppercase", label: "AA" },
                      { value: "capitalize", label: "Aa" },
                      { value: "lowercase", label: "aa" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        updateTextTransform(blockId, activeBreakpoint, opt.value)
                      }
                      className={`h-8 lg:h-6 rounded-[6px] text-[10.5px] font-medium transition-colors duration-150 ${
                        currentTransform === opt.value
                          ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                          : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <NumericField
                  label="LH"
                  step={0.05}
                  min={0.7}
                  max={3}
                  value={Number(currentLineHeight.toFixed(2))}
                  onChange={(val) =>
                    updateLineHeight(
                      blockId,
                      activeBreakpoint,
                      Math.max(0.7, Math.min(3, val)),
                    )
                  }
                />
                <NumericField
                  label="LS"
                  step={0.5}
                  min={-4}
                  max={20}
                  suffix="px"
                  value={Number(currentLetterSpacing.toFixed(1))}
                  onChange={(val) =>
                    updateLetterSpacing(
                      blockId,
                      activeBreakpoint,
                      Math.max(-4, Math.min(20, val)),
                    )
                  }
                />
              </div>
            </div>
          )}
        </div>
        </div>
      )}

      {/* Collapsible Layout & Geometry */}
      <div className="p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowLayoutControls((v) => !v)}
            className="flex-1 flex items-center justify-between text-left text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
          >
            <span>Layout &amp; Position</span>
            <ChevronDownIcon
              className={`w-3.5 h-3.5 transition-transform duration-150 ${
                showLayoutControls ? "rotate-180" : ""
              }`}
            />
          </button>
          {showLayoutControls && (
            <button
              type="button"
              onClick={() => resetElementGeometry(blockId, activeBreakpoint)}
              title="Reset position and size for this breakpoint"
              className="inline-flex items-center gap-1 text-[10.5px] font-medium text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-brand)] transition-colors duration-150 shrink-0"
            >
              <RefreshCwIcon className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}
        </div>

        {showLayoutControls && (
          <div className="space-y-2.5 pt-1">
            <div className="grid grid-cols-2 gap-1.5">
              <NumericField
                label="X"
                value={pos?.x ?? ""}
                placeholder={String(metrics?.rect.x ?? 0)}
                suffix="px"
                onChange={(val) =>
                  updatePosition(blockId, activeBreakpoint, {
                    x: val,
                    y: pos?.y ?? 0,
                  })
                }
              />
              <NumericField
                label="Y"
                value={pos?.y ?? ""}
                placeholder={String(metrics?.rect.y ?? 0)}
                suffix="px"
                onChange={(val) =>
                  updatePosition(blockId, activeBreakpoint, {
                    x: pos?.x ?? 0,
                    y: val,
                  })
                }
              />
              <NumericField
                label="W"
                value={size?.width ?? ""}
                placeholder={
                  metrics?.rect.width ? `${metrics.rect.width}` : "auto"
                }
                min={24}
                suffix="px"
                onChange={(val) =>
                  updateSize(blockId, activeBreakpoint, {
                    width: Math.max(24, val),
                  })
                }
              />
              <NumericField
                label="H"
                value={size?.height ?? ""}
                placeholder={
                  metrics?.rect.height ? `${metrics.rect.height}` : "auto"
                }
                min={20}
                suffix="px"
                onChange={(val) =>
                  updateSize(blockId, activeBreakpoint, {
                    height: Math.max(20, val),
                  })
                }
              />
            </div>

            <div>
              <span className="block text-[10px] text-[var(--dash-ink-tertiary)] mb-1">
                Layer (Z)
              </span>
              <div className="flex items-center h-9 lg:h-7 rounded-[8px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] overflow-hidden">
                <button
                  type="button"
                  onClick={() => updateZIndex(blockId, -1)}
                  title="Send backward"
                  aria-label="Send backward"
                  className="w-8 lg:w-7 h-full flex items-center justify-center text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150"
                >
                  <MinusIcon className="w-3 h-3" />
                </button>
                <input
                  type="number"
                  value={currentZ}
                  onChange={(e) => {
                    const n = parseInt(e.target.value, 10);
                    if (Number.isFinite(n)) setZIndex(blockId, n);
                  }}
                  className="w-full min-w-0 bg-[var(--dash-surface)] text-center text-[16px] lg:text-[11.5px] font-medium tabular-nums text-[var(--dash-ink)] outline-none"
                />
                <button
                  type="button"
                  onClick={() => updateZIndex(blockId, 1)}
                  title="Bring forward"
                  aria-label="Bring forward"
                  className="w-8 lg:w-7 h-full flex items-center justify-center text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150"
                >
                  <PlusIcon className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** Shared section/card media uploader, URL input, gallery, animation, and optional overlay control. */
function BackgroundMediaControl({
  targetSectionId,
  label,
  maxImages = 3,
  allowAnimation = true,
  showOverlay = false,
  overlayLabel = "Card Overlay",
  allowOpacity = true,
  defaultOverlayStyle,
  defaultOverlayOpacity,
  defaultOverlayHoverEffect,
  showHoverEffect = true,
  siblingTargetIds,
}: {
  targetSectionId: string;
  label: string;
  maxImages?: number;
  allowAnimation?: boolean;
  showOverlay?: boolean;
  overlayLabel?: string;
  allowOpacity?: boolean;
  defaultOverlayStyle?: OverlayType;
  defaultOverlayOpacity?: number;
  defaultOverlayHoverEffect?: OverlayHoverEffect;
  showHoverEffect?: boolean;
  siblingTargetIds?: string[];
}) {
  const { showToast } = useToast();
  const sectionProps =
    useBuilderStore((s) => s.sectionProps[targetSectionId]) ??
    EMPTY_SECTION_PROPS;
  const updateSectionProp = useBuilderStore((s) => s.updateSectionProp);

  const [isAddingUrl, setIsAddingUrl] = useState(false);
  const [newImageUrl, setNewImageUrl] = useState("");
  const [isUploading, setIsUploading] = useState(false);

  const images: string[] =
    Array.isArray(sectionProps.backgroundImages) &&
    sectionProps.backgroundImages.length > 0
      ? sectionProps.backgroundImages
      : typeof sectionProps.backgroundImage === "string" &&
          sectionProps.backgroundImage
        ? [sectionProps.backgroundImage]
        : [];

  const animVal =
    sectionProps.backgroundAnimation === false
      ? "none"
      : sectionProps.backgroundAnimation === true
        ? "ken-burns"
        : String(sectionProps.backgroundAnimation || "crossfade");

  const handleAddImage = (url: string, source: "url" | "upload") => {
    if (images.length >= maxImages) {
      showToast(
        "Limit reached",
        `Up to ${maxImages} image${maxImages > 1 ? "s" : ""} allowed here.`,
        "warning",
      );
      return;
    }
    const trimmed = url.trim();
    if (!trimmed) return;
    updateSectionProp(targetSectionId, "backgroundImages", [
      ...images,
      trimmed,
    ]);
    setNewImageUrl("");
    setIsAddingUrl(false);
    showToast(
      source === "upload" ? "Image uploaded" : "Image added",
      "Background updated on canvas.",
      "success",
    );
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      if (data.url) {
        handleAddImage(data.url, "upload");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Upload failed";
      showToast("Upload failed", msg, "error");
    } finally {
      setIsUploading(false);
      e.target.value = "";
    }
  };

  const handleRemoveImage = (indexToRemove: number) => {
    const nextImages = images.filter((_, idx) => idx !== indexToRemove);
    updateSectionProp(targetSectionId, "backgroundImages", nextImages);
    if (nextImages.length === 0) {
      updateSectionProp(targetSectionId, "backgroundImage", undefined);
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium tabular-nums text-[var(--dash-ink-secondary)]">
          {label} ({images.length}/{maxImages})
        </span>
        {images.length < maxImages && (
          <div className="grid grid-cols-2 gap-1.5 shrink-0">
            <label className="h-8 lg:h-7 px-2.5 rounded-[7px] bg-[var(--dash-brand)] hover:bg-[var(--dash-brand-hover)] text-white text-[10.5px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer active:scale-[0.96] transition-[background-color,transform]">
              <UploadIcon className="w-3 h-3" />
              <span>Upload</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={() => setIsAddingUrl((prev) => !prev)}
              className={`h-8 lg:h-7 px-2 rounded-[7px] border text-[10.5px] font-medium inline-flex items-center justify-center gap-1 active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 ${
                isAddingUrl
                  ? "bg-[var(--dash-surface-inset)] text-[var(--dash-brand)] border-[var(--dash-brand)]"
                  : "bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)] hover:border-[var(--dash-brand)]"
              }`}
            >
              <PlusIcon className="w-3 h-3" />
              <span>URL</span>
            </button>
          </div>
        )}
      </div>

      {isAddingUrl && images.length < maxImages && (
        <div className="flex gap-1.5 items-center">
          <input
            type="url"
            name={`sec-img-url-${targetSectionId}`}
            aria-label="Image URL"
            placeholder="https://… image URL"
            value={newImageUrl}
            onChange={(e) => setNewImageUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddImage(newImageUrl, "url");
              }
            }}
            className="flex-1 min-w-0 h-9 lg:h-8 px-2.5 rounded-[8px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[16px] lg:text-[11.5px] text-[var(--dash-ink)] outline-none focus:border-[var(--dash-brand)]"
          />
          <button
            type="button"
            onClick={() => handleAddImage(newImageUrl, "url")}
            className="h-9 lg:h-8 px-3 rounded-[8px] bg-[var(--dash-brand)] hover:bg-[var(--dash-brand-hover)] text-white text-[11px] font-medium shrink-0 active:scale-[0.96] transition-[background-color,transform] duration-150"
          >
            Apply
          </button>
        </div>
      )}

      {isUploading && (
        <div className="h-14 rounded-[8px] border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] flex items-center justify-center gap-2 text-[11px] text-[var(--dash-ink-secondary)]">
          <Loader2Icon className="w-3.5 h-3.5 animate-spin text-[var(--dash-brand)]" />
          <span>Uploading image…</span>
        </div>
      )}

      <div className="grid grid-cols-3 gap-1.5">
        {images.map((img, i) => (
          <div
            key={`${img}-${i}`}
            className="group relative aspect-square rounded-[8px] overflow-hidden border border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)]"
          >
            <img
              src={img}
              alt={`Section background ${i + 1}`}
              className="w-full h-full object-cover"
            />
            <button
              type="button"
              onClick={() => handleRemoveImage(i)}
              aria-label={`Remove image ${i + 1}`}
              title="Remove image"
              className="absolute top-1 right-1 w-7 h-7 lg:w-6 lg:h-6 rounded-full inline-flex items-center justify-center bg-[#0F0E0D] hover:bg-[#C83232] text-white active:scale-[0.96] transition-[background-color,transform] duration-150"
            >
              <Trash2Icon className="w-3 h-3" />
            </button>
          </div>
        ))}
        {images.length === 0 && !isUploading && (
          <div className="col-span-3 h-14 px-3 rounded-[8px] border border-dashed border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] flex items-center justify-center gap-1.5 text-center text-[10.5px] text-[var(--dash-ink-tertiary)]">
            <ImageIcon className="w-3.5 h-3.5 shrink-0" />
            <span>Default photo active</span>
          </div>
        )}
      </div>

      {allowAnimation && images.length > 0 && (
        <div className="space-y-1">
          <span className="block text-[10.5px] font-medium text-[var(--dash-ink-secondary)]">
            Motion effect
          </span>
          <div className="grid grid-cols-3 gap-0.5 p-0.5 rounded-[8px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
            {(
              [
                { value: "none", label: "None" },
                { value: "crossfade", label: "Fade" },
                { value: "ken-burns", label: "Zoom" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() =>
                  updateSectionProp(
                    targetSectionId,
                    "backgroundAnimation",
                    opt.value,
                  )
                }
                className={`h-8 lg:h-6 rounded-[6px] text-[10.5px] font-medium transition-colors duration-150 ${
                  animVal === opt.value
                    ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                    : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {showOverlay && (
        <div className="pt-2 border-t border-[var(--dash-border)]">
          <OverlaySettingsControl
            targetSectionId={targetSectionId}
            label={overlayLabel}
            allowOpacity={allowOpacity}
            defaultStyle={defaultOverlayStyle}
            defaultOpacity={defaultOverlayOpacity}
            defaultHoverEffect={defaultOverlayHoverEffect}
            showHoverEffect={showHoverEffect}
            siblingTargetIds={siblingTargetIds}
          />
        </div>
      )}
    </div>
  );
}

function SectionInspector({
  sectionId,
  catalog = null,
  customPageRoutes = [],
  highlightedFieldKey = null,
}: {
  sectionId: string;
  catalog?: StoreCatalogData | null;
  customPageRoutes?: { label: string; href: string }[];
  highlightedFieldKey?: string | null;
}) {
  const { showToast } = useToast();
  const activeBreakpoint = useBuilderStore((s) => s.activeBreakpoint);
  const sectionProps =
    useBuilderStore((s) => s.sectionProps[sectionId]) ?? EMPTY_SECTION_PROPS;
  const updateSectionProp = useBuilderStore((s) => s.updateSectionProp);
  const toggleSectionHidden = useBuilderStore((s) => s.toggleSectionHidden);
  const resetSectionProps = useBuilderStore((s) => s.resetSectionProps);
  const setSelectedSectionId = useBuilderStore((s) => s.setSelectedSectionId);
  const setSelectedBlockId = useBuilderStore((s) => s.setSelectedBlockId);
  const globalBrand = useBuilderStore((s) => s.globalBrand);
  const updateGlobalBrand = useBuilderStore((s) => s.updateGlobalBrand);
  const navigation = useBuilderStore((s) => s.navigation);
  const addNavItem = useBuilderStore((s) => s.addNavItem);
  const updateNavItem = useBuilderStore((s) => s.updateNavItem);
  const removeNavItem = useBuilderStore((s) => s.removeNavItem);
  const moveNavItem = useBuilderStore((s) => s.moveNavItem);

  const os2Mode = useBuilderStore((s) => s.os2Mode);
  const os2HeaderGroup = useBuilderStore((s) => s.os2HeaderGroup);
  const os2FooterGroup = useBuilderStore((s) => s.os2FooterGroup);
  const os2PagesByKey = useBuilderStore((s) => s.os2PagesByKey);
  const activePageKey = useBuilderStore((s) => s.activePageKey);
  const toggleOS2SectionDisabled = useBuilderStore(
    (s) => s.toggleOS2SectionDisabled,
  );
  const duplicateOS2Section = useBuilderStore((s) => s.duplicateOS2Section);
  const removeOS2Section = useBuilderStore((s) => s.removeOS2Section);
  const addOS2Block = useBuilderStore((s) => s.addOS2Block);
  const moveOS2Block = useBuilderStore((s) => s.moveOS2Block);
  const toggleOS2BlockDisabled = useBuilderStore(
    (s) => s.toggleOS2BlockDisabled,
  );
  const removeOS2Block = useBuilderStore((s) => s.removeOS2Block);
  const setSelectedOS2Block = useBuilderStore((s) => s.setSelectedOS2Block);

  const activeTemplateId = useBuilderStore((s) => s.activeTemplateId);
  const manifest = getTemplateManifest(activeTemplateId);
  const os2Manifest = os2Mode && isOS2Manifest(manifest) ? manifest : null;
  const activePageTemplate =
    os2PagesByKey[activePageKey]?.templateJson ?? EMPTY_OS2_CONTAINER;

  const [selectedSubSectionId, setSelectedSubSectionId] = useState<string>("");
  const [elementsListOverride, setElementsListOverride] = useState<boolean | null>(
    null,
  );

  const scope: OS2Scope | null = os2Manifest
    ? os2HeaderGroup.sections[sectionId]
      ? "header"
      : os2FooterGroup.sections[sectionId]
        ? "footer"
        : activePageTemplate.sections[sectionId]
          ? "page"
          : null
    : null;
  const scopeContainer =
    scope === "header"
      ? os2HeaderGroup
      : scope === "footer"
        ? os2FooterGroup
        : scope === "page"
          ? activePageTemplate
          : null;
  const inst: OS2SectionInstance | undefined =
    scopeContainer?.sections[sectionId];
  const dyn =
    os2Manifest && inst
      ? getOS2SectionDynamicSchema(sectionId, inst, os2Manifest)
      : null;
  const subSchema =
    os2Manifest && !dyn
      ? resolveOS2SubSectionSchema(sectionId, os2Manifest, {
          headerGroup: os2HeaderGroup,
          pageTemplate: activePageTemplate,
          footerGroup: os2FooterGroup,
        })
      : null;

  const schema: SectionSchema | undefined = os2Manifest
    ? ((dyn ?? subSchema ?? manifest.sectionSchemas[sectionId]) ?? undefined)
    : manifest.sectionSchemas[sectionId];
  const isHidden = Boolean(inst?.disabled ?? sectionProps.hidden);
  const subSections = schema?.subSections ?? [];

  let parentCompositeSchema: SectionSchema | undefined = undefined;
  if (os2Manifest) {
    for (const container of [
      os2HeaderGroup,
      activePageTemplate,
      os2FooterGroup,
    ]) {
      for (const secId of container.order) {
        const candidate = getOS2SectionDynamicSchema(
          secId,
          container.sections[secId],
          os2Manifest,
        );
        if (candidate?.subSections?.some((sub) => sub.id === sectionId)) {
          parentCompositeSchema = candidate;
          break;
        }
      }
      if (parentCompositeSchema) break;
    }
  } else {
    parentCompositeSchema = Object.values(manifest.sectionSchemas).find((s) =>
      s.subSections?.some((sub) => sub.id === sectionId),
    );
  }

  const activeSubId = subSections.some((s) => s.id === selectedSubSectionId)
    ? selectedSubSectionId
    : (subSections[0]?.id ?? "");

  const isNavbar = sectionId === "navbar-1" || inst?.type === "header-navbar";
  const showElementsList = elementsListOverride ?? isNavbar;
  const coveredKeys = new Set<string>();
  if (isNavbar) coveredKeys.add("navbarHeight");
  for (const c of schema?.controls ?? []) {
    if ("propKey" in c && c.propKey) {
      coveredKeys.add(c.propKey);
    }
    if (c.type === "backgroundMedia") {
      coveredKeys.add("backgroundImages");
      coveredKeys.add("backgroundImage");
      coveredKeys.add("backgroundAnimation");
    } else if (c.type === "overlay") {
      for (const k of OVERLAY_SETTING_KEYS) {
        coveredKeys.add(k);
      }
    }
  }
  const extraOS2Settings =
    dyn?.os2Schema?.settings.filter((f) => !coveredKeys.has(f.id)) ?? [];

  const renderControl = (ctrl: SectionControlDef, idx: number) => {
    if (ctrl.type === "alignment") {
      const raw = sectionProps[ctrl.propKey] || "left";
      const cfg = typeof raw === "string" ? { desktop: raw } : raw;
      const cur = cfg[activeBreakpoint] || cfg.desktop || "left";
      return (
        <div key={`${ctrl.propKey}-${idx}`} className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[var(--dash-ink-secondary)]">
              {ctrl.label}
            </span>
            <span className="text-[10px] text-[var(--dash-ink-tertiary)] capitalize">
              {activeBreakpoint}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-0.5 p-0.5 rounded-[8px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
            {(["left", "center", "right"] as const).map((pos) => {
              const Icon =
                pos === "left"
                  ? AlignLeftIcon
                  : pos === "center"
                    ? AlignCenterIcon
                    : AlignRightIcon;
              const active = cur === pos;
              return (
                <button
                  key={pos}
                  type="button"
                  onClick={() =>
                    updateSectionProp(sectionId, ctrl.propKey, {
                      ...cfg,
                      [activeBreakpoint]: pos,
                    })
                  }
                  className={`h-8 lg:h-7 flex items-center justify-center gap-1 rounded-[6px] text-[10.5px] font-medium capitalize transition-colors duration-150 ${
                    active
                      ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                      : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  <span>{pos}</span>
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    if (ctrl.type === "select") {
      const val = String(sectionProps[ctrl.propKey] ?? ctrl.defaultValue);
      return (
        <label key={`${ctrl.propKey}-${idx}`} className="block space-y-1">
          <span className="text-[11px] font-medium text-[var(--dash-ink-secondary)]">
            {ctrl.label}
          </span>
          <select
            name={`sec-${sectionId}-${ctrl.propKey}`}
            value={val}
            onChange={(e) =>
              updateSectionProp(sectionId, ctrl.propKey, e.target.value)
            }
            className="w-full h-9 lg:h-8 px-2.5 rounded-[8px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[16px] lg:text-[12px] text-[var(--dash-ink)] outline-none focus:border-[var(--dash-brand)]"
          >
            {ctrl.options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
      );
    }

    if (ctrl.type === "columns") {
      const val = Number(sectionProps[ctrl.propKey] ?? ctrl.defaultValue);
      return (
        <div key={`${ctrl.propKey}-${idx}`} className="space-y-1">
          <span className="block text-[11px] font-medium text-[var(--dash-ink-secondary)]">
            {ctrl.label}
          </span>
          <div
            className="grid gap-0.5 p-0.5 rounded-[8px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]"
            style={{
              gridTemplateColumns: `repeat(${ctrl.options.length}, minmax(0, 1fr))`,
            }}
          >
            {ctrl.options.map((col) => (
              <button
                key={col}
                type="button"
                aria-label={`${col} columns`}
                onClick={() => updateSectionProp(sectionId, ctrl.propKey, col)}
                className={`h-8 lg:h-7 rounded-[6px] text-[11.5px] font-medium tabular-nums transition-colors duration-150 ${
                  val === col
                    ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                    : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                }`}
              >
                {col}
              </button>
            ))}
          </div>
        </div>
      );
    }

    if (ctrl.type === "toggle") {
      const checked =
        sectionProps[ctrl.propKey] !== undefined
          ? Boolean(sectionProps[ctrl.propKey])
          : ctrl.defaultValue;
      return (
        <button
          key={`${ctrl.propKey}-${idx}`}
          type="button"
          onClick={() =>
            updateSectionProp(sectionId, ctrl.propKey, !checked)
          }
          className="w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-[8px] border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] hover:border-[var(--dash-border-strong)] text-left transition-colors duration-150"
        >
          <div className="min-w-0">
            <span className="block text-[11.5px] font-medium text-[var(--dash-ink)]">
              {ctrl.label}
            </span>
            {ctrl.description && (
              <span className="block text-[10.5px] text-[var(--dash-ink-tertiary)] mt-0.5">
                {ctrl.description}
              </span>
            )}
          </div>
          <span
            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 border transition-colors duration-150 ${
              checked
                ? "bg-[var(--dash-brand)] border-[var(--dash-brand)]"
                : "bg-[#D5D9DD] border-[#C5CBD0]"
            }`}
          >
            <span
              className={`h-4 w-4 rounded-full bg-white border border-[var(--dash-border-strong)] shadow-xs transition-transform duration-150 ${
                checked ? "translate-x-4 border-white" : "translate-x-0"
              }`}
            />
          </span>
        </button>
      );
    }

    if (ctrl.type === "color") {
      const explicitColor =
        typeof sectionProps[ctrl.propKey] === "string"
          ? sectionProps[ctrl.propKey]
          : "";
      const isOptionalOverride = ctrl.defaultValue === "";
      const brandFallback =
        ctrl.propKey === "textColor"
          ? cssColorToHex(globalBrand.textColor, "#1F2937")
          : ctrl.propKey === "borderColor"
            ? "#E5E7EB"
            : cssColorToHex(globalBrand.backgroundColor, "#FFFFFF");
      const rawColor = explicitColor || ctrl.defaultValue;
      const hex = cssColorToHex(rawColor, brandFallback);
      return (
        <div
          key={`${ctrl.propKey}-${idx}`}
          className="flex items-center justify-between gap-2"
        >
          <span className="text-[11.5px] font-medium text-[var(--dash-ink-secondary)]">
            {ctrl.label}
          </span>
          <div className="flex items-center gap-1.5">
            {isOptionalOverride && explicitColor ? (
              <button
                type="button"
                onClick={() => updateSectionProp(sectionId, ctrl.propKey, "")}
                className="text-[10.5px] font-medium text-[var(--dash-brand)] hover:underline cursor-pointer"
              >
                Default
              </button>
            ) : null}
            <span className="text-[10.5px] font-mono tabular-nums text-[var(--dash-ink-tertiary)]">
              {explicitColor || !isOptionalOverride ? hex : "Auto"}
            </span>
            <ColorPickerPopover
              label={ctrl.label}
              currentColor={hex}
              onChange={(c) => updateSectionProp(sectionId, ctrl.propKey, c)}
            />
          </div>
        </div>
      );
    }

    if (ctrl.type === "text" || ctrl.type === "link") {
      const val = String(
        sectionProps[ctrl.propKey] ?? ctrl.defaultValue ?? "",
      );
      return (
        <label key={`${ctrl.propKey}-${idx}`} className="block space-y-1">
          <span className="text-[11px] font-medium text-[var(--dash-ink-secondary)]">
            {ctrl.label}
          </span>
          <div className="relative flex items-center">
            {ctrl.type === "link" && (
              <LinkIcon className="w-3.5 h-3.5 text-[var(--dash-ink-tertiary)] absolute left-2.5 pointer-events-none" />
            )}
            <input
              type="text"
              name={`sec-${sectionId}-${ctrl.propKey}`}
              value={val}
              placeholder={ctrl.label}
              onChange={(e) =>
                updateSectionProp(sectionId, ctrl.propKey, e.target.value)
              }
              className={`w-full h-9 lg:h-8 ${ctrl.type === "link" ? "pl-8 font-mono" : "pl-2.5"} pr-2.5 rounded-[8px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[16px] lg:text-[12px] text-[var(--dash-ink)] outline-none focus:border-[var(--dash-brand)]`}
            />
          </div>
        </label>
      );
    }

    if (ctrl.type === "backgroundMedia") {
      const isHighlighted =
        highlightedFieldKey === "backgroundImages" ||
        highlightedFieldKey === "backgroundImage";
      return (
        <div
          key={`bg-media-${sectionId}-${idx}`}
          data-inspector-field="backgroundImages"
          className={`transition-[box-shadow] duration-200 rounded-[10px] ${
            isHighlighted
              ? "ring-2 ring-[var(--dash-brand)] ring-offset-2"
              : ""
          }`}
        >
          <BackgroundMediaControl
            targetSectionId={sectionId}
            label={ctrl.label}
            maxImages={ctrl.maxImages}
            allowAnimation={ctrl.allowAnimation}
          />
        </div>
      );
    }

    if (ctrl.type === "overlay") {
      return (
        <OverlaySettingsControl
          key={`overlay-${sectionId}-${idx}`}
          targetSectionId={sectionId}
          label={ctrl.label}
          allowOpacity={ctrl.allowOpacity}
          defaultStyle={ctrl.defaultStyle}
          defaultOpacity={ctrl.defaultOpacity}
          defaultHoverEffect={ctrl.defaultHoverEffect}
          showHoverEffect={ctrl.showHoverEffect !== false}
          siblingTargetIds={parentCompositeSchema?.subSections?.map((s) => s.id)}
        />
      );
    }

    return null;
  };

  return (
    <div className="divide-y divide-[var(--dash-border)]">
      {/* Section Header */}
      <div className="p-3 space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="px-1.5 py-0.5 rounded bg-[var(--dash-surface-inset)] border border-[var(--dash-border)] text-[9.5px] font-semibold uppercase tracking-wider text-[var(--dash-ink)]">
                Section
              </span>
              {isHidden && (
                <span className="px-1.5 py-0.5 rounded bg-[var(--dash-danger)] text-white text-[9.5px] font-semibold">
                  Hidden
                </span>
              )}
            </div>
            <h3 className="mt-1 text-[13px] font-semibold text-[var(--dash-ink)] truncate">
              {schema?.label || sectionId}
            </h3>
            {schema?.description && (
              <p className="text-[10.5px] text-[var(--dash-ink-tertiary)] leading-snug mt-0.5">
                {schema.description}
              </p>
            )}
          </div>
          <div className="flex items-center gap-0.5 shrink-0">
            {!isNavbar && (
              <button
                type="button"
                onClick={() => {
                  if (os2Manifest && scope && inst) {
                    toggleOS2SectionDisabled(scope, sectionId);
                  } else {
                    toggleSectionHidden(sectionId);
                  }
                }}
                title={isHidden ? "Show section" : "Hide section"}
                aria-label={isHidden ? "Show section" : "Hide section"}
                className="w-8 h-8 lg:w-7 lg:h-7 inline-flex items-center justify-center rounded-[7px] text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
              >
                {isHidden ? (
                  <EyeOffIcon className="w-3.5 h-3.5" />
                ) : (
                  <EyeIcon className="w-3.5 h-3.5" />
                )}
              </button>
            )}
            {os2Manifest && scope === "page" && dyn?.duplicatable && (
              <button
                type="button"
                onClick={() => {
                  duplicateOS2Section(scope, sectionId, os2Manifest);
                  showToast("Section duplicated", undefined, "success");
                }}
                title="Duplicate section"
                aria-label="Duplicate section"
                className="w-8 h-8 lg:w-7 lg:h-7 inline-flex items-center justify-center rounded-[7px] text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
              >
                <CopyIcon className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (isNavbar) {
                  updateGlobalBrand("navbarHeight", `${NAVBAR_HEIGHT_DEFAULT}px`);
                  resetSectionProps(sectionId);
                  showToast(
                    "Navbar reset",
                    "Restored default navbar height and styling.",
                    "info",
                  );
                } else {
                  resetSectionProps(sectionId);
                  showToast("Section reset", "Restored default settings.", "info");
                }
              }}
              title="Reset section settings"
              aria-label="Reset section settings"
              className="w-8 h-8 lg:w-7 lg:h-7 inline-flex items-center justify-center rounded-[7px] text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
            >
              <RefreshCwIcon className="w-3.5 h-3.5" />
            </button>
            {os2Manifest &&
              scope === "page" &&
              activePageTemplate.order.length > 1 &&
              dyn?.removable !== false && (
                <button
                  type="button"
                  onClick={() => removeOS2Section(scope, sectionId)}
                  title="Remove section"
                  aria-label="Remove section"
                  className="w-8 h-8 lg:w-7 lg:h-7 inline-flex items-center justify-center rounded-[7px] text-[var(--dash-danger)] hover:bg-[var(--dash-danger)] hover:text-white active:scale-[0.96] transition-[background-color,color,transform] duration-150"
                >
                  <Trash2Icon className="w-3.5 h-3.5" />
                </button>
              )}
            <button
              type="button"
              onClick={() => setSelectedSectionId(null)}
              title="Close inspector"
              aria-label="Close inspector"
              className="w-8 h-8 lg:w-7 lg:h-7 inline-flex items-center justify-center rounded-[7px] text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
            >
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Sub-section media switcher for composite sections */}
      {subSections.length > 0 && activeSubId && (() => {
        const subSch = os2Manifest
          ? resolveOS2SubSectionSchema(activeSubId, os2Manifest, {
              headerGroup: os2HeaderGroup,
              pageTemplate: activePageTemplate,
              footerGroup: os2FooterGroup,
            })
          : manifest.sectionSchemas[activeSubId];
        const subOverlayCtrl = subSch?.controls.find((c) => c.type === "overlay");
        const subOverlayProps =
          subOverlayCtrl && subOverlayCtrl.type === "overlay"
            ? {
                overlayLabel: subOverlayCtrl.label,
                allowOpacity: subOverlayCtrl.allowOpacity !== false,
                defaultOverlayStyle: subOverlayCtrl.defaultStyle,
                defaultOverlayOpacity: subOverlayCtrl.defaultOpacity,
                defaultOverlayHoverEffect: subOverlayCtrl.defaultHoverEffect,
                showHoverEffect: subOverlayCtrl.showHoverEffect !== false,
              }
            : {
                overlayLabel: "Card Overlay",
                allowOpacity: true,
                showHoverEffect: true,
              };

        return (
          <div className="p-3 space-y-2.5">
            <SectionHeader
              title="Card Images"
              action={
                <button
                  type="button"
                  onClick={() => setSelectedSectionId(activeSubId)}
                  className="text-[10.5px] font-medium text-[var(--dash-brand)] hover:underline"
                >
                  Open card elements
                </button>
              }
            />

            <SubSectionTabs
              subSections={subSections}
              activeCardId={activeSubId}
              onSelect={setSelectedSubSectionId}
            />

            <div
              data-inspector-field="backgroundImages"
              className={`transition-[box-shadow] duration-200 rounded-[10px] ${
                highlightedFieldKey === "backgroundImages" ||
                highlightedFieldKey === "backgroundImage"
                  ? "ring-2 ring-[var(--dash-brand)] ring-offset-2"
                  : ""
              }`}
            >
              <BackgroundMediaControl
                key={activeSubId}
                targetSectionId={activeSubId}
                label="Card Media"
                maxImages={3}
                allowAnimation={true}
                showOverlay={true}
                siblingTargetIds={subSections.map((s) => s.id)}
                {...subOverlayProps}
              />
            </div>
          </div>
        );
      })()}

      {/* Schema Controls */}
      <div className="p-3 space-y-3">
        <SectionHeader
          title="Section Controls"
          action={
            parentCompositeSchema ? (
              <button
                type="button"
                onClick={() => setSelectedSectionId(parentCompositeSchema.id)}
                className="text-[10.5px] font-medium text-[var(--dash-brand)] hover:underline"
              >
                ← Section
              </button>
            ) : undefined
          }
        />
        {parentCompositeSchema?.subSections && (
          <SubSectionTabs
            subSections={parentCompositeSchema.subSections}
            activeCardId={sectionId}
            onSelect={setSelectedSectionId}
          />
        )}
        {isNavbar && <NavbarHeightControl />}
        {schema?.controls.map((ctrl, idx) => renderControl(ctrl, idx))}
        {extraOS2Settings.map((field) => (
          <div
            key={field.id}
            data-inspector-field={field.id}
            className={`transition-[box-shadow] duration-200 rounded-[10px] ${
              highlightedFieldKey === field.id
                ? "ring-2 ring-[var(--dash-brand)] ring-offset-2"
                : ""
            }`}
          >
            <SettingFieldControl
              schema={field}
              value={sectionProps[field.id]}
              catalog={catalog}
              customPageRoutes={customPageRoutes}
              onChange={(val) => updateSectionProp(sectionId, field.id, val)}
            />
          </div>
        ))}
        {!isNavbar &&
          !(schema?.controls.length) &&
          extraOS2Settings.length === 0 && (
            <p className="text-[11.5px] text-[var(--dash-ink-tertiary)]">
              No extra layout settings for this section. Select any text or button
              inside it to customize styling.
            </p>
          )}
      </div>

      {/* Navbar Menu Links Editor (both default-template and legacy navbars) */}
      {isNavbar && (
        <div className="p-3 space-y-2.5">
          <SectionHeader
            title="Navigation Links"
            action={
              <button
                type="button"
                onClick={() => {
                  addNavItem();
                  showToast(
                    "Link added",
                    "Edit the label and destination path.",
                    "success",
                  );
                }}
                className="text-[11px] font-medium text-[var(--dash-brand)] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <PlusIcon className="w-3 h-3" />
                <span>Add link</span>
              </button>
            }
          />
          <div className="space-y-1.5">
            {navigation.map((item, idx) => {
              const allRouteChips = [...QUICK_ROUTES, ...customPageRoutes];
              return (
                <div
                  key={item.id ?? `nav-${idx}`}
                  className="p-2 rounded-[9px] border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] space-y-1.5"
                >
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      value={item.label}
                      onChange={(e) =>
                        updateNavItem(idx, { label: e.target.value })
                      }
                      placeholder="Link label"
                      aria-label={`Navbar link ${idx + 1} label`}
                      className="flex-1 min-w-0 h-8 lg:h-7 px-2 rounded-[6px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[16px] lg:text-[11.5px] text-[var(--dash-ink)] outline-none focus:border-[var(--dash-brand)]"
                    />
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveNavItem(idx, idx - 1)}
                      aria-label="Move link up"
                      className="w-7 h-7 rounded-[6px] inline-flex items-center justify-center text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-inset)] disabled:opacity-30 cursor-pointer shrink-0"
                    >
                      <ChevronDownIcon className="w-3.5 h-3.5 rotate-180" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === navigation.length - 1}
                      onClick={() => moveNavItem(idx, idx + 1)}
                      aria-label="Move link down"
                      className="w-7 h-7 rounded-[6px] inline-flex items-center justify-center text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-inset)] disabled:opacity-30 cursor-pointer shrink-0"
                    >
                      <ChevronDownIcon className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeNavItem(idx)}
                      aria-label={`Remove ${item.label || "link"}`}
                      className="w-7 h-7 rounded-[6px] inline-flex items-center justify-center text-[var(--dash-danger)] hover:bg-[var(--dash-danger)] hover:text-white cursor-pointer shrink-0 transition-colors"
                    >
                      <Trash2Icon className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="relative flex items-center">
                    <LinkIcon className="w-3 h-3 text-[var(--dash-ink-tertiary)] absolute left-2 pointer-events-none" />
                    <input
                      type="text"
                      value={item.href}
                      onChange={(e) =>
                        updateNavItem(idx, { href: e.target.value })
                      }
                      placeholder="/categories"
                      aria-label={`Navbar link ${idx + 1} path`}
                      className="w-full h-8 lg:h-7 pl-6 pr-2 rounded-[6px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[16px] lg:text-[11px] font-mono text-[var(--dash-ink)] outline-none focus:border-[var(--dash-brand)]"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {allRouteChips.map((r) => (
                      <button
                        key={`${r.label}-${r.href}`}
                        type="button"
                        onClick={() => updateNavItem(idx, { href: r.href })}
                        className={`px-1.5 py-0.5 rounded-[5px] text-[9.5px] font-medium border cursor-pointer transition-colors ${
                          item.href === r.href
                            ? "border-[var(--dash-brand)] bg-[var(--dash-brand)] text-white"
                            : "border-[var(--dash-border)] bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] hover:border-[var(--dash-brand)]"
                        }`}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* OS 2.0 Section Blocks */}
      {os2Manifest &&
        scope &&
        inst &&
        dyn?.os2Schema?.blocks &&
        dyn.os2Schema.blocks.length > 0 && (
          <div className="p-3 space-y-2">
            <SectionHeader title="Blocks in Section" />
            <div className="space-y-1">
              {(inst.blockOrder ?? []).map((bId, bIdx, allBlocks) => {
                const block = inst.blocks?.[bId];
                if (!block) return null;
                const bSchema = dyn.os2Schema?.blocks?.find(
                  (b) => b.type === block.type,
                );
                return (
                  <div
                    key={bId}
                    className={`flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-[8px] border transition-colors ${
                      block.disabled
                        ? "border-[var(--dash-border)] bg-[var(--dash-surface-inset)] text-[var(--dash-ink-muted)]"
                        : "border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] hover:border-[var(--dash-brand)]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedOS2Block({
                          scope,
                          sectionId,
                          blockId: bId,
                        })
                      }
                      className={`flex-1 min-w-0 text-left text-[11.5px] font-medium truncate cursor-pointer ${
                        block.disabled ? "line-through text-[var(--dash-ink-muted)]" : "text-[var(--dash-ink)]"
                      }`}
                    >
                      {bSchema?.name || block.type}
                    </button>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        disabled={bIdx === 0}
                        onClick={() =>
                          moveOS2Block(scope, sectionId, bIdx, bIdx - 1)
                        }
                        aria-label="Move block up"
                        className="w-6 h-6 rounded-[6px] inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface)] disabled:opacity-30"
                      >
                        <ChevronDownIcon className="w-3 h-3 rotate-180" />
                      </button>
                      <button
                        type="button"
                        disabled={bIdx >= allBlocks.length - 1}
                        onClick={() =>
                          moveOS2Block(scope, sectionId, bIdx, bIdx + 1)
                        }
                        aria-label="Move block down"
                        className="w-6 h-6 rounded-[6px] inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface)] disabled:opacity-30"
                      >
                        <ChevronDownIcon className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          toggleOS2BlockDisabled(scope, sectionId, bId)
                        }
                        aria-label={block.disabled ? "Show block" : "Hide block"}
                        className="w-6 h-6 rounded-[6px] inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface)]"
                      >
                        {block.disabled ? (
                          <EyeOffIcon className="w-3 h-3" />
                        ) : (
                          <EyeIcon className="w-3 h-3" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeOS2Block(scope, sectionId, bId)}
                        aria-label="Remove block"
                        className="w-6 h-6 rounded-[6px] inline-flex items-center justify-center text-[var(--dash-danger)] hover:bg-[var(--dash-danger)] hover:text-white transition-colors"
                      >
                        <Trash2Icon className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex flex-wrap gap-1 pt-0.5">
              {dyn.os2Schema.blocks.map((bSchema) => {
                const existingCount = (inst.blockOrder ?? []).filter(
                  (bId) => inst.blocks?.[bId]?.type === bSchema.type,
                ).length;
                const atLimit =
                  typeof bSchema.limit === "number" &&
                  existingCount >= bSchema.limit;
                return (
                  <button
                    key={bSchema.type}
                    type="button"
                    disabled={atLimit}
                    onClick={() => addOS2Block(scope, sectionId, bSchema)}
                    className="h-7 px-2 rounded-[7px] border border-dashed border-[var(--dash-border-strong)] bg-[var(--dash-surface)] hover:border-[var(--dash-brand)] text-[11px] font-medium text-[var(--dash-ink-secondary)] hover:text-[var(--dash-brand)] inline-flex items-center gap-1 disabled:opacity-40 disabled:pointer-events-none active:scale-[0.96] transition-colors"
                  >
                    <PlusIcon className="w-3 h-3" />
                    <span>{bSchema.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

      {/* Collapsible Element Jump List */}
      {schema?.editableNodes && schema.editableNodes.length > 0 && (
        <div className="p-3 space-y-2">
          <button
            type="button"
            onClick={() => setElementsListOverride((v) => !(v ?? isNavbar))}
            aria-expanded={showElementsList}
            className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
          >
            <span className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--dash-ink-tertiary)]">
              Elements in Section ({schema.editableNodes.length})
            </span>
            <ChevronDownIcon
              className={`w-3.5 h-3.5 text-[var(--dash-ink-tertiary)] transition-transform duration-150 ${
                showElementsList ? "rotate-180" : ""
              }`}
            />
          </button>

          {showElementsList && (
            <div className="space-y-1 pt-1">
              {schema.editableNodes.map((node) => (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => setSelectedBlockId(node.id)}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[8px] border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] hover:border-[var(--dash-brand)] hover:bg-[var(--dash-surface-inset)] text-left transition-colors duration-150"
                >
                  <span className="text-[11.5px] font-medium text-[var(--dash-ink)] truncate">
                    {node.label}
                  </span>
                  <span className="flex items-center gap-1 text-[9.5px] uppercase tracking-wider text-[var(--dash-ink-tertiary)] shrink-0">
                    <span>{node.kind}</span>
                    <ChevronDownIcon className="w-3 h-3 -rotate-90" />
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function OS2BlockInspector({
  target,
  catalog = null,
  customPageRoutes = [],
  highlightedFieldKey = null,
}: {
  target: OS2SelectedBlockTarget;
  catalog?: StoreCatalogData | null;
  customPageRoutes?: { label: string; href: string }[];
  highlightedFieldKey?: string | null;
}) {
  const { showToast } = useToast();
  const activeTemplateId = useBuilderStore((s) => s.activeTemplateId);
  const os2HeaderGroup = useBuilderStore((s) => s.os2HeaderGroup);
  const os2FooterGroup = useBuilderStore((s) => s.os2FooterGroup);
  const os2PagesByKey = useBuilderStore((s) => s.os2PagesByKey);
  const activePageKey = useBuilderStore((s) => s.activePageKey);
  const globalBrand = useBuilderStore((s) => s.globalBrand);

  const setSelectedSectionId = useBuilderStore((s) => s.setSelectedSectionId);
  const setSelectedScope = useBuilderStore((s) => s.setSelectedScope);
  const setSelectedOS2Block = useBuilderStore((s) => s.setSelectedOS2Block);
  const toggleOS2BlockDisabled = useBuilderStore(
    (s) => s.toggleOS2BlockDisabled,
  );
  const duplicateOS2Block = useBuilderStore((s) => s.duplicateOS2Block);
  const removeOS2Block = useBuilderStore((s) => s.removeOS2Block);
  const updateOS2BlockSetting = useBuilderStore((s) => s.updateOS2BlockSetting);
  const updateOS2BlockStyle = useBuilderStore((s) => s.updateOS2BlockStyle);
  const resetOS2BlockStyle = useBuilderStore((s) => s.resetOS2BlockStyle);
  const [typographyExpanded, setTypographyExpanded] = useState<boolean | null>(
    null,
  );

  const manifest = getTemplateManifest(activeTemplateId);
  if (!isOS2Manifest(manifest)) return null;

  const container =
    target.scope === "header"
      ? os2HeaderGroup
      : target.scope === "footer"
        ? os2FooterGroup
        : (os2PagesByKey[activePageKey]?.templateJson ?? EMPTY_OS2_CONTAINER);
  const section = container.sections[target.sectionId];
  const block = section?.blocks?.[target.blockId];
  if (!section || !block) return null;

  const sectionSchema = manifest.os2Sections[section.type];
  const blockSchema = sectionSchema?.blocks?.find((b) => b.type === block.type);
  const isTypographyOpen =
    typographyExpanded ?? ((blockSchema?.settings.length ?? 0) === 0);
  const blockStyle = block.style ?? {};
  const fontSizeVal =
    typeof blockStyle.fontSize === "number" ? blockStyle.fontSize : 16;
  const textColorHex = cssColorToHex(blockStyle.color, globalBrand.textColor);
  const bgColorHex = cssColorToHex(
    blockStyle.backgroundColor,
    globalBrand.primaryColor,
  );
  const borderColorHex = cssColorToHex(
    blockStyle.borderColor,
    globalBrand.textColor,
  );
  const supportsIcon = Boolean(
    block.type.includes("button") ||
      block.type.includes("badge") ||
      block.type.includes("feature") ||
      typeof blockStyle.iconName === "string" ||
      typeof block.settings?.icon === "string",
  );

  return (
    <div className="divide-y divide-[var(--dash-border)]">
      {/* Header */}
      <div className="p-3 space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <button
              type="button"
              onClick={() => {
                setSelectedSectionId(target.sectionId);
                setSelectedScope(target.scope);
              }}
              className="text-[11px] font-medium text-[var(--dash-brand)] hover:underline cursor-pointer truncate block max-w-full"
            >
              ← {sectionSchema?.name || target.sectionId}
            </button>
            <h3 className="mt-0.5 text-[13px] font-semibold text-[var(--dash-ink)] truncate">
              {blockSchema?.name || block.type}
            </h3>
          </div>
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                toggleOS2BlockDisabled(
                  target.scope,
                  target.sectionId,
                  target.blockId,
                )
              }
              title={block.disabled ? "Show block" : "Hide block"}
              aria-label={block.disabled ? "Show block" : "Hide block"}
              className="w-8 h-8 lg:w-7 lg:h-7 rounded-[7px] inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)]"
            >
              {block.disabled ? (
                <EyeOffIcon className="w-3.5 h-3.5" />
              ) : (
                <EyeIcon className="w-3.5 h-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                duplicateOS2Block(
                  target.scope,
                  target.sectionId,
                  target.blockId,
                );
                showToast("Block duplicated", undefined, "success");
              }}
              title="Duplicate block"
              aria-label="Duplicate block"
              className="w-8 h-8 lg:w-7 lg:h-7 rounded-[7px] inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)]"
            >
              <CopyIcon className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                removeOS2Block(target.scope, target.sectionId, target.blockId)
              }
              title="Remove block"
              aria-label="Remove block"
              className="w-8 h-8 lg:w-7 lg:h-7 rounded-[7px] inline-flex items-center justify-center text-[var(--dash-danger)] hover:bg-[var(--dash-danger)] hover:text-white transition-colors"
            >
              <Trash2Icon className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setSelectedOS2Block(null)}
              title="Close inspector"
              aria-label="Close inspector"
              className="w-8 h-8 lg:w-7 lg:h-7 rounded-[7px] inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)]"
            >
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Block Schema Settings */}
      {blockSchema && blockSchema.settings.length > 0 && (
        <div className="p-3 space-y-3">
          <SectionHeader title="Block Content" />
          {blockSchema.settings.map((field) => (
            <div
              key={field.id}
              data-inspector-field={field.id}
              className={`transition-[box-shadow] duration-200 rounded-[10px] ${
                highlightedFieldKey === field.id
                  ? "ring-2 ring-[var(--dash-brand)] ring-offset-2"
                  : ""
              }`}
            >
              <SettingFieldControl
                schema={field}
                value={block.settings?.[field.id]}
                catalog={catalog}
                customPageRoutes={customPageRoutes}
                onChange={(val) =>
                  updateOS2BlockSetting(
                    target.scope,
                    target.sectionId,
                    target.blockId,
                    field.id,
                    val,
                  )
                }
              />
            </div>
          ))}
        </div>
      )}

      {/* Collapsible Appearance & Typography */}
      <div className="p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setTypographyExpanded((v) => !(v ?? isTypographyOpen))}
            aria-expanded={isTypographyOpen}
            className="flex-1 flex items-center justify-between text-left text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
          >
            <span>Typography &amp; Style</span>
            <ChevronDownIcon
              className={`w-3.5 h-3.5 transition-transform duration-150 ${
                isTypographyOpen ? "rotate-180" : ""
              }`}
            />
          </button>
          {isTypographyOpen && block.style && (
            <button
              type="button"
              onClick={() => {
                resetOS2BlockStyle(
                  target.scope,
                  target.sectionId,
                  target.blockId,
                );
                showToast("Style reset", undefined, "info");
              }}
              className="text-[10.5px] font-medium text-[var(--dash-brand)] hover:underline shrink-0"
            >
              Reset
            </button>
          )}
        </div>

        {isTypographyOpen && (
          <div className="space-y-3 pt-1">
            <label className="block space-y-1">
              <span className="text-[10.5px] font-medium text-[var(--dash-ink-secondary)]">
                Font family
              </span>
              <select
                name={`os2-blk-font-${target.blockId}`}
                value={blockStyle.fontFamily ?? ""}
                onChange={(e) =>
                  updateOS2BlockStyle(
                    target.scope,
                    target.sectionId,
                    target.blockId,
                    { fontFamily: e.target.value || undefined },
                  )
                }
                className="w-full h-9 lg:h-8 px-2.5 rounded-[8px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[16px] lg:text-[12px] text-[var(--dash-ink)] outline-none focus:border-[var(--dash-brand)]"
              >
                {FONT_FAMILY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            {/* Font Size */}
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11.5px] font-medium text-[var(--dash-ink-secondary)]">
                Font size
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    updateOS2BlockStyle(
                      target.scope,
                      target.sectionId,
                      target.blockId,
                      { fontSize: Math.max(10, fontSizeVal - 1) },
                    )
                  }
                  aria-label="Decrease font size"
                  className="w-8 h-8 lg:w-7 lg:h-7 rounded-[7px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] hover:bg-[var(--dash-surface-subtle)] inline-flex items-center justify-center text-[var(--dash-ink-secondary)]"
                >
                  <MinusIcon className="w-3 h-3" />
                </button>
                <input
                  type="number"
                  min={10}
                  max={96}
                  value={fontSizeVal}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    if (Number.isFinite(n) && n >= 8 && n <= 120) {
                      updateOS2BlockStyle(
                        target.scope,
                        target.sectionId,
                        target.blockId,
                        { fontSize: n },
                      );
                    }
                  }}
                  className="w-14 h-8 lg:h-7 text-center rounded-[7px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[16px] lg:text-[11.5px] font-mono tabular-nums text-[var(--dash-ink)] outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    updateOS2BlockStyle(
                      target.scope,
                      target.sectionId,
                      target.blockId,
                      { fontSize: Math.min(96, fontSizeVal + 1) },
                    )
                  }
                  aria-label="Increase font size"
                  className="w-8 h-8 lg:w-7 lg:h-7 rounded-[7px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] hover:bg-[var(--dash-surface-subtle)] inline-flex items-center justify-center text-[var(--dash-ink-secondary)]"
                >
                  <PlusIcon className="w-3 h-3" />
                </button>
              </div>
            </div>

            {/* Font Weight */}
            <div className="space-y-1">
              <span className="block text-[10.5px] font-medium text-[var(--dash-ink-secondary)]">
                Weight
              </span>
              <div className="grid grid-cols-4 gap-0.5 p-0.5 rounded-[8px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
                {(["400", "500", "600", "700"] as const).map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() =>
                      updateOS2BlockStyle(
                        target.scope,
                        target.sectionId,
                        target.blockId,
                        { fontWeight: w },
                      )
                    }
                    className={`h-8 lg:h-6 rounded-[6px] text-[10.5px] font-medium tabular-nums transition-colors ${
                      blockStyle.fontWeight === w
                        ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                        : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                    }`}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>

            {/* Italic, Underline & Alignment */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  updateOS2BlockStyle(
                    target.scope,
                    target.sectionId,
                    target.blockId,
                    {
                      fontStyle:
                        blockStyle.fontStyle === "italic" ? "normal" : "italic",
                    },
                  )
                }
                aria-label="Italic"
                className={`w-8 h-8 lg:w-7 lg:h-7 rounded-[7px] border inline-flex items-center justify-center transition-colors ${
                  blockStyle.fontStyle === "italic"
                    ? "border-[var(--dash-brand)] bg-[var(--dash-brand)] text-white"
                    : "border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] hover:border-[var(--dash-brand)]"
                }`}
              >
                <ItalicIcon className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  updateOS2BlockStyle(
                    target.scope,
                    target.sectionId,
                    target.blockId,
                    {
                      textDecoration:
                        blockStyle.textDecoration === "underline"
                          ? "none"
                          : "underline",
                    },
                  )
                }
                aria-label="Underline"
                className={`w-8 h-8 lg:w-7 lg:h-7 rounded-[7px] border inline-flex items-center justify-center transition-colors ${
                  blockStyle.textDecoration === "underline"
                    ? "border-[var(--dash-brand)] bg-[var(--dash-brand)] text-white"
                    : "border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] hover:border-[var(--dash-brand)]"
                }`}
              >
                <UnderlineIcon className="w-3.5 h-3.5" />
              </button>
              <div className="flex-1 grid grid-cols-3 gap-0.5 p-0.5 rounded-[8px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
                {(["left", "center", "right"] as const).map((pos) => {
                  const Icon =
                    pos === "left"
                      ? AlignLeftIcon
                      : pos === "center"
                        ? AlignCenterIcon
                        : AlignRightIcon;
                  return (
                    <button
                      key={pos}
                      type="button"
                      onClick={() =>
                        updateOS2BlockStyle(
                          target.scope,
                          target.sectionId,
                          target.blockId,
                          { textAlign: pos },
                        )
                      }
                      aria-label={`Align ${pos}`}
                      className={`h-7 lg:h-6 rounded-[6px] inline-flex items-center justify-center transition-colors ${
                        blockStyle.textAlign === pos
                          ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                          : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Letter Case */}
            <div className="space-y-1">
              <span className="block text-[10.5px] font-medium text-[var(--dash-ink-secondary)]">
                Letter case
              </span>
              <div className="grid grid-cols-4 gap-0.5 p-0.5 rounded-[8px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
                {(
                  [
                    { value: "none", label: "Auto" },
                    { value: "uppercase", label: "AA" },
                    { value: "capitalize", label: "Aa" },
                    { value: "lowercase", label: "aa" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() =>
                      updateOS2BlockStyle(
                        target.scope,
                        target.sectionId,
                        target.blockId,
                        { textTransform: opt.value },
                      )
                    }
                    className={`h-8 lg:h-6 rounded-[6px] text-[10.5px] font-medium transition-colors duration-150 ${
                      (blockStyle.textTransform ?? "none") === opt.value
                        ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                        : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Line Height & Letter Spacing */}
            <div className="grid grid-cols-2 gap-1.5">
              <NumericField
                label="LH"
                step={0.05}
                min={0.7}
                max={3}
                value={Number(
                  (typeof blockStyle.lineHeight === "number" &&
                  Number.isFinite(blockStyle.lineHeight)
                    ? blockStyle.lineHeight
                    : 1.3
                  ).toFixed(2),
                )}
                onChange={(val) =>
                  updateOS2BlockStyle(
                    target.scope,
                    target.sectionId,
                    target.blockId,
                    {
                      lineHeight:
                        Math.round(Math.max(0.7, Math.min(3, val)) * 100) / 100,
                    },
                  )
                }
              />
              <NumericField
                label="LS"
                step={0.5}
                min={-4}
                max={20}
                suffix="px"
                value={Number(
                  (typeof blockStyle.letterSpacing === "number" &&
                  Number.isFinite(blockStyle.letterSpacing)
                    ? blockStyle.letterSpacing
                    : 0
                  ).toFixed(1),
                )}
                onChange={(val) =>
                  updateOS2BlockStyle(
                    target.scope,
                    target.sectionId,
                    target.blockId,
                    {
                      letterSpacing:
                        Math.round(Math.max(-4, Math.min(20, val)) * 10) / 10,
                    },
                  )
                }
              />
            </div>

            {/* Colors */}
            <div className="space-y-2 pt-0.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-medium text-[var(--dash-ink-secondary)]">
                  Text color
                </span>
                <ColorPickerPopover
                  label="Text color"
                  currentColor={textColorHex}
                  onChange={(color) =>
                    updateOS2BlockStyle(
                      target.scope,
                      target.sectionId,
                      target.blockId,
                      { color },
                    )
                  }
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-medium text-[var(--dash-ink-secondary)]">
                  Background fill
                </span>
                <ColorPickerPopover
                  label="Background fill"
                  currentColor={bgColorHex}
                  onChange={(backgroundColor) =>
                    updateOS2BlockStyle(
                      target.scope,
                      target.sectionId,
                      target.blockId,
                      { backgroundColor },
                    )
                  }
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-medium text-[var(--dash-ink-secondary)]">
                  Border color
                </span>
                <ColorPickerPopover
                  label="Border color"
                  currentColor={borderColorHex}
                  onChange={(borderColor) =>
                    updateOS2BlockStyle(
                      target.scope,
                      target.sectionId,
                      target.blockId,
                      { borderColor },
                    )
                  }
                />
              </div>
            </div>

            {/* Border width */}
            <div className="space-y-1">
              <span className="block text-[10.5px] font-medium text-[var(--dash-ink-secondary)]">
                Border width
              </span>
              <div className="grid grid-cols-4 gap-0.5 p-0.5 rounded-[8px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
                {BORDER_WIDTH_PRESETS.map((w) => {
                  const activeWidth =
                    blockStyle.borderWidth ??
                    (blockStyle.borderColor ? "1px" : "0px");
                  return (
                    <button
                      key={w}
                      type="button"
                      onClick={() =>
                        updateOS2BlockStyle(
                          target.scope,
                          target.sectionId,
                          target.blockId,
                          {
                            borderWidth: w,
                            ...(w !== "0px" && !blockStyle.borderColor
                              ? { borderColor: borderColorHex }
                              : {}),
                          },
                        )
                      }
                      className={`h-7 lg:h-6 rounded-[6px] text-[10.5px] font-medium tabular-nums transition-colors ${
                        activeWidth === w
                          ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                          : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                      }`}
                    >
                      {w}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Corner Roundness */}
            {(() => {
              const os2RadiusRaw = blockStyle.borderRadius || "12px";
              const os2RadiusPx = parseRadiusPx(os2RadiusRaw);
              const os2IsPill = isPillRadius(os2RadiusRaw);
              return (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10.5px] font-medium text-[var(--dash-ink-secondary)]">
                      Corner roundness
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[var(--dash-surface-inset)] border border-[var(--dash-border)] font-mono tabular-nums text-[10px] font-medium text-[var(--dash-ink)]">
                      {os2IsPill ? "Pill" : `${os2RadiusPx}px`}
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-0.5 p-0.5 rounded-[8px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
                    {RADIUS_PRESETS.map((rad) => {
                      const active =
                        rad.val === "9999px"
                          ? os2IsPill
                          : !os2IsPill &&
                            os2RadiusPx === parseRadiusPx(rad.val);
                      return (
                        <button
                          key={rad.val}
                          type="button"
                          onClick={() =>
                            updateOS2BlockStyle(
                              target.scope,
                              target.sectionId,
                              target.blockId,
                              { borderRadius: rad.val },
                            )
                          }
                          className={`h-7 lg:h-6 rounded-[6px] text-[10.5px] font-medium tabular-nums transition-colors ${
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
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="Decrease block corner radius"
                      onClick={() => {
                        const base = os2IsPill ? 40 : os2RadiusPx;
                        updateOS2BlockStyle(
                          target.scope,
                          target.sectionId,
                          target.blockId,
                          { borderRadius: `${Math.max(0, base - 2)}px` },
                        );
                      }}
                      className="w-7 h-7 lg:w-6 lg:h-6 rounded-[6px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] inline-flex items-center justify-center text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] shrink-0"
                    >
                      <MinusIcon className="w-3 h-3" />
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={40}
                      step={1}
                      aria-label="Block corner radius"
                      value={os2IsPill ? 40 : Math.min(40, os2RadiusPx)}
                      onChange={(e) => {
                        const px = Number(e.target.value);
                        updateOS2BlockStyle(
                          target.scope,
                          target.sectionId,
                          target.blockId,
                          { borderRadius: px >= 40 ? "9999px" : `${px}px` },
                        );
                      }}
                      className="flex-1 min-w-0 accent-[var(--dash-brand)] cursor-pointer"
                    />
                    <button
                      type="button"
                      aria-label="Increase block corner radius"
                      onClick={() => {
                        const base = os2IsPill ? 40 : os2RadiusPx;
                        const next = Math.min(48, base + 2);
                        updateOS2BlockStyle(
                          target.scope,
                          target.sectionId,
                          target.blockId,
                          { borderRadius: next >= 40 ? "9999px" : `${next}px` },
                        );
                      }}
                      className="w-7 h-7 lg:w-6 lg:h-6 rounded-[6px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] inline-flex items-center justify-center text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] shrink-0"
                    >
                      <PlusIcon className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })()}

            {/* Optional Icon & Styling */}
            {supportsIcon && (() => {
              const activeBlkIcon = String(
                blockStyle.iconName ||
                  block.settings?.icon ||
                  (block.type.includes("button") ? "none" : "sparkles"),
              );
              const activeIconSize = blockStyle.iconSize ?? 16;
              return (
                <div className="space-y-2.5 pt-2 border-t border-[var(--dash-border)]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10.5px] font-medium text-[var(--dash-ink-secondary)]">
                      Block Icon
                    </span>
                    <IconPickerPopover
                      variant="compact"
                      label="Icon"
                      value={activeBlkIcon}
                      allowNone={true}
                      onChange={(iconName) =>
                        updateOS2BlockStyle(
                          target.scope,
                          target.sectionId,
                          target.blockId,
                          { iconName },
                        )
                      }
                    />
                  </div>
                  {activeBlkIcon !== "none" && (
                    <>
                      <div className="grid grid-cols-2 gap-2 items-center">
                        <div>
                          <span className="block text-[10px] text-[var(--dash-ink-tertiary)] mb-1">
                            Placement
                          </span>
                          <div className="grid grid-cols-2 gap-0.5 p-0.5 rounded-[8px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
                            {(["left", "right"] as const).map((side) => (
                              <button
                                key={side}
                                type="button"
                                onClick={() =>
                                  updateOS2BlockStyle(
                                    target.scope,
                                    target.sectionId,
                                    target.blockId,
                                    { iconPosition: side },
                                  )
                                }
                                className={`h-7 lg:h-6 rounded-[6px] text-[10.5px] font-medium capitalize transition-colors ${
                                  (blockStyle.iconPosition ?? "left") === side
                                    ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                                    : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                                }`}
                              >
                                {side}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <span className="block text-[10px] text-[var(--dash-ink-tertiary)] mb-1">
                            Icon Size (px)
                          </span>
                          <div className="flex items-center h-8 lg:h-6 rounded-[7px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] overflow-hidden">
                            <button
                              type="button"
                              aria-label="Decrease block icon size"
                              onClick={() =>
                                updateOS2BlockStyle(
                                  target.scope,
                                  target.sectionId,
                                  target.blockId,
                                  { iconSize: Math.max(10, activeIconSize - 1) },
                                )
                              }
                              className="w-7 lg:w-6 h-full inline-flex items-center justify-center text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)]"
                            >
                              <MinusIcon className="w-3 h-3" />
                            </button>
                            <span className="flex-1 text-center text-[11px] font-medium tabular-nums text-[var(--dash-ink)]">
                              {activeIconSize}
                            </span>
                            <button
                              type="button"
                              aria-label="Increase block icon size"
                              onClick={() =>
                                updateOS2BlockStyle(
                                  target.scope,
                                  target.sectionId,
                                  target.blockId,
                                  { iconSize: Math.min(36, activeIconSize + 1) },
                                )
                              }
                              className="w-7 lg:w-6 h-full inline-flex items-center justify-center text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)]"
                            >
                              <PlusIcon className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>

                      <div>
                        <span className="block text-[10px] text-[var(--dash-ink-tertiary)] mb-1">
                          Icon Rotation
                        </span>
                        <div className="grid grid-cols-5 gap-0.5 p-0.5 rounded-[8px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
                          {[0, 45, 90, 180, 270].map((deg) => (
                            <button
                              key={deg}
                              type="button"
                              onClick={() =>
                                updateOS2BlockStyle(
                                  target.scope,
                                  target.sectionId,
                                  target.blockId,
                                  { iconRotation: deg },
                                )
                              }
                              className={`h-7 lg:h-6 rounded-[6px] text-[10px] font-medium tabular-nums transition-colors ${
                                (blockStyle.iconRotation ?? 0) === deg
                                  ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                                  : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                              }`}
                            >
                              {deg}°
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-[var(--dash-ink-secondary)]">
                          Icon tint
                        </span>
                        <div className="flex items-center gap-1.5">
                          {blockStyle.iconColor ? (
                            <button
                              type="button"
                              onClick={() =>
                                updateOS2BlockStyle(
                                  target.scope,
                                  target.sectionId,
                                  target.blockId,
                                  { iconColor: undefined },
                                )
                              }
                              className="text-[10.5px] font-medium text-[var(--dash-brand)] hover:underline"
                            >
                              Match text
                            </button>
                          ) : null}
                          <ColorPickerPopover
                            label="Block icon color"
                            currentColor={cssColorToHex(
                              blockStyle.iconColor || textColorHex,
                              textColorHex,
                            )}
                            onChange={(iconColor) =>
                              updateOS2BlockStyle(
                                target.scope,
                                target.sectionId,
                                target.blockId,
                                { iconColor },
                              )
                            }
                          />
                        </div>
                      </div>
                    </>
                  )}
                </div>
              );
            })()}
          </div>
        )}
      </div>
    </div>
  );
}

function IdleInspector({ activePage }: { activePage: string }) {
  const isHidden = useBuilderStore((s) => s.isHidden);
  const restoreAllElements = useBuilderStore((s) => s.restoreAllElements);
  const os2Mode = useBuilderStore((s) => s.os2Mode);
  const os2PagesByKey = useBuilderStore((s) => s.os2PagesByKey);

  const pageMeta = PAGE_REGISTRY.find((p) => p.id === activePage);
  const pageTitle =
    (os2Mode ? os2PagesByKey[activePage]?.title : undefined) ??
    pageMeta?.name ??
    "Storefront Page";
  const hiddenCount = Object.values(isHidden).filter(Boolean).length;

  return (
    <div className="divide-y divide-[var(--dash-border)]">
      <div className="p-3 space-y-1">
        <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--dash-ink-tertiary)]">
          Canvas Inspector
        </span>
        <h3 className="text-[13px] font-semibold text-[var(--dash-ink)]">
          {pageTitle}
        </h3>
        <p className="text-[11.5px] text-[var(--dash-ink-secondary)] leading-snug">
          Tap any section, text block, button, or icon on the canvas or in the
          Sections tree to edit its properties.
        </p>
      </div>

      {hiddenCount > 0 && (
        <div className="p-3 space-y-2">
          <SectionHeader title="Hidden Elements" />
          <div className="flex items-center justify-between gap-2 p-2 rounded-[8px] border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)]">
            <span className="text-[11.5px] tabular-nums text-[var(--dash-ink-secondary)]">
              {hiddenCount} hidden element{hiddenCount > 1 ? "s" : ""}
            </span>
            <button
              type="button"
              onClick={restoreAllElements}
              className="px-2.5 py-1 rounded-[6px] text-[10.5px] font-medium bg-[var(--dash-brand)] text-white hover:bg-[var(--dash-brand-hover)] transition-colors"
            >
              Restore all
            </button>
          </div>
        </div>
      )}

      {/* Keyboard Shortcuts (Desktop only) */}
      <div className="hidden lg:block p-3 space-y-2">
        <SectionHeader title="Studio Shortcuts" />
        <div className="space-y-1.5 text-[11px]">
          {[
            ["Undo / Redo", "Cmd/Ctrl + Z"],
            ["Save Draft", "Cmd/Ctrl + S"],
            ["Toggle Grid", "G"],
            ["Nudge 1px / 10px", "Arrows / Shift"],
            ["Axis Lock", "Hold Shift"],
            ["Bypass Snap", "Hold Alt"],
          ].map(([action, keys]) => (
            <div
              key={action}
              className="flex items-center justify-between text-[var(--dash-ink-secondary)]"
            >
              <span>{action}</span>
              <kbd className="px-1.5 py-0.5 rounded bg-[var(--dash-surface-inset)] border border-[var(--dash-border)] text-[10px] font-mono text-[var(--dash-ink-tertiary)]">
                {keys}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function InspectorPanel({
  activePage,
  onCollapse,
  catalog = null,
  customPageRoutes = [],
  focusedField = null,
}: InspectorPanelProps) {
  void onCollapse;
  const containerRef = useRef<HTMLDivElement>(null);
  const [highlightedFieldKey, setHighlightedFieldKey] = useState<string | null>(
    null,
  );
  const selectedBlockId = useBuilderStore((s) => s.selectedBlockId);
  const selectedOS2Block = useBuilderStore((s) => s.selectedOS2Block);
  const selectedSectionId = useBuilderStore((s) => s.selectedSectionId);

  useEffect(() => {
    if (!focusedField?.key) return;
    let clearTimer: ReturnType<typeof setTimeout> | null = null;
    const raf = requestAnimationFrame(() => {
      const root = containerRef.current;
      if (!root) return;
      const escapedKey =
        typeof CSS !== "undefined" && typeof CSS.escape === "function"
          ? CSS.escape(focusedField.key)
          : focusedField.key.replace(/"/g, '\\"');
      let match = root.querySelector<HTMLElement>(
        `[data-inspector-field="${escapedKey}"]`,
      );
      let resolvedKey = focusedField.key;
      if (!match && focusedField.key === "backgroundImage") {
        match = root.querySelector<HTMLElement>(
          '[data-inspector-field="backgroundImages"]',
        );
        resolvedKey = "backgroundImages";
      }
      if (!match) return;
      match.scrollIntoView({ behavior: "smooth", block: "nearest" });
      setHighlightedFieldKey(resolvedKey);
      clearTimer = setTimeout(() => setHighlightedFieldKey(null), 1400);
    });
    return () => {
      cancelAnimationFrame(raf);
      if (clearTimer) clearTimeout(clearTimer);
    };
  }, [focusedField, selectedSectionId, selectedOS2Block]);

  if (selectedBlockId) {
    return (
      <div ref={containerRef}>
        <ElementInspector key={selectedBlockId} blockId={selectedBlockId} />
      </div>
    );
  }
  if (selectedOS2Block) {
    return (
      <div ref={containerRef}>
        <OS2BlockInspector
          key={`${selectedOS2Block.scope}:${selectedOS2Block.sectionId}:${selectedOS2Block.blockId}`}
          target={selectedOS2Block}
          catalog={catalog}
          customPageRoutes={customPageRoutes}
          highlightedFieldKey={highlightedFieldKey}
        />
      </div>
    );
  }
  if (selectedSectionId) {
    return (
      <div ref={containerRef}>
        <SectionInspector
          key={selectedSectionId}
          sectionId={selectedSectionId}
          catalog={catalog}
          customPageRoutes={customPageRoutes}
          highlightedFieldKey={highlightedFieldKey}
        />
      </div>
    );
  }
  return (
    <div ref={containerRef}>
      <IdleInspector activePage={activePage} />
    </div>
  );
}
