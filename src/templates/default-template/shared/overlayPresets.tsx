import React from "react";

export type OverlayType =
  | "frosted-glass"
  | "classic-noir"
  | "warm-cinematic"
  | "accent-glow"
  | "subtle"
  | "none";

export const OVERLAY_OPTIONS: {
  value: OverlayType;
  label: string;
  desc: string;
}[] = [
  {
    value: "frosted-glass",
    label: "Frosted Glass",
    desc: "Clean blur & slight fade",
  },
  {
    value: "classic-noir",
    label: "Classic Noir",
    desc: "High contrast dark vignette",
  },
  {
    value: "warm-cinematic",
    label: "Warm Cinematic",
    desc: "Curated lifestyle fade",
  },
  {
    value: "accent-glow",
    label: "Accent Glow",
    desc: "Brand color overlay",
  },
  {
    value: "subtle",
    label: "Subtle",
    desc: "Barely there gradient",
  },
  {
    value: "none",
    label: "None",
    desc: "Clear image with no overlay",
  },
];

export const OVERLAY_PRESETS: Record<
  Exclude<OverlayType, "none" | "accent-glow">,
  React.ReactNode
> & {
  "accent-glow": (accentGradient: string) => React.ReactNode;
} = {
  "frosted-glass": (
    <>
      <div className="absolute inset-0 bg-black/20 backdrop-blur-[8px]" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/10" />
    </>
  ),
  "classic-noir": (
    <>
      <div className="absolute inset-0 bg-black/40" />
      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
    </>
  ),
  "warm-cinematic": (
    <>
      <div className="absolute inset-0 bg-amber-950/30 mix-blend-multiply" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
    </>
  ),
  "accent-glow": (accentGradient: string) => (
    <>
      <div className="absolute inset-0 bg-black/40" />
      <div
        className={`absolute inset-0 bg-gradient-to-t ${accentGradient} opacity-20 mix-blend-overlay`}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20" />
    </>
  ),
  subtle: (
    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
  ),
};

export function renderOverlay(
  style: OverlayType | string | undefined,
  options?: { accentGradient?: string; opacity?: number },
): React.ReactNode {
  if (style === "none") return null;
  const resolved = (style as OverlayType) || "frosted-glass";
  const accentGradient =
    options?.accentGradient || "from-[#f97316] to-[#ea580c]";
  const opacity =
    options?.opacity != null
      ? Math.max(0, Math.min(1, options.opacity / 100))
      : 1;

  const content =
    resolved === "accent-glow"
      ? OVERLAY_PRESETS["accent-glow"](accentGradient)
      : OVERLAY_PRESETS[resolved as keyof typeof OVERLAY_PRESETS] ??
        OVERLAY_PRESETS["frosted-glass"];

  return (
    <div
      className="absolute inset-0 z-10 pointer-events-none"
      style={{ opacity }}
    >
      {content as React.ReactNode}
    </div>
  );
}
