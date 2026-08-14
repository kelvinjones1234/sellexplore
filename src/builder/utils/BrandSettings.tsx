import { useBuilderStore } from "@/src/builder/store/useBuilderStore";
import { CheckIcon, ChevronDownIcon } from "@/src/components/icons";
import { useState } from "react";

const FONT_OPTIONS = [
  { label: "Inter (Sans-Serif)", value: "Inter, sans-serif" },
  { label: "Playfair (Serif)", value: "'Playfair Display', serif" },
  { label: "System UI", value: "system-ui, -apple-system, sans-serif" },
  { label: "Monospace", value: "ui-monospace, SFMono-Regular, monospace" },
  { label: "Cursive", value: "cursive" },
];

const BrandSettings = () => {
  const globalBrand = useBuilderStore((state) => state.globalBrand);
  const updateGlobalBrand = useBuilderStore((state) => state.updateGlobalBrand);

  const [openFontMenu, setOpenFontMenu] = useState<"heading" | "body" | null>(
    null,
  );

  const colors = [
    "#f97316",
    "#3b82f6",
    "#10b981",
    "#8b5cf6",
    "#ec4899",
    "#111827",
  ];

  const backgroundColors = [
    "#ffffff",
    "#f8fafc",
    "#f1f5f9",
    "#e2e8f0",
    "#1e293b",
    "#111827",
  ];

  const textColors = [
    "#1f2937",
    "#111827",
    "#374151",
    "#4b5563",
    "#f8fafc",
    "#e2e8f0",
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 lg:gap-12 pb-20">
      {/* Colors Section */}
      <div className="flex flex-col gap-6">
        {/* Primary Color */}
        <div className="flex flex-col gap-3">
          <h4 className="text-xs font-bold text-[var(--color-text-secondary)] uppercase tracking-wider">
            Primary Color
          </h4>
          <div className="flex flex-wrap gap-2.5">
            {colors.map((color, idx) => {
              const isActive = globalBrand.primaryColor === color;
              return (
                <button
                  key={idx}
                  onClick={() => updateGlobalBrand("primaryColor", color)}
                  className={`relative w-8 h-8 rounded-full border transition-transform hover:scale-110 ${
                    isActive
                      ? "border-[var(--color-bg-primary)] ring-2 ring-[var(--color-text-primary)] scale-110 shadow-sm"
                      : "border-black/10"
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

        {/* Secondary Color */}
        <div className="flex flex-col gap-3">
          <h4 className="text-xs font-bold text-[var(--color-text-secondary)] uppercase tracking-wider">
            Secondary Color
          </h4>
          <div className="flex flex-wrap gap-2.5">
            {colors.map((color, idx) => {
              const isActive = globalBrand.secondaryColor === color;
              return (
                <button
                  key={idx}
                  onClick={() => updateGlobalBrand("secondaryColor", color)}
                  className={`relative w-8 h-8 rounded-full border transition-transform hover:scale-110 ${
                    isActive
                      ? "border-[var(--color-bg-primary)] ring-2 ring-[var(--color-text-primary)] scale-110 shadow-sm"
                      : "border-black/10"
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

        {/* Background Color */}
        <div className="flex flex-col gap-3">
          <h4 className="text-xs font-bold text-[var(--color-text-secondary)] uppercase tracking-wider">
            Page Background
          </h4>
          <div className="flex flex-wrap gap-2.5">
            {backgroundColors.map((color, idx) => {
              const isActive = globalBrand.backgroundColor === color;
              return (
                <button
                  key={idx}
                  onClick={() => updateGlobalBrand("backgroundColor", color)}
                  className={`relative w-8 h-8 rounded-full border transition-transform hover:scale-110 ${
                    isActive
                      ? "border-[var(--color-bg-primary)] ring-2 ring-[var(--color-text-primary)] scale-110 shadow-sm"
                      : "border-black/10"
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

        {/* Body Text Color */}
        <div className="flex flex-col gap-3">
          <h4 className="text-xs font-bold text-[var(--color-text-secondary)] uppercase tracking-wider">
            Body Text
          </h4>
          <div className="flex flex-wrap gap-2.5">
            {textColors.map((color, idx) => {
              const isActive = globalBrand.textColor === color;
              return (
                <button
                  key={idx}
                  onClick={() => updateGlobalBrand("textColor", color)}
                  className={`relative w-8 h-8 rounded-full border transition-transform hover:scale-110 ${
                    isActive
                      ? "border-[var(--color-bg-primary)] ring-2 ring-[var(--color-text-primary)] scale-110 shadow-sm"
                      : "border-black/10"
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
      </div>

      {/* Typography Section */}
      <div className="flex flex-col gap-4">
        <h4 className="text-xs font-bold text-[var(--color-text-secondary)] uppercase tracking-wider">
          Typography
        </h4>

        <div className="flex flex-col gap-3">
          {/* Heading Font Dropdown */}
          <div className="relative">
            <span className="block text-xs font-semibold text-[var(--color-text-muted)] mb-1">
              Heading Font
            </span>
            <button
              onClick={() =>
                setOpenFontMenu(openFontMenu === "heading" ? null : "heading")
              }
              className="w-full flex justify-between items-center p-3 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] hover:border-[var(--color-brand-primary)] transition-colors"
            >
              <span
                className="text-sm text-[var(--color-text-primary)] truncate"
                style={{ fontFamily: globalBrand.headingFont }}
              >
                {FONT_OPTIONS.find((f) => f.value === globalBrand.headingFont)
                  ?.label || "Select Font"}
              </span>
              <ChevronDownIcon
                className="text-[var(--color-text-muted)] w-4 h-4"
              />
            </button>

            {openFontMenu === "heading" && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setOpenFontMenu(null)}
                />
                <div className="absolute top-full left-0 mt-1 w-full bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] rounded-xl shadow-xl z-50 py-1 overflow-hidden">
                  {FONT_OPTIONS.map((font) => (
                    <button
                      key={font.value}
                      onClick={() => {
                        updateGlobalBrand("headingFont", font.value);
                        setOpenFontMenu(null);
                      }}
                      className="w-full text-left px-4 py-2.5 text-sm hover:bg-[var(--color-bg-secondary)] transition-colors text-[var(--color-text-primary)]"
                      style={{ fontFamily: font.value }}
                    >
                      {font.label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Body Font Dropdown */}
          <div className="relative">
            <span className="block text-xs font-semibold text-[var(--color-text-muted)] mb-1">
              Body Font
            </span>
            <button
              onClick={() =>
                setOpenFontMenu(openFontMenu === "body" ? null : "body")
              }
              className="w-full flex justify-between items-center p-3 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] hover:border-[var(--color-brand-primary)] transition-colors"
            >
              <span
                className="text-sm text-[var(--color-text-primary)] truncate"
                style={{ fontFamily: globalBrand.bodyFont }}
              >
                {FONT_OPTIONS.find((f) => f.value === globalBrand.bodyFont)
                  ?.label || "Select Font"}
              </span>
              <ChevronDownIcon
                className="text-[var(--color-text-muted)] w-4 h-4"
              />
            </button>

            {openFontMenu === "body" && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setOpenFontMenu(null)}
                />
                <div className="absolute top-full left-0 mt-1 w-full bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] rounded-xl shadow-xl z-50 py-1 overflow-hidden">
                  {FONT_OPTIONS.map((font) => (
                    <button
                      key={font.value}
                      onClick={() => {
                        updateGlobalBrand("bodyFont", font.value);
                        setOpenFontMenu(null);
                      }}
                      className="w-full text-left px-4 py-2.5 text-sm hover:bg-[var(--color-bg-secondary)] transition-colors text-[var(--color-text-primary)]"
                      style={{ fontFamily: font.value }}
                    >
                      {font.label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default BrandSettings;
