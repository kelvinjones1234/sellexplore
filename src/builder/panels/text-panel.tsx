"use client";

import { useSyncExternalStore } from "react";
import {
  AlignCenterIcon,
  AlignLeftIcon,
  AlignRightIcon,
  BoldIcon,
  CaseSensitiveIcon,
  EditIcon,
  ItalicIcon,
  LinkIcon,
  MinusIcon,
  PlusIcon,
  UnderlineIcon,
} from "@/src/components/icons";
import ColorPickerPopover from "@/src/builder/utils/color-picker-popover";
import { getOS2SectionDynamicSchema } from "@/src/builder/os2/os2-store-bridge";
import { useBuilderStore } from "@/src/builder/store/use-builder-store";
import {
  cssColorToHex,
  getNodeRuntimeMetrics,
  subscribeNodeRuntime,
} from "@/src/builder/store/node-runtime-registry";
import { getTemplateManifest } from "@/src/templates/manifests";
import { isOS2Manifest } from "@/src/templates/template.types";

interface TextPanelProps {
  activePage: string;
  onInspectSelection?: () => void;
}

const FONT_FAMILY_OPTIONS = [
  { value: "", label: "Inherit Brand Font" },
  { value: "Inter, sans-serif", label: "Inter" },
  {
    value: "'Plus Jakarta Sans', Inter, sans-serif",
    label: "Plus Jakarta Sans",
  },
  { value: "'Playfair Display', serif", label: "Playfair Display" },
  { value: "'DM Sans', Inter, sans-serif", label: "DM Sans" },
  { value: "'Space Grotesk', sans-serif", label: "Space Grotesk" },
  { value: "'Merriweather', serif", label: "Merriweather" },
  { value: "system-ui, -apple-system, sans-serif", label: "System UI" },
  { value: "ui-monospace, SFMono-Regular, monospace", label: "Monospace" },
];

export default function TextPanel({
  activePage,
  onInspectSelection,
}: TextPanelProps) {
  const os2Mode = useBuilderStore((s) => s.os2Mode);
  const os2FooterGroup = useBuilderStore((s) => s.os2FooterGroup);
  const os2PagesByKey = useBuilderStore((s) => s.os2PagesByKey);
  const activePageKey = useBuilderStore((s) => s.activePageKey);
  const pageSections = useBuilderStore((s) => s.pageSections);
  const activeTemplateId = useBuilderStore((s) => s.activeTemplateId);
  const activeBreakpoint = useBuilderStore((s) => s.activeBreakpoint);
  const globalBrand = useBuilderStore((s) => s.globalBrand);
  const selectedBlockId = useBuilderStore((s) => s.selectedBlockId);
  const content = useBuilderStore((s) => s.content);
  const mobileContent = useBuilderStore((s) => s.mobileContent);
  const fontFamily = useBuilderStore((s) => s.fontFamily);
  const fontSize = useBuilderStore((s) => s.fontSize);
  const textAlign = useBuilderStore((s) => s.textAlign);
  const textColor = useBuilderStore((s) => s.textColor);
  const buttonLinks = useBuilderStore((s) => s.buttonLinks);
  const isHidden = useBuilderStore((s) => s.isHidden);

  const setSelectedBlockId = useBuilderStore((s) => s.setSelectedBlockId);
  const setSelectedSectionId = useBuilderStore((s) => s.setSelectedSectionId);
  const setIsEditingText = useBuilderStore((s) => s.setIsEditingText);
  const updateContent = useBuilderStore((s) => s.updateContent);
  const clearMobileContent = useBuilderStore((s) => s.clearMobileContent);
  const updateButtonLink = useBuilderStore((s) => s.updateButtonLink);
  const updateFontFamily = useBuilderStore((s) => s.updateFontFamily);
  const updateFontSize = useBuilderStore((s) => s.updateFontSize);
  const setTextFormat = useBuilderStore((s) => s.setTextFormat);
  const updateTextAlign = useBuilderStore((s) => s.updateTextAlign);
  const updateTextColor = useBuilderStore((s) => s.updateTextColor);

  const metrics = useSyncExternalStore(
    subscribeNodeRuntime,
    () => (selectedBlockId ? getNodeRuntimeMetrics(selectedBlockId) : undefined),
    () => undefined,
  );

  const manifest = getTemplateManifest(activeTemplateId);
  const textNodes =
    os2Mode && isOS2Manifest(manifest)
      ? [
          os2PagesByKey[activePageKey]?.templateJson,
          os2FooterGroup,
        ].flatMap((container) => {
          if (!container) return [];
          return container.order.flatMap((secId) => {
            const inst = container.sections[secId];
            const dyn = getOS2SectionDynamicSchema(secId, inst, manifest);
            if (!dyn) return [];
            return dyn.editableNodes
              .filter((n) => n.kind !== "icon")
              .map((node) => ({
                ...node,
                sectionLabel: dyn.label,
              }));
          });
        })
      : manifest.getPageSectionIds(activePage, pageSections).flatMap((secId) => {
          const schema = manifest.sectionSchemas[secId];
          if (!schema) return [];
          return schema.editableNodes.map((node) => ({
            ...node,
            sectionLabel: schema.label,
          }));
        });

  const activeNodeMeta = textNodes.find((n) => n.id === selectedBlockId);
  const isReadOnly = Boolean(activeNodeMeta?.readOnly || metrics?.readOnly);
  const hasMobileCopyOverride = Boolean(
    !isReadOnly &&
      selectedBlockId &&
      activeBreakpoint === "mobile" &&
      selectedBlockId in mobileContent,
  );
  const storedValue = selectedBlockId
    ? activeBreakpoint === "mobile" && selectedBlockId in mobileContent
      ? mobileContent[selectedBlockId]
      : content[selectedBlockId]
    : undefined;
  const activeValue = isReadOnly
    ? (metrics?.defaultText ?? "")
    : (storedValue ?? metrics?.defaultText ?? "");
  const isSelectedButton =
    activeNodeMeta?.kind === "button" || metrics?.kind === "button";
  const supportsLink = isSelectedButton && metrics?.supportsLink !== false;

  const currentSize = selectedBlockId
    ? (fontSize[selectedBlockId]?.[activeBreakpoint] ??
      fontSize[selectedBlockId]?.desktop ??
      metrics?.fontSize ??
      16)
    : 16;

  const currentAlign = selectedBlockId
    ? (textAlign[selectedBlockId]?.[activeBreakpoint] ??
      textAlign[selectedBlockId]?.desktop ??
      "left")
    : "left";

  const effectiveFormats = metrics?.formats ?? [];
  const currentHex = selectedBlockId
    ? cssColorToHex(
        textColor[selectedBlockId] || metrics?.color,
        cssColorToHex(globalBrand.textColor, "#0F0E0D"),
      )
    : "#0F0E0D";

  const selectTextNode = (nodeId: string) => {
    setSelectedBlockId(nodeId);
    setSelectedSectionId(null);
    setIsEditingText(false);
    const el = document.querySelector(`[data-layout-node="${nodeId}"]`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <div className="space-y-4 pb-6">
      {/* Active Text Editor */}
      {selectedBlockId ? (
        <div className="p-3 rounded-[11px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--dash-brand)]">
                Editing {activeBreakpoint}
              </span>
              <h3 className="text-[12.5px] font-semibold text-[var(--dash-ink)] truncate">
                {activeNodeMeta?.label || metrics?.label || selectedBlockId}
              </h3>
            </div>
            {onInspectSelection && (
              <button
                type="button"
                onClick={onInspectSelection}
                className="h-8 lg:h-7 px-2.5 rounded-[7px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] hover:border-[var(--dash-brand)] text-[11px] font-medium text-[var(--dash-ink)] inline-flex items-center gap-1 shrink-0 active:scale-[0.96] transition-transform"
              >
                <EditIcon className="w-3 h-3 text-[var(--dash-brand)]" />
                <span>More</span>
              </button>
            )}
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor={
                  isReadOnly ? undefined : `text-panel-copy-${selectedBlockId}`
                }
                className="block text-[11px] font-medium text-[var(--dash-ink-secondary)]"
              >
                {isReadOnly
                  ? "Dynamic text"
                  : `${activeBreakpoint === "mobile" ? "Mobile" : "Desktop"} ${
                      isSelectedButton ? "button label" : "text copy"
                    }`}
              </label>
              {hasMobileCopyOverride && (
                <button
                  type="button"
                  onClick={() => clearMobileContent(selectedBlockId)}
                  className="text-[10.5px] font-medium text-[var(--dash-brand)] hover:underline"
                >
                  Use desktop copy
                </button>
              )}
            </div>
            {isReadOnly ? (
              <div className="space-y-1">
                <div className="w-full rounded-[8px] border border-[var(--dash-border)] bg-[var(--dash-surface-inset)] px-2.5 py-1.5 text-[12px] text-[var(--dash-ink-secondary)] break-words">
                  {activeValue || "Dynamic storefront text"}
                </div>
                <p className="text-[10.5px] text-[var(--dash-ink-tertiary)] leading-snug">
                  Updates automatically from store data. Style typography and
                  color below.
                </p>
              </div>
            ) : (
              <textarea
                id={`text-panel-copy-${selectedBlockId}`}
                rows={isSelectedButton ? 1 : 3}
                value={activeValue}
                placeholder={
                  isSelectedButton
                    ? "Enter button label…"
                    : "Enter text for this block…"
                }
                onChange={(e) =>
                  updateContent(selectedBlockId, e.target.value, activeBreakpoint)
                }
                className="w-full rounded-[8px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] px-2.5 py-1.5 text-[16px] lg:text-[12px] text-[var(--dash-ink)] placeholder:text-[var(--dash-ink-muted)] focus:outline-none focus:border-[var(--dash-brand)] resize-y"
              />
            )}
          </div>

          {supportsLink && (
            <label className="block space-y-1">
              <span className="text-[10.5px] text-[var(--dash-ink-tertiary)]">
                Destination link
              </span>
              <div className="relative flex items-center">
                <LinkIcon className="w-3.5 h-3.5 text-[var(--dash-ink-tertiary)] absolute left-2.5 pointer-events-none" />
                <input
                  type="text"
                  name={`text-panel-link-${selectedBlockId}`}
                  placeholder="https:// or /categories"
                  value={buttonLinks?.[selectedBlockId] || ""}
                  onChange={(e) =>
                    updateButtonLink(selectedBlockId, e.target.value)
                  }
                  className="w-full h-9 lg:h-8 pl-8 pr-2.5 rounded-[8px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[16px] lg:text-[11.5px] font-mono text-[var(--dash-ink)] focus:outline-none focus:border-[var(--dash-brand)]"
                />
              </div>
            </label>
          )}

          <label className="block space-y-1">
            <span className="text-[10.5px] text-[var(--dash-ink-tertiary)]">
              Typeface
            </span>
            <select
              name={`text-panel-font-${selectedBlockId}`}
              aria-label="Typeface"
              value={fontFamily[selectedBlockId] || ""}
              onChange={(e) =>
                updateFontFamily(selectedBlockId, e.target.value)
              }
              className="w-full h-9 lg:h-8 px-2.5 rounded-[8px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[16px] lg:text-[12px] text-[var(--dash-ink)] focus:outline-none focus:border-[var(--dash-brand)]"
            >
              {FONT_FAMILY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <span className="block text-[10.5px] text-[var(--dash-ink-tertiary)] mb-1">
                Size (px)
              </span>
              <div className="flex items-center h-9 lg:h-7 rounded-[8px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] overflow-hidden">
                <button
                  type="button"
                  aria-label="Decrease font size"
                  onClick={() =>
                    updateFontSize(
                      selectedBlockId,
                      activeBreakpoint,
                      Math.max(10, Math.round(currentSize) - 1),
                    )
                  }
                  className="w-9 lg:w-7 h-full flex items-center justify-center text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] transition-transform"
                >
                  <MinusIcon className="w-3 h-3" />
                </button>
                <input
                  type="number"
                  min={10}
                  max={120}
                  value={Math.round(currentSize)}
                  onChange={(e) => {
                    const n = parseFloat(e.target.value);
                    if (Number.isFinite(n)) {
                      updateFontSize(
                        selectedBlockId,
                        activeBreakpoint,
                        Math.max(10, Math.min(120, n)),
                      );
                    }
                  }}
                  className="w-full min-w-0 bg-[var(--dash-surface)] text-center text-[16px] lg:text-[11.5px] font-medium tabular-nums text-[var(--dash-ink)] outline-none"
                />
                <button
                  type="button"
                  aria-label="Increase font size"
                  onClick={() =>
                    updateFontSize(
                      selectedBlockId,
                      activeBreakpoint,
                      Math.min(120, Math.round(currentSize) + 1),
                    )
                  }
                  className="w-9 lg:w-7 h-full flex items-center justify-center text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] transition-transform"
                >
                  <PlusIcon className="w-3 h-3" />
                </button>
              </div>
            </div>

            <div>
              <span className="block text-[10.5px] text-[var(--dash-ink-tertiary)] mb-1">
                Style
              </span>
              <div className="grid grid-cols-3 gap-0.5 p-0.5 rounded-[8px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
                {(
                  [
                    { id: "bold", icon: BoldIcon, label: "Bold" },
                    { id: "italic", icon: ItalicIcon, label: "Italic" },
                    {
                      id: "underline",
                      icon: UnderlineIcon,
                      label: "Underline",
                    },
                  ] as const
                ).map(({ id: fmt, icon: Icon, label }) => {
                  const active = effectiveFormats.includes(fmt);
                  return (
                    <button
                      key={fmt}
                      type="button"
                      title={label}
                      aria-label={label}
                      onClick={() =>
                        setTextFormat(selectedBlockId, fmt, !active)
                      }
                      className={`h-8 lg:h-6 flex items-center justify-center rounded-[6px] transition-colors duration-150 ${
                        active
                          ? "bg-[var(--dash-brand)] text-white"
                          : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex-1">
              <span className="block text-[10.5px] text-[var(--dash-ink-tertiary)] mb-1">
                Alignment
              </span>
              <div className="grid grid-cols-3 gap-0.5 p-0.5 rounded-[8px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
                {(["left", "center", "right"] as const).map((a) => {
                  const Icon =
                    a === "left"
                      ? AlignLeftIcon
                      : a === "center"
                        ? AlignCenterIcon
                        : AlignRightIcon;
                  const active = currentAlign === a;
                  return (
                    <button
                      key={a}
                      type="button"
                      aria-label={`Align ${a}`}
                      onClick={() =>
                        updateTextAlign(selectedBlockId, activeBreakpoint, a)
                      }
                      className={`h-8 lg:h-6 flex items-center justify-center rounded-[6px] transition-colors duration-150 ${
                        active
                          ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                          : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="shrink-0">
              <span className="block text-[10.5px] text-[var(--dash-ink-tertiary)] mb-1 text-right">
                Color
              </span>
              <div className="h-9 lg:h-7 flex items-center justify-end">
                <ColorPickerPopover
                  label="Text color"
                  currentColor={currentHex}
                  onChange={(color) => updateTextColor(selectedBlockId, color)}
                />
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="p-3 rounded-[10px] border border-dashed border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-[8px] bg-[var(--dash-surface)] border border-[var(--dash-border)] flex items-center justify-center text-[var(--dash-brand)] shrink-0">
            <CaseSensitiveIcon className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <p className="text-[12px] font-medium text-[var(--dash-ink)]">
              Select any heading or copy block
            </p>
            <p className="text-[10.5px] text-[var(--dash-ink-tertiary)] truncate">
              Tap below or double-tap directly on canvas.
            </p>
          </div>
        </div>
      )}

      {/* Text blocks on this page */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="dash-overline">Text on this page</p>
          <span className="text-[10.5px] font-medium tabular-nums text-[var(--dash-ink-muted)]">
            {textNodes.length}
          </span>
        </div>

        <div className="space-y-1.5">
          {textNodes.map((node) => {
            const active = selectedBlockId === node.id;
            const hidden = Boolean(isHidden[node.id]);
            const runtimeMetrics = getNodeRuntimeMetrics(node.id);
            const runtimeDefault = runtimeMetrics?.defaultText;
            const nodeReadOnly = Boolean(
              node.readOnly || runtimeMetrics?.readOnly,
            );
            const preview = nodeReadOnly
              ? (runtimeDefault ?? "")
              : ((activeBreakpoint === "mobile"
                  ? mobileContent[node.id]
                  : undefined) ??
                content[node.id] ??
                runtimeDefault ??
                "");

            return (
              <button
                key={node.id}
                type="button"
                disabled={hidden}
                onClick={() => selectTextNode(node.id)}
                className={`w-full min-h-[44px] text-left px-2.5 py-2 rounded-[9px] border transition-colors duration-150 cursor-pointer disabled:opacity-50 ${
                  active
                    ? "border-[var(--dash-brand)] bg-[var(--dash-surface)]"
                    : "border-[var(--dash-border)] bg-[var(--dash-surface)] hover:border-[var(--dash-brand)] hover:bg-[var(--dash-surface-subtle)]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`text-[11.5px] truncate ${
                        active
                          ? "text-[var(--dash-ink)] font-semibold"
                          : "text-[var(--dash-ink)] font-medium"
                      }`}
                    >
                      {node.label}
                    </span>
                    {(node.kind === "button" || nodeReadOnly) && (
                      <span
                        className={`px-1.5 py-0.5 rounded border text-[9.5px] font-medium shrink-0 ${
                          active
                            ? "bg-[var(--dash-surface-inset)] border-[var(--dash-border)] text-[var(--dash-brand)]"
                            : "bg-[var(--dash-surface-inset)] border-[var(--dash-border)] text-[var(--dash-ink-tertiary)]"
                        }`}
                      >
                        {node.kind === "button" ? "Button" : "Dynamic"}
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] truncate shrink-0 text-[var(--dash-ink-tertiary)]">
                    {node.sectionLabel}
                  </span>
                </div>
                <p className="text-[10.5px] truncate mt-0.5 text-[var(--dash-ink-tertiary)]">
                  {hidden
                    ? "Hidden"
                    : preview || "Default template copy"}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
