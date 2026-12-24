"use client";

import React, { useState } from "react";
import {
  EyeIcon,
  EyeOffIcon,
  MoveIcon,
  PlusIcon,
  Trash2Icon,
} from "@/src/components/icons";
import type { OS2Scope } from "@/src/templates/os2.types";
import { useOS2Editor } from "./editor-context";

const MIME_SECTION = "application/x-riffcommerce-section";
const MIME_BLOCK = "application/x-riffcommerce-block";
const MIME_NEW_SECTION = "application/x-riffcommerce-new-section";
const MIME_MEDIA = "application/x-riffcommerce-media";

interface SectionFrameProps {
  sectionId: string;
  sectionType: string;
  label: string;
  scope: OS2Scope;
  index: number;
  totalCount: number;
  disabled?: boolean;
  removable?: boolean;
  duplicatable?: boolean;
  reorderable?: boolean;
  floatingOverlay?: boolean;
  children: React.ReactNode;
}

export function SectionFrame({
  sectionId,
  sectionType,
  label,
  scope,
  index,
  totalCount,
  disabled = false,
  removable = true,
  reorderable = true,
  floatingOverlay = false,
  children,
}: SectionFrameProps) {
  const {
    isDesignMode,
    linksDisabled = true,
    elementSelectorMode,
    canvasVisualScale = 1,
    selectedTarget,
    hoveredTarget,
    onSelectTarget,
    onHoverTarget,
    onReorderSection,
    onToggleSectionDisabled,
    onDeleteSection,
    onOpenInsertModal,
    onDropNewSection,
    onDropMediaOnSection,
  } = useOS2Editor();

  const invScale = 1 / Math.max(0.3, Math.min(2, canvasVisualScale || 1));

  const [dropEdge, setDropEdge] = useState<"top" | "bottom" | "media" | null>(
    null,
  );

  const isEditChromeActive = isDesignMode && linksDisabled;

  if (!isEditChromeActive || (floatingOverlay && !disabled)) {
    if (disabled && isDesignMode && !linksDisabled) {
      return null;
    }
    if (floatingOverlay && isEditChromeActive) {
      return <>{children}</>;
    }
    return (
      <div
        data-section-id={sectionId}
        data-section-type={sectionType}
        className={`${scope === "header" ? "relative z-40 " : ""}w-full @container`}
      >
        {children}
      </div>
    );
  }

  const isSelected =
    selectedTarget?.scope === scope &&
    selectedTarget?.sectionId === sectionId &&
    !selectedTarget?.blockId;
  const isChildSelected =
    selectedTarget?.scope === scope &&
    selectedTarget?.sectionId === sectionId &&
    Boolean(selectedTarget?.blockId);
  const isHovered =
    hoveredTarget?.scope === scope && hoveredTarget?.sectionId === sectionId;

  const handleSectionDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    const types = Array.from(e.dataTransfer.types);
    if (types.includes(MIME_MEDIA)) {
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
      setDropEdge("media");
      return;
    }
    if (
      types.includes(MIME_SECTION) ||
      (scope === "page" && types.includes(MIME_NEW_SECTION))
    ) {
      e.preventDefault();
      const rect = e.currentTarget.getBoundingClientRect();
      const mid = rect.top + rect.height / 2;
      setDropEdge(e.clientY < mid ? "top" : "bottom");
    }
  };

  const handleSectionDrop = (e: React.DragEvent<HTMLDivElement>) => {
    const edge = dropEdge;
    setDropEdge(null);

    const mediaUrl = e.dataTransfer.getData(MIME_MEDIA);
    if (mediaUrl) {
      e.preventDefault();
      e.stopPropagation();
      onDropMediaOnSection?.(scope, sectionId, mediaUrl);
      return;
    }

    const newSectionRaw = e.dataTransfer.getData(MIME_NEW_SECTION);
    if (newSectionRaw && scope === "page") {
      try {
        const parsed = JSON.parse(newSectionRaw) as { sectionType?: string };
        if (parsed.sectionType) {
          e.preventDefault();
          e.stopPropagation();
          const insertAfter = edge === "top" ? index - 1 : index;
          onDropNewSection?.(scope, parsed.sectionType, insertAfter);
          return;
        }
      } catch {
        // Ignore malformed payload
      }
    }

    const sectionRaw = e.dataTransfer.getData(MIME_SECTION);
    if (sectionRaw) {
      try {
        const parsed = JSON.parse(sectionRaw) as {
          scope?: OS2Scope;
          index?: number;
        };
        if (parsed.scope === scope && typeof parsed.index === "number") {
          e.preventDefault();
          e.stopPropagation();
          const targetIdx =
            edge === "top"
              ? parsed.index < index
                ? index - 1
                : index
              : parsed.index < index
                ? index
                : index + 1;
          const clamped = Math.max(0, Math.min(totalCount - 1, targetIdx));
          if (clamped !== parsed.index) {
            onReorderSection?.(scope, parsed.index, clamped);
          }
        }
      } catch {
        // Ignore malformed payload
      }
    }
  };

  if (disabled) {
    return (
      <div
        data-os2-section={`${scope}:${sectionId}`}
        data-section-id={sectionId}
        data-section-type={sectionType}
        onClick={(e) => {
          e.stopPropagation();
          onSelectTarget?.({ scope, sectionId });
        }}
        className={`relative w-full py-2.5 px-3 border-y border-dashed flex items-center justify-between gap-2 cursor-pointer transition-colors ${
          isSelected
            ? "border-[#BC5633] bg-[#ECEFF1]"
            : "border-[#DDDDDD] bg-[#F8F9FA]"
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 text-[12px] font-medium text-[#6E6A68]">
          <EyeOffIcon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
          <span className="truncate">{label} (hidden)</span>
        </div>
        <div data-builder-ui="true" className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleSectionDisabled?.(scope, sectionId);
            }}
            className="h-7 px-2.5 rounded-full bg-white border border-[#DDDDDD] text-[11px] font-medium text-[#0F0E0D] hover:border-[#BC5633] hover:text-[#BC5633] inline-flex items-center gap-1 transition-colors cursor-pointer"
          >
            <EyeIcon className="w-3 h-3" strokeWidth={1.6} />
            <span>Show</span>
          </button>
          {removable && totalCount > 1 && onDeleteSection && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDeleteSection(scope, sectionId);
              }}
              title={`Delete ${label}`}
              aria-label={`Delete ${label}`}
              className="w-7 h-7 rounded-full bg-white border border-[#DDDDDD] text-[#6E6A68] hover:bg-[#C83232] hover:border-[#C83232] hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <Trash2Icon className="w-3 h-3" strokeWidth={1.6} />
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      data-os2-section={`${scope}:${sectionId}`}
      data-section-id={sectionId}
      data-section-type={sectionType}
      onMouseEnter={() => onHoverTarget?.({ scope, sectionId })}
      onMouseLeave={() => onHoverTarget?.(null)}
      onDragOver={handleSectionDragOver}
      onDragLeave={() => setDropEdge(null)}
      onDrop={handleSectionDrop}
      onClick={(e) => {
        e.stopPropagation();
        onSelectTarget?.({ scope, sectionId });
      }}
      className="group/os2sec group/section relative w-full @container"
    >
      {/* Drag-and-drop insertion indicators */}
      {dropEdge === "top" ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 right-0 h-[3px] bg-[var(--dash-brand,#BC5633)] z-40"
        />
      ) : null}
      {dropEdge === "bottom" ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-0 right-0 h-[3px] bg-[var(--dash-brand,#BC5633)] z-40"
        />
      ) : null}
      {dropEdge === "media" ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-30 ring-2 ring-inset ring-[#BC5633]"
        />
      ) : null}

      {/* Zoom-invariant solid selection & hover outline */}
      {(isSelected || isHovered || isChildSelected || elementSelectorMode) && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-30 transition-[box-shadow] duration-150"
          style={{
            boxShadow: isSelected
              ? `inset 0 0 0 ${Math.max(1.5, 2 * invScale)}px #BC5633`
              : isChildSelected
                ? `inset 0 0 0 ${Math.max(1, 1.5 * invScale)}px #0F0E0D`
                : isHovered
                  ? `inset 0 0 0 ${Math.max(1, 1.5 * invScale)}px #332F2D`
                  : `inset 0 0 0 ${Math.max(1, invScale)}px #6E6A68`,
          }}
        />
      )}

      {/* Compact Solid Section Pill (top-left, zoom-invariant; structural actions live in FloatingQuickBar) */}
      {(isSelected || isHovered || elementSelectorMode) && (
        <div
          data-builder-ui="true"
          onClick={(e) => e.stopPropagation()}
          style={{ transform: `scale(${invScale})` }}
          className={`absolute top-2 left-2 max-w-[calc(100%-16px)] z-40 origin-top-left inline-flex items-center gap-1 rounded-full text-white px-2 py-0.5 shadow-sm border ${
            isSelected
              ? "bg-[#BC5633] border-[#A34828]"
              : "bg-[#0F0E0D] border-[#332F2D]"
          }`}
        >
          <span
            draggable={reorderable}
            onDragStart={(e) => {
              const activeEl = document.activeElement as HTMLElement | null;
              if (
                activeEl?.isContentEditable ||
                (e.target as HTMLElement | null)?.closest(
                  "[data-os2-inline-editing='true']",
                )
              ) {
                e.preventDefault();
                return;
              }
              e.stopPropagation();
              e.dataTransfer.effectAllowed = "move";
              e.dataTransfer.setData(
                MIME_SECTION,
                JSON.stringify({ scope, sectionId, index }),
              );
            }}
            className={`inline-flex items-center gap-1 min-w-0 text-[10.5px] font-semibold tracking-[-0.01em] whitespace-nowrap ${
              reorderable ? "cursor-grab active:cursor-grabbing" : ""
            }`}
            title={reorderable ? "Drag to reorder section" : label}
          >
            {reorderable ? (
              <MoveIcon className="w-3 h-3 shrink-0" />
            ) : null}
            <span className="truncate">{label}</span>
          </span>
        </div>
      )}

      {children}

      {isSelected && scope === "page" && onOpenInsertModal && (
        <div
          data-builder-ui="true"
          className="absolute -bottom-3 left-1/2 -translate-x-1/2 z-40 origin-center"
          style={{ transform: `translateX(-50%) scale(${invScale})` }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => onOpenInsertModal(scope, index)}
            className="h-6 px-2.5 rounded-full bg-[#BC5633] hover:bg-[#A34828] border border-[#A34828] text-white text-[10.5px] font-semibold inline-flex items-center gap-1 shadow-sm active:scale-[0.96] transition-[background-color,transform] duration-150 cursor-pointer"
          >
            <PlusIcon className="w-3 h-3" />
            <span>Add section</span>
          </button>
        </div>
      )}
    </div>
  );
}

interface BlockFrameProps {
  scope: OS2Scope;
  sectionId: string;
  blockId: string;
  blockType?: string;
  label?: string;
  index?: number;
  totalCount?: number;
  draggableBlock?: boolean;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}

export function BlockFrame({
  scope,
  sectionId,
  blockId,
  label,
  index,
  draggableBlock = true,
  className = "",
  style,
  children,
}: BlockFrameProps) {
  const {
    isDesignMode,
    linksDisabled = true,
    elementSelectorMode,
    selectedTarget,
    onSelectTarget,
    onReorderBlock,
    onDropMediaOnSection,
  } = useOS2Editor();

  const [dragHighlight, setDragHighlight] = useState(false);

  if (!isDesignMode || !linksDisabled) {
    return (
      <div className={className} style={style}>
        {children}
      </div>
    );
  }

  const isSelected =
    selectedTarget?.scope === scope &&
    selectedTarget?.sectionId === sectionId &&
    selectedTarget?.blockId === blockId;

  const canDrag = Boolean(draggableBlock && typeof index === "number" && onReorderBlock);

  return (
    <div
      data-os2-target={`${scope}:${sectionId}:${blockId}`}
      data-block-id={blockId}
      title={label}
      draggable={canDrag}
      onDragStart={(e) => {
        if (!canDrag || typeof index !== "number") return;
        const activeEl = document.activeElement as HTMLElement | null;
        if (
          activeEl?.isContentEditable ||
          (e.target as HTMLElement | null)?.closest(
            "[data-os2-inline-editing='true']",
          )
        ) {
          e.preventDefault();
          return;
        }
        e.stopPropagation();
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData(
          MIME_BLOCK,
          JSON.stringify({ scope, sectionId, blockId, index }),
        );
      }}
      onDragOver={(e) => {
        const types = Array.from(e.dataTransfer.types);
        if (types.includes(MIME_MEDIA)) {
          e.preventDefault();
          e.stopPropagation();
          e.dataTransfer.dropEffect = "copy";
          setDragHighlight(true);
          return;
        }
        if (canDrag && types.includes(MIME_BLOCK)) {
          e.preventDefault();
          e.stopPropagation();
          setDragHighlight(true);
        }
      }}
      onDragLeave={() => setDragHighlight(false)}
      onDrop={(e) => {
        setDragHighlight(false);
        const mediaUrl = e.dataTransfer.getData(MIME_MEDIA);
        if (mediaUrl) {
          e.preventDefault();
          e.stopPropagation();
          onDropMediaOnSection?.(scope, sectionId, mediaUrl, blockId);
          return;
        }
        if (!canDrag || typeof index !== "number") return;
        const raw = e.dataTransfer.getData(MIME_BLOCK);
        if (!raw) return;
        try {
          const parsed = JSON.parse(raw) as {
            scope?: OS2Scope;
            sectionId?: string;
            index?: number;
          };
          if (
            parsed.scope === scope &&
            parsed.sectionId === sectionId &&
            typeof parsed.index === "number" &&
            parsed.index !== index
          ) {
            e.preventDefault();
            e.stopPropagation();
            onReorderBlock?.(scope, sectionId, parsed.index, index);
          }
        } catch {
          // Ignore malformed payload
        }
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelectTarget?.({ scope, sectionId, blockId });
      }}
      style={style}
      className={`group/os2blk relative rounded-lg transition-[box-shadow,outline-color] duration-150 ${
        canDrag ? "cursor-pointer" : "cursor-pointer"
      } ${
        dragHighlight
          ? "ring-2 ring-[#BC5633]"
          : isSelected
            ? "ring-2 ring-[#BC5633] ring-offset-2"
            : elementSelectorMode
              ? "outline outline-1 outline-dashed outline-[#6E6A68] hover:ring-1 hover:ring-[#0F0E0D]"
              : "hover:ring-1 hover:ring-[#0F0E0D]"
      } ${className}`}
    >
      {elementSelectorMode && label && !isSelected ? (
        <span className="pointer-events-none opacity-0 group-hover/os2blk:opacity-100 transition-opacity absolute -top-2.5 left-1.5 z-30 px-1.5 py-0.5 rounded bg-[#0F0E0D] text-white text-[9.5px] font-medium whitespace-nowrap shadow-xs">
          {label}
        </span>
      ) : null}
      {children}
    </div>
  );
}
