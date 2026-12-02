"use client";

import { useBuilderStore } from "@/src/builder/store/use-builder-store";
import { CheckIcon, RefreshCwIcon } from "@/src/components/icons";
import ColorPickerPopover from "./color-picker-popover";
import NavbarHeightControl from "./navbar-height-control";

const FONT_OPTIONS = [
  { label: "Inter (Clean Sans)", value: "Inter, sans-serif" },
  {
    label: "Plus Jakarta Sans",
    value: "'Plus Jakarta Sans', Inter, sans-serif",
  },
  { label: "Playfair Display (Serif)", value: "'Playfair Display', serif" },
  { label: "DM Sans (Geometric)", value: "'DM Sans', Inter, sans-serif" },
  { label: "Space Grotesk", value: "'Space Grotesk', sans-serif" },
  { label: "Merriweather (Editorial)", value: "'Merriweather', serif" },
  { label: "System UI", value: "system-ui, -apple-system, sans-serif" },
  { label: "Monospace", value: "ui-monospace, SFMono-Regular, monospace" },
];

const PRIMARY_SWATCHES = [
  "#BC5633",
  "#F97316",
  "#0F0E0D",
  "#3B82F6",
  "#16794F",
  "#8B5CF6",
  "#EC4899",
];

const BG_SWATCHES = [
  "#FFFFFF",
  "#F8FAFC",
  "#F2F4F5",
  "#FAF8F5",
  "#1E293B",
  "#0F0E0D",
];

const TEXT_SWATCHES = [
  "#0F0E0D",
  "#1F2937",
  "#332F2D",
  "#4B5563",
  "#F8FAFC",
  "#E2E8F0",
];

const RADIUS_PRESETS: {
  value: "sharp" | "soft" | "pill";
  label: string;
  preview: string;
}[] = [
  { value: "sharp", label: "Sharp", preview: "4px" },
  { value: "soft", label: "Soft", preview: "12px" },
  { value: "pill", label: "Rounded", preview: "24px" },
];

const BrandSettings = () => {
  const globalBrand = useBuilderStore((state) => state.globalBrand);
  const updateGlobalBrand = useBuilderStore((state) => state.updateGlobalBrand);
  const resetGlobalBrand = useBuilderStore((state) => state.resetGlobalBrand);

  const renderColorSection = (
    title: string,
    key: "primaryColor" | "secondaryColor" | "backgroundColor" | "textColor",
    swatches: string[],
  ) => {
    const current = globalBrand[key];
    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11.5px] font-medium text-[var(--dash-ink-secondary)]">
            {title}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[10.5px] font-mono tabular-nums uppercase text-[var(--dash-ink-tertiary)]">
              {current}
            </span>
            <ColorPickerPopover
              label={title}
              currentColor={current}
              onChange={(color) => updateGlobalBrand(key, color)}
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {swatches.map((color) => {
            const isActive = current.toUpperCase() === color.toUpperCase();
            return (
              <button
                key={color}
                type="button"
                onClick={() => updateGlobalBrand(key, color)}
                aria-label={`${title} ${color}`}
                className={`relative w-7 h-7 lg:w-6 lg:h-6 rounded-full border transition-transform hover:scale-110 cursor-pointer ${
                  isActive
                    ? "ring-2 ring-[var(--dash-brand)] border-white scale-105"
                    : "border-[var(--dash-border-strong)]"
                }`}
                style={{ backgroundColor: color }}
              >
                {isActive && (
                  <CheckIcon
                    className="absolute inset-0 m-auto text-white mix-blend-difference w-3 h-3"
                    strokeWidth={3}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const activeRadius = globalBrand.borderRadius || "soft";

  return (
    <div className="space-y-4 pb-6">
      {/* Colors */}
      <div className="space-y-3">
        <p className="dash-overline">Palette</p>
        {renderColorSection("Primary accent", "primaryColor", PRIMARY_SWATCHES)}
        {renderColorSection(
          "Secondary accent",
          "secondaryColor",
          PRIMARY_SWATCHES,
        )}
        {renderColorSection("Page background", "backgroundColor", BG_SWATCHES)}
        {renderColorSection("Body text", "textColor", TEXT_SWATCHES)}
      </div>

      {/* Typography */}
      <div className="pt-3.5 border-t border-[var(--dash-border)] space-y-2.5">
        <p className="dash-overline">Typography</p>
        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-[var(--dash-ink-secondary)]">
            Heading font
          </span>
          <select
            name="headingFont"
            aria-label="Heading font"
            value={globalBrand.headingFont}
            onChange={(e) => updateGlobalBrand("headingFont", e.target.value)}
            className="w-full h-9 lg:h-8 px-2.5 rounded-[8px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[16px] lg:text-[12px] text-[var(--dash-ink)] focus:outline-none focus:border-[var(--dash-brand)]"
          >
            {FONT_OPTIONS.map((font) => (
              <option
                key={font.value}
                value={font.value}
                style={{ fontFamily: font.value }}
              >
                {font.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-[var(--dash-ink-secondary)]">
            Body font
          </span>
          <select
            name="bodyFont"
            aria-label="Body font"
            value={globalBrand.bodyFont}
            onChange={(e) => updateGlobalBrand("bodyFont", e.target.value)}
            className="w-full h-9 lg:h-8 px-2.5 rounded-[8px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[16px] lg:text-[12px] text-[var(--dash-ink)] focus:outline-none focus:border-[var(--dash-brand)]"
          >
            {FONT_OPTIONS.map((font) => (
              <option
                key={font.value}
                value={font.value}
                style={{ fontFamily: font.value }}
              >
                {font.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Corner Radius */}
      <div className="pt-3.5 border-t border-[var(--dash-border)] space-y-2">
        <p className="dash-overline">Corner Style</p>
        <div className="grid grid-cols-3 gap-1.5">
          {RADIUS_PRESETS.map((preset) => {
            const active = activeRadius === preset.value;
            return (
              <button
                key={preset.value}
                type="button"
                onClick={() => updateGlobalBrand("borderRadius", preset.value)}
                className={`px-2 py-2 lg:py-1.5 rounded-[8px] border text-center transition-colors cursor-pointer active:scale-[0.96] ${
                  active
                    ? "border-[var(--dash-brand)] ring-1 ring-[var(--dash-brand)] bg-[var(--dash-surface)] text-[var(--dash-brand)]"
                    : "border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)]"
                }`}
              >
                <span
                  className={`block text-[11.5px] ${
                    active ? "font-semibold" : "font-medium"
                  }`}
                >
                  {preset.label}
                </span>
                <span
                  className={`block text-[10px] tabular-nums ${
                    active
                      ? "text-[var(--dash-ink-secondary)]"
                      : "text-[var(--dash-ink-tertiary)]"
                  }`}
                >
                  {preset.preview}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Header */}
      <div className="pt-3.5 border-t border-[var(--dash-border)] space-y-2">
        <p className="dash-overline">Header</p>
        <NavbarHeightControl />
      </div>

      {/* Reset */}
      <div className="pt-3.5 border-t border-[var(--dash-border)]">
        <button
          type="button"
          onClick={resetGlobalBrand}
          className="dash-btn-secondary shadow-none w-full h-9 lg:h-8 px-3 text-[12px] inline-flex items-center justify-center gap-1.5"
        >
          <RefreshCwIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
          <span>Reset brand defaults</span>
        </button>
      </div>
    </div>
  );
};

export default BrandSettings;
