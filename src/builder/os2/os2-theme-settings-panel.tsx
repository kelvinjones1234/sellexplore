"use client";

import React from "react";
import { CheckIcon, RefreshCwIcon } from "@/src/components/icons";
import type { TemplateManifestV2 } from "@/src/templates/template.types";
import { useOS2EditorStore } from "./use-os2-editor-store";

interface OS2ThemeSettingsPanelProps {
  manifest: TemplateManifestV2;
}

export default function OS2ThemeSettingsPanel({
  manifest,
}: OS2ThemeSettingsPanelProps) {
  const settingsData = useOS2EditorStore((s) => s.settingsData);
  const updateThemeSetting = useOS2EditorStore((s) => s.updateThemeSetting);
  const applyThemePreset = useOS2EditorStore((s) => s.applyThemePreset);

  const presets = manifest.presets ?? [];

  return (
    <div className="space-y-6 pb-8">
      {presets.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="dash-overline">Style presets</p>
            <button
              type="button"
              onClick={() =>
                applyThemePreset(
                  manifest.brandDefaults as unknown as Record<string, unknown>,
                )
              }
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--dash-brand)] hover:underline cursor-pointer"
            >
              <RefreshCwIcon className="w-3 h-3" />
              <span>Reset</span>
            </button>
          </div>
          <div className="space-y-2">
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
                  onClick={() => applyThemePreset(preset.settingsData)}
                  className={`w-full p-2.5 rounded-xl border text-left transition-colors flex items-center justify-between gap-3 active:scale-[0.99] cursor-pointer ${
                    isCurrent
                      ? "border-[var(--dash-brand)] bg-[var(--dash-brand-soft)]/35"
                      : "border-[var(--dash-border)] bg-[var(--dash-surface)] hover:bg-[var(--dash-surface-subtle)]"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[12.5px] font-medium text-[var(--dash-ink)]">
                        {preset.name}
                      </span>
                      {isCurrent && (
                        <CheckIcon className="w-3.5 h-3.5 text-[var(--dash-brand)]" />
                      )}
                    </div>
                    {preset.description ? (
                      <p className="text-[11px] text-[var(--dash-ink-tertiary)] truncate">
                        {preset.description}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex items-center -space-x-1 shrink-0">
                    {[pBg, pText, pPrimary].map((hex, i) => (
                      <span
                        key={`${preset.id}-${i}`}
                        className="w-4 h-4 rounded-full border border-black/15"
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

      {manifest.settingsSchema.map((group) => (
        <div
          key={group.name}
          className="pt-4 border-t border-[var(--dash-border)] space-y-3"
        >
          <p className="dash-overline">{group.name}</p>
          <div className="space-y-3">
            {group.settings.map((field) => {
              const current = settingsData[field.id] ?? field.default ?? "";

              if (field.type === "color") {
                const hex = typeof current === "string" ? current : "#000000";
                return (
                  <label
                    key={field.id}
                    className="flex items-center justify-between gap-2 text-[12px] text-[var(--dash-ink-secondary)]"
                  >
                    <span className="font-medium">{field.label}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono uppercase text-[var(--dash-ink-muted)]">
                        {hex}
                      </span>
                      <input
                        type="color"
                        value={/^#[0-9a-f]{6}$/i.test(hex) ? hex : "#000000"}
                        onChange={(e) =>
                          updateThemeSetting(field.id, e.target.value)
                        }
                        className="w-7 h-7 rounded-md border border-[var(--dash-border-strong)] bg-transparent cursor-pointer p-0"
                      />
                    </div>
                  </label>
                );
              }

              if (field.type === "select" && field.options) {
                return (
                  <label key={field.id} className="block space-y-1">
                    <span className="text-[11.5px] font-medium text-[var(--dash-ink-secondary)]">
                      {field.label}
                    </span>
                    <select
                      value={String(current)}
                      onChange={(e) =>
                        updateThemeSetting(field.id, e.target.value)
                      }
                      className="w-full h-9 px-2.5 rounded-lg border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] text-[12.5px] text-[var(--dash-ink)] outline-none focus:border-[var(--dash-brand)]"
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

              return (
                <label key={field.id} className="block space-y-1">
                  <span className="text-[11.5px] font-medium text-[var(--dash-ink-secondary)]">
                    {field.label}
                  </span>
                  <input
                    type="text"
                    value={String(current)}
                    onChange={(e) =>
                      updateThemeSetting(field.id, e.target.value)
                    }
                    className="w-full h-9 px-2.5 rounded-lg border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] text-[12.5px] text-[var(--dash-ink)] outline-none focus:border-[var(--dash-brand)]"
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
