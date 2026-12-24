"use client";

import React, { createContext, useContext } from "react";
import type { OS2BlockStyle, OS2Scope } from "@/src/templates/os2.types";

const UNSAFE_URL_PROTOCOL_RE = /^(?:javascript|vbscript|data):/i;

/** Rejects dangerous URL protocols (javascript:, vbscript:, data:) while preserving relative paths, hashes, and safe http(s)/mailto/tel links. */
export function sanitizeBuilderUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const normalized = trimmed.replace(/[\u0000-\u001F\u007F\s]+/g, "");
  if (UNSAFE_URL_PROTOCOL_RE.test(normalized)) {
    return "";
  }
  return trimmed;
}

export function isLinkSettingKey(key: string): boolean {
  return (
    /(?:href|url|link)$/i.test(key) &&
    !/image|logo|avatar|icon|video/i.test(key)
  );
}

export interface OS2SelectionTarget {
  scope: OS2Scope;
  sectionId: string;
  blockId?: string;
}

export interface OS2EditableImageTarget {
  scope: OS2Scope;
  sectionId: string;
  subSectionId?: string;
  blockId?: string;
  settingKey: string;
  label: string;
  mode: "single" | "multi";
  maxImages?: number;
  allowAnimation?: boolean;
  fallbackUrl?: string;
  defaultUrl?: string;
  hint?: string;
  anchorRect?: { top: number; left: number; width: number; height: number };
}

export interface OS2CanvasTextDesignProps {
  id: string;
  as?: React.ElementType;
  defaultText: string;
  readOnly?: boolean;
  singleLine?: boolean;
  label?: string;
  ariaLabel?: string;
  resizable?: boolean;
  movable?: boolean;
  minWidth?: number;
  maxWidth?: number;
  selectionPaddingX?: number;
  selectionPaddingY?: number;
  preserveInlineOnMobile?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

export interface OS2CanvasButtonDesignProps {
  id: string;
  defaultText: string;
  supportsLink?: boolean;
  defaultIconName?: string;
  defaultIconSize?: number;
  icon?: React.ReactNode;
  iconPosition?: "left" | "right";
  label?: string;
  resizable?: boolean;
  movable?: boolean;
  minWidth?: number;
  maxWidth?: number;
  selectionPaddingX?: number;
  selectionPaddingY?: number;
  className?: string;
  style?: React.CSSProperties;
}

export interface OS2CanvasIconDesignProps {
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
  resizable?: boolean;
  movable?: boolean;
  minWidth?: number;
  maxWidth?: number;
  className?: string;
  style?: React.CSSProperties;
}

export interface OS2EditorContextValue {
  isDesignMode: boolean;
  /** When true (Edit Mode, default in builder), storefront links/buttons are locked for editing. When false (Interactive Mode), links navigate inside the builder and controls respond live. */
  linksDisabled?: boolean;
  /** Active page key inside the builder (e.g. "home", "about", "categories-index"). Undefined on live/preview storefront. */
  activePageKey?: string;
  /** Active preview breakpoint inside the builder canvas ("desktop" | "mobile"). Undefined on live/preview storefront so viewport media queries apply. */
  activeBreakpoint?: "desktop" | "mobile";
  elementSelectorMode?: boolean;
  previewDataMode?: "live" | "sample";
  activeSectionProps?: Record<string, Record<string, unknown>>;
  selectedSubSectionId?: string | null;
  onSelectSubSection?: (subSectionId: string) => void;
  canvasVisualScale?: number;
  renderCanvasText?: React.ComponentType<OS2CanvasTextDesignProps>;
  renderCanvasButton?: React.ComponentType<OS2CanvasButtonDesignProps>;
  renderCanvasIcon?: React.ComponentType<OS2CanvasIconDesignProps>;
  selectedTarget: OS2SelectionTarget | null;
  hoveredTarget: OS2SelectionTarget | null;
  onSelectTarget?: (target: OS2SelectionTarget | null) => void;
  onHoverTarget?: (target: OS2SelectionTarget | null) => void;
  onMoveSection?: (scope: OS2Scope, sectionId: string, direction: -1 | 1) => void;
  onReorderSection?: (scope: OS2Scope, fromIndex: number, toIndex: number) => void;
  onDuplicateSection?: (scope: OS2Scope, sectionId: string) => void;
  onToggleSectionDisabled?: (scope: OS2Scope, sectionId: string) => void;
  onDeleteSection?: (scope: OS2Scope, sectionId: string) => void;
  onOpenInsertModal?: (scope: OS2Scope, insertAfterIndex: number) => void;
  onDropNewSection?: (
    scope: OS2Scope,
    sectionType: string,
    insertAfterIndex?: number,
  ) => void;
  onUpdateSectionSetting?: (
    scope: OS2Scope,
    sectionId: string,
    key: string,
    value: unknown,
  ) => void;
  onReorderBlock?: (
    scope: OS2Scope,
    sectionId: string,
    fromIndex: number,
    toIndex: number,
  ) => void;
  onDuplicateBlock?: (scope: OS2Scope, sectionId: string, blockId: string) => void;
  onDeleteBlock?: (scope: OS2Scope, sectionId: string, blockId: string) => void;
  onToggleBlockDisabled?: (
    scope: OS2Scope,
    sectionId: string,
    blockId: string,
  ) => void;
  onUpdateBlockSetting?: (
    scope: OS2Scope,
    sectionId: string,
    blockId: string,
    key: string,
    value: unknown,
  ) => void;
  onUpdateBlockStyle?: (
    scope: OS2Scope,
    sectionId: string,
    blockId: string,
    patch: Partial<OS2BlockStyle>,
  ) => void;
  onDropMediaOnSection?: (
    scope: OS2Scope,
    sectionId: string,
    imageUrl: string,
    blockId?: string,
  ) => void;
  onNavigateInEditor?: (href: string) => void;
  onUpdateNavItem?: (
    index: number,
    patch: { label?: string; href?: string },
  ) => void;
  onRequestOpenIconPicker?: (targetKey: string) => void;
  activeImageTarget?: OS2EditableImageTarget | null;
  onOpenImageEditor?: (target: OS2EditableImageTarget | null) => void;
}

const DEFAULT_CONTEXT: OS2EditorContextValue = {
  isDesignMode: false,
  linksDisabled: false,
  selectedTarget: null,
  hoveredTarget: null,
};

const OS2EditorContext = createContext<OS2EditorContextValue>(DEFAULT_CONTEXT);

export function OS2EditorProvider({
  value,
  children,
}: {
  value: OS2EditorContextValue;
  children: React.ReactNode;
}) {
  return (
    <OS2EditorContext.Provider value={value}>
      {children}
    </OS2EditorContext.Provider>
  );
}

export function useOS2Editor(): OS2EditorContextValue {
  return useContext(OS2EditorContext);
}
