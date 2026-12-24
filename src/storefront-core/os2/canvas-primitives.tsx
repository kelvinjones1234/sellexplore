"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import { DecoupledNode } from "@/src/storefront-core/decoupled-node";
import {
  hasBreakpointSpatialOverride,
  resolveBaseSlot,
  resolveElementStyles,
  resolveFontScale,
  resolveSpatialStyles,
  resolveTextStyles,
  type LayoutBreakpoint,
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
import { resolveFontCssFamily } from "@/src/templates/font-registry";
import type { OS2CanvasLayoutOverlay, OS2Scope } from "@/src/templates/os2.types";
import { sanitizeBuilderUrl, useOS2Editor } from "./editor-context";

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
  singleLine?: boolean;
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

function resolveInlineFontFamily(
  fontValue: string | undefined,
  fallback: string,
): string {
  if (!fontValue) return fallback;
  const trimmed = fontValue.trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith("var(")) return trimmed;
  return resolveFontCssFamily(trimmed, fallback);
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
  const editor = useOS2Editor();
  const layout = canvasToLayoutShape(canvas);
  const viewportIsMobile = useMediaQuery("(max-width: 767.98px)");
  const bp: LayoutBreakpoint =
    editor.activeBreakpoint ?? (viewportIsMobile ? "mobile" : "desktop");
  const storedOrDefault = useResolvedContent(layout, id, defaultText, bp);
  const resolved = readOnly ? defaultText : storedOrDefault;
  const liveContent = renderLiveContent ? renderLiveContent() : resolved;
  const PlaceholderTag = Tag === "nav" ? "div" : Tag;
  const isHeading = /^h[1-6]$/.test(Tag);
  const defaultFont = isHeading ? "var(--font-heading)" : "var(--font-body)";
  const resolvedText = resolveTextStyles(layout, id, undefined, defaults, bp);
  const resolvedSpatial = resolveSpatialStyles(layout, id, bp);

  const bpSize = layout?.sizes?.[id]?.[bp];
  const bpFontSize = layout?.fontSize?.[id]?.[bp] ?? layout?.fontSize?.[id]?.desktop;
  const bpLineHeight =
    layout?.lineHeight?.[id]?.[bp] ?? layout?.lineHeight?.[id]?.desktop;
  const bpFontScale = resolveFontScale(layout, id, bp) ?? 1;
  const activeBaseSlot =
    spatialMode !== "vertical" && hasBreakpointSpatialOverride(layout, id, bp)
      ? resolveBaseSlot(layout, id, bp)
      : undefined;
  const effectiveTextAlign =
    layout?.textAlign?.[id]?.[bp] ??
    layout?.textAlign?.[id]?.desktop ??
    style?.textAlign;
  const fixedSlotAlignSelf: React.CSSProperties["alignSelf"] =
    style?.alignSelf ??
    (effectiveTextAlign === "left"
      ? "flex-start"
      : effectiveTextAlign === "center"
        ? "center"
        : effectiveTextAlign === "right"
          ? "flex-end"
          : undefined);
  const hasExplicitHeight =
    spatialMode !== "vertical" && Boolean(bpSize?.height ?? style?.height);
  const hasExplicitWidth =
    spatialMode !== "vertical" &&
    Boolean(bpSize?.width ?? (style?.width && style.width !== "100%"));

  const combinedStyle: React.CSSProperties = {
    ...style,
    ...resolvedText,
    fontFamily: resolveInlineFontFamily(
      resolvedText.fontFamily ??
        (typeof style?.fontFamily === "string" ? style.fontFamily : undefined),
      defaultFont,
    ),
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
    bp,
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
      baseSlot={activeBaseSlot}
      alignSelf={fixedSlotAlignSelf}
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
          width:
            scaledStyle.width ??
            (bpFontScale !== 1
              ? "max-content"
              : display === "block" || activeBaseSlot != null
                ? "100%"
                : "max-content"),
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
  const isEditMode = editor.isDesignMode && editor.linksDisabled !== false;
  if (isEditMode && editor.renderCanvasText) {
    const DesignText = editor.renderCanvasText;
    return (
      <DesignText
        id={props.id}
        as={props.as}
        defaultText={props.defaultText}
        readOnly={props.readOnly}
        singleLine={props.singleLine}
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
  const editor = useOS2Editor();
  const layout = canvasToLayoutShape(canvas);
  const resolveStoreHref = useStorefrontHref(storeSlug);
  const viewportIsMobile = useMediaQuery("(max-width: 767.98px)");
  const bp: LayoutBreakpoint =
    editor.activeBreakpoint ?? (viewportIsMobile ? "mobile" : "desktop");

  const resolvedText = useResolvedContent(layout, id, defaultText, bp);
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

  const resolvedElement = resolveElementStyles(
    layout,
    id,
    sanitizedStyle?.color as string | undefined,
    {
      fontWeight:
        (sanitizedStyle?.fontWeight as React.CSSProperties["fontWeight"]) ??
        "bold",
    },
    undefined,
    undefined,
    bp,
  );
  const justifyFromAlign =
    resolvedElement.textAlign === "left"
      ? "flex-start"
      : resolvedElement.textAlign === "right"
        ? "flex-end"
        : resolvedElement.textAlign === "center"
          ? "center"
          : undefined;

  const baseStyle: React.CSSProperties = {
    ...sanitizedStyle,
    ...resolvedElement,
    fontFamily: resolveInlineFontFamily(
      resolvedElement.fontFamily ??
        (typeof sanitizedStyle?.fontFamily === "string"
          ? sanitizedStyle.fontFamily
          : undefined),
      "var(--font-body)",
    ),
    ...(justifyFromAlign ? { justifyContent: justifyFromAlign } : {}),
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
    bp,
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

  const activeBaseSlot = hasBreakpointSpatialOverride(layout, id, bp)
    ? resolveBaseSlot(layout, id, bp)
    : undefined;
  const hasFixedSlot = activeBaseSlot != null;

  return (
    <div
      className={
        hasFixedSlot
          ? `relative ${isFullWidth ? "block" : "inline-block"} max-w-full shrink-0`
          : isFullWidth
            ? "relative block w-full shrink-0"
            : "relative inline-block w-fit shrink-0"
      }
      style={
        layout?.isHidden?.[id]
          ? { display: "none" }
          : hasFixedSlot
            ? {
                width: `${activeBaseSlot.width}px`,
                height: `${activeBaseSlot.height}px`,
                maxWidth: "100%",
                flexShrink: 0,
              }
            : undefined
      }
    >
      {!hasFixedSlot && (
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
      )}

      {supportsLink ? (
        <Link
          href={resolveStoreHref(sanitizeBuilderUrl(customHref || defaultHref) || "/")}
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
  const isEditMode = editor.isDesignMode && editor.linksDisabled !== false;
  if (isEditMode && editor.renderCanvasButton) {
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
  const viewportIsMobile = useMediaQuery("(max-width: 767.98px)");
  const bp: LayoutBreakpoint =
    editor.activeBreakpoint ?? (viewportIsMobile ? "mobile" : "desktop");
  const isEditMode = editor.isDesignMode && editor.linksDisabled !== false;
  if (isEditMode && editor.renderCanvasIcon) {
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
      breakpoint={bp}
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

export interface OS2InlineSettingTextProps {
  scope: OS2Scope;
  sectionId: string;
  blockId?: string;
  settingKey: string;
  value: string;
  fallback?: string;
  as?: "span" | "p" | "h1" | "h2" | "h3" | "h4";
  singleLine?: boolean;
  label?: string;
  className?: string;
  style?: React.CSSProperties;
  onCommit?: (nextValue: string) => void;
}

/**
 * Lightweight inline-editable text bound directly to an OS 2.0 section or block setting.
 * Safe to nest inside <a>, Next <Link>, or <button>: blocks link-dragging and click-navigation
 * in Edit Mode while rendering plain text in Interactive Mode and on the live storefront.
 */
export function OS2InlineSettingText({
  scope,
  sectionId,
  blockId,
  settingKey,
  value,
  fallback = "",
  as: Tag = "span",
  singleLine = true,
  label,
  className = "",
  style,
  onCommit,
}: OS2InlineSettingTextProps) {
  const {
    isDesignMode,
    linksDisabled = true,
    selectedTarget,
    onSelectTarget,
    onUpdateSectionSetting,
    onUpdateBlockSetting,
  } = useOS2Editor();

  const isEditMode = isDesignMode && linksDisabled;
  const displayText = value || fallback;
  const [editState, setEditState] = useState<{ active: boolean; seed: string }>({
    active: false,
    seed: displayText,
  });
  const elRef = useRef<HTMLElement | null>(null);
  const cancelledRef = useRef(false);

  const activeEditing = isEditMode && editState.active;

  const isTargetSelected = Boolean(
    selectedTarget &&
      selectedTarget.scope === scope &&
      selectedTarget.sectionId === sectionId &&
      (blockId ? selectedTarget.blockId === blockId : !selectedTarget.blockId),
  );

  const beginEdit = useCallback(() => {
    cancelledRef.current = false;
    setEditState({ active: true, seed: displayText });
  }, [displayText]);

  useEffect(() => {
    if (!activeEditing || !elRef.current) return;
    elRef.current.focus();
    const sel = window.getSelection();
    if (sel) {
      const range = document.createRange();
      range.selectNodeContents(elRef.current);
      range.collapse(false);
      sel.removeAllRanges();
      sel.addRange(range);
    }
  }, [activeEditing]);

  const commit = useCallback(
    (raw: string) => {
      setEditState((prev) => (prev.active ? { ...prev, active: false } : prev));
      const normalized = singleLine
        ? raw.replace(/\r?\n+/g, " ").trim()
        : raw.replace(/\r\n?/g, "\n").trim();
      if (!normalized || normalized === value) return;
      if (onCommit) {
        onCommit(normalized);
        return;
      }
      if (blockId) {
        onUpdateBlockSetting?.(scope, sectionId, blockId, settingKey, normalized);
      } else {
        onUpdateSectionSetting?.(scope, sectionId, settingKey, normalized);
      }
    },
    [
      singleLine,
      value,
      onCommit,
      blockId,
      onUpdateBlockSetting,
      onUpdateSectionSetting,
      scope,
      sectionId,
      settingKey,
    ],
  );

  if (!isEditMode) {
    return (
      <Tag className={className} style={style}>
        {displayText}
      </Tag>
    );
  }

  return (
    <Tag
      ref={(node: HTMLElement | null) => {
        elRef.current = node;
      }}
      data-os2-inline-edit="true"
      data-os2-inline-editing={activeEditing ? "true" : undefined}
      draggable={false}
      contentEditable={activeEditing}
      suppressContentEditableWarning={true}
      title={label ? `Double-click to edit ${label}` : "Double-click to edit"}
      onDragStart={(e: React.DragEvent<HTMLElement>) => {
        e.preventDefault();
      }}
      onMouseDown={(e: React.MouseEvent<HTMLElement>) => {
        if (activeEditing) {
          e.stopPropagation();
        }
      }}
      onClick={(e: React.MouseEvent<HTMLElement>) => {
        e.preventDefault();
        e.stopPropagation();
        if (activeEditing) return;
        if (isTargetSelected) {
          beginEdit();
          return;
        }
        onSelectTarget?.(
          blockId ? { scope, sectionId, blockId } : { scope, sectionId },
        );
      }}
      onDoubleClick={(e: React.MouseEvent<HTMLElement>) => {
        e.preventDefault();
        e.stopPropagation();
        onSelectTarget?.(
          blockId ? { scope, sectionId, blockId } : { scope, sectionId },
        );
        beginEdit();
      }}
      onBlur={(e: React.FocusEvent<HTMLElement>) => {
        if (!activeEditing) return;
        if (cancelledRef.current) {
          cancelledRef.current = false;
          setEditState((prev) =>
            prev.active ? { ...prev, active: false } : prev,
          );
          return;
        }
        commit(e.currentTarget.innerText ?? "");
      }}
      onPaste={(e: React.ClipboardEvent<HTMLElement>) => {
        if (!activeEditing) return;
        e.preventDefault();
        const plain = e.clipboardData.getData("text/plain");
        if (!plain) return;
        const clean = singleLine ? plain.replace(/\r?\n+/g, " ") : plain;
        if (typeof document.execCommand === "function") {
          const inserted = document.execCommand("insertText", false, clean);
          if (inserted) return;
        }
        const selection = window.getSelection();
        if (!selection || selection.rangeCount === 0) return;
        const range = selection.getRangeAt(0);
        range.deleteContents();
        const textNode = document.createTextNode(clean);
        range.insertNode(textNode);
        range.setStartAfter(textNode);
        range.collapse(true);
        selection.removeAllRanges();
        selection.addRange(range);
      }}
      onKeyDown={(e: React.KeyboardEvent<HTMLElement>) => {
        if (!activeEditing) return;
        if (e.key === " ") {
          e.stopPropagation();
          return;
        }
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          cancelledRef.current = true;
          if (elRef.current) elRef.current.textContent = displayText;
          setEditState({ active: false, seed: displayText });
          e.currentTarget.blur();
          return;
        }
        if (
          (singleLine && e.key === "Enter") ||
          ((e.metaKey || e.ctrlKey) && e.key === "Enter")
        ) {
          e.preventDefault();
          e.stopPropagation();
          e.currentTarget.blur();
        }
      }}
      onKeyUp={(e: React.KeyboardEvent<HTMLElement>) => {
        if (activeEditing && e.key === " ") {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      className={`${className} rounded-[3px] ${
        activeEditing
          ? "cursor-text select-text outline outline-2 outline-[#BC5633] min-w-[2ch]"
          : "cursor-text hover:outline hover:outline-1 hover:outline-dashed hover:outline-[#BC5633]"
      }`.trim()}
      style={style}
    >
      {activeEditing ? editState.seed : displayText}
    </Tag>
  );
}
