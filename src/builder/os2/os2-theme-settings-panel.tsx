"use client";

import React from "react";
import { CheckIcon, RefreshCwIcon } from "@/src/components/icons";
import { GLOBAL_BRAND_KEYS } from "@/src/builder/os2/os2-store-bridge";
import { useBuilderStore } from "@/src/builder/store/use-builder-store";
import FontPickerPopover from "@/src/builder/utils/font-picker-popover";
import type { TemplateManifestV2 } from "@/src/templates/template.types";

interface OS2ThemeSettingsPanelProps {
  manifest: TemplateManifestV2;
  excludeBrandKeys?: boolean;
}

export default function OS2ThemeSettingsPanel({
  manifest,
  excludeBrandKeys = false,
}: OS2ThemeSettingsPanelProps) {
  const settingsData = useBuilderStore((s) => s.os2SettingsData);
  const updateOS2ThemeSetting = useBuilderStore((s) => s.updateOS2ThemeSetting);
  const applyOS2ThemePreset = useBuilderStore((s) => s.applyOS2ThemePreset);

  const presets = manifest.presets ?? [];
  const brandKeySet = new Set<string>(GLOBAL_BRAND_KEYS);
  const filteredGroups = manifest.settingsSchema
    .map((group) => ({
      ...group,
      settings: excludeBrandKeys
        ? group.settings.filter((field) => !brandKeySet.has(field.id))
        : group.settings,
    }))
    .filter((group) => group.settings.length > 0);

  return (
    <div className="space-y-4 pb-6">
      {presets.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="dash-overline">Style presets</p>
            <button
              type="button"
              onClick={() =>
                applyOS2ThemePreset({
                  id: "default",
                  name: "Default",
                  settingsData: manifest.brandDefaults as unknown as Record<
                    string,
                    unknown
                  >,
                })
              }
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--dash-brand)] hover:underline cursor-pointer"
            >
              <RefreshCwIcon className="w-3 h-3" />
              <span>Reset</span>
            </button>
          </div>
          <div className="space-y-1.5">
            {presets.map((preset) => {
              const pBg =
                typeof preset.settingsData.backgroundColor === "string"
                  ? preset.settingsData.backgroundColor
                  : "#FFFFFF";
              const pText =
                typeof preset.settingsData.textColor === "string"
                  ? preset.settingsData.textColor
                  : "#0F0E0D";
              const pPrimary =
                typeof preset.settingsData.primaryColor === "string"
                  ? preset.settingsData.primaryColor
                  : "#BC5633";

              const isCurrent =
                String(settingsData.primaryColor || "").toLowerCase() ===
                  pPrimary.toLowerCase() &&
                String(settingsData.backgroundColor || "").toLowerCase() ===
                  pBg.toLowerCase();

              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyOS2ThemePreset(preset)}
                  className={`w-full p-2.5 rounded-[10px] border text-left transition-colors flex items-center justify-between gap-2.5 active:scale-[0.99] cursor-pointer ${
                    isCurrent
                      ? "border-[var(--dash-brand)] bg-[var(--dash-surface)] text-[var(--dash-ink)]"
                      : "border-[var(--dash-border-strong)] bg-[var(--dash-surface)] hover:border-[var(--dash-brand)] hover:bg-[var(--dash-surface-subtle)] text-[var(--dash-ink)]"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-[12px] truncate ${
                          isCurrent
                            ? "text-[var(--dash-ink)] font-semibold"
                            : "text-[var(--dash-ink)] font-medium"
                        }`}
                      >
                        {preset.name}
                      </span>
                      {isCurrent && (
                        <CheckIcon className="w-3.5 h-3.5 text-[var(--dash-brand)] shrink-0" />
                      )}
                    </div>
                    {preset.description ? (
                      <p className="text-[10.5px] truncate text-[var(--dash-ink-tertiary)]">
                        {preset.description}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex items-center -space-x-1 shrink-0">
                    {[pBg, pText, pPrimary].map((hex, i) => (
                      <span
                        key={`${preset.id}-${i}`}
                        className="w-4 h-4 rounded-full border border-[var(--dash-border-strong)]"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {filteredGroups.map((group) => (
        <div
          key={group.name}
          className="pt-3.5 border-t border-[var(--dash-border)] space-y-2.5"
        >
          <p className="dash-overline">{group.name}</p>
          <div className="space-y-2.5">
            {group.settings.map((field) => {
              const current = settingsData[field.id] ?? field.default ?? "";

              if (field.type === "color") {
                const hex = typeof current === "string" ? current : "#000000";
                return (
                  <label
                    key={field.id}
                    className="flex items-center justify-between gap-2 text-[11.5px] text-[var(--dash-ink-secondary)]"
                  >
                    <span className="font-medium truncate">{field.label}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[10.5px] font-mono tabular-nums uppercase text-[var(--dash-ink-tertiary)]">
                        {hex}
                      </span>
                      <input
                        type="color"
                        value={/^#[0-9a-f]{6}$/i.test(hex) ? hex : "#000000"}
                        onChange={(e) =>
                          updateOS2ThemeSetting(field.id, e.target.value)
                        }
                        className="w-7 h-7 rounded-[6px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] cursor-pointer p-0.5"
                      />
                    </div>
                  </label>
                );
              }

              if (field.type === "checkbox") {
                return (
                  <label
                    key={field.id}
                    className="flex items-center justify-between gap-3 py-1 cursor-pointer select-none"
                  >
                    <span className="text-[11.5px] font-medium text-[var(--dash-ink-secondary)]">
                      {field.label}
                    </span>
                    <span className="relative inline-flex shrink-0 items-center">
                      <input
                        type="checkbox"
                        checked={Boolean(current)}
                        onChange={(e) =>
                          updateOS2ThemeSetting(field.id, e.target.checked)
                        }
                        className="peer sr-only"
                      />
                      <span className="w-9 h-5 rounded-full border border-[#C5CBD0] bg-[#D5D9DD] peer-checked:bg-[var(--dash-brand)] peer-checked:border-[var(--dash-brand)] transition-colors duration-150 block" />
                      <span className="absolute left-0.5 w-4 h-4 rounded-full bg-white border border-[var(--dash-border-strong)] shadow-xs transition-transform duration-150 peer-checked:translate-x-4 peer-checked:border-white" />
                    </span>
                  </label>
                );
              }

              if (
                field.type === "font_picker" ||
                field.id === "headingFont" ||
                field.id === "bodyFont" ||
                field.id === "fontFamily"
              ) {
                return (
                  <div key={field.id} className="space-y-1">
                    <span className="block text-[11px] font-medium text-[var(--dash-ink-secondary)]">
                      {field.label}
                    </span>
                    <FontPickerPopover
                      label={field.label}
                      value={typeof current === "string" ? current : ""}
                      onChange={(cssFamily) =>
                        updateOS2ThemeSetting(field.id, cssFamily)
                      }
                    />
                  </div>
                );
              }

              if (field.type === "select" && field.options) {
                return (
                  <label key={field.id} className="block space-y-1">
                    <span className="text-[11px] font-medium text-[var(--dash-ink-secondary)]">
                      {field.label}
                    </span>
                    <select
                      value={String(current)}
                      onChange={(e) =>
                        updateOS2ThemeSetting(field.id, e.target.value)
                      }
                      className="w-full h-9 lg:h-8 px-2.5 rounded-[8px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[16px] lg:text-[12px] text-[var(--dash-ink)] outline-none focus:border-[var(--dash-brand)]"
                    >
                      {field.options.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                );
              }

              if (field.type === "textarea" || field.type === "richtext") {
                return (
                  <label key={field.id} className="block space-y-1">
                    <span className="text-[11px] font-medium text-[var(--dash-ink-secondary)]">
                      {field.label}
                    </span>
                    <textarea
                      rows={3}
                      value={String(current)}
                      placeholder={field.placeholder}
                      onChange={(e) =>
                        updateOS2ThemeSetting(field.id, e.target.value)
                      }
                      className="w-full p-2 rounded-[8px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[16px] lg:text-[12px] text-[var(--dash-ink)] outline-none focus:border-[var(--dash-brand)] resize-y"
                    />
                  </label>
                );
              }

              return (
                <label key={field.id} className="block space-y-1">
                  <span className="text-[11px] font-medium text-[var(--dash-ink-secondary)]">
                    {field.label}
                  </span>
                  <input
                    type="text"
                    value={String(current)}
                    placeholder={field.placeholder}
                    onChange={(e) =>
                      updateOS2ThemeSetting(field.id, e.target.value)
                    }
                    className="w-full h-9 lg:h-8 px-2.5 rounded-[8px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[16px] lg:text-[12px] text-[var(--dash-ink)] outline-none focus:border-[var(--dash-brand)]"
                  />
                </label>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
