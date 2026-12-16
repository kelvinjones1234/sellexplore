"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { RegistryIcon } from "@/src/builder/registry-icon";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import type { OS2BlockStyle, OS2Scope } from "@/src/templates/os2.types";
import { useOS2Editor } from "./editor-context";

/**
 * Converts optional `OS2BlockStyle` metadata into inline CSS properties
 * safely applied on both live storefronts and the OS 2.0 studio canvas.
 */
export function resolveBlockStyleCss(
  blockStyle?: OS2BlockStyle,
): React.CSSProperties {
  if (!blockStyle) return {};
  const css: React.CSSProperties = {};
  if (blockStyle.color) css.color = blockStyle.color;
  if (blockStyle.backgroundColor) {
    css.backgroundColor = blockStyle.backgroundColor;
  }
  if (blockStyle.borderColor) css.borderColor = blockStyle.borderColor;
  if (blockStyle.borderWidth) {
    css.borderWidth = blockStyle.borderWidth;
    css.borderStyle = blockStyle.borderWidth !== "0px" ? "solid" : "none";
  } else if (blockStyle.borderColor) {
    css.borderWidth = "1px";
    css.borderStyle = "solid";
  }
  if (blockStyle.fontFamily) css.fontFamily = blockStyle.fontFamily;
  if (typeof blockStyle.fontSize === "number" && blockStyle.fontSize > 0) {
    css.fontSize = `${blockStyle.fontSize}px`;
  }
  if (
    typeof blockStyle.lineHeight === "number" &&
    Number.isFinite(blockStyle.lineHeight) &&
    blockStyle.lineHeight > 0
  ) {
    css.lineHeight = blockStyle.lineHeight;
  }
  if (
    typeof blockStyle.letterSpacing === "number" &&
    Number.isFinite(blockStyle.letterSpacing)
  ) {
    css.letterSpacing = `${blockStyle.letterSpacing}px`;
  }
  if (blockStyle.fontWeight) css.fontWeight = blockStyle.fontWeight;
  if (blockStyle.fontStyle) css.fontStyle = blockStyle.fontStyle;
  if (blockStyle.textDecoration) css.textDecoration = blockStyle.textDecoration;
  if (blockStyle.textTransform) css.textTransform = blockStyle.textTransform;
  if (blockStyle.textAlign) css.textAlign = blockStyle.textAlign;
  if (blockStyle.borderRadius) css.borderRadius = blockStyle.borderRadius;
  return css;
}

function normalizeInlineText(el: HTMLElement, multiline: boolean): string {
  const raw = (el.innerText ?? "")
    .replace(/\u200B/g, "")
    .replace(/\r\n?/g, "\n");
  const cleaned = raw === "\n" ? "" : raw;
  return multiline ? cleaned : cleaned.replace(/\n+/g, " ");
}

function placeCaretAtEnd(el: HTMLElement): void {
  el.focus();
  const selection = window.getSelection();
  if (!selection) return;
  const range = document.createRange();
  range.selectNodeContents(el);
  range.collapse(false);
  selection.removeAllRanges();
  selection.addRange(range);
}

function insertPlainText(
  e: React.ClipboardEvent<HTMLElement>,
  multiline: boolean,
): void {
  e.preventDefault();
  const raw = e.clipboardData.getData("text/plain");
  if (!raw) return;
  const plain = multiline ? raw : raw.replace(/\r?\n+/g, " ");
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return;
  const range = selection.getRangeAt(0);
  range.deleteContents();
  const textNode = document.createTextNode(plain);
  range.insertNode(textNode);
  range.setStartAfter(textNode);
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
}

interface OS2EditableTextProps {
  value: string;
  rawValue?: string;
  as?: "h1" | "h2" | "h3" | "h4" | "p" | "span" | "div";
  scope: OS2Scope;
  sectionId: string;
  blockId?: string;
  settingKey: string;
  multiline?: boolean;
  blockStyle?: OS2BlockStyle;
  className?: string;
  style?: React.CSSProperties;
}

export function OS2EditableText({
  value,
  rawValue,
  as = "p",
  scope,
  sectionId,
  blockId,
  settingKey,
  multiline = false,
  blockStyle,
  className = "",
  style,
}: OS2EditableTextProps) {
  const {
    isDesignMode,
    onSelectTarget,
    onUpdateBlockSetting,
    onUpdateSectionSetting,
  } = useOS2Editor();
  const [isEditing, setIsEditing] = useState(false);
  const elRef = useRef<HTMLElement | null>(null);
  const editValue = rawValue ?? value;

  useEffect(() => {
    if (!isEditing || !elRef.current) return;
    elRef.current.textContent = editValue;
    placeCaretAtEnd(elRef.current);
  }, [isEditing, editValue]);

  const mergedStyle: React.CSSProperties = {
    ...style,
    ...resolveBlockStyleCss(blockStyle),
  };

  if (!isDesignMode) {
    return React.createElement(as, { className, style: mergedStyle }, value);
  }

  const commit = (nextText: string) => {
    setIsEditing(false);
    if (nextText === editValue) return;
    if (blockId) {
      onUpdateBlockSetting?.(scope, sectionId, blockId, settingKey, nextText);
    } else {
      onUpdateSectionSetting?.(scope, sectionId, settingKey, nextText);
    }
  };

  return React.createElement(
    as,
    {
      ref: (node: HTMLElement | null) => {
        elRef.current = node;
      },
      contentEditable: isEditing,
      suppressContentEditableWarning: true,
      "data-os2-inline-editing": isEditing ? "true" : undefined,
      title: isEditing ? undefined : "Double-click to edit text",
      onClick: (e: React.MouseEvent<HTMLElement>) => {
        e.stopPropagation();
        if (!isEditing) {
          onSelectTarget?.({
            scope,
            sectionId,
            ...(blockId ? { blockId } : {}),
          });
        }
      },
      onDoubleClick: (e: React.MouseEvent<HTMLElement>) => {
        e.preventDefault();
        e.stopPropagation();
        onSelectTarget?.({
          scope,
          sectionId,
          ...(blockId ? { blockId } : {}),
        });
        setIsEditing(true);
      },
      onBlur: (e: React.FocusEvent<HTMLElement>) => {
        if (!isEditing) return;
        commit(normalizeInlineText(e.currentTarget, multiline));
      },
      onPaste: (e: React.ClipboardEvent<HTMLElement>) => {
        if (isEditing) insertPlainText(e, multiline);
      },
      onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
        if (!isEditing) return;
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          if (elRef.current) elRef.current.textContent = editValue;
          setIsEditing(false);
          return;
        }
        if (e.key === "Enter" && !multiline) {
          e.preventDefault();
          e.stopPropagation();
          e.currentTarget.blur();
        }
      },
      className: `${className} ${
        isEditing
          ? "outline-2 outline-dashed outline-[var(--dash-brand,#BC5633)] outline-offset-0 cursor-text select-text"
          : "cursor-text"
      }`,
      style: mergedStyle,
    },
    isEditing ? editValue : value,
  );
}

interface OS2EditableButtonProps {
  label: string;
  href: string;
  scope: OS2Scope;
  sectionId: string;
  blockId?: string;
  labelSettingKey?: string;
  defaultIconName?: string;
  defaultIconSize?: number;
  blockStyle?: OS2BlockStyle;
  className?: string;
  style?: React.CSSProperties;
}

export function OS2EditableButton({
  label,
  href,
  scope,
  sectionId,
  blockId,
  labelSettingKey = "label",
  defaultIconName,
  defaultIconSize = 16,
  blockStyle,
  className = "",
  style,
}: OS2EditableButtonProps) {
  const resolveHref = useStorefrontHref();
  const {
    isDesignMode,
    onSelectTarget,
    onUpdateBlockSetting,
    onUpdateSectionSetting,
    onRequestOpenIconPicker,
  } = useOS2Editor();
  const [isEditing, setIsEditing] = useState(false);
  const labelRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (!isEditing || !labelRef.current) return;
    labelRef.current.textContent = label;
    placeCaretAtEnd(labelRef.current);
  }, [isEditing, label]);

  const mergedStyle: React.CSSProperties = {
    ...style,
    ...resolveBlockStyleCss(blockStyle),
  };

  const effectiveIconName = blockStyle?.iconName ?? defaultIconName;
  const iconPos = blockStyle?.iconPosition === "right" ? "right" : "left";
  const iconSize = blockStyle?.iconSize ?? defaultIconSize;
  const iconColor = blockStyle?.iconColor;
  const iconRotation = blockStyle?.iconRotation ?? 0;

  const iconGlyph =
    effectiveIconName && effectiveIconName !== "none" ? (
      <RegistryIcon
        name={effectiveIconName}
        fallback={defaultIconName || "none"}
        className="shrink-0"
        strokeWidth={1.8}
        style={{
          width: `${iconSize}px`,
          height: `${iconSize}px`,
          ...(iconColor ? { color: iconColor } : {}),
          ...(iconRotation ? { transform: `rotate(${iconRotation}deg)` } : {}),
        }}
      />
    ) : null;

  const iconNode =
    isDesignMode && iconGlyph ? (
      <span
        data-os2-button-icon="true"
        title="Click to edit button icon"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onSelectTarget?.({
            scope,
            sectionId,
            ...(blockId ? { blockId } : {}),
          });
          if (blockId) {
            onRequestOpenIconPicker?.(`${scope}:${sectionId}:${blockId}`);
          }
        }}
        className="inline-flex items-center justify-center rounded-[4px] p-0.5 -m-0.5 cursor-pointer hover:outline hover:outline-1 hover:outline-dashed hover:outline-current transition-[outline-color] duration-150"
      >
        {iconGlyph}
      </span>
    ) : (
      iconGlyph
    );

  if (!isDesignMode) {
    return (
      <Link href={resolveHref(href)} className={className} style={mergedStyle}>
        {iconPos === "left" ? iconNode : null}
        <span>{label}</span>
        {iconPos === "right" ? iconNode : null}
      </Link>
    );
  }

  const commit = (nextLabel: string) => {
    setIsEditing(false);
    const trimmed = nextLabel.trim();
    if (!trimmed || trimmed === label) return;
    if (blockId) {
      onUpdateBlockSetting?.(scope, sectionId, blockId, labelSettingKey, trimmed);
    } else {
      onUpdateSectionSetting?.(scope, sectionId, labelSettingKey, trimmed);
    }
  };

  return (
    <a
      href={resolveHref(href)}
      data-os2-inline-editing={isEditing ? "true" : undefined}
      title="Click to format · Double-click to edit text"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!isEditing) {
          onSelectTarget?.({
            scope,
            sectionId,
            ...(blockId ? { blockId } : {}),
          });
        }
      }}
      onDoubleClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onSelectTarget?.({
          scope,
          sectionId,
          ...(blockId ? { blockId } : {}),
        });
        setIsEditing(true);
      }}
      className={className}
      style={mergedStyle}
    >
      {iconPos === "left" ? iconNode : null}
      {isEditing ? (
        <span
          ref={labelRef}
          contentEditable
          suppressContentEditableWarning
          onClick={(e) => e.stopPropagation()}
          onBlur={(e) => commit(normalizeInlineText(e.currentTarget, false))}
          onPaste={(e) => insertPlainText(e, false)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              if (labelRef.current) labelRef.current.textContent = label;
              setIsEditing(false);
              return;
            }
            if (e.key === "Enter") {
              e.preventDefault();
              e.stopPropagation();
              e.currentTarget.blur();
            }
          }}
          className="outline-none cursor-text select-text min-w-[2ch]"
        >
          {label}
        </span>
      ) : (
        <span>{label}</span>
      )}
      {iconPos === "right" ? iconNode : null}
    </a>
  );
}
