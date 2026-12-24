"use client";

import React from "react";
import { getIconComponent } from "@/src/builder/icon-registry";
import { RegistryIcon } from "@/src/builder/registry-icon";
import { DecoupledNode } from "./decoupled-node";
import {
  hasBreakpointSpatialOverride,
  resolveBaseSlot,
  resolveIconConfig,
  resolveSpatialStyles,
  type IconConfigDefaults,
  type LayoutBreakpoint,
  type LayoutShape,
} from "./layout-utils";
import { useMediaQuery } from "./use-scaled-text-style";

interface StorefrontIconProps {
  layout: LayoutShape | null | undefined;
  id: string;
  defaults: IconConfigDefaults;
  breakpoint?: LayoutBreakpoint;
  className?: string;
  wrapperClassName?: string;
  style?: React.CSSProperties;
  ariaLabel?: string;
}

export function StorefrontIcon({
  layout,
  id,
  defaults,
  breakpoint,
  className = "",
  wrapperClassName = "",
  style,
  ariaLabel,
}: StorefrontIconProps) {
  const isMobile = useMediaQuery("(max-width: 767.98px)");
  const bp: LayoutBreakpoint = breakpoint ?? (isMobile ? "mobile" : "desktop");

  const cfg = resolveIconConfig(layout, id, defaults, bp);
  const spatial = resolveSpatialStyles(layout, id, bp);
  const hasIcon = Boolean(getIconComponent(cfg.name, defaults.name));

  if (!hasIcon) return null;

  const defaultSize = defaults.size ?? 20;
  const defaultPadding = defaults.padding ?? 0;
  const slotSquare = defaultSize + defaultPadding * 2;

  const explicitWidth = layout?.sizes?.[id]?.[bp]?.width;
  const explicitHeight = layout?.sizes?.[id]?.[bp]?.height;
  const boxWidth = explicitWidth ?? cfg.size + cfg.padding * 2;
  const boxHeight = explicitHeight ?? cfg.size + cfg.padding * 2;
  const glyphSize =
    explicitWidth != null || explicitHeight != null
      ? Math.max(4, Math.round(Math.min(boxWidth, boxHeight) - cfg.padding * 2))
      : cfg.size;

  const resolvedStyle: React.CSSProperties = {
    ...style,
    position: "absolute",
    top: 0,
    left: 0,
    width: `${boxWidth}px`,
    height: `${boxHeight}px`,
    padding: `${cfg.padding}px`,
    borderRadius: cfg.borderRadius,
    opacity: cfg.opacity,
    ...(cfg.hasCustomColor || defaults.color ? { color: cfg.color } : {}),
    ...(cfg.hasCustomBg
      ? { backgroundColor: cfg.backgroundColor }
      : defaults.backgroundColor && defaults.backgroundColor !== "transparent"
        ? { backgroundColor: defaults.backgroundColor }
        : {}),
    ...(cfg.borderWidth && cfg.borderWidth !== "0px"
      ? {
          borderWidth: cfg.borderWidth,
          borderStyle: "solid",
          borderColor: cfg.borderColor || "currentColor",
        }
      : cfg.borderWidth === "0px" && layout?.iconProps?.[id]?.borderWidth === "0px"
        ? { borderWidth: "0px", borderStyle: "none" }
        : {}),
    ...spatial,
  };

  const activeBaseSlot = hasBreakpointSpatialOverride(layout, id, bp)
    ? resolveBaseSlot(layout, id, bp)
    : undefined;

  return (
    <DecoupledNode
      hidden={Boolean(layout?.isHidden?.[id])}
      display="inline-block"
      wrapperClassName={wrapperClassName}
      baseSlot={activeBaseSlot}
      placeholder={
        <span
          className={`flex items-center justify-center ${className}`}
          style={{
            width: `${slotSquare}px`,
            height: `${slotSquare}px`,
            padding: `${defaultPadding}px`,
            borderRadius: defaults.borderRadius ?? "0px",
          }}
        >
          <RegistryIcon
            name={cfg.name}
            fallback={defaults.name}
            style={{ width: `${defaultSize}px`, height: `${defaultSize}px` }}
          />
        </span>
      }
    >
      <span
        data-layout-node={id}
        role={ariaLabel ? "img" : undefined}
        aria-label={ariaLabel}
        aria-hidden={ariaLabel ? undefined : true}
        className={`inline-flex items-center justify-center shrink-0 ${className}`}
        style={resolvedStyle}
      >
        <RegistryIcon
          name={cfg.name}
          fallback={defaults.name}
          className="shrink-0"
          style={{
            width: `${glyphSize}px`,
            height: `${glyphSize}px`,
            transform: cfg.rotation ? `rotate(${cfg.rotation}deg)` : undefined,
          }}
        />
      </span>
    </DecoupledNode>
  );
}

export function renderButtonIcon(
  layout: LayoutShape | null | undefined,
  id: string,
  defaultIconName?: string,
  defaultPosition: "left" | "right" = "left",
  defaultSize = 20,
  breakpoint: LayoutBreakpoint = "desktop",
): { node: React.ReactNode; position: "left" | "right" } {
  const cfg = resolveIconConfig(
    layout,
    id,
    {
      name: defaultIconName ?? "",
      size: defaultSize,
      position: defaultPosition,
    },
    breakpoint,
  );
  if (!cfg.name || cfg.name === "none") {
    return { node: null, position: cfg.position };
  }
  const hasIcon = Boolean(
    getIconComponent(cfg.name, defaultIconName || "none"),
  );
  if (!hasIcon) {
    return { node: null, position: cfg.position };
  }

  return {
    position: cfg.position,
    node: (
      <RegistryIcon
        name={cfg.name}
        fallback={defaultIconName || "none"}
        className="shrink-0"
        style={{
          width: `${cfg.size}px`,
          height: `${cfg.size}px`,
          ...(cfg.hasCustomColor ? { color: cfg.color } : {}),
          ...(cfg.rotation ? { transform: `rotate(${cfg.rotation}deg)` } : {}),
        }}
      />
    ),
  };
}
