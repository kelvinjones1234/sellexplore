"use client";

import React from "react";
import {
  OVERLAY_BLEND_OPTIONS,
  OVERLAY_DIRECTION_OPTIONS,
  OVERLAY_HOVER_OPTIONS,
  OVERLAY_MOOD_PRESETS,
  OVERLAY_QUICK_COLORS,
  OVERLAY_SETTING_KEYS,
  OVERLAY_TYPE_OPTIONS,
  buildOverlayLayerStyles,
  extractOverlayProps,
  renderOverlay,
  resolveOverlayConfig,
  type OverlayBlendMode,
  type OverlayDirection,
  type OverlayHoverEffect,
  type OverlayMoodPreset,
  type OverlayType,
} from "@/src/storefront-core/overlay-presets";
import { useBuilderStore } from "@/src/builder/store/use-builder-store";
import { cssColorToHex } from "@/src/builder/store/node-runtime-registry";
import ColorPickerPopover from "@/src/builder/utils/color-picker-popover";
import { useToast } from "@/src/context/toast-context";

const EMPTY_PROPS: Record<string, unknown> = {};

export interface OverlaySettingsControlProps {
  targetSectionId: string;
  label?: string;
  allowOpacity?: boolean;
  defaultStyle?: OverlayType;
  defaultOpacity?: number;
  defaultHoverEffect?: OverlayHoverEffect;
  showHoverEffect?: boolean;
  siblingTargetIds?: string[];
  siblingLabel?: string;
}

function getPreviewImage(sectionProps: Record<string, unknown>): string | null {
  if (
    Array.isArray(sectionProps.backgroundImages) &&
    typeof sectionProps.backgroundImages[0] === "string" &&
    sectionProps.backgroundImages[0].trim()
  ) {
    return sectionProps.backgroundImages[0].trim();
  }
  if (
    typeof sectionProps.backgroundImage === "string" &&
    sectionProps.backgroundImage.trim()
  ) {
    return sectionProps.backgroundImage.trim();
  }
  return null;
}

function isLightWashColor(hexOrVar: string): boolean {
  const clean = hexOrVar.trim().toLowerCase();
  return (
    clean === "#fff" ||
    clean === "#ffffff" ||
    clean.startsWith("#f") ||
    clean.startsWith("#e")
  );
}

export default function OverlaySettingsControl({
  targetSectionId,
  label = "Card Overlay",
  allowOpacity = true,
  defaultStyle = "frosted-glass",
  defaultOpacity,
  defaultHoverEffect = "none",
  showHoverEffect = true,
  siblingTargetIds,
  siblingLabel = "Apply to all cards",
}: OverlaySettingsControlProps) {
  const { showToast } = useToast();
  const sectionProps =
    useBuilderStore((s) => s.sectionProps[targetSectionId]) ?? EMPTY_PROPS;
  const globalBrand = useBuilderStore((s) => s.globalBrand);
  const updateSectionProp = useBuilderStore((s) => s.updateSectionProp);
  const updateSectionProps = useBuilderStore((s) => s.updateSectionProps);
  const applySectionPropsToTargets = useBuilderStore(
    (s) => s.applySectionPropsToTargets,
  );

  const brandColor = globalBrand.primaryColor || "#BC5633";
  const resolved = extractOverlayProps(sectionProps, {
    defaultStyle,
    defaultOpacity,
    defaultHoverEffect,
    brandColor,
  });

  const activeMeta =
    OVERLAY_TYPE_OPTIONS.find((o) => o.value === resolved.style) ??
    OVERLAY_TYPE_OPTIONS[0];

  const isCustomized = OVERLAY_SETTING_KEYS.some(
    (k) => sectionProps[k] !== undefined,
  );
  const previewImage = getPreviewImage(sectionProps);

  const handleReset = () => {
    const clearPatch: Record<string, undefined> = {};
    for (const key of OVERLAY_SETTING_KEYS) {
      clearPatch[key] = undefined;
    }
    updateSectionProps(targetSectionId, clearPatch);
    showToast("Overlay reset", "Restored template overlay defaults.", "info");
  };

  const handleApplyToSiblings = () => {
    if (!siblingTargetIds || siblingTargetIds.length < 2) return;
    applySectionPropsToTargets(siblingTargetIds, {
      overlayStyle: resolved.style,
      overlayOpacity: resolved.opacity,
      overlayColor: resolved.color,
      overlaySecondaryColor: resolved.secondaryColor,
      overlayDirection: resolved.direction,
      overlayBlur: resolved.blur,
      overlayBlendMode: resolved.blendMode,
      overlayHoverEffect: resolved.hoverEffect,
    });
    showToast(
      "Overlay applied",
      `Copied overlay settings to all ${siblingTargetIds.length} cards.`,
      "success",
    );
  };

  const handleApplyMoodPreset = (preset: OverlayMoodPreset) => {
    updateSectionProps(targetSectionId, {
      ...preset.patch,
      overlaySecondaryColor:
        preset.patch.overlaySecondaryColor ===
        "var(--color-brand-primary, #BC5633)"
          ? brandColor
          : preset.patch.overlaySecondaryColor,
    });
  };

  const isMoodPresetActive = (preset: OverlayMoodPreset): boolean => {
    const presetSecondary =
      preset.patch.overlaySecondaryColor ===
      "var(--color-brand-primary, #BC5633)"
        ? brandColor.toLowerCase()
        : preset.patch.overlaySecondaryColor.toLowerCase();
    return (
      resolved.style === preset.patch.overlayStyle &&
      resolved.opacity === preset.patch.overlayOpacity &&
      resolved.color.toLowerCase() === preset.patch.overlayColor.toLowerCase() &&
      resolved.blur === preset.patch.overlayBlur &&
      resolved.blendMode === preset.patch.overlayBlendMode &&
      resolved.secondaryColor.toLowerCase() === presetSecondary
    );
  };

  const primaryHex = cssColorToHex(resolved.color, "#000000");
  const secondaryHex = cssColorToHex(resolved.secondaryColor, brandColor);
  const lightWash =
    resolved.style !== "none" &&
    resolved.opacity >= 35 &&
    isLightWashColor(primaryHex) &&
    resolved.style !== "spotlight";

  return (
    <div className="space-y-3">
      {/* Header + Sibling Copy & Reset Actions */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--dash-ink-tertiary)] truncate">
          {label}
        </span>

        <div className="flex items-center gap-1.5 shrink-0">
          {siblingTargetIds && siblingTargetIds.length > 1 && (
            <button
              type="button"
              onClick={handleApplyToSiblings}
              title={siblingLabel}
              className="h-6 px-2 rounded-[6px] bg-[var(--dash-surface)] hover:bg-[var(--dash-surface-inset)] border border-[var(--dash-border-strong)] text-[10px] font-medium text-[var(--dash-ink-secondary)] hover:text-[var(--dash-brand)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 cursor-pointer"
            >
              Apply all
            </button>
          )}
          {isCustomized && (
            <button
              type="button"
              onClick={handleReset}
              className="h-6 px-2 rounded-[6px] bg-[var(--dash-surface)] hover:bg-[var(--dash-surface-inset)] border border-[var(--dash-border-strong)] text-[10px] font-medium text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Live Mini Card Preview */}
      <div className="group relative h-[76px] rounded-[12px] overflow-hidden ring-1 ring-inset ring-black/10 bg-[#1C1917]">
        {previewImage ? (
          <img
            src={previewImage}
            alt="Overlay preview"
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(135deg, #D9C3B0 0%, #8E7462 42%, #3D312A 100%)",
            }}
          >
            <div
              className="absolute -right-4 -top-4 w-20 h-20 rounded-full opacity-55"
              style={{
                background:
                  "radial-gradient(circle, #FFF6EE 0%, transparent 72%)",
              }}
            />
          </div>
        )}

        {renderOverlay(resolved, { brandColor })}

        <div className="relative z-20 h-full p-2.5 flex items-end justify-between gap-2 pointer-events-none">
          <div className="min-w-0">
            <p
              className={`text-[9.5px] uppercase tracking-[0.12em] font-medium ${
                lightWash ? "text-[#332F2D]" : "text-white"
              }`}
            >
              {showHoverEffect && resolved.hoverEffect !== "none"
                ? `Hover: ${resolved.hoverEffect}`
                : "Card preview"}
            </p>
            <p
              className={`text-[12px] font-semibold tracking-[-0.01em] truncate ${
                lightWash ? "text-[#0F0E0D]" : "text-white"
              }`}
            >
              Featured Collection
            </p>
          </div>
          <span className="px-1.5 py-0.5 rounded-[5px] bg-[#0F0E0D] text-white border border-white/20 text-[9.5px] font-mono tabular-nums shrink-0">
            {resolved.style === "none"
              ? "Off"
              : `${activeMeta.shortLabel} · ${resolved.opacity}%`}
          </span>
        </div>
      </div>

      {/* Quick Mood Presets */}
      <div className="space-y-1.5">
        <span className="block text-[10.5px] font-medium text-[var(--dash-ink-secondary)]">
          Quick presets
        </span>
        <div className="flex flex-wrap gap-1">
          {OVERLAY_MOOD_PRESETS.map((preset) => {
            const active = isMoodPresetActive(preset);
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={active}
                onClick={() => handleApplyMoodPreset(preset)}
                className={`h-7 lg:h-6 px-2.5 rounded-full border text-[10.5px] cursor-pointer active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] ${
                  active
                    ? "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] border-[var(--dash-brand)]/45 font-semibold"
                    : "bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] border-[var(--dash-border)] hover:border-[var(--dash-border-strong)] hover:text-[var(--dash-ink)] font-medium"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 8-Type Visual Selector Grid */}
      <div className="space-y-1.5">
        <span className="block text-[10.5px] font-medium text-[var(--dash-ink-secondary)]">
          Overlay type
        </span>
        <div className="grid grid-cols-2 gap-1.5">
          {OVERLAY_TYPE_OPTIONS.map((opt) => {
            const active = resolved.style === opt.value;
            const thumbLayer = buildOverlayLayerStyles(
              resolveOverlayConfig(
                {
                  style: opt.value,
                  opacity: opt.value === "none" ? 0 : Math.max(55, resolved.opacity),
                  color: primaryHex,
                  secondaryColor: secondaryHex,
                  direction: resolved.direction,
                  blur: opt.value === "frosted-glass" ? 3 : 0,
                  blendMode: resolved.blendMode,
                },
                { brandColor },
              ),
            );
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  if (opt.value === "frosted-glass" && resolved.blur === 0) {
                    updateSectionProps(targetSectionId, {
                      overlayStyle: opt.value,
                      overlayBlur: 8,
                    });
                  } else if (
                    opt.value !== "frosted-glass" &&
                    sectionProps.overlayBlur === 8
                  ) {
                    updateSectionProps(targetSectionId, {
                      overlayStyle: opt.value,
                      overlayBlur: 0,
                    });
                  } else {
                    updateSectionProp(targetSectionId, "overlayStyle", opt.value);
                  }
                }}
                className={`h-10 lg:h-9 px-2.5 rounded-[10px] border text-[11px] flex items-center gap-2 text-left cursor-pointer active:scale-[0.97] transition-[background-color,color,border-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] ${
                  active
                    ? "border-[var(--dash-brand)] bg-[var(--dash-brand-soft)]/50 text-[var(--dash-ink)] font-semibold ring-1 ring-[var(--dash-brand)]/25"
                    : "bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] border-[var(--dash-border)] hover:border-[var(--dash-border-strong)] hover:text-[var(--dash-ink)] font-medium"
                }`}
              >
                <span
                  aria-hidden="true"
                  className="relative w-5 h-4 rounded-[4px] overflow-hidden border border-[var(--dash-border-strong)] shrink-0"
                  style={{
                    background:
                      "linear-gradient(135deg, #E7DFD5 0%, #9E8A7A 55%, #4A3E36 100%)",
                  }}
                >
                  {thumbLayer ? (
                    <span
                      className="absolute inset-0"
                      style={{
                        ...(thumbLayer.background
                          ? { background: thumbLayer.background }
                          : {}),
                        ...(thumbLayer.mixBlendMode
                          ? { mixBlendMode: thumbLayer.mixBlendMode }
                          : {}),
                      }}
                    />
                  ) : null}
                </span>
                <span className="truncate">{opt.label}</span>
              </button>
            );
          })}
        </div>
        <p className="text-[10px] text-[var(--dash-ink-tertiary)] leading-snug">
          {activeMeta.desc}
        </p>
      </div>

      {/* Detailed Contextual Controls */}
      {resolved.style !== "none" && (
        <div className="p-3 rounded-[14px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] space-y-3.5">
          {/* Opacity Strength */}
          {allowOpacity && (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10.5px]">
                <span className="text-[var(--dash-ink-secondary)] font-medium">
                  Strength
                </span>
                <span className="px-1.5 py-0.5 rounded-[5px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] text-[10px] font-mono tabular-nums text-[var(--dash-ink)]">
                  {resolved.opacity}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                aria-label="Overlay strength"
                value={resolved.opacity}
                onChange={(e) =>
                  updateSectionProp(
                    targetSectionId,
                    "overlayOpacity",
                    Number(e.target.value),
                  )
                }
                className="w-full h-5 accent-[var(--dash-brand)] cursor-pointer"
              />
            </div>
          )}

          {/* Primary Overlay Color */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-medium text-[var(--dash-ink-secondary)]">
                {activeMeta.supportsSecondaryColor ? "Base color" : "Overlay color"}
              </span>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-mono tabular-nums uppercase text-[var(--dash-ink-tertiary)]">
                  {primaryHex}
                </span>
                <ColorPickerPopover
                  label="Overlay color"
                  currentColor={primaryHex}
                  onChange={(c) =>
                    updateSectionProp(targetSectionId, "overlayColor", c)
                  }
                />
              </div>
            </div>
            <div className="grid grid-cols-6 gap-1">
              {OVERLAY_QUICK_COLORS.map((swatch) => {
                const swatchVal =
                  swatch.label === "Brand" ? brandColor : swatch.value;
                const active =
                  cssColorToHex(swatchVal, "").toLowerCase() ===
                  primaryHex.toLowerCase();
                return (
                  <button
                    key={swatch.label}
                    type="button"
                    title={swatch.label}
                    aria-label={`Set overlay color ${swatch.label}`}
                    onClick={() =>
                      updateSectionProp(targetSectionId, "overlayColor", swatchVal)
                    }
                    className={`h-6 rounded-[6px] border cursor-pointer active:scale-[0.96] transition-transform duration-150 ${
                      active
                        ? "border-white ring-2 ring-[var(--dash-brand)]"
                        : "border-[var(--dash-border-strong)]"
                    }`}
                    style={{ backgroundColor: swatchVal }}
                  />
                );
              })}
            </div>
          </div>

          {/* Secondary Color (Duotone / Spotlight) */}
          {activeMeta.supportsSecondaryColor && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-medium text-[var(--dash-ink-secondary)]">
                Accent / highlight color
              </span>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-mono tabular-nums uppercase text-[var(--dash-ink-tertiary)]">
                  {secondaryHex}
                </span>
                <ColorPickerPopover
                  label="Secondary overlay color"
                  currentColor={secondaryHex}
                  onChange={(c) =>
                    updateSectionProp(targetSectionId, "overlaySecondaryColor", c)
                  }
                />
              </div>
            </div>
          )}

          {/* Gradient Direction */}
          {activeMeta.supportsDirection && (
            <div className="space-y-1">
              <span className="block text-[10.5px] font-medium text-[var(--dash-ink-secondary)]">
                Direction
              </span>
              <div className="grid grid-cols-6 gap-1 p-1 rounded-[10px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
                {OVERLAY_DIRECTION_OPTIONS.map((dir) => {
                  const active = resolved.direction === dir.value;
                  return (
                    <button
                      key={dir.value}
                      type="button"
                      title={dir.label}
                      aria-label={dir.label}
                      aria-pressed={active}
                      onClick={() =>
                        updateSectionProp(
                          targetSectionId,
                          "overlayDirection",
                          dir.value as OverlayDirection,
                        )
                      }
                      className={`h-8 lg:h-7 rounded-[7px] text-[12px] cursor-pointer active:scale-[0.96] transition-[background-color,color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] ${
                        active
                          ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                          : "text-[var(--dash-ink-secondary)] font-medium hover:text-[var(--dash-ink)]"
                      }`}
                    >
                      {dir.symbol}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Backdrop Blur */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10.5px]">
              <span className="text-[var(--dash-ink-secondary)] font-medium">
                Backdrop blur
              </span>
              <span className="px-1.5 py-0.5 rounded-[5px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] text-[10px] font-mono tabular-nums text-[var(--dash-ink)]">
                {resolved.blur}px
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={24}
              step={2}
              aria-label="Backdrop blur"
              value={resolved.blur}
              onChange={(e) =>
                updateSectionProp(
                  targetSectionId,
                  "overlayBlur",
                  Number(e.target.value),
                )
              }
              className="w-full h-5 accent-[var(--dash-brand)] cursor-pointer"
            />
          </div>

          {/* Card Hover Behavior */}
          {showHoverEffect && (
            <div className="space-y-1">
              <span className="block text-[10.5px] font-medium text-[var(--dash-ink-secondary)]">
                Hover behavior
              </span>
              <div className="grid grid-cols-4 gap-1 p-1 rounded-[10px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
                {OVERLAY_HOVER_OPTIONS.map((hov) => {
                  const active = resolved.hoverEffect === hov.value;
                  return (
                    <button
                      key={hov.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        updateSectionProp(
                          targetSectionId,
                          "overlayHoverEffect",
                          hov.value as OverlayHoverEffect,
                        )
                      }
                      className={`h-8 lg:h-7 rounded-[7px] text-[10.5px] cursor-pointer active:scale-[0.96] transition-[background-color,color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] ${
                        active
                          ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                          : "text-[var(--dash-ink-secondary)] font-medium hover:text-[var(--dash-ink)]"
                      }`}
                    >
                      {hov.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Blend Mode */}
          <div className="space-y-1">
            <span className="block text-[10.5px] font-medium text-[var(--dash-ink-secondary)]">
              Blend mode
            </span>
            <div className="grid grid-cols-4 gap-1 p-1 rounded-[10px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
              {OVERLAY_BLEND_OPTIONS.map((blend) => {
                const active = resolved.blendMode === blend.value;
                return (
                  <button
                    key={blend.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      updateSectionProp(
                        targetSectionId,
                        "overlayBlendMode",
                        blend.value as OverlayBlendMode,
                      )
                    }
                    className={`h-8 lg:h-7 rounded-[7px] text-[10.5px] cursor-pointer active:scale-[0.96] transition-[background-color,color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] ${
                      active
                        ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                        : "text-[var(--dash-ink-secondary)] font-medium hover:text-[var(--dash-ink)]"
                    }`}
                  >
                    {blend.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
