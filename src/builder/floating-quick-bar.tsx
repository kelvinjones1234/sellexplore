"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import {
  BoldIcon,
  CaseSensitiveIcon,
  ChevronDownIcon,
  CopyIcon,
  EditIcon,
  EyeIcon,
  EyeOffIcon,
  ItalicIcon,
  LinkIcon,
  MinusIcon,
  PlusIcon,
  RefreshCwIcon,
  Trash2Icon,
  UnderlineIcon,
  XIcon,
} from "@/src/components/icons";
import FloatingLabelInput from "@/src/components/floating-label-input";
import {
  getOS2SectionDynamicSchema,
  resolveOS2SubSectionSchema,
} from "@/src/builder/os2/os2-store-bridge";
import { useBuilderStore } from "@/src/builder/store/use-builder-store";
import {
  cssColorToHex,
  getNodeRuntimeMetrics,
  subscribeNodeRuntime,
} from "@/src/builder/store/node-runtime-registry";
import ColorPickerPopover from "@/src/builder/utils/color-picker-popover";
import IconPickerPopover from "@/src/builder/utils/icon-picker-popover";
import { getTemplateManifest } from "@/src/templates/manifests";
import type { OS2PageTemplateJson, OS2Scope } from "@/src/templates/os2.types";
import { isOS2Manifest } from "@/src/templates/template.types";

const EMPTY_OS2_PAGE: OS2PageTemplateJson = { sections: {}, order: [] };

const QUICK_LINKS = [
  { label: "Home", href: "/" },
  { label: "Categories", href: "/categories" },
  { label: "Featured", href: "/categories/featured" },
  { label: "About", href: "/about" },
];

interface FloatingQuickBarProps {
  onOpenInspector?: () => void;
}

export default function FloatingQuickBar({
  onOpenInspector,
}: FloatingQuickBarProps) {
  const selectedBlockId = useBuilderStore((s) => s.selectedBlockId);
  const selectedSectionId = useBuilderStore((s) => s.selectedSectionId);
  const selectedOS2Block = useBuilderStore((s) => s.selectedOS2Block);
  const os2Mode = useBuilderStore((s) => s.os2Mode);
  const os2HeaderGroup = useBuilderStore((s) => s.os2HeaderGroup);
  const os2FooterGroup = useBuilderStore((s) => s.os2FooterGroup);
  const os2PagesByKey = useBuilderStore((s) => s.os2PagesByKey);
  const activePageKey = useBuilderStore((s) => s.activePageKey);
  const activeBreakpoint = useBuilderStore((s) => s.activeBreakpoint);
  const globalBrand = useBuilderStore((s) => s.globalBrand);
  const pageSections = useBuilderStore((s) => s.pageSections);
  const activeTemplateId = useBuilderStore((s) => s.activeTemplateId);

  const fontSize = useBuilderStore((s) =>
    selectedBlockId ? s.fontSize[selectedBlockId] : undefined,
  );
  const textColor = useBuilderStore((s) =>
    selectedBlockId ? s.textColor[selectedBlockId] : undefined,
  );
  const buttonLink = useBuilderStore((s) =>
    selectedBlockId ? s.buttonLinks?.[selectedBlockId] : undefined,
  );
  const iconConfig = useBuilderStore((s) =>
    selectedBlockId ? s.iconProps?.[selectedBlockId] : undefined,
  );

  const setTextFormat = useBuilderStore((s) => s.setTextFormat);
  const updateFontSize = useBuilderStore((s) => s.updateFontSize);
  const updateTextColor = useBuilderStore((s) => s.updateTextColor);
  const updateButtonLink = useBuilderStore((s) => s.updateButtonLink);
  const updateIconProp = useBuilderStore((s) => s.updateIconProp);
  const updateIconSize = useBuilderStore((s) => s.updateIconSize);
  const resetElementGeometry = useBuilderStore((s) => s.resetElementGeometry);
  const deleteElement = useBuilderStore((s) => s.deleteElement);
  const setSelectedBlockId = useBuilderStore((s) => s.setSelectedBlockId);
  const setSelectedSectionId = useBuilderStore((s) => s.setSelectedSectionId);
  const setSelectedOS2Block = useBuilderStore((s) => s.setSelectedOS2Block);
  const setIsEditingText = useBuilderStore((s) => s.setIsEditingText);
  const moveSection = useBuilderStore((s) => s.moveSection);
  const toggleSectionHidden = useBuilderStore((s) => s.toggleSectionHidden);
  const moveOS2Section = useBuilderStore((s) => s.moveOS2Section);
  const duplicateOS2Section = useBuilderStore((s) => s.duplicateOS2Section);
  const toggleOS2SectionDisabled = useBuilderStore(
    (s) => s.toggleOS2SectionDisabled,
  );
  const removeOS2Section = useBuilderStore((s) => s.removeOS2Section);
  const moveOS2Block = useBuilderStore((s) => s.moveOS2Block);
  const duplicateOS2Block = useBuilderStore((s) => s.duplicateOS2Block);
  const toggleOS2BlockDisabled = useBuilderStore(
    (s) => s.toggleOS2BlockDisabled,
  );
  const removeOS2Block = useBuilderStore((s) => s.removeOS2Block);
  const updateOS2BlockStyle = useBuilderStore((s) => s.updateOS2BlockStyle);
  const updateOS2BlockSetting = useBuilderStore((s) => s.updateOS2BlockSetting);

  const [linkPopoverOpen, setLinkPopoverOpen] = useState(false);
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [os2IconPickerKey, setOs2IconPickerKey] = useState<string | null>(null);
  const [popoverCoords, setPopoverCoords] = useState<{
    top: number;
    left: number;
  }>({ top: 0, left: 12 });
  const linkTriggerRef = useRef<HTMLButtonElement>(null);
  const linkPopoverRef = useRef<HTMLDivElement>(null);

  const metrics = useSyncExternalStore(
    subscribeNodeRuntime,
    () => (selectedBlockId ? getNodeRuntimeMetrics(selectedBlockId) : undefined),
    () => undefined,
  );

  const [prevSelectedBlockId, setPrevSelectedBlockId] =
    useState(selectedBlockId);
  if (prevSelectedBlockId !== selectedBlockId) {
    setPrevSelectedBlockId(selectedBlockId);
    setLinkPopoverOpen(false);
    setIconPickerOpen(false);
  }

  useEffect(() => {
    const handleOpenPicker = (e: Event) => {
      const detail = (e as CustomEvent<{ id?: string }>).detail;
      if (detail?.id && detail.id === selectedBlockId) {
        setIconPickerOpen(true);
      }
    };
    window.addEventListener("builder:open-icon-picker", handleOpenPicker);
    return () =>
      window.removeEventListener("builder:open-icon-picker", handleOpenPicker);
  }, [selectedBlockId]);

  useEffect(() => {
    if (!linkPopoverOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        linkTriggerRef.current?.contains(target) ||
        linkPopoverRef.current?.contains(target)
      ) {
        return;
      }
      setLinkPopoverOpen(false);
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLinkPopoverOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [linkPopoverOpen]);

  // ── SECTION CONTEXTUAL ACTION BAR (when a section is selected, no block active) ──
  const manifest = getTemplateManifest(activeTemplateId);
  const os2Manifest = os2Mode && isOS2Manifest(manifest) ? manifest : null;
  const pageTemplate =
    os2PagesByKey[activePageKey]?.templateJson ?? EMPTY_OS2_PAGE;

  if (!selectedBlockId && !selectedOS2Block && selectedSectionId) {
    if (os2Manifest) {
      const scope: OS2Scope | null = os2HeaderGroup.sections[selectedSectionId]
        ? "header"
        : os2FooterGroup.sections[selectedSectionId]
          ? "footer"
          : pageTemplate.sections[selectedSectionId]
            ? "page"
            : null;
      const scopeContainer =
        scope === "header"
          ? os2HeaderGroup
          : scope === "footer"
            ? os2FooterGroup
            : scope === "page"
              ? pageTemplate
              : null;
      const inst = scopeContainer?.sections[selectedSectionId];
      const dyn = inst
        ? getOS2SectionDynamicSchema(selectedSectionId, inst, os2Manifest)
        : null;
      const subSchema = !dyn
        ? resolveOS2SubSectionSchema(selectedSectionId, os2Manifest, {
            headerGroup: os2HeaderGroup,
            pageTemplate,
            footerGroup: os2FooterGroup,
          })
        : null;
      const sectionLabel =
        dyn?.label || subSchema?.label || selectedSectionId;
      const order = scopeContainer?.order ?? [];
      const index = order.indexOf(selectedSectionId);
      const canReorder = Boolean(
        scope && dyn?.reorderable && index !== -1 && order.length > 1,
      );
      const canDuplicate = Boolean(scope === "page" && dyn?.duplicatable);
      const canDelete = Boolean(
        scope === "page" && order.length > 1 && dyn?.removable !== false,
      );
      const isHiddenSection = Boolean(inst?.disabled);
      const canToggleHide =
        selectedSectionId !== "navbar-1" && inst?.type !== "header-navbar";

      return (
        <div
          data-builder-ui="true"
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          className="sticky top-2.5 sm:top-3 z-[60] mx-auto w-fit max-w-[calc(100vw-24px)] pointer-events-auto"
        >
          <div className="flex flex-nowrap items-center gap-1 px-2.5 py-1.5 rounded-2xl bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] shadow-md overflow-x-auto no-scrollbar">
            <span className="px-1.5 text-[12px] font-semibold text-[var(--dash-ink)] max-w-[140px] truncate shrink-0">
              {sectionLabel}
            </span>

            {canReorder && scope && (
              <>
                <div className="h-4 w-px bg-[var(--dash-border)] mx-0.5 shrink-0" />
                <button
                  type="button"
                  disabled={index <= 0}
                  onClick={() => moveOS2Section(scope, index, index - 1)}
                  title="Move section up"
                  aria-label="Move section up"
                  className="w-9 h-9 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] hover:text-[var(--dash-ink)] disabled:opacity-35 active:scale-[0.96] transition-[background-color,color,transform] duration-150"
                >
                  <ChevronDownIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5 rotate-180" />
                </button>
                <button
                  type="button"
                  disabled={index >= order.length - 1}
                  onClick={() => moveOS2Section(scope, index, index + 1)}
                  title="Move section down"
                  aria-label="Move section down"
                  className="w-9 h-9 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] hover:text-[var(--dash-ink)] disabled:opacity-35 active:scale-[0.96] transition-[background-color,color,transform] duration-150"
                >
                  <ChevronDownIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                </button>
              </>
            )}

            {(canDuplicate || canToggleHide || canDelete) && (
              <div className="h-4 w-px bg-[var(--dash-border)] mx-0.5 shrink-0" />
            )}

            {canDuplicate && scope && (
              <button
                type="button"
                onClick={() =>
                  duplicateOS2Section(scope, selectedSectionId, os2Manifest)
                }
                title="Duplicate section"
                aria-label="Duplicate section"
                className="w-9 h-9 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
              >
                <CopyIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              </button>
            )}

            {canToggleHide && (
              <button
                type="button"
                onClick={() => {
                  if (scope && inst) {
                    toggleOS2SectionDisabled(scope, selectedSectionId);
                  } else {
                    toggleSectionHidden(selectedSectionId);
                  }
                }}
                title={isHiddenSection ? "Show section" : "Hide section"}
                aria-label="Toggle section visibility"
                className="w-9 h-9 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
              >
                {isHiddenSection ? (
                  <EyeIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                ) : (
                  <EyeOffIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                )}
              </button>
            )}

            {canDelete && scope && (
              <button
                type="button"
                onClick={() => removeOS2Section(scope, selectedSectionId)}
                title="Remove section"
                aria-label="Remove section"
                className="w-9 h-9 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center shrink-0 text-[var(--dash-danger)] hover:bg-[var(--dash-danger-soft)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
              >
                <Trash2Icon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              </button>
            )}

            {onOpenInspector && (
              <button
                type="button"
                onClick={onOpenInspector}
                className="h-9 sm:h-7 px-3 rounded-xl bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] border border-[var(--dash-brand-border)] inline-flex items-center gap-1.5 text-[12px] font-medium shrink-0 active:scale-[0.96] transition-transform"
              >
                <EditIcon className="w-3.5 h-3.5" />
                <span>Edit Section</span>
              </button>
            )}

            <button
              type="button"
              title="Deselect section"
              aria-label="Deselect section"
              onClick={() => setSelectedSectionId(null)}
              className="w-9 h-9 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center shrink-0 text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
            >
              <XIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            </button>
          </div>
        </div>
      );
    }

    const schema = manifest.sectionSchemas[selectedSectionId];
    const sectionLabel = schema?.label || selectedSectionId;
    const homeSections = pageSections.home ?? [];
    const index = homeSections.indexOf(selectedSectionId);
    const canReorder = Boolean(schema?.reorderable && index !== -1);

    return (
      <div
        data-builder-ui="true"
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className="sticky top-2.5 sm:top-3 z-[60] mx-auto w-fit max-w-[calc(100vw-24px)] pointer-events-auto"
      >
        <div className="flex flex-nowrap items-center gap-1 px-2.5 py-1.5 rounded-2xl bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] shadow-md overflow-x-auto no-scrollbar">
          <span className="px-1.5 text-[12px] font-semibold text-[var(--dash-ink)] max-w-[140px] truncate shrink-0">
            {sectionLabel}
          </span>

          {canReorder && (
            <>
              <div className="h-4 w-px bg-[var(--dash-border)] mx-0.5 shrink-0" />
              <button
                type="button"
                disabled={index <= 0}
                onClick={() => moveSection("home", index, index - 1)}
                title="Move section up"
                aria-label="Move section up"
                className="w-9 h-9 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] hover:text-[var(--dash-ink)] disabled:opacity-35 active:scale-[0.96] transition-[background-color,color,transform] duration-150"
              >
                <ChevronDownIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5 rotate-180" />
              </button>
              <button
                type="button"
                disabled={index >= homeSections.length - 1}
                onClick={() => moveSection("home", index, index + 1)}
                title="Move section down"
                aria-label="Move section down"
                className="w-9 h-9 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] hover:text-[var(--dash-ink)] disabled:opacity-35 active:scale-[0.96] transition-[background-color,color,transform] duration-150"
              >
                <ChevronDownIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              </button>
            </>
          )}

          <div className="h-4 w-px bg-[var(--dash-border)] mx-0.5 shrink-0" />

          {selectedSectionId !== "navbar-1" && (
            <button
              type="button"
              onClick={() => toggleSectionHidden(selectedSectionId)}
              title="Hide or show section"
              aria-label="Toggle section visibility"
              className="w-9 h-9 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
            >
              <EyeOffIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            </button>
          )}

          {onOpenInspector && (
            <button
              type="button"
              onClick={onOpenInspector}
              className="h-9 sm:h-7 px-3 rounded-xl bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] border border-[var(--dash-brand-border)] inline-flex items-center gap-1.5 text-[12px] font-medium shrink-0 active:scale-[0.96] transition-transform"
            >
              <EditIcon className="w-3.5 h-3.5" />
              <span>Edit Section</span>
            </button>
          )}

          <button
            type="button"
            title="Deselect section"
            aria-label="Deselect section"
            onClick={() => setSelectedSectionId(null)}
            className="w-9 h-9 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center shrink-0 text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
          >
            <XIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  // ── OS 2.0 BLOCK CONTEXTUAL ACTION BAR (when an OS 2.0 block is selected) ──
  if (os2Manifest && !selectedBlockId && selectedOS2Block) {
    const scopeContainer =
      selectedOS2Block.scope === "header"
        ? os2HeaderGroup
        : selectedOS2Block.scope === "footer"
          ? os2FooterGroup
          : pageTemplate;
    const section = scopeContainer.sections[selectedOS2Block.sectionId];
    const block = section?.blocks?.[selectedOS2Block.blockId];
    if (!section || !block) return null;

    const secSchema = os2Manifest.os2Sections[section.type];
    const blockSchema = secSchema?.blocks?.find((b) => b.type === block.type);
    const blockLabel = blockSchema?.name || block.type;
    const order = section.blockOrder ?? [];
    const blockIdx = order.indexOf(selectedOS2Block.blockId);
    const blockStyle = block.style ?? {};
    const selectedOS2BlockKey = `${selectedOS2Block.scope}:${selectedOS2Block.sectionId}:${selectedOS2Block.blockId}`;

    const isBold =
      blockStyle.fontWeight === "700" || blockStyle.fontWeight === "600";
    const isItalic = blockStyle.fontStyle === "italic";
    const isUnderline = blockStyle.textDecoration === "underline";
    const currentFontSize =
      typeof blockStyle.fontSize === "number" ? blockStyle.fontSize : 16;
    const currentColorHex = cssColorToHex(
      blockStyle.color,
      globalBrand.textColor,
    );
    const hasIconSetting = Boolean(
      blockSchema?.settings.some(
        (s) => s.id === "icon" || s.type === "icon_picker",
      ),
    );
    const supportsIcon =
      hasIconSetting ||
      typeof blockStyle.iconName === "string" ||
      block.type.includes("button") ||
      block.type.includes("badge") ||
      block.type.includes("feature");
    const activeIconName = String(
      blockStyle.iconName || block.settings?.icon || "sparkles",
    );

    return (
      <div
        data-builder-ui="true"
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className="sticky top-2.5 sm:top-3 z-[60] mx-auto w-fit max-w-[calc(100vw-24px)] pointer-events-auto"
      >
        <div className="flex flex-nowrap items-center gap-1 px-2.5 py-1.5 rounded-2xl bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] shadow-md overflow-x-auto no-scrollbar">
          <span className="px-1.5 text-[12px] font-semibold text-[var(--dash-ink)] max-w-[120px] truncate shrink-0">
            {blockLabel}
          </span>

          <div className="h-4 w-px bg-[var(--dash-border)] mx-0.5 shrink-0" />

          <button
            type="button"
            onClick={() =>
              updateOS2BlockStyle(
                selectedOS2Block.scope,
                selectedOS2Block.sectionId,
                selectedOS2Block.blockId,
                { fontWeight: isBold ? "400" : "700" },
              )
            }
            title="Bold"
            aria-label="Toggle bold"
            className={`w-9 h-9 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center shrink-0 active:scale-[0.96] transition-[background-color,color,transform] duration-150 ${
              isBold
                ? "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)]"
                : "text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)]"
            }`}
          >
            <BoldIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </button>

          <button
            type="button"
            onClick={() =>
              updateOS2BlockStyle(
                selectedOS2Block.scope,
                selectedOS2Block.sectionId,
                selectedOS2Block.blockId,
                { fontStyle: isItalic ? "normal" : "italic" },
              )
            }
            title="Italic"
            aria-label="Toggle italic"
            className={`w-9 h-9 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center shrink-0 active:scale-[0.96] transition-[background-color,color,transform] duration-150 ${
              isItalic
                ? "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)]"
                : "text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)]"
            }`}
          >
            <ItalicIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </button>

          <button
            type="button"
            onClick={() =>
              updateOS2BlockStyle(
                selectedOS2Block.scope,
                selectedOS2Block.sectionId,
                selectedOS2Block.blockId,
                { textDecoration: isUnderline ? "none" : "underline" },
              )
            }
            title="Underline"
            aria-label="Toggle underline"
            className={`w-9 h-9 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center shrink-0 active:scale-[0.96] transition-[background-color,color,transform] duration-150 ${
              isUnderline
                ? "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)]"
                : "text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)]"
            }`}
          >
            <UnderlineIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </button>

          <div className="h-4 w-px bg-[var(--dash-border)] mx-0.5 shrink-0" />

          <button
            type="button"
            onClick={() =>
              updateOS2BlockStyle(
                selectedOS2Block.scope,
                selectedOS2Block.sectionId,
                selectedOS2Block.blockId,
                { fontSize: Math.max(10, currentFontSize - 1) },
              )
            }
            title="Decrease font size"
            aria-label="Decrease font size"
            className="w-8 h-9 sm:w-6 sm:h-7 rounded-lg flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96]"
          >
            <MinusIcon className="w-3.5 h-3.5" />
          </button>
          <span className="text-[11px] font-mono tabular-nums text-[var(--dash-ink-secondary)] px-1 shrink-0">
            {currentFontSize}px
          </span>
          <button
            type="button"
            onClick={() =>
              updateOS2BlockStyle(
                selectedOS2Block.scope,
                selectedOS2Block.sectionId,
                selectedOS2Block.blockId,
                { fontSize: Math.min(96, currentFontSize + 1) },
              )
            }
            title="Increase font size"
            aria-label="Increase font size"
            className="w-8 h-9 sm:w-6 sm:h-7 rounded-lg flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96]"
          >
            <PlusIcon className="w-3.5 h-3.5" />
          </button>

          <ColorPickerPopover
            label="Text color"
            currentColor={currentColorHex}
            onChange={(color) =>
              updateOS2BlockStyle(
                selectedOS2Block.scope,
                selectedOS2Block.sectionId,
                selectedOS2Block.blockId,
                { color },
              )
            }
          />

          {supportsIcon && (
            <IconPickerPopover
              variant="compact"
              label="Icon"
              value={activeIconName}
              open={os2IconPickerKey === selectedOS2BlockKey}
              onOpenChange={(open) =>
                setOs2IconPickerKey(open ? selectedOS2BlockKey : null)
              }
              onChange={(name) => {
                if (hasIconSetting) {
                  updateOS2BlockSetting(
                    selectedOS2Block.scope,
                    selectedOS2Block.sectionId,
                    selectedOS2Block.blockId,
                    "icon",
                    name,
                  );
                }
                updateOS2BlockStyle(
                  selectedOS2Block.scope,
                  selectedOS2Block.sectionId,
                  selectedOS2Block.blockId,
                  { iconName: name },
                );
              }}
            />
          )}

          <div className="h-4 w-px bg-[var(--dash-border)] mx-0.5 shrink-0" />

          {blockIdx !== -1 && (
            <>
              <button
                type="button"
                disabled={blockIdx <= 0}
                onClick={() =>
                  moveOS2Block(
                    selectedOS2Block.scope,
                    selectedOS2Block.sectionId,
                    blockIdx,
                    blockIdx - 1,
                  )
                }
                title="Move block up"
                aria-label="Move block up"
                className="w-9 h-9 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] disabled:opacity-35 active:scale-[0.96]"
              >
                <ChevronDownIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5 rotate-180" />
              </button>
              <button
                type="button"
                disabled={blockIdx >= order.length - 1}
                onClick={() =>
                  moveOS2Block(
                    selectedOS2Block.scope,
                    selectedOS2Block.sectionId,
                    blockIdx,
                    blockIdx + 1,
                  )
                }
                title="Move block down"
                aria-label="Move block down"
                className="w-9 h-9 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] disabled:opacity-35 active:scale-[0.96]"
              >
                <ChevronDownIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() =>
              duplicateOS2Block(
                selectedOS2Block.scope,
                selectedOS2Block.sectionId,
                selectedOS2Block.blockId,
              )
            }
            title="Duplicate block"
            aria-label="Duplicate block"
            className="w-9 h-9 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96]"
          >
            <CopyIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </button>

          <button
            type="button"
            onClick={() =>
              toggleOS2BlockDisabled(
                selectedOS2Block.scope,
                selectedOS2Block.sectionId,
                selectedOS2Block.blockId,
              )
            }
            title={block.disabled ? "Show block" : "Hide block"}
            aria-label="Toggle block visibility"
            className="w-9 h-9 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96]"
          >
            {block.disabled ? (
              <EyeIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            ) : (
              <EyeOffIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() =>
              removeOS2Block(
                selectedOS2Block.scope,
                selectedOS2Block.sectionId,
                selectedOS2Block.blockId,
              )
            }
            title="Delete block"
            aria-label="Delete block"
            className="w-9 h-9 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center shrink-0 text-[var(--dash-danger)] hover:bg-[var(--dash-danger-soft)] active:scale-[0.96]"
          >
            <Trash2Icon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </button>

          {onOpenInspector && (
            <button
              type="button"
              onClick={onOpenInspector}
              className="h-9 sm:h-7 px-3 rounded-xl bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] border border-[var(--dash-brand-border)] inline-flex items-center gap-1.5 text-[12px] font-medium shrink-0 active:scale-[0.96] transition-transform"
            >
              <EditIcon className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
          )}

          <button
            type="button"
            title="Deselect block"
            aria-label="Deselect block"
            onClick={() => setSelectedOS2Block(null)}
            className="w-9 h-9 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center shrink-0 text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96]"
          >
            <XIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  if (!selectedBlockId) return null;

  const isIcon = metrics?.kind === "icon";
  if (isIcon) {
    const activeIconName =
      iconConfig?.name ?? metrics?.iconName ?? metrics?.defaultIconName ?? "sparkles";
    const currentIconSize =
      iconConfig?.size?.[activeBreakpoint] ??
      iconConfig?.size?.desktop ??
      metrics?.iconSize ??
      20;
    const currentIconColor = cssColorToHex(
      iconConfig?.color ?? metrics?.color,
      cssColorToHex(globalBrand.textColor, "#0F0E0D"),
    );
    const currentIconBg =
      iconConfig?.backgroundColor ?? metrics?.backgroundColor ?? "transparent";
    const currentIconBgHex =
      currentIconBg === "transparent"
        ? "transparent"
        : cssColorToHex(currentIconBg, "#FFFFFF");
    const currentRotation = iconConfig?.rotation ?? metrics?.iconRotation ?? 0;

    return (
      <div
        data-builder-ui="true"
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className="sticky top-2.5 sm:top-3 z-[60] mx-auto w-fit max-w-[calc(100vw-24px)] pointer-events-auto"
      >
        <div className="relative flex flex-nowrap items-center gap-1 px-2 py-1.5 rounded-2xl bg-[var(--dash-surface)]/95 backdrop-blur-md border border-[var(--dash-border-strong)] shadow-md overflow-x-auto no-scrollbar">
          <span className="hidden sm:inline-block px-1.5 text-[11px] font-medium text-[var(--dash-ink-tertiary)] max-w-[110px] truncate shrink-0">
            {metrics?.label || selectedBlockId}
          </span>

          <div className="hidden sm:block h-4 w-px bg-[var(--dash-border)] shrink-0" />

          <IconPickerPopover
            variant="compact"
            label="Change Icon"
            value={activeIconName}
            open={iconPickerOpen}
            onOpenChange={setIconPickerOpen}
            onChange={(name) => updateIconProp(selectedBlockId, { name })}
          />

          <div className="h-4 w-px bg-[var(--dash-border)] mx-0.5 shrink-0" />

          {/* Icon Size Stepper */}
          <div className="flex items-center gap-0.5 bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] rounded-lg px-1 h-9 sm:h-7 shrink-0">
            <button
              type="button"
              title="Decrease icon size"
              aria-label="Decrease icon size"
              onMouseDown={(e) => {
                e.preventDefault();
                updateIconSize(
                  selectedBlockId,
                  activeBreakpoint,
                  Math.max(12, Math.round(currentIconSize) - 2),
                );
              }}
              className="w-7 h-7 sm:w-5 sm:h-5 flex items-center justify-center rounded text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-transform"
            >
              <MinusIcon className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
            </button>
            <span className="px-1 text-[11px] font-medium tabular-nums text-[var(--dash-ink)]">
              {Math.round(currentIconSize)}
            </span>
            <button
              type="button"
              title="Increase icon size"
              aria-label="Increase icon size"
              onMouseDown={(e) => {
                e.preventDefault();
                updateIconSize(
                  selectedBlockId,
                  activeBreakpoint,
                  Math.min(128, Math.round(currentIconSize) + 2),
                );
              }}
              className="w-7 h-7 sm:w-5 sm:h-5 flex items-center justify-center rounded text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-transform"
            >
              <PlusIcon className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
            </button>
          </div>

          <ColorPickerPopover
            label="Icon color"
            currentColor={currentIconColor}
            onChange={(color) => updateIconProp(selectedBlockId, { color })}
          />

          <ColorPickerPopover
            label="Badge fill"
            currentColor={currentIconBgHex}
            onChange={(backgroundColor) =>
              updateIconProp(selectedBlockId, { backgroundColor })
            }
          />

          <button
            type="button"
            title={`Rotate +45° (currently ${currentRotation}°)`}
            aria-label="Rotate icon 45 degrees"
            onClick={() =>
              updateIconProp(selectedBlockId, {
                rotation: (currentRotation + 45) % 360,
              })
            }
            className="h-9 sm:h-7 px-2 rounded-lg inline-flex items-center gap-1 text-[11px] font-medium tabular-nums text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] hover:text-[var(--dash-ink)] shrink-0 active:scale-[0.96] transition-[background-color,color,transform] duration-150"
          >
            <RefreshCwIcon className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{currentRotation}°</span>
          </button>

          {onOpenInspector && (
            <button
              type="button"
              onClick={onOpenInspector}
              title="Open icon inspector"
              className="lg:hidden h-9 px-3 rounded-xl bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] border border-[var(--dash-brand-border)] inline-flex items-center gap-1.5 text-[12px] font-medium shrink-0 active:scale-[0.96] transition-transform"
            >
              <EditIcon className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
          )}

          <div className="h-4 w-px bg-[var(--dash-border)] mx-0.5 shrink-0" />

          <button
            type="button"
            title="Reset position & size"
            aria-label="Reset position & size"
            onClick={() =>
              resetElementGeometry(selectedBlockId, activeBreakpoint)
            }
            className="w-9 h-9 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:text-[var(--dash-brand)] hover:bg-[var(--dash-brand-soft)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
          >
            <RefreshCwIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </button>

          <button
            type="button"
            title="Hide icon"
            aria-label="Hide icon"
            onClick={() => deleteElement(selectedBlockId)}
            className="w-9 h-9 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:text-[var(--dash-danger)] hover:bg-[var(--dash-danger-soft)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
          >
            <Trash2Icon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </button>

          <button
            type="button"
            title="Close bar"
            aria-label="Close bar"
            onClick={() => {
              setSelectedBlockId(null);
              setIconPickerOpen(false);
            }}
            className="w-9 h-9 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center shrink-0 text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
          >
            <XIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  const isButton =
    metrics?.kind === "button" ||
    selectedBlockId.includes("button") ||
    selectedBlockId.includes("cta") ||
    selectedBlockId.includes("btn");
  const formats = metrics?.formats ?? [];
  const currentFontSize =
    fontSize?.[activeBreakpoint] ??
    fontSize?.desktop ??
    metrics?.fontSize ??
    16;
  const currentHex = cssColorToHex(
    textColor || metrics?.color,
    cssColorToHex(globalBrand.textColor, "#0F0E0D"),
  );

  const toggleLinkPopover = () => {
    if (!linkPopoverOpen && linkTriggerRef.current) {
      const rect = linkTriggerRef.current.getBoundingClientRect();
      const popW = 260;
      const popH = 190;
      const left = Math.max(
        12,
        Math.min(window.innerWidth - popW - 12, rect.left),
      );
      const top =
        rect.bottom + popH + 12 < window.innerHeight
          ? rect.bottom + 8
          : Math.max(12, rect.top - popH - 8);
      setPopoverCoords({ top, left });
    }
    setLinkPopoverOpen((prev) => !prev);
  };

  return (
    <div
      data-builder-ui="true"
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className="sticky top-2.5 sm:top-3 z-[60] mx-auto w-fit max-w-[calc(100vw-24px)] pointer-events-auto"
    >
      <div className="relative flex flex-nowrap items-center gap-1 px-2 py-1.5 rounded-2xl bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] shadow-md overflow-x-auto no-scrollbar">
        <span className="hidden sm:inline-block px-1.5 text-[11px] font-medium text-[var(--dash-ink-tertiary)] max-w-[110px] truncate shrink-0">
          {metrics?.label || selectedBlockId}
        </span>

        <div className="hidden sm:block h-4 w-px bg-[var(--dash-border)] shrink-0" />

        {/* 1-tap Edit Copy */}
        <button
          type="button"
          title="Edit text"
          aria-label="Edit text"
          onClick={() => {
            if (typeof window !== "undefined" && window.innerWidth < 1024 && onOpenInspector) {
              onOpenInspector();
            } else {
              setIsEditingText(true);
            }
          }}
          className="w-9 h-9 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] hover:text-[var(--dash-brand)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
        >
          <CaseSensitiveIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
        </button>

        {/* B / I / U */}
        {(
          [
            { fmt: "bold", icon: BoldIcon, title: "Bold" },
            { fmt: "italic", icon: ItalicIcon, title: "Italic" },
            { fmt: "underline", icon: UnderlineIcon, title: "Underline" },
          ] as const
        ).map(({ fmt, icon: Icon, title }) => {
          const active = formats.includes(fmt);
          return (
            <button
              key={fmt}
              type="button"
              title={title}
              aria-label={title}
              onMouseDown={(e) => {
                e.preventDefault();
                setTextFormat(selectedBlockId, fmt, !active);
              }}
              className={`w-9 h-9 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center shrink-0 active:scale-[0.96] transition-[background-color,color,transform] duration-150 ${
                active
                  ? "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)]"
                  : "text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] hover:text-[var(--dash-ink)]"
              }`}
            >
              <Icon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            </button>
          );
        })}

        <div className="h-4 w-px bg-[var(--dash-border)] mx-0.5 shrink-0" />

        {/* Font size stepper */}
        <div className="flex items-center gap-0.5 bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] rounded-lg px-1 h-9 sm:h-7 shrink-0">
          <button
            type="button"
            title="Decrease font size"
            aria-label="Decrease font size"
            onMouseDown={(e) => {
              e.preventDefault();
              updateFontSize(
                selectedBlockId,
                activeBreakpoint,
                Math.max(10, Math.round(currentFontSize) - 2),
              );
            }}
            className="w-7 h-7 sm:w-5 sm:h-5 flex items-center justify-center rounded text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-transform"
          >
            <MinusIcon className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
          </button>
          <span className="px-1 text-[11px] font-medium tabular-nums text-[var(--dash-ink)]">
            {Math.round(currentFontSize)}
          </span>
          <button
            type="button"
            title="Increase font size"
            aria-label="Increase font size"
            onMouseDown={(e) => {
              e.preventDefault();
              updateFontSize(
                selectedBlockId,
                activeBreakpoint,
                Math.min(120, Math.round(currentFontSize) + 2),
              );
            }}
            className="w-7 h-7 sm:w-5 sm:h-5 flex items-center justify-center rounded text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-transform"
          >
            <PlusIcon className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
          </button>
        </div>

        {/* Text color */}
        <ColorPickerPopover
          label="Text color"
          currentColor={currentHex}
          onChange={(color) => updateTextColor(selectedBlockId, color)}
        />

        {/* Button Link Popover Trigger */}
        {isButton && (
          <button
            ref={linkTriggerRef}
            type="button"
            title="Edit button destination link"
            onClick={toggleLinkPopover}
            className={`h-9 sm:h-7 px-2.5 sm:px-2 rounded-lg inline-flex items-center gap-1 text-[11px] font-medium border shrink-0 active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 ${
              linkPopoverOpen || buttonLink
                ? "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] border-[var(--dash-brand-border)]"
                : "border-transparent text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)]"
            }`}
          >
            <LinkIcon className="w-3.5 h-3.5" />
            <span className="hidden md:inline max-w-[80px] truncate">
              {buttonLink || "Link"}
            </span>
          </button>
        )}

        {/* Open Inspector Sheet */}
        {onOpenInspector && (
          <button
            type="button"
            onClick={onOpenInspector}
            title="Open element inspector"
            className="lg:hidden h-9 px-3 rounded-xl bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] border border-[var(--dash-brand-border)] inline-flex items-center gap-1.5 text-[12px] font-medium shrink-0 active:scale-[0.96] transition-transform"
          >
            <EditIcon className="w-3.5 h-3.5" />
            <span>Edit</span>
          </button>
        )}

        <div className="h-4 w-px bg-[var(--dash-border)] mx-0.5 shrink-0" />

        <button
          type="button"
          title="Reset position & size"
          aria-label="Reset position & size"
          onClick={() =>
            resetElementGeometry(selectedBlockId, activeBreakpoint)
          }
          className="w-9 h-9 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:text-[var(--dash-brand)] hover:bg-[var(--dash-brand-soft)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
        >
          <RefreshCwIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
        </button>

        <button
          type="button"
          title="Hide element"
          aria-label="Hide element"
          onClick={() => deleteElement(selectedBlockId)}
          className="w-9 h-9 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:text-[var(--dash-danger)] hover:bg-[var(--dash-danger-soft)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
        >
          <Trash2Icon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
        </button>

        <button
          type="button"
          title="Close bar"
          aria-label="Close bar"
          onClick={() => {
            setIsEditingText(false);
            setSelectedBlockId(null);
            setLinkPopoverOpen(false);
          }}
          className="w-9 h-9 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center shrink-0 text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
        >
          <XIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
        </button>
      </div>

      {/* Portaled Button Link Popover (viewport-clamped, never clipped on mobile) */}
      {isButton &&
        linkPopoverOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={linkPopoverRef}
            data-builder-ui="true"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            style={{
              top: `${popoverCoords.top}px`,
              left: `${popoverCoords.left}px`,
            }}
            className="fixed w-[min(260px,calc(100vw-24px))] p-3 rounded-xl bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] shadow-xl z-[9999] space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-[var(--dash-ink)]">
                Button Destination
              </span>
              <button
                type="button"
                aria-label="Close link editor"
                onClick={() => setLinkPopoverOpen(false)}
                className="p-1 text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
              >
                <XIcon className="w-3.5 h-3.5" />
              </button>
            </div>
            <FloatingLabelInput
              name="quick-bar-button-link"
              placeholder="URL or /route"
              value={buttonLink || ""}
              onChange={(e) =>
                updateButtonLink(selectedBlockId, e.target.value)
              }
            />
            <div className="flex flex-wrap gap-1">
              {QUICK_LINKS.map((q) => (
                <button
                  key={q.href}
                  type="button"
                  onClick={() => {
                    updateButtonLink(selectedBlockId, q.href);
                    setLinkPopoverOpen(false);
                  }}
                  className="px-2.5 py-1.5 rounded bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[11px] font-medium text-[var(--dash-ink-secondary)] hover:border-[var(--dash-brand)] hover:text-[var(--dash-brand)] transition-colors duration-150"
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
