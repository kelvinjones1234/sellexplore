import { useBuilderStore } from "@/src/builder/store/useBuilderStore";
import { CheckIcon } from "@/src/components/icons";
import FloatingLabelSelect from "@/src/components/FloatingLabelSelect";

const FONT_OPTIONS = [
  { label: "Inter (Sans-Serif)", value: "Inter, sans-serif" },
  { label: "Playfair (Serif)", value: "'Playfair Display', serif" },
  { label: "System UI", value: "system-ui, -apple-system, sans-serif" },
  { label: "Monospace", value: "ui-monospace, SFMono-Regular, monospace" },
  { label: "Cursive", value: "cursive" },
];

const FONT_SELECT_OPTIONS = FONT_OPTIONS.map((font) => ({
  ...font,
  style: { fontFamily: font.value },
}));

const BrandSettings = () => {
  const globalBrand = useBuilderStore((state) => state.globalBrand);
  const updateGlobalBrand = useBuilderStore((state) => state.updateGlobalBrand);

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
          <FloatingLabelSelect
            name="headingFont"
            placeholder="Heading Font"
            value={globalBrand.headingFont}
            onChange={(val) => updateGlobalBrand("headingFont", String(val))}
            options={FONT_SELECT_OPTIONS}
          />

          <FloatingLabelSelect
            name="bodyFont"
            placeholder="Body Font"
            value={globalBrand.bodyFont}
            onChange={(val) => updateGlobalBrand("bodyFont", String(val))}
            options={FONT_SELECT_OPTIONS}
          />
        </div>
      </div>
    </div>
  );
};

export default BrandSettings;
