import React from "react";
import {
  OVERLAY_TYPE_OPTIONS,
  buildOverlayLayerStyles,
  resolveOverlayConfig,
  type OverlayBlendMode,
  type OverlayConfig,
  type OverlayDirection,
  type OverlayHoverEffect,
  type OverlayType,
  type ResolvedOverlayConfig,
} from "./overlay-config";

export * from "./overlay-config";

/** Compatibility alias for legacy callers referencing OVERLAY_OPTIONS. */
export const OVERLAY_OPTIONS = OVERLAY_TYPE_OPTIONS;

export interface RenderOverlayLegacyOptions {
  accentGradient?: string;
  opacity?: number;
  color?: string;
  secondaryColor?: string;
  direction?: OverlayDirection | string;
  blur?: number;
  blendMode?: OverlayBlendMode | string;
  hoverEffect?: OverlayHoverEffect | string;
  brandColor?: string;
}

function isResolvedOverlayObject(
  input: unknown,
): input is OverlayConfig | ResolvedOverlayConfig {
  return Boolean(input && typeof input === "object" && "style" in input);
}

/**
 * Renders a GPU-composited media overlay layer over hero banners, bento cards,
 * gallery items, and category cards. Accepts either a full `OverlayConfig` /
 * `ResolvedOverlayConfig` object or legacy `(style, options)` arguments.
 */
export function renderOverlay(
  styleOrConfig:
    | OverlayType
    | OverlayConfig
    | ResolvedOverlayConfig
    | string
    | undefined,
  options?: RenderOverlayLegacyOptions,
): React.ReactNode {
  const config: ResolvedOverlayConfig = isResolvedOverlayObject(styleOrConfig)
    ? resolveOverlayConfig(styleOrConfig, {
        brandColor: options?.brandColor,
      })
    : resolveOverlayConfig(
        {
          style: styleOrConfig,
          opacity: options?.opacity,
          color: options?.color,
          secondaryColor: options?.secondaryColor,
          direction: options?.direction,
          blur: options?.blur,
          blendMode: options?.blendMode,
          hoverEffect: options?.hoverEffect,
        },
        {
          brandColor: options?.brandColor,
        },
      );

  const layer = buildOverlayLayerStyles(config);
  if (!layer) return null;

  return (
    <div
      aria-hidden="true"
      className={`absolute inset-0 z-10 pointer-events-none ${layer.hoverClass}`}
    >
      <div
        data-overlay-layer="true"
        className="absolute inset-0"
        style={{
          ...(layer.background ? { background: layer.background } : {}),
          ...(layer.backdropFilter
            ? {
                backdropFilter: layer.backdropFilter,
                WebkitBackdropFilter: layer.WebkitBackdropFilter,
              }
            : {}),
          ...(layer.mixBlendMode ? { mixBlendMode: layer.mixBlendMode } : {}),
        }}
      />
    </div>
  );
}
