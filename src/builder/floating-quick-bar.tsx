"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import {
  getNodeRuntimeMetrics,
  subscribeNodeRuntime,
} from "@/src/builder/store/node-runtime-registry";
import { useBuilderStore } from "@/src/builder/store/use-builder-store";
import type { OS2EditableImageTarget } from "@/src/storefront-core/os2/editor-context";
import { getTemplateManifest } from "@/src/templates/manifests";
import { isOS2Manifest } from "@/src/templates/template.types";
import ElementQuickBar from "./quick-bar/element-quick-bar";
import IconQuickBar from "./quick-bar/icon-quick-bar";
import OS2BlockQuickBar from "./quick-bar/os2-block-quick-bar";
import SectionQuickBar from "./quick-bar/section-quick-bar";

interface FloatingQuickBarProps {
  onOpenInspector?: () => void;
  onOpenImageEditor?: (target: OS2EditableImageTarget | null) => void;
}

export default function FloatingQuickBar({
  onOpenInspector,
  onOpenImageEditor,
}: FloatingQuickBarProps) {
  const selectedBlockId = useBuilderStore((s) => s.selectedBlockId);
  const selectedSectionId = useBuilderStore((s) => s.selectedSectionId);
  const selectedOS2Block = useBuilderStore((s) => s.selectedOS2Block);
  const os2Mode = useBuilderStore((s) => s.os2Mode);
  const activeTemplateId = useBuilderStore((s) => s.activeTemplateId);
  const pendingIconPickerId = useBuilderStore((s) => s.pendingIconPickerId);
  const requestOpenIconPicker = useBuilderStore(
    (s) => s.requestOpenIconPicker,
  );

  const [iconPickerOpenForId, setIconPickerOpenForId] = useState<string | null>(
    null,
  );

  useEffect(() => {
    const handleOpenPicker = (e: Event) => {
      const detail = (e as CustomEvent<{ id?: string }>).detail;
      if (detail?.id) {
        setIconPickerOpenForId(detail.id);
      }
    };
    window.addEventListener("builder:open-icon-picker", handleOpenPicker);
    return () =>
      window.removeEventListener("builder:open-icon-picker", handleOpenPicker);
  }, []);

  useEffect(() => {
    if (iconPickerOpenForId && iconPickerOpenForId !== selectedBlockId) {
      const raf = requestAnimationFrame(() => setIconPickerOpenForId(null));
      return () => cancelAnimationFrame(raf);
    }
  }, [iconPickerOpenForId, selectedBlockId]);

  const metrics = useSyncExternalStore(
    subscribeNodeRuntime,
    () => (selectedBlockId ? getNodeRuntimeMetrics(selectedBlockId) : undefined),
    () => undefined,
  );

  const manifest = getTemplateManifest(activeTemplateId);
  const os2Manifest = os2Mode && isOS2Manifest(manifest) ? manifest : null;

  if (!selectedBlockId && !selectedOS2Block && selectedSectionId) {
    return (
      <SectionQuickBar
        key={selectedSectionId}
        selectedSectionId={selectedSectionId}
        onOpenInspector={onOpenInspector}
        onOpenImageEditor={onOpenImageEditor}
      />
    );
  }

  if (os2Manifest && !selectedBlockId && selectedOS2Block) {
    const os2Key = `${selectedOS2Block.scope}:${selectedOS2Block.sectionId}:${selectedOS2Block.blockId}`;
    return (
      <OS2BlockQuickBar
        key={os2Key}
        selectedOS2Block={selectedOS2Block}
        os2Manifest={os2Manifest}
        onOpenInspector={onOpenInspector}
        onOpenImageEditor={onOpenImageEditor}
      />
    );
  }

  if (!selectedBlockId) return null;

  const effectiveIconPickerOpen =
    iconPickerOpenForId === selectedBlockId ||
    pendingIconPickerId === selectedBlockId;

  const handleIconPickerOpenChange = (open: boolean) => {
    setIconPickerOpenForId(open ? selectedBlockId : null);
    if (pendingIconPickerId) {
      requestOpenIconPicker(null);
    }
  };

  if (metrics?.kind === "icon") {
    return (
      <IconQuickBar
        key={selectedBlockId}
        selectedBlockId={selectedBlockId}
        metrics={metrics}
        iconPickerOpen={effectiveIconPickerOpen}
        onIconPickerOpenChange={handleIconPickerOpenChange}
        onOpenInspector={onOpenInspector}
      />
    );
  }

  return (
    <ElementQuickBar
      key={selectedBlockId}
      selectedBlockId={selectedBlockId}
      metrics={metrics}
      iconPickerOpen={effectiveIconPickerOpen}
      onIconPickerOpenChange={handleIconPickerOpenChange}
      onOpenInspector={onOpenInspector}
    />
  );
}
