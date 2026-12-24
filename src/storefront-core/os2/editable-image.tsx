"use client";

import React from "react";
import { CameraIcon, ImageIcon } from "@/src/components/icons";
import type { OS2Scope } from "@/src/templates/os2.types";
import {
  useOS2Editor,
  type OS2EditableImageTarget,
} from "./editor-context";

export interface OS2ImageEditConfig {
  scope: OS2Scope;
  sectionId: string;
  subSectionId?: string;
  blockId?: string;
  settingKey: string;
  label: string;
  mode?: "single" | "multi";
  maxImages?: number;
  allowAnimation?: boolean;
  fallbackUrl?: string;
  defaultUrl?: string;
  hint?: string;
}

export function useOS2ImageEditTrigger(config: OS2ImageEditConfig) {
  const {
    isDesignMode,
    linksDisabled = true,
    canvasVisualScale = 1,
    activeImageTarget,
    onOpenImageEditor,
  } = useOS2Editor();

  const canEditImage = isDesignMode && linksDisabled;
  const invScale = 1 / Math.max(0.3, Math.min(2, canvasVisualScale || 1));

  const isActiveImageTarget = Boolean(
    canEditImage &&
      activeImageTarget &&
      activeImageTarget.scope === config.scope &&
      activeImageTarget.sectionId === config.sectionId &&
      (activeImageTarget.subSectionId ?? undefined) ===
        (config.subSectionId ?? undefined) &&
      (activeImageTarget.blockId ?? undefined) ===
        (config.blockId ?? undefined) &&
      activeImageTarget.settingKey === config.settingKey,
  );

  const openImageEditor = (
    e: React.MouseEvent<HTMLElement> | React.KeyboardEvent<HTMLElement>,
    preferPointerAnchor = false,
  ) => {
    if (!canEditImage) return;
    e.preventDefault();
    e.stopPropagation();

    let anchorRect: OS2EditableImageTarget["anchorRect"];
    if (preferPointerAnchor && "clientX" in e) {
      anchorRect = {
        top: e.clientY - 12,
        left: e.clientX - 12,
        width: 24,
        height: 24,
      };
    } else {
      const r = e.currentTarget.getBoundingClientRect();
      anchorRect = {
        top: r.top,
        left: r.left,
        width: r.width,
        height: r.height,
      };
    }

    onOpenImageEditor?.({
      ...config,
      mode: config.mode ?? "single",
      anchorRect,
    });
  };

  return {
    isDesignMode: canEditImage,
    invScale,
    isActiveImageTarget,
    openImageEditor,
  };
}

export interface OS2ImageEditBadgeProps {
  label?: string;
  hasImage?: boolean;
  isActive?: boolean;
  invScale: number;
  position?: "top-right" | "top-left" | "bottom-right";
  visible?: boolean;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
}

export function OS2ImageEditBadge({
  label,
  hasImage = true,
  isActive = false,
  invScale,
  position = "top-right",
  visible = false,
  onClick,
}: OS2ImageEditBadgeProps) {
  const positionClass =
    position === "top-left"
      ? "top-2.5 left-2.5 origin-top-left"
      : position === "bottom-right"
        ? "bottom-2.5 right-2.5 origin-bottom-right"
        : "top-2.5 right-2.5 origin-top-right";

  const displayLabel = label ?? (hasImage ? "Edit image" : "Add image");

  return (
    <button
      type="button"
      data-os2-image-trigger="true"
      aria-label={displayLabel}
      onClick={onClick}
      style={{ transform: `scale(${invScale})` }}
      className={`absolute ${positionClass} z-40 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-semibold text-white shadow-sm cursor-pointer whitespace-nowrap active:scale-[0.96] transition-[opacity,background-color,transform] duration-150 ${
        isActive
          ? "bg-[#BC5633] border-[#A34828] opacity-100"
          : "bg-[#0F0E0D] border-[#332F2D] hover:bg-[#BC5633] hover:border-[#A34828]"
      } ${
        isActive || !hasImage || visible
          ? "opacity-100"
          : "opacity-90 @md:opacity-0 @md:group-hover/os2img:opacity-100 @md:group-hover/os2sec:opacity-100 focus-visible:opacity-100"
      }`}
    >
      <CameraIcon className="w-3 h-3 shrink-0" strokeWidth={1.8} />
      <span>{displayLabel}</span>
    </button>
  );
}

export interface OS2EditableImageProps extends OS2ImageEditConfig {
  src?: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  style?: React.CSSProperties;
  imgStyle?: React.CSSProperties;
  loading?: "lazy" | "eager";
  decoding?: "async" | "sync" | "auto";
  onError?: React.ReactEventHandler<HTMLImageElement>;
  variant?: "frame" | "logo";
  badgePosition?: "top-right" | "top-left" | "bottom-right";
  emptyLabel?: string;
  hideWhenEmptyLive?: boolean;
  children?: React.ReactNode;
}

export function OS2EditableImage({
  scope,
  sectionId,
  subSectionId,
  blockId,
  settingKey,
  label,
  mode = "single",
  maxImages,
  allowAnimation,
  fallbackUrl,
  defaultUrl,
  hint,
  src,
  alt,
  className = "",
  imgClassName = "",
  style,
  imgStyle,
  loading,
  decoding,
  onError,
  variant = "frame",
  badgePosition = "top-right",
  emptyLabel,
  hideWhenEmptyLive = false,
  children,
}: OS2EditableImageProps) {
  const { isDesignMode, invScale, isActiveImageTarget, openImageEditor } =
    useOS2ImageEditTrigger({
      scope,
      sectionId,
      subSectionId,
      blockId,
      settingKey,
      label,
      mode,
      maxImages,
      allowAnimation,
      fallbackUrl,
      defaultUrl,
      hint,
    });

  const hasImage = Boolean(src && src.trim().length > 0);

  if (!isDesignMode) {
    if (!hasImage && hideWhenEmptyLive) return null;
    if (variant === "logo") {
      return hasImage ? (
        <img
          src={src}
          alt={alt}
          loading={loading}
          decoding={decoding}
          onError={onError}
          className={imgClassName}
          style={imgStyle}
        />
      ) : null;
    }
    return (
      <div className={className} style={style}>
        {hasImage ? (
          <img
            src={src}
            alt={alt}
            loading={loading}
            decoding={decoding}
            onError={onError}
            className={imgClassName}
            style={imgStyle}
          />
        ) : null}
        {children}
      </div>
    );
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      openImageEditor(e, false);
    }
  };

  if (variant === "logo") {
    return (
      <span
        role="button"
        tabIndex={0}
        data-os2-image-trigger="true"
        aria-label={`Edit ${label}`}
        title={`Click to change ${label}`}
        onClick={(e) => openImageEditor(e, false)}
        onKeyDown={handleKeyDown}
        className={`group/os2img relative inline-flex items-center rounded-[8px] cursor-pointer shrink-0 transition-[box-shadow] duration-150 ${
          isActiveImageTarget
            ? "ring-2 ring-[#BC5633] ring-offset-2"
            : "hover:ring-2 hover:ring-[#BC5633] hover:ring-offset-2 focus-visible:ring-2 focus-visible:ring-[#BC5633] focus-visible:ring-offset-2"
        } ${className}`}
        style={style}
      >
        {hasImage ? (
          <img
            src={src}
            alt={alt}
            loading={loading}
            decoding={decoding}
            onError={onError}
            className={imgClassName}
            style={imgStyle}
          />
        ) : (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] border border-dashed border-black/25 bg-black/[0.04] text-[10.5px] font-medium">
            <ImageIcon className="w-3.5 h-3.5 shrink-0" />
            <span>Logo</span>
          </span>
        )}
        <span
          aria-hidden="true"
          style={{ transform: `scale(${invScale})` }}
          className={`pointer-events-none absolute -top-1.5 -right-1.5 w-[18px] h-[18px] rounded-full bg-[#BC5633] border border-white text-white inline-flex items-center justify-center shadow-sm origin-center transition-opacity duration-150 ${
            isActiveImageTarget || !hasImage
              ? "opacity-100"
              : "opacity-0 group-hover/os2img:opacity-100"
          }`}
        >
          <CameraIcon className="w-2.5 h-2.5" strokeWidth={2} />
        </span>
      </span>
    );
  }

  return (
    <div
      role="button"
      tabIndex={0}
      data-os2-image-trigger="true"
      aria-label={`Edit ${label}`}
      onClick={(e) => openImageEditor(e, false)}
      onKeyDown={handleKeyDown}
      className={`group/os2img relative cursor-pointer transition-[box-shadow] duration-150 ${className} ${
        isActiveImageTarget
          ? "ring-2 ring-[#BC5633] ring-inset"
          : "hover:ring-2 hover:ring-[#BC5633] hover:ring-inset focus-visible:ring-2 focus-visible:ring-[#BC5633] focus-visible:ring-inset"
      }`}
      style={style}
    >
      {hasImage ? (
        <img
          src={src}
          alt={alt}
          loading={loading}
          decoding={decoding}
          onError={onError}
          className={imgClassName}
          style={imgStyle}
        />
      ) : (
        <div className="w-full h-full min-h-[140px] flex flex-col items-center justify-center gap-2 p-4 text-center border border-dashed border-black/20 bg-black/[0.03] text-current/70">
          <ImageIcon className="w-6 h-6 shrink-0 opacity-70" />
          <span className="text-[12px] font-medium">
            {emptyLabel || "Click to add image"}
          </span>
        </div>
      )}
      {children}
      <OS2ImageEditBadge
        hasImage={hasImage}
        isActive={isActiveImageTarget}
        invScale={invScale}
        position={badgePosition}
        onClick={(e) => openImageEditor(e, false)}
      />
    </div>
  );
}
