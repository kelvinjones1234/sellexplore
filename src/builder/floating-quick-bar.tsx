"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import {
  BoldIcon,
  CaseSensitiveIcon,
  ChevronDownIcon,
  EditIcon,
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
import { useBuilderStore } from "@/src/builder/store/use-builder-store";
import {
  cssColorToHex,
  getNodeRuntimeMetrics,
  subscribeNodeRuntime,
} from "@/src/builder/store/node-runtime-registry";
import ColorPickerPopover from "@/src/builder/utils/color-picker-popover";
import IconPickerPopover from "@/src/builder/utils/icon-picker-popover";
import { getTemplateManifest } from "@/src/templates/manifests";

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
  const setIsEditingText = useBuilderStore((s) => s.setIsEditingText);
  const moveSection = useBuilderStore((s) => s.moveSection);
  const toggleSectionHidden = useBuilderStore((s) => s.toggleSectionHidden);

  const [linkPopoverOpen, setLinkPopoverOpen] = useState(false);
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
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
  if (!selectedBlockId && selectedSectionId) {
    const schema =
      getTemplateManifest(activeTemplateId).sectionSchemas[selectedSectionId];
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
