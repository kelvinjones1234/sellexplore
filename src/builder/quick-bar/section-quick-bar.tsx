"use client";

import {
  ChevronDownIcon,
  CopyIcon,
  EyeIcon,
  EyeOffIcon,
  ImageIcon,
  Trash2Icon,
} from "@/src/components/icons";
import {
  getOS2SectionDynamicSchema,
  resolveOS2SubSectionSchema,
} from "@/src/builder/os2/os2-store-bridge";
import { useBuilderStore } from "@/src/builder/store/use-builder-store";
import type { OS2EditableImageTarget } from "@/src/storefront-core/os2/editor-context";
import { getTemplateManifest } from "@/src/templates/manifests";
import type { OS2PageTemplateJson, OS2Scope } from "@/src/templates/os2.types";
import { isOS2Manifest } from "@/src/templates/template.types";
import {
  QuickBarCloseButton,
  QuickBarDivider,
  QuickBarEditButton,
  QuickBarShell,
} from "./quick-bar-shared";

const EMPTY_OS2_PAGE: OS2PageTemplateJson = { sections: {}, order: [] };

interface SectionQuickBarProps {
  selectedSectionId: string;
  onOpenInspector?: () => void;
  onOpenImageEditor?: (target: OS2EditableImageTarget | null) => void;
}

export default function SectionQuickBar({
  selectedSectionId,
  onOpenInspector,
  onOpenImageEditor,
}: SectionQuickBarProps) {
  const os2Mode = useBuilderStore((s) => s.os2Mode);
  const os2HeaderGroup = useBuilderStore((s) => s.os2HeaderGroup);
  const os2FooterGroup = useBuilderStore((s) => s.os2FooterGroup);
  const os2PagesByKey = useBuilderStore((s) => s.os2PagesByKey);
  const activePageKey = useBuilderStore((s) => s.activePageKey);
  const pageSections = useBuilderStore((s) => s.pageSections);
  const activeTemplateId = useBuilderStore((s) => s.activeTemplateId);

  const setSelectedSectionId = useBuilderStore((s) => s.setSelectedSectionId);
  const moveSection = useBuilderStore((s) => s.moveSection);
  const toggleSectionHidden = useBuilderStore((s) => s.toggleSectionHidden);
  const moveOS2Section = useBuilderStore((s) => s.moveOS2Section);
  const duplicateOS2Section = useBuilderStore((s) => s.duplicateOS2Section);
  const toggleOS2SectionDisabled = useBuilderStore(
    (s) => s.toggleOS2SectionDisabled,
  );
  const removeOS2Section = useBuilderStore((s) => s.removeOS2Section);

  const manifest = getTemplateManifest(activeTemplateId);
  const os2Manifest = os2Mode && isOS2Manifest(manifest) ? manifest : null;
  const pageTemplate =
    os2PagesByKey[activePageKey]?.templateJson ?? EMPTY_OS2_PAGE;

  let sectionLabel: string;
  let index: number;
  let orderLength: number;
  let canReorder: boolean;
  let canDuplicate = false;
  let canDelete = false;
  let isHidden = false;
  let canToggleHide: boolean;
  let onMove: (dir: -1 | 1) => void;
  let onDuplicate: (() => void) | undefined;
  let onToggleHide: () => void;
  let onDelete: (() => void) | undefined;
  let imageTarget: OS2EditableImageTarget | null = null;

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
    sectionLabel = dyn?.label || subSchema?.label || selectedSectionId;
    const order = scopeContainer?.order ?? [];
    index = order.indexOf(selectedSectionId);
    orderLength = order.length;
    canReorder = Boolean(
      scope && dyn?.reorderable && index !== -1 && orderLength > 1,
    );
    canDuplicate = Boolean(scope === "page" && dyn?.duplicatable);
    canDelete = Boolean(
      scope === "page" && orderLength > 1 && dyn?.removable !== false,
    );
    isHidden = Boolean(inst?.disabled);
    canToggleHide =
      selectedSectionId !== "navbar-1" && inst?.type !== "header-navbar";

    onMove = (dir) => {
      if (scope) moveOS2Section(scope, index, index + dir);
    };
    onDuplicate =
      canDuplicate && scope
        ? () => duplicateOS2Section(scope, selectedSectionId, os2Manifest)
        : undefined;
    onToggleHide = () => {
      if (scope && inst) {
        toggleOS2SectionDisabled(scope, selectedSectionId);
      } else {
        toggleSectionHidden(selectedSectionId);
      }
    };
    onDelete =
      canDelete && scope
        ? () => removeOS2Section(scope, selectedSectionId)
        : undefined;

    if (dyn && scope) {
      const bgMediaCtrl = dyn.controls.find((c) => c.type === "backgroundMedia");
      if (bgMediaCtrl && bgMediaCtrl.type === "backgroundMedia") {
        imageTarget = {
          scope,
          sectionId: selectedSectionId,
          settingKey: "backgroundImages",
          label: bgMediaCtrl.label || `${sectionLabel} Image`,
          mode: "multi",
          maxImages: bgMediaCtrl.maxImages ?? 3,
          allowAnimation: Boolean(bgMediaCtrl.allowAnimation),
        };
      } else {
        const pickerField = dyn.os2Schema?.settings.find(
          (s) => s.type === "image_picker",
        );
        if (pickerField) {
          imageTarget = {
            scope,
            sectionId: selectedSectionId,
            settingKey: pickerField.id,
            label: pickerField.label || `${sectionLabel} Image`,
            mode: "single",
            defaultUrl:
              typeof pickerField.default === "string"
                ? pickerField.default
                : undefined,
          };
        }
      }
    } else if (subSchema) {
      const bgMediaCtrl = subSchema.controls.find(
        (c) => c.type === "backgroundMedia",
      );
      if (bgMediaCtrl && bgMediaCtrl.type === "backgroundMedia") {
        let parentScope: OS2Scope = "page";
        let parentSectionId = selectedSectionId;
        for (const [sc, container] of [
          ["header", os2HeaderGroup],
          ["page", pageTemplate],
          ["footer", os2FooterGroup],
        ] as const) {
          for (const secId of container.order) {
            const parentDyn = getOS2SectionDynamicSchema(
              secId,
              container.sections[secId],
              os2Manifest,
            );
            if (parentDyn?.subSections?.some((sub) => sub.id === selectedSectionId)) {
              parentScope = sc;
              parentSectionId = secId;
              break;
            }
          }
        }
        imageTarget = {
          scope: parentScope,
          sectionId: parentSectionId,
          subSectionId: selectedSectionId,
          settingKey: "backgroundImages",
          label: sectionLabel,
          mode: "multi",
          maxImages: bgMediaCtrl.maxImages ?? 3,
          allowAnimation: Boolean(bgMediaCtrl.allowAnimation),
        };
      }
    }
  } else {
    const schema = manifest.sectionSchemas[selectedSectionId];
    sectionLabel = schema?.label || selectedSectionId;
    const homeSections = pageSections.home ?? [];
    index = homeSections.indexOf(selectedSectionId);
    orderLength = homeSections.length;
    canReorder = Boolean(schema?.reorderable && index !== -1);
    canToggleHide = selectedSectionId !== "navbar-1";

    onMove = (dir) => moveSection("home", index, index + dir);
    onToggleHide = () => toggleSectionHidden(selectedSectionId);
  }

  return (
    <QuickBarShell>
      <span className="px-1.5 text-[11.5px] font-semibold text-[var(--dash-ink)] max-w-[130px] truncate shrink-0">
        {sectionLabel}
      </span>

      {canReorder && (
        <>
          <QuickBarDivider />
          <button
            type="button"
            disabled={index <= 0}
            onClick={() => onMove(-1)}
            title="Move section up"
            aria-label="Move section up"
            className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-inset)] hover:text-[var(--dash-ink)] disabled:opacity-35 active:scale-[0.96] transition-[background-color,color,transform] duration-150"
          >
            <ChevronDownIcon className="w-3.5 h-3.5 rotate-180" />
          </button>
          <button
            type="button"
            disabled={index >= orderLength - 1}
            onClick={() => onMove(1)}
            title="Move section down"
            aria-label="Move section down"
            className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-inset)] hover:text-[var(--dash-ink)] disabled:opacity-35 active:scale-[0.96] transition-[background-color,color,transform] duration-150"
          >
            <ChevronDownIcon className="w-3.5 h-3.5" />
          </button>
        </>
      )}

      {(canDuplicate || canToggleHide || canDelete || !os2Manifest) && (
        <QuickBarDivider />
      )}

      {onDuplicate && (
        <button
          type="button"
          onClick={onDuplicate}
          title="Duplicate section"
          aria-label="Duplicate section"
          className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-inset)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
        >
          <CopyIcon className="w-3.5 h-3.5" />
        </button>
      )}

      {canToggleHide && (
        <button
          type="button"
          onClick={onToggleHide}
          title={
            os2Manifest
              ? isHidden
                ? "Show section"
                : "Hide section"
              : "Hide or show section"
          }
          aria-label="Toggle section visibility"
          className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-inset)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
        >
          {isHidden ? (
            <EyeIcon className="w-3.5 h-3.5" />
          ) : (
            <EyeOffIcon className="w-3.5 h-3.5" />
          )}
        </button>
      )}

      {imageTarget && onOpenImageEditor && (
        <button
          type="button"
          data-os2-image-trigger="true"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            onOpenImageEditor({
              ...imageTarget,
              anchorRect: {
                top: r.top,
                left: r.left,
                width: r.width,
                height: r.height,
              },
            });
          }}
          title={`Edit ${imageTarget.label}`}
          aria-label={`Edit ${imageTarget.label}`}
          className="h-8 sm:h-7 px-2 rounded-[7px] inline-flex items-center gap-1 text-[11px] font-medium border border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] text-[var(--dash-ink)] hover:border-[var(--dash-brand)] hover:text-[var(--dash-brand)] shrink-0 active:scale-[0.96] transition-[border-color,color,transform] duration-150 cursor-pointer"
        >
          <ImageIcon className="w-3.5 h-3.5 shrink-0" />
          <span>Image</span>
        </button>
      )}

      {onOpenInspector && <QuickBarEditButton onClick={onOpenInspector} />}

      {onDelete && (
        <span className="ml-0.5 pl-1 border-l border-[var(--dash-border)] inline-flex items-center shrink-0">
          <button
            type="button"
            onClick={onDelete}
            title="Remove section"
            aria-label="Remove section"
            className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-danger)] hover:bg-[var(--dash-danger)] hover:text-white active:scale-[0.96] transition-[background-color,color,transform] duration-150"
          >
            <Trash2Icon className="w-3.5 h-3.5" />
          </button>
        </span>
      )}

      <QuickBarCloseButton
        title="Deselect section"
        onClick={() => setSelectedSectionId(null)}
      />
    </QuickBarShell>
  );
}
