"use client";

import {
  EditIcon,
  RefreshCwIcon,
} from "@/src/components/icons";
import { getOS2SectionDynamicSchema } from "@/src/builder/os2/os2-store-bridge";
import { useBuilderStore } from "@/src/builder/store/use-builder-store";
import { getIconComponent, getIconEntry } from "@/src/builder/icon-registry";
import { getTemplateManifest } from "@/src/templates/manifests";
import { isOS2Manifest, type SectionSchema } from "@/src/templates/template.types";

interface ElementsPanelProps {
  activePage: string;
  onInspectSelection?: () => void;
}

const KIND_BADGE: Record<string, string> = {
  heading: "Heading",
  text: "Text",
  button: "Button",
  icon: "Icon",
};

export default function ElementsPanel({
  activePage,
  onInspectSelection,
}: ElementsPanelProps) {
  const os2Mode = useBuilderStore((s) => s.os2Mode);
  const os2HeaderGroup = useBuilderStore((s) => s.os2HeaderGroup);
  const os2FooterGroup = useBuilderStore((s) => s.os2FooterGroup);
  const os2PagesByKey = useBuilderStore((s) => s.os2PagesByKey);
  const activePageKey = useBuilderStore((s) => s.activePageKey);
  const pageSections = useBuilderStore((s) => s.pageSections);
  const activeTemplateId = useBuilderStore((s) => s.activeTemplateId);
  const content = useBuilderStore((s) => s.content);
  const mobileContent = useBuilderStore((s) => s.mobileContent);
  const iconProps = useBuilderStore((s) => s.iconProps);
  const activeBreakpoint = useBuilderStore((s) => s.activeBreakpoint);
  const selectedBlockId = useBuilderStore((s) => s.selectedBlockId);
  const selectedOS2Block = useBuilderStore((s) => s.selectedOS2Block);
  const isHidden = useBuilderStore((s) => s.isHidden);
  const setSelectedBlockId = useBuilderStore((s) => s.setSelectedBlockId);
  const setSelectedSectionId = useBuilderStore((s) => s.setSelectedSectionId);
  const setSelectedOS2Block = useBuilderStore((s) => s.setSelectedOS2Block);
  const setIsEditingText = useBuilderStore((s) => s.setIsEditingText);
  const restoreElement = useBuilderStore((s) => s.restoreElement);
  const restoreAllElements = useBuilderStore((s) => s.restoreAllElements);

  const manifest = getTemplateManifest(activeTemplateId);

  let groups: SectionSchema[] = [];
  const os2BlockGroups: {
    scope: "header" | "page" | "footer";
    sectionId: string;
    sectionLabel: string;
    blocks: { blockId: string; label: string; kind: string; preview: string }[];
  }[] = [];

  if (os2Mode && isOS2Manifest(manifest)) {
    const activeContainer = os2PagesByKey[activePageKey]?.templateJson;
    const scopePairs = [
      { scope: "page" as const, container: activeContainer },
      { scope: "footer" as const, container: os2FooterGroup },
      { scope: "header" as const, container: os2HeaderGroup },
    ];
    for (const { scope, container } of scopePairs) {
      if (!container) continue;
      for (const secId of container.order) {
        const inst = container.sections[secId];
        if (!inst) continue;
        const dyn = getOS2SectionDynamicSchema(secId, inst, manifest);
        if (dyn && dyn.editableNodes.length > 0) {
          groups.push(dyn);
        }
        if (inst.blocks && inst.blockOrder && inst.blockOrder.length > 0) {
          const blkList: {
            blockId: string;
            label: string;
            kind: string;
            preview: string;
          }[] = [];
          for (const bId of inst.blockOrder) {
            const b = inst.blocks[bId];
            if (!b) continue;
            const bSchema = dyn?.os2Schema?.blocks?.find(
              (bs) => bs.type === b.type,
            );
            const rawPreview =
              (typeof b.settings.text === "string" && b.settings.text) ||
              (typeof b.settings.label === "string" && b.settings.label) ||
              (typeof b.settings.title === "string" && b.settings.title) ||
              "";
            blkList.push({
              blockId: bId,
              label: bSchema?.name ?? b.type,
              kind: b.type,
              preview: rawPreview,
            });
          }
          if (blkList.length > 0) {
            os2BlockGroups.push({
              scope,
              sectionId: secId,
              sectionLabel: dyn?.label ?? secId,
              blocks: blkList,
            });
          }
        }
      }
    }
  } else {
    const sectionIds = manifest.getPageSectionIds(activePage, pageSections);
    groups = sectionIds
      .map((id) => manifest.sectionSchemas[id])
      .filter((schema): schema is SectionSchema =>
        Boolean(schema && schema.editableNodes.length > 0),
      );
  }

  const hiddenElementIds = Object.entries(isHidden)
    .filter(([, hidden]) => Boolean(hidden))
    .map(([id]) => id);

  const handleSelectElement = (nodeId: string, openInspector = false) => {
    setSelectedBlockId(nodeId);
    setSelectedSectionId(null);
    setIsEditingText(false);
    const el = document.querySelector(`[data-layout-node="${nodeId}"]`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    if (openInspector) onInspectSelection?.();
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="space-y-1">
        <p className="dash-overline">Page elements</p>
        <p className="dash-caption">
          Tap any heading, copy block, or button to highlight and edit it.
        </p>
      </div>

      {groups.length === 0 && os2BlockGroups.length === 0 ? (
        <div className="p-4 rounded-[12px] border border-dashed border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] text-center">
          <p className="text-[12.5px] font-medium text-[var(--dash-ink-secondary)]">
            No editable blocks on this page yet.
          </p>
          <p className="text-[11.5px] text-[var(--dash-ink-tertiary)] mt-1">
            Use the Sections or Media tools to customize layout and imagery.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {groups.map((schema) => (
            <div key={schema.id} className="space-y-2">
              <div className="flex items-center justify-between px-0.5">
                <span className="text-[11px] font-medium uppercase tracking-[0.05em] text-[var(--dash-ink-tertiary)]">
                  {schema.label}
                </span>
                <span className="text-[11px] font-medium tabular-nums text-[var(--dash-ink-muted)]">
                  {schema.editableNodes.length}
                </span>
              </div>

              <div className="space-y-2">
                {schema.editableNodes.map((node) => {
                  const isSelected = selectedBlockId === node.id;
                  const nodeHidden = Boolean(isHidden[node.id]);
                  const isIconNode = node.kind === "icon";
                  const resolvedIconKey = isIconNode
                    ? (iconProps?.[node.id]?.name ??
                      node.defaultIconName ??
                      "sparkles")
                    : undefined;
                  const IconGlyph = isIconNode
                    ? getIconComponent(resolvedIconKey, node.defaultIconName)
                    : null;
                  const iconEntry = isIconNode
                    ? getIconEntry(resolvedIconKey)
                    : undefined;
                  const previewCopy = isIconNode
                    ? iconEntry?.label || resolvedIconKey || "Icon"
                    : (activeBreakpoint === "mobile"
                        ? mobileContent[node.id]
                        : undefined) ??
                      content[node.id] ??
                      "";

                  return (
                    <div
                      key={node.id}
                      className={`min-h-[48px] flex items-center gap-2 px-3.5 py-2.5 rounded-[12px] border transition-colors duration-150 ${
                        isSelected
                          ? "border-[var(--dash-brand-border)] bg-[var(--dash-brand-soft)]"
                          : "border-[var(--dash-border)] bg-[var(--dash-surface)] hover:border-[var(--dash-border-strong)]"
                      }`}
                    >
                      {isIconNode && IconGlyph && (
                        <span className="w-8 h-8 rounded-[9px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] inline-flex items-center justify-center text-[var(--dash-ink-secondary)] shrink-0">
                          <IconGlyph className="w-4 h-4" />
                        </span>
                      )}
                      <button
                        type="button"
                        disabled={nodeHidden}
                        onClick={() => handleSelectElement(node.id, false)}
                        className="flex-1 min-w-0 text-left cursor-pointer disabled:cursor-default"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-[13px] font-medium truncate ${
                              nodeHidden
                                ? "line-through text-[var(--dash-ink-muted)]"
                                : isSelected
                                  ? "text-[var(--dash-brand)]"
                                  : "text-[var(--dash-ink)]"
                            }`}
                          >
                            {node.label}
                          </span>
                          <span className="px-1.5 py-0.5 rounded-[6px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[10px] font-medium text-[var(--dash-ink-tertiary)] shrink-0">
                            {KIND_BADGE[node.kind] || node.kind}
                          </span>
                        </div>
                        <p className="text-[11.5px] text-[var(--dash-ink-tertiary)] truncate mt-0.5">
                          {nodeHidden
                            ? "Hidden on storefront"
                            : previewCopy || "Using template default"}
                        </p>
                      </button>

                      {nodeHidden ? (
                        <button
                          type="button"
                          onClick={() => restoreElement(node.id)}
                          className="min-h-[44px] lg:min-h-0 px-3 lg:px-2.5 py-1.5 rounded-[10px] bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] border border-[var(--dash-brand-border)] text-[12px] font-medium shrink-0 active:scale-[0.96] transition-transform"
                        >
                          Restore
                        </button>
                      ) : (
                        onInspectSelection && (
                          <button
                            type="button"
                            onClick={() => handleSelectElement(node.id, true)}
                            aria-label={`Edit ${node.label}`}
                            title={`Edit ${node.label}`}
                            className="min-w-[44px] min-h-[44px] lg:min-w-0 lg:min-h-0 lg:w-8 lg:h-8 rounded-[10px] inline-flex items-center justify-center bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-brand)] hover:border-[var(--dash-brand-border)] shrink-0 active:scale-[0.96] transition-[color,border-color,transform] duration-150"
                          >
                            <EditIcon className="w-4 h-4 lg:w-3.5 lg:h-3.5" />
                          </button>
                        )
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          {os2BlockGroups.map((blkGroup) => (
            <div key={blkGroup.sectionId} className="space-y-2">
              <div className="flex items-center justify-between px-0.5">
                <span className="text-[11px] font-medium uppercase tracking-[0.05em] text-[var(--dash-ink-tertiary)]">
                  {blkGroup.sectionLabel}
                </span>
                <span className="text-[11px] font-medium tabular-nums text-[var(--dash-ink-muted)]">
                  {blkGroup.blocks.length}
                </span>
              </div>
              <div className="space-y-2">
                {blkGroup.blocks.map((blk) => {
                  const isSelected =
                    selectedOS2Block?.scope === blkGroup.scope &&
                    selectedOS2Block?.sectionId === blkGroup.sectionId &&
                    selectedOS2Block?.blockId === blk.blockId;
                  return (
                    <button
                      key={blk.blockId}
                      type="button"
                      onClick={() => {
                        setSelectedOS2Block({
                          scope: blkGroup.scope,
                          sectionId: blkGroup.sectionId,
                          blockId: blk.blockId,
                        });
                        const el = document.querySelector(
                          `[data-os2-target="${blkGroup.scope}:${blkGroup.sectionId}:${blk.blockId}"]`,
                        );
                        el?.scrollIntoView({ behavior: "smooth", block: "center" });
                        onInspectSelection?.();
                      }}
                      className={`w-full min-h-[48px] px-3.5 py-2.5 rounded-[12px] border text-left transition-colors duration-150 cursor-pointer ${
                        isSelected
                          ? "border-[var(--dash-brand-border)] bg-[var(--dash-brand-soft)]"
                          : "border-[var(--dash-border)] bg-[var(--dash-surface)] hover:border-[var(--dash-border-strong)]"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[13px] font-medium truncate ${
                            isSelected
                              ? "text-[var(--dash-brand)]"
                              : "text-[var(--dash-ink)]"
                          }`}
                        >
                          {blk.label}
                        </span>
                        <span className="px-1.5 py-0.5 rounded-[6px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[10px] font-medium text-[var(--dash-ink-tertiary)] shrink-0">
                          {blk.kind}
                        </span>
                      </div>
                      <p className="text-[11.5px] text-[var(--dash-ink-tertiary)] truncate mt-0.5">
                        {blk.preview || "Configure in Inspector"}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {hiddenElementIds.length > 0 && (
        <div className="pt-4 border-t border-[var(--dash-border)] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="dash-overline">Hidden elements</p>
            <button
              type="button"
              onClick={restoreAllElements}
              className="min-h-[36px] px-2.5 rounded-lg text-[11.5px] font-medium text-[var(--dash-brand)] hover:bg-[var(--dash-brand-soft)] inline-flex items-center gap-1 transition-colors"
            >
              <RefreshCwIcon className="w-3 h-3" strokeWidth={1.75} />
              <span>Restore all</span>
            </button>
          </div>
          <div className="space-y-1.5">
            {hiddenElementIds.map((id) => (
              <div
                key={id}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-[10px] bg-[var(--dash-surface-subtle)] text-[12px]"
              >
                <span className="truncate font-mono text-[11px] text-[var(--dash-ink-secondary)]">
                  {id}
                </span>
                <button
                  type="button"
                  onClick={() => restoreElement(id)}
                  className="min-h-[36px] px-2.5 rounded-lg text-[11.5px] font-medium text-[var(--dash-brand)] hover:bg-[var(--dash-brand-soft)] shrink-0"
                >
                  Restore
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
