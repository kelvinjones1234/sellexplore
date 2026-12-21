"use client";

import React, { useCallback, useLayoutEffect, useRef } from "react";
import { useBuilderStore } from "@/src/builder/store/use-builder-store";
import {
  cssColorToHex,
  setNodeRuntimeMetrics,
} from "@/src/builder/store/node-runtime-registry";
import { getIconComponent } from "@/src/builder/icon-registry";
import { RegistryIcon } from "@/src/builder/registry-icon";
import { CanvasNode, type CanvasNodeProps } from "./canvas-node";
import {
  domRectToCanvasRect,
  measureCanvasMetrics,
} from "./utils/canvas-coordinates";
import { roundRect } from "./utils/snapping";

export interface EditableIconProps extends Omit<
  CanvasNodeProps,
  "children" | "cornerMode" | "allowInlineEdit"
> {
  id: string;
  defaultIcon: string;
  label?: string;
  defaultSize?: number;
  defaultColor?: string;
  defaultBackgroundColor?: string;
  defaultPadding?: number;
  defaultBorderRadius?: string;
  defaultBorderWidth?: string;
  defaultBorderColor?: string;
  defaultRotation?: number;
  defaultOpacity?: number;
}

export default function EditableIcon({
  id,
  defaultIcon,
  label = "Icon",
  defaultSize = 20,
  defaultColor,
  defaultBackgroundColor = "transparent",
  defaultPadding = 0,
  defaultBorderRadius = "0px",
  defaultBorderWidth = "0px",
  defaultBorderColor,
  defaultRotation = 0,
  defaultOpacity = 1,
  className = "",
  style,
  minWidth = 16,
  maxWidth = 240,
  ...canvasProps
}: EditableIconProps) {
  const activeBreakpoint = useBuilderStore((s) => s.activeBreakpoint);
  const iconConfig = useBuilderStore((s) => s.iconProps?.[id]);
  const storedSize = useBuilderStore(
    (s) =>
      s.sizes[id]?.[activeBreakpoint] ?? s.sizes[id]?.desktop,
  );
  const selectedBlockId = useBuilderStore((s) => s.selectedBlockId);
  const setSelectedBlockId = useBuilderStore((s) => s.setSelectedBlockId);
  const setSelectedSectionId = useBuilderStore((s) => s.setSelectedSectionId);
  const setIsEditingText = useBuilderStore((s) => s.setIsEditingText);

  const isSelected = selectedBlockId === id;
  const nodeRef = useRef<HTMLDivElement>(null);

  const effectiveName = iconConfig?.name ?? defaultIcon;
  const effectiveSize =
    iconConfig?.size?.[activeBreakpoint] ??
    iconConfig?.size?.desktop ??
    defaultSize;
  const effectivePadding = iconConfig?.padding ?? defaultPadding;
  const effectiveRotation = iconConfig?.rotation ?? defaultRotation;
  const effectiveOpacity = iconConfig?.opacity ?? defaultOpacity;
  const effectiveBorderRadius =
    iconConfig?.borderRadius ?? defaultBorderRadius;
  const effectiveBorderWidth = iconConfig?.borderWidth ?? defaultBorderWidth;
  const effectiveBorderColor = iconConfig?.borderColor ?? defaultBorderColor;
  const hasExplicitColor = iconConfig?.color != null;
  const hasExplicitBg = iconConfig?.backgroundColor != null;
  const effectiveColor = iconConfig?.color ?? defaultColor;
  const effectiveBg = iconConfig?.backgroundColor ?? defaultBackgroundColor;

  const hasBoxOverride =
    storedSize?.width != null || storedSize?.height != null;
  const boxWidth = storedSize?.width ?? effectiveSize + effectivePadding * 2;
  const boxHeight = storedSize?.height ?? effectiveSize + effectivePadding * 2;
  const glyphSize = hasBoxOverride
    ? Math.max(4, Math.round(Math.min(boxWidth, boxHeight) - effectivePadding * 2))
    : effectiveSize;

  const hasIcon = Boolean(getIconComponent(effectiveName, defaultIcon));

  useLayoutEffect(() => {
    const el = nodeRef.current;
    const cs = el ? getComputedStyle(el) : null;
    const frame =
      typeof document !== "undefined"
        ? document.getElementById("builder-canvas")
        : null;
    let rect = { x: 0, y: 0, width: boxWidth, height: boxHeight };
    if (el && frame) {
      const metrics = measureCanvasMetrics(frame);
      rect = roundRect(domRectToCanvasRect(el.getBoundingClientRect(), metrics));
    }

    setNodeRuntimeMetrics(id, {
      id,
      label,
      kind: "icon",
      iconName: effectiveName,
      defaultIconName: defaultIcon,
      iconSize: effectiveSize,
      iconPadding: effectivePadding,
      iconRotation: effectiveRotation,
      iconOpacity: effectiveOpacity,
      formats: [],
      fontSize: effectiveSize,
      lineHeight: 1,
      letterSpacing: 0,
      color: cssColorToHex(
        hasExplicitColor ? effectiveColor : cs?.color || effectiveColor,
        "#0F0E0D",
      ),
      fontFamily: "Inter, sans-serif",
      backgroundColor: hasExplicitBg
        ? effectiveBg
        : effectiveBg !== "transparent"
          ? effectiveBg
          : cs?.backgroundColor && cs.backgroundColor !== "rgba(0, 0, 0, 0)"
            ? cssColorToHex(cs.backgroundColor, "transparent")
            : "transparent",
      borderColor: effectiveBorderColor || cs?.borderColor,
      borderWidth: effectiveBorderWidth,
      borderRadius: effectiveBorderRadius,
      rect,
    });
  }, [
    id,
    label,
    effectiveName,
    defaultIcon,
    effectiveSize,
    effectivePadding,
    effectiveRotation,
    effectiveOpacity,
    hasExplicitColor,
    effectiveColor,
    hasExplicitBg,
    effectiveBg,
    effectiveBorderColor,
    effectiveBorderWidth,
    effectiveBorderRadius,
    boxWidth,
    boxHeight,
    activeBreakpoint,
  ]);

  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setSelectedBlockId(id);
      setSelectedSectionId(null);
      setIsEditingText(false);
    },
    [id, setSelectedBlockId, setSelectedSectionId, setIsEditingText],
  );

  const handleDoubleClick = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setSelectedBlockId(id);
      setSelectedSectionId(null);
      setIsEditingText(false);
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("builder:open-icon-picker", { detail: { id } }),
        );
      }
    },
    [id, setSelectedBlockId, setSelectedSectionId, setIsEditingText],
  );

  const defaultSlotSize = defaultSize + defaultPadding * 2;
  const needsHitAreaExtension = boxWidth < 24 || boxHeight < 24;
  const slotContent = (
    <span
      className={`flex items-center justify-center ${className}`}
      style={{
        width: `${defaultSlotSize}px`,
        height: `${defaultSlotSize}px`,
        padding: `${defaultPadding}px`,
        borderRadius: defaultBorderRadius,
      }}
    >
      {hasIcon && (
        <RegistryIcon
          name={effectiveName}
          fallback={defaultIcon}
          style={{ width: `${defaultSize}px`, height: `${defaultSize}px` }}
        />
      )}
    </span>
  );

  const containerStyle: React.CSSProperties = {
    ...(hasBoxOverride
      ? { width: "100%", height: "100%" }
      : { width: `${boxWidth}px`, height: `${boxHeight}px` }),
    padding: `${effectivePadding}px`,
    borderRadius: effectiveBorderRadius,
    opacity: effectiveOpacity,
    ...(hasExplicitColor || defaultColor ? { color: effectiveColor } : {}),
    ...(hasExplicitBg
      ? { backgroundColor: effectiveBg }
      : defaultBackgroundColor !== "transparent"
        ? { backgroundColor: defaultBackgroundColor }
        : {}),
    ...(effectiveBorderWidth && effectiveBorderWidth !== "0px"
      ? {
          borderWidth: effectiveBorderWidth,
          borderStyle: "solid",
          borderColor: effectiveBorderColor || "currentColor",
        }
      : iconConfig?.borderWidth === "0px"
        ? { borderWidth: "0px", borderStyle: "none" }
        : {}),
    ...style,
  };

  return (
    <CanvasNode
      id={id}
      label={label}
      cornerMode="resize"
      allowInlineEdit={false}
      preserveInlineOnMobile={true}
      slotContent={slotContent}
      minWidth={minWidth}
      maxWidth={maxWidth}
      onClick={handleClick}
      onDoubleClick={handleDoubleClick}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
      }}
      {...canvasProps}
    >
      {() => (
        <div
          ref={nodeRef}
          data-layout-node={id}
          data-snap-target="icon"
          role="img"
          aria-label={label}
          className={`relative inline-flex items-center justify-center shrink-0 select-none ${
            isSelected ? "cursor-move" : "cursor-pointer"
          } ${className}`}
          style={containerStyle}
        >
          {needsHitAreaExtension && (
            <span aria-hidden="true" className="absolute -inset-2" />
          )}
          {hasIcon && (
            <RegistryIcon
              name={effectiveName}
              fallback={defaultIcon}
              className="shrink-0"
              style={{
                width: `${glyphSize}px`,
                height: `${glyphSize}px`,
                transform: effectiveRotation
                  ? `rotate(${effectiveRotation}deg)`
                  : undefined,
                transition: "transform 150ms cubic-bezier(0.23, 1, 0.32, 1)",
              }}
            />
          )}
        </div>
      )}
    </CanvasNode>
  );
}
