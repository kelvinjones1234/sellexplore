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
import FloatingLabelInput from "@/src/components/floating-label-input";
import FloatingLabelSelect from "@/src/components/floating-label-select";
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
  const hasMobileCopyOverride = Boolean(
    selectedBlockId &&
      activeBreakpoint === "mobile" &&
      selectedBlockId in mobileContent,
  );
  const storedValue = selectedBlockId
    ? activeBreakpoint === "mobile" && selectedBlockId in mobileContent
      ? mobileContent[selectedBlockId]
      : content[selectedBlockId]
    : undefined;
  const activeValue = storedValue ?? metrics?.defaultText ?? "";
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
    <div className="space-y-6 pb-8">
      {/* Active Text Editor */}
      {selectedBlockId ? (
        <div className="p-3.5 rounded-[14px] border border-[var(--dash-brand-border)] bg-[var(--dash-brand-soft)]/35 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-[10px] font-medium uppercase tracking-[0.06em] text-[var(--dash-brand)]">
                Editing {activeBreakpoint}
              </span>
              <h3 className="text-[13px] font-semibold text-[var(--dash-ink)] truncate">
                {activeNodeMeta?.label || metrics?.label || selectedBlockId}
              </h3>
            </div>
            {onInspectSelection && (
              <button
                type="button"
                onClick={onInspectSelection}
                className="min-h-[36px] px-2.5 rounded-lg bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] text-[11.5px] font-medium text-[var(--dash-ink)] inline-flex items-center gap-1.5 shrink-0 active:scale-[0.96] transition-transform"
              >
                <EditIcon className="w-3.5 h-3.5 text-[var(--dash-brand)]" />
                <span>More</span>
              </button>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor={`text-panel-copy-${selectedBlockId}`}
                className="block text-[11px] font-medium text-[var(--dash-ink-secondary)]"
              >
                {activeBreakpoint === "mobile" ? "Mobile" : "Desktop"}{" "}
                {isSelectedButton ? "button label" : "text copy"}
              </label>
              {hasMobileCopyOverride && (
                <button
                  type="button"
                  onClick={() => clearMobileContent(selectedBlockId)}
                  className="text-[11px] font-medium text-[var(--dash-brand)] hover:underline"
                >
                  Use desktop copy
                </button>
              )}
            </div>
            <textarea
              id={`text-panel-copy-${selectedBlockId}`}
              rows={isSelectedButton ? 1 : 3}
              value={activeValue}
              placeholder={
                isSelectedButton
                  ? "Enter button label..."
                  : "Enter text for this block..."
              }
              onChange={(e) =>
                updateContent(selectedBlockId, e.target.value, activeBreakpoint)
              }
              className="w-full rounded-[10px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] px-3 py-2 text-[16px] lg:text-[13px] text-[var(--dash-ink)] placeholder:text-[var(--dash-ink-muted)] focus:outline-none focus:border-[var(--dash-brand)] resize-y"
            />
          </div>

          {supportsLink && (
            <FloatingLabelInput
              name={`text-panel-link-${selectedBlockId}`}
              placeholder="Button destination link"
              icon={<LinkIcon className="w-4 h-4" />}
              value={buttonLinks?.[selectedBlockId] || ""}
              onChange={(e) =>
                updateButtonLink(selectedBlockId, e.target.value)
              }
            />
          )}

          <FloatingLabelSelect
            name={`text-panel-font-${selectedBlockId}`}
            placeholder="Typeface"
            value={fontFamily[selectedBlockId] || ""}
            onChange={(val) => updateFontFamily(selectedBlockId, String(val))}
            options={FONT_FAMILY_OPTIONS}
          />

          <div className="grid grid-cols-2 gap-2">
            <div>
              <span className="block text-[10.5px] text-[var(--dash-ink-tertiary)] mb-1">
                Size (px)
              </span>
              <div className="flex items-center h-11 lg:h-8 rounded-[10px] bg-[var(--dash-surface)] border border-[var(--dash-border)] overflow-hidden">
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
                  className="w-10 lg:w-7 h-full flex items-center justify-center text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] transition-transform"
                >
                  <MinusIcon className="w-3.5 h-3.5" />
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
                  className="w-full min-w-0 bg-transparent text-center text-[16px] lg:text-[12px] font-medium tabular-nums text-[var(--dash-ink)] outline-none"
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
                  className="w-10 lg:w-7 h-full flex items-center justify-center text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] transition-transform"
                >
                  <PlusIcon className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div>
              <span className="block text-[10.5px] text-[var(--dash-ink-tertiary)] mb-1">
                Style
              </span>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-[10px] bg-[var(--dash-surface)] border border-[var(--dash-border)]">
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
                      className={`h-9 lg:h-6 flex items-center justify-center rounded-md transition-colors duration-150 ${
                        active
                          ? "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)]"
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
              <div className="grid grid-cols-3 gap-1 p-1 rounded-[10px] bg-[var(--dash-surface)] border border-[var(--dash-border)]">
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
                      className={`h-9 lg:h-6 flex items-center justify-center rounded-md transition-colors duration-150 ${
                        active
                          ? "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)]"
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
              <div className="h-11 lg:h-8 flex items-center justify-end">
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
        <div className="p-4 rounded-[14px] border border-dashed border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] flex items-start gap-3">
          <span className="w-9 h-9 rounded-[10px] bg-[var(--dash-surface)] border border-[var(--dash-border)] flex items-center justify-center text-[var(--dash-brand)] shrink-0">
            <CaseSensitiveIcon className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <p className="text-[12.5px] font-medium text-[var(--dash-ink)]">
              Tap a text block below
            </p>
            <p className="text-[11.5px] text-[var(--dash-ink-tertiary)] mt-0.5 leading-snug">
              Or tap any text directly on the canvas to edit copy, font, size,
              and color.
            </p>
          </div>
        </div>
      )}

      {/* Text blocks on this page */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <p className="dash-overline">Text on this page</p>
          <span className="text-[11px] font-medium tabular-nums text-[var(--dash-ink-muted)]">
            {textNodes.length}
          </span>
        </div>

        <div className="space-y-2">
          {textNodes.map((node) => {
            const active = selectedBlockId === node.id;
            const hidden = Boolean(isHidden[node.id]);
            const runtimeDefault = getNodeRuntimeMetrics(node.id)?.defaultText;
            const preview =
              (activeBreakpoint === "mobile"
                ? mobileContent[node.id]
                : undefined) ??
              content[node.id] ??
              runtimeDefault ??
              "";

            return (
              <button
                key={node.id}
                type="button"
                disabled={hidden}
                onClick={() => selectTextNode(node.id)}
                className={`w-full min-h-[52px] text-left px-3.5 py-2.5 rounded-[12px] border transition-colors duration-150 cursor-pointer disabled:opacity-50 ${
                  active
                    ? "border-[var(--dash-brand-border)] bg-[var(--dash-brand-soft)]"
                    : "border-[var(--dash-border)] bg-[var(--dash-surface)] hover:border-[var(--dash-border-strong)]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`text-[12.5px] font-medium truncate ${
                        active
                          ? "text-[var(--dash-brand)]"
                          : "text-[var(--dash-ink)]"
                      }`}
                    >
                      {node.label}
                    </span>
                    {node.kind === "button" && (
                      <span className="px-1.5 py-0.5 rounded bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[9.5px] font-medium text-[var(--dash-ink-tertiary)] shrink-0">
                        Button
                      </span>
                    )}
                  </div>
                  <span className="text-[10.5px] text-[var(--dash-ink-tertiary)] truncate shrink-0">
                    {node.sectionLabel}
                  </span>
                </div>
                <p className="text-[11.5px] text-[var(--dash-ink-tertiary)] truncate mt-0.5">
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
