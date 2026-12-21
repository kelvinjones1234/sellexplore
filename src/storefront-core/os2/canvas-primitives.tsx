"use client";

import React, { useCallback, useRef } from "react";
import Link from "next/link";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import { DecoupledNode } from "@/src/storefront-core/decoupled-node";
import {
  resolveElementStyles,
  resolveFontScale,
  resolveSpatialStyles,
  resolveTextStyles,
  type LayoutShape,
  type TextStyleDefaults,
} from "@/src/storefront-core/layout-utils";
import { renderButtonIcon, StorefrontIcon } from "@/src/storefront-core/storefront-icon";
import {
  useMediaQuery,
  useResolvedContent,
  useScaledTextStyle,
} from "@/src/storefront-core/use-scaled-text-style";
import { useTextBoxAutofit } from "@/src/storefront-core/use-text-box-autofit";
import type { OS2CanvasLayoutOverlay } from "@/src/templates/os2.types";
import { useOS2Editor } from "./editor-context";

export function canvasToLayoutShape(
  canvas?: OS2CanvasLayoutOverlay | null,
): LayoutShape | undefined {
  if (!canvas) return undefined;
  return canvas as unknown as LayoutShape;
}

export interface OS2CanvasTextProps {
  id: string;
  canvas?: OS2CanvasLayoutOverlay;
  as?: "h1" | "h2" | "h3" | "h4" | "p" | "span" | "div" | "nav";
  defaultText: string;
  readOnly?: boolean;
  label?: string;
  ariaLabel?: string;
  renderLiveContent?: () => React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  defaults?: TextStyleDefaults;
  display?: "block" | "inline-block";
  wrapperClassName?: string;
  resizable?: boolean;
  movable?: boolean;
  minWidth?: number;
  maxWidth?: number;
  selectionPaddingX?: number;
  selectionPaddingY?: number;
  preserveInlineOnMobile?: boolean;
  spatialMode?: "full" | "vertical";
}

function LiveCanvasText({
  id,
  canvas,
  as: Tag = "p",
  defaultText,
  readOnly = false,
  ariaLabel,
  renderLiveContent,
  className = "",
  style,
  defaults,
  display = "block",
  wrapperClassName = "",
  spatialMode = "full",
}: OS2CanvasTextProps) {
  const layout = canvasToLayoutShape(canvas);
  const storedOrDefault = useResolvedContent(layout, id, defaultText);
  const resolved = readOnly ? defaultText : storedOrDefault;
  const liveContent = renderLiveContent ? renderLiveContent() : resolved;
  const PlaceholderTag = Tag === "nav" ? "div" : Tag;
  const resolvedText = resolveTextStyles(layout, id, undefined, defaults);
  const resolvedSpatial = resolveSpatialStyles(layout, id);

  const isMobile = useMediaQuery("(max-width: 767.98px)");
  const bp = isMobile ? "mobile" : "desktop";
  const bpSize = layout?.sizes?.[id]?.[bp];
  const bpFontSize = layout?.fontSize?.[id]?.[bp];
  const bpLineHeight = layout?.lineHeight?.[id]?.[bp];
  const hasExplicitHeight =
    spatialMode !== "vertical" &&
    Boolean(
      bpSize?.height ??
        layout?.sizes?.[id]?.desktop?.height ??
        style?.height,
    );
  const hasExplicitWidth =
    spatialMode !== "vertical" &&
    Boolean(
      bpSize?.width ??
        layout?.sizes?.[id]?.desktop?.width ??
        (style?.width && style.width !== "100%"),
    );

  const combinedStyle: React.CSSProperties = {
    ...style,
    ...resolvedText,
    ...(spatialMode === "vertical"
      ? {
          ...(resolvedSpatial.transform
            ? { transform: resolvedSpatial.transform }
            : {}),
          ...(resolvedSpatial.zIndex != null
            ? { zIndex: resolvedSpatial.zIndex }
            : {}),
        }
      : resolvedSpatial),
  };

  const { ref, style: scaledStyle } = useScaledTextStyle(
    layout,
    id,
    combinedStyle,
  );

  const boxRef = useRef<HTMLElement | null>(null);
  const contentRef = useRef<HTMLSpanElement | null>(null);

  const mergedBoxRef = useCallback(
    (el: HTMLElement | null) => {
      boxRef.current = el;
      ref(el);
    },
    [ref],
  );

  useTextBoxAutofit({
    boxRef,
    contentRef,
    constrainHeight: hasExplicitHeight,
    constrainWidth: hasExplicitWidth,
    text: resolved,
    fontFamily: scaledStyle.fontFamily,
    fontWeight: scaledStyle.fontWeight,
    fontStyle: scaledStyle.fontStyle,
    letterSpacing: scaledStyle.letterSpacing,
    textTransform: scaledStyle.textTransform,
    triggerKey: `${bp}:${bpFontSize ?? ""}:${bpLineHeight ?? ""}:${bpSize?.width ?? ""}:${bpSize?.height ?? ""}:${bpSize?.fontScale ?? ""}:${scaledStyle.fontSize ?? ""}:${scaledStyle.lineHeight ?? ""}:${scaledStyle.width ?? ""}:${scaledStyle.height ?? ""}`,
  });

  return (
    <DecoupledNode
      hidden={Boolean(layout?.isHidden?.[id])}
      display={display}
      wrapperClassName={wrapperClassName}
      placeholder={
        <PlaceholderTag
          className={className}
          style={{
            fontFamily: scaledStyle.fontFamily,
            fontWeight: scaledStyle.fontWeight,
            fontStyle: scaledStyle.fontStyle,
            textTransform: scaledStyle.textTransform,
            textAlign: scaledStyle.textAlign,
            lineHeight: scaledStyle.lineHeight,
            letterSpacing: scaledStyle.letterSpacing,
            fontSize: scaledStyle.fontSize,
          }}
        >
          {resolved || "\u00A0"}
        </PlaceholderTag>
      }
    >
      <Tag
        data-layout-node={id}
        aria-label={ariaLabel}
        ref={mergedBoxRef}
        className={className}
        style={{
          ...scaledStyle,
          position: "absolute",
          top: 0,
          left: 0,
          width: scaledStyle.width ?? (display === "block" ? "100%" : "max-content"),
          ...(hasExplicitWidth ? { maxWidth: "none" } : {}),
          ...(hasExplicitHeight
            ? {
                height: scaledStyle.height,
                overflow: "hidden",
                boxSizing: "border-box",
              }
            : {
                minHeight: scaledStyle.height,
                ...(hasExplicitWidth
                  ? { overflow: "hidden", boxSizing: "border-box" }
                  : {}),
              }),
          margin: 0,
        }}
      >
        <span
          ref={contentRef}
          style={{
            display: "block",
            width: "100%",
            overflowWrap: "break-word",
            wordBreak: "break-word",
            whiteSpace:
              style?.whiteSpace ??
              (/\bwhitespace-nowrap\b/.test(className) ? undefined : "pre-wrap"),
          }}
        >
          {liveContent}
        </span>
      </Tag>
    </DecoupledNode>
  );
}

export function OS2CanvasText(props: OS2CanvasTextProps) {
  const editor = useOS2Editor();
  if (editor.isDesignMode && editor.renderCanvasText) {
    const DesignText = editor.renderCanvasText;
    return (
      <DesignText
        id={props.id}
        as={props.as}
        defaultText={props.defaultText}
        readOnly={props.readOnly}
        label={props.label}
        ariaLabel={props.ariaLabel}
        resizable={props.resizable}
        movable={props.movable}
        minWidth={props.minWidth}
        maxWidth={props.maxWidth}
        selectionPaddingX={props.selectionPaddingX}
        selectionPaddingY={props.selectionPaddingY}
        preserveInlineOnMobile={props.preserveInlineOnMobile}
        className={props.className}
        style={props.style}
      />
    );
  }
  return <LiveCanvasText {...props} />;
}

export interface OS2CanvasButtonProps {
  id: string;
  canvas?: OS2CanvasLayoutOverlay;
  defaultText: string;
  defaultHref?: string;
  storeSlug?: string;
  supportsLink?: boolean;
  defaultIconName?: string;
  defaultIconSize?: number;
  icon?: React.ReactNode;
  iconPosition?: "left" | "right";
  gradientClassName?: string;
  className?: string;
  style?: React.CSSProperties;
  label?: string;
  resizable?: boolean;
  movable?: boolean;
  minWidth?: number;
  maxWidth?: number;
  disabled?: boolean;
  onLiveClick?: () => void;
}

function LiveCanvasButton({
  id,
  canvas,
  defaultText,
  defaultHref = "/",
  storeSlug,
  supportsLink = true,
  defaultIconName,
  defaultIconSize = 20,
  iconPosition = "left",
  gradientClassName = "",
  className = "",
  style,
  disabled = false,
  onLiveClick,
}: OS2CanvasButtonProps) {
  const layout = canvasToLayoutShape(canvas);
  const resolveStoreHref = useStorefrontHref(storeSlug);
  const isMobile = useMediaQuery("(max-width: 767.98px)");
  const bp = isMobile ? "mobile" : "desktop";

  const resolvedText = useResolvedContent(layout, id, defaultText);
  const customBg = layout?.buttonBackgrounds?.[id];
  const customBorderWidth = layout?.buttonBorderWidths?.[id];
  const customBorderColor = layout?.buttonBorderColors?.[id];
  const customRadius = layout?.buttonRadii?.[id];
  const customHref = layout?.buttonLinks?.[id];

  const isFullWidth = style?.display === "block" || style?.width === "100%";
  const usesFlexLayout = /\b(inline-)?flex\b/.test(className);
  const sanitizedStyle: React.CSSProperties | undefined =
    style && usesFlexLayout && style.display === "block"
      ? (({ display: _display, ...rest }) => {
          void _display;
          return rest;
        })(style)
      : style;

  const baseStyle: React.CSSProperties = {
    ...sanitizedStyle,
    ...resolveElementStyles(layout, id, sanitizedStyle?.color as string | undefined, {
      fontWeight:
        (sanitizedStyle?.fontWeight as React.CSSProperties["fontWeight"]) ??
        "bold",
    }),
    ...(customBg ? { backgroundColor: customBg, backgroundImage: "none" } : {}),
    ...(customBorderWidth
      ? {
          borderWidth: customBorderWidth,
          borderStyle: customBorderWidth !== "0px" ? "solid" : "none",
          ...(!customBorderColor && customBorderWidth !== "0px"
            ? {
                borderColor:
                  (sanitizedStyle?.borderColor as string) || "currentColor",
              }
            : {}),
        }
      : {}),
    ...(customBorderColor ? { borderColor: customBorderColor } : {}),
    ...(customRadius ? { borderRadius: customRadius } : {}),
  };

  const { ref, style: scaledStyle } = useScaledTextStyle<HTMLElement>(
    layout,
    id,
    baseStyle,
  );
  const fontScale = resolveFontScale(layout, id, bp) ?? 1;
  const resolvedIcon = renderButtonIcon(
    layout,
    id,
    defaultIconName,
    iconPosition,
    defaultIconSize,
    bp,
  );

  const bgClass = !customBg && gradientClassName ? gradientClassName : "";
  const visualClass = `${className} ${bgClass}`.trim();

  const innerContent = (
    <>
      {resolvedIcon.position === "left" && resolvedIcon.node}
      <span className="whitespace-nowrap">{resolvedText}</span>
      {resolvedIcon.position === "right" && resolvedIcon.node}
    </>
  );

  const interactiveStyle: React.CSSProperties = {
    ...scaledStyle,
    position: "absolute",
    top: 0,
    left: 0,
    width:
      scaledStyle.width ??
      (isFullWidth ? "100%" : fontScale !== 1 ? "max-content" : "100%"),
    minHeight: scaledStyle.height,
  };

  return (
    <div
      className={
        isFullWidth
          ? "relative block w-full shrink-0"
          : "relative inline-block w-fit shrink-0"
      }
      style={layout?.isHidden?.[id] ? { display: "none" } : undefined}
    >
      <span
        aria-hidden="true"
        className={`invisible pointer-events-none select-none shrink-0 ${isFullWidth ? "w-full " : ""}${className}`.trim()}
        style={{
          fontFamily: scaledStyle.fontFamily,
          fontWeight: scaledStyle.fontWeight,
          fontStyle: scaledStyle.fontStyle,
          textTransform: scaledStyle.textTransform,
          letterSpacing: scaledStyle.letterSpacing,
          fontSize: scaledStyle.fontSize,
          ...(customBorderWidth
            ? {
                borderWidth: customBorderWidth,
                borderStyle: customBorderWidth !== "0px" ? "solid" : "none",
              }
            : {}),
          ...(customRadius ? { borderRadius: customRadius } : {}),
        }}
      >
        {resolvedIcon.position === "left" && resolvedIcon.node}
        <span className="whitespace-nowrap">{resolvedText || "\u00A0"}</span>
        {resolvedIcon.position === "right" && resolvedIcon.node}
      </span>

      {supportsLink ? (
        <Link
          href={resolveStoreHref(customHref || defaultHref)}
          data-layout-node={id}
          ref={ref as React.Ref<HTMLAnchorElement>}
          className={visualClass}
          style={interactiveStyle}
        >
          {innerContent}
        </Link>
      ) : (
        <button
          type="button"
          disabled={disabled}
          onClick={onLiveClick}
          data-layout-node={id}
          ref={ref as React.Ref<HTMLButtonElement>}
          className={visualClass}
          style={interactiveStyle}
        >
          {innerContent}
        </button>
      )}
    </div>
  );
}

export function OS2CanvasButton(props: OS2CanvasButtonProps) {
  const editor = useOS2Editor();
  if (editor.isDesignMode && editor.renderCanvasButton) {
    const DesignButton = editor.renderCanvasButton;
    return (
      <DesignButton
        id={props.id}
        defaultText={props.defaultText}
        supportsLink={props.supportsLink}
        defaultIconName={props.defaultIconName}
        defaultIconSize={props.defaultIconSize}
        icon={props.icon}
        iconPosition={props.iconPosition}
        label={props.label}
        resizable={props.resizable}
        movable={props.movable}
        minWidth={props.minWidth}
        maxWidth={props.maxWidth}
        className={`${props.className ?? ""} ${props.gradientClassName ?? ""}`.trim()}
        style={props.style}
      />
    );
  }
  return <LiveCanvasButton {...props} />;
}

export interface OS2CanvasIconProps {
  id: string;
  canvas?: OS2CanvasLayoutOverlay;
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
  className?: string;
  wrapperClassName?: string;
  style?: React.CSSProperties;
  resizable?: boolean;
  movable?: boolean;
  minWidth?: number;
  maxWidth?: number;
}

export function OS2CanvasIcon(props: OS2CanvasIconProps) {
  const editor = useOS2Editor();
  if (editor.isDesignMode && editor.renderCanvasIcon) {
    const DesignIcon = editor.renderCanvasIcon;
    return (
      <DesignIcon
        id={props.id}
        defaultIcon={props.defaultIcon}
        label={props.label}
        defaultSize={props.defaultSize}
        defaultColor={props.defaultColor}
        defaultBackgroundColor={props.defaultBackgroundColor}
        defaultPadding={props.defaultPadding}
        defaultBorderRadius={props.defaultBorderRadius}
        defaultBorderWidth={props.defaultBorderWidth}
        defaultBorderColor={props.defaultBorderColor}
        defaultRotation={props.defaultRotation}
        defaultOpacity={props.defaultOpacity}
        resizable={props.resizable}
        movable={props.movable}
        minWidth={props.minWidth}
        maxWidth={props.maxWidth}
        className={props.className}
        style={props.style}
      />
    );
  }
  return (
    <StorefrontIcon
      layout={canvasToLayoutShape(props.canvas)}
      id={props.id}
      defaults={{
        name: props.defaultIcon,
        size: props.defaultSize ?? 20,
        color: props.defaultColor,
        backgroundColor: props.defaultBackgroundColor,
        padding: props.defaultPadding ?? 0,
        borderRadius: props.defaultBorderRadius,
        borderWidth: props.defaultBorderWidth,
        borderColor: props.defaultBorderColor,
        rotation: props.defaultRotation,
        opacity: props.defaultOpacity,
      }}
      className={props.className}
      wrapperClassName={props.wrapperClassName}
      style={props.style}
    />
  );
}
