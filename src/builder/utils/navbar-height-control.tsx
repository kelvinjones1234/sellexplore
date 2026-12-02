"use client";

import { MinusIcon, PlusIcon } from "@/src/components/icons";
import { useBuilderStore } from "@/src/builder/store/use-builder-store";
import {
  NAVBAR_HEIGHT_MAX,
  NAVBAR_HEIGHT_MIN,
  parseNavbarHeightPx,
} from "@/src/storefront-core/layout-utils";

const HEIGHT_PRESETS = [
  { label: "Compact", value: 52 },
  { label: "Standard", value: 64 },
  { label: "Tall", value: 80 },
] as const;

const STEP_PX = 2;

/** Shared stepper, slider, and preset control for adjusting storefront navbar height. */
export default function NavbarHeightControl() {
  const navbarHeight = useBuilderStore((s) => s.globalBrand.navbarHeight);
  const updateGlobalBrand = useBuilderStore((s) => s.updateGlobalBrand);
  const heightPx = parseNavbarHeightPx(navbarHeight);

  const setHeight = (px: number) => {
    const clamped = Math.round(
      Math.min(NAVBAR_HEIGHT_MAX, Math.max(NAVBAR_HEIGHT_MIN, px)),
    );
    updateGlobalBrand("navbarHeight", `${clamped}px`);
  };

  return (
    <div className="space-y-2.5">
      {/* Label + Touch-Friendly Stepper Pill */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11.5px] font-medium text-[var(--dash-ink-secondary)]">
          Navbar height
        </span>
        <div className="inline-flex items-center h-8 lg:h-7 rounded-lg bg-[var(--dash-surface-subtle)] border border-[var(--dash-border-strong)] overflow-hidden">
          <button
            type="button"
            onClick={() => setHeight(heightPx - STEP_PX)}
            disabled={heightPx <= NAVBAR_HEIGHT_MIN}
            aria-label="Decrease navbar height"
            className="w-8 lg:w-7 h-full inline-flex items-center justify-center text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] disabled:opacity-35 disabled:pointer-events-none active:scale-[0.96] transition-[color,transform] duration-150"
          >
            <MinusIcon className="w-3 h-3" />
          </button>
          <span className="px-2 min-w-[44px] text-center text-[11px] font-mono font-medium tabular-nums text-[var(--dash-ink)]">
            {heightPx}px
          </span>
          <button
            type="button"
            onClick={() => setHeight(heightPx + STEP_PX)}
            disabled={heightPx >= NAVBAR_HEIGHT_MAX}
            aria-label="Increase navbar height"
            className="w-8 lg:w-7 h-full inline-flex items-center justify-center text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] disabled:opacity-35 disabled:pointer-events-none active:scale-[0.96] transition-[color,transform] duration-150"
          >
            <PlusIcon className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Range Slider + Bounds */}
      <div className="space-y-1">
        <div className="min-h-[28px] flex items-center">
          <input
            type="range"
            min={NAVBAR_HEIGHT_MIN}
            max={NAVBAR_HEIGHT_MAX}
            step={STEP_PX}
            value={heightPx}
            aria-label="Navbar height"
            onChange={(e) => setHeight(Number(e.target.value))}
            className="w-full h-1.5 accent-[var(--dash-brand)] cursor-pointer"
          />
        </div>
        <div className="flex items-center justify-between text-[10px] tabular-nums text-[var(--dash-ink-muted)]">
          <span>{NAVBAR_HEIGHT_MIN}px</span>
          <span>{NAVBAR_HEIGHT_MAX}px</span>
        </div>
      </div>

      {/* Stacked 2-Line Preset Tiles */}
      <div className="grid grid-cols-3 gap-1.5">
        {HEIGHT_PRESETS.map((preset) => {
          const active = heightPx === preset.value;
          return (
            <button
              key={preset.label}
              type="button"
              aria-pressed={active}
              onClick={() => setHeight(preset.value)}
              className={`min-h-[40px] lg:min-h-[34px] px-1.5 py-1.5 rounded-[8px] border flex flex-col items-center justify-center gap-0.5 text-center cursor-pointer active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] focus-visible:ring-offset-1 ${
                active
                  ? "border-[var(--dash-brand)] ring-1 ring-[var(--dash-brand)] bg-[var(--dash-surface)] text-[var(--dash-brand)]"
                  : "border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)]"
              }`}
            >
              <span
                className={`text-[11px] leading-tight tracking-[-0.01em] max-w-full truncate ${
                  active ? "font-semibold" : "font-medium"
                }`}
              >
                {preset.label}
              </span>
              <span
                className={`text-[10px] font-normal tabular-nums leading-tight ${
                  active
                    ? "text-[var(--dash-ink-secondary)]"
                    : "text-[var(--dash-ink-tertiary)]"
                }`}
              >
                {preset.value}px
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
