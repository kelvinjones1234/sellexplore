"use client";

import React, { useState } from "react";
import {
  ImageIcon,
  Loader2Icon,
  PlusIcon,
  Trash2Icon,
  UploadIcon,
} from "@/src/components/icons";
import FloatingLabelInput from "@/src/components/floating-label-input";
import FloatingLabelSelect from "@/src/components/floating-label-select";
import { useBuilderStore } from "@/src/builder/store/use-builder-store";
import {
  getOS2ActiveMediaSectionIds,
  getOS2SectionDynamicSchema,
  resolveOS2SubSectionSchema,
} from "@/src/builder/os2/os2-store-bridge";
import { getTemplateManifest } from "@/src/templates/manifests";
import { OVERLAY_OPTIONS } from "@/src/storefront-core/overlay-presets";
import { useToast } from "@/src/context/toast-context";
import type {
  OS2PageTemplateJson,
  OS2SectionInstance,
} from "@/src/templates/os2.types";
import {
  isOS2Manifest,
  type SectionSchema,
} from "@/src/templates/template.types";

interface MediaPanelProps {
  activePage: string;
}

const EMPTY_PROPS: Record<string, unknown> = {};
const EMPTY_OS2_PAGE: OS2PageTemplateJson = { sections: {}, order: [] };

export default function MediaPanel({ activePage }: MediaPanelProps) {
  const { showToast } = useToast();
  const pageSections = useBuilderStore((s) => s.pageSections);
  const activeTemplateId = useBuilderStore((s) => s.activeTemplateId);
  const selectedSectionId = useBuilderStore((s) => s.selectedSectionId);
  const sectionPropsMap = useBuilderStore((s) => s.sectionProps);
  const updateSectionProp = useBuilderStore((s) => s.updateSectionProp);
  const setSelectedSectionId = useBuilderStore((s) => s.setSelectedSectionId);

  const os2Mode = useBuilderStore((s) => s.os2Mode);
  const os2HeaderGroup = useBuilderStore((s) => s.os2HeaderGroup);
  const os2FooterGroup = useBuilderStore((s) => s.os2FooterGroup);
  const os2PagesByKey = useBuilderStore((s) => s.os2PagesByKey);
  const activePageKey = useBuilderStore((s) => s.activePageKey);

  const manifest = getTemplateManifest(activeTemplateId);
  const os2Manifest = os2Mode && isOS2Manifest(manifest) ? manifest : null;
  const pageTemplate =
    os2PagesByKey[activePageKey]?.templateJson ?? EMPTY_OS2_PAGE;
  const mediaSectionIds = os2Manifest
    ? getOS2ActiveMediaSectionIds(
        os2HeaderGroup,
        pageTemplate,
        os2FooterGroup,
        os2Manifest,
      )
    : manifest.getMediaSectionIds(activePage, pageSections);
  const [targetSectionId, setTargetSectionId] = useState<string>(
    mediaSectionIds[0] || "",
  );
  const [targetImageSettingId, setTargetImageSettingId] = useState<string>("");
  const [isAddingUrl, setIsAddingUrl] = useState(false);
  const [newImageUrl, setNewImageUrl] = useState("");
  const [isUploading, setIsUploading] = useState(false);

  const findOS2Instance = (id: string): OS2SectionInstance | undefined =>
    pageTemplate.sections[id] ??
    os2HeaderGroup.sections[id] ??
    os2FooterGroup.sections[id];

  const resolveMediaSchema = (id: string): SectionSchema | null | undefined => {
    if (!os2Manifest) {
      return manifest.sectionSchemas[id];
    }
    const directInst = findOS2Instance(id);
    if (directInst) {
      return getOS2SectionDynamicSchema(id, directInst, os2Manifest);
    }
    return resolveOS2SubSectionSchema(id, os2Manifest, {
      headerGroup: os2HeaderGroup,
      pageTemplate,
      footerGroup: os2FooterGroup,
    });
  };

  const selectedDyn =
    os2Manifest && selectedSectionId
      ? getOS2SectionDynamicSchema(
          selectedSectionId,
          findOS2Instance(selectedSectionId),
          os2Manifest,
        )
      : null;
  const selectedSubFirst = selectedSectionId
    ? os2Manifest
      ? selectedDyn?.subSections?.[0]?.id
      : manifest.sectionSchemas[selectedSectionId]?.subSections?.[0]?.id
    : undefined;
  const mappedSelection =
    selectedSubFirst && mediaSectionIds.includes(selectedSubFirst)
      ? selectedSubFirst
      : selectedSectionId === "about-gallery" &&
          mediaSectionIds.includes("about-gallery-0")
        ? "about-gallery-0"
        : selectedSectionId;

  if (mediaSectionIds.length === 0) {
    return (
      <div className="p-4 rounded-[14px] border border-dashed border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] space-y-2">
        <div className="w-10 h-10 rounded-[12px] bg-[var(--dash-surface)] border border-[var(--dash-border)] flex items-center justify-center text-[var(--dash-brand)]">
          <ImageIcon className="w-5 h-5" />
        </div>
        <h3 className="text-[13px] font-semibold text-[var(--dash-ink)]">
          Catalog-driven imagery
        </h3>
        <p className="text-[12px] text-[var(--dash-ink-secondary)] leading-relaxed">
          Product gallery photos are pulled directly from each item in your
          store catalog. Manage product images anytime under{" "}
          <span className="font-medium text-[var(--dash-ink)]">
            Dashboard → Products
          </span>
          .
        </p>
      </div>
    );
  }

  const activeId =
    mappedSelection && mediaSectionIds.includes(mappedSelection)
      ? mappedSelection
      : mediaSectionIds.includes(targetSectionId)
        ? targetSectionId
        : mediaSectionIds[0];
  const resolvedDyn = os2Manifest
    ? getOS2SectionDynamicSchema(activeId, findOS2Instance(activeId), os2Manifest)
    : null;
  const schema = resolveMediaSchema(activeId);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sectionProps = (sectionPropsMap[activeId] || EMPTY_PROPS) as Record<string, any>;

  const mediaControl = schema?.controls.find(
    (c) => c.type === "backgroundMedia",
  );
  const overlayControl = schema?.controls.find((c) => c.type === "overlay");
  const os2ImageSettings =
    !mediaControl && os2Mode && resolvedDyn?.os2Schema
      ? resolvedDyn.os2Schema.settings.filter(
          (s) => s.type === "image_picker" || s.type === "image_list",
        )
      : [];
  const activeImageSetting =
    os2ImageSettings.find((s) => s.id === targetImageSettingId) ??
    os2ImageSettings[0];
  const isSinglePickerMode =
    !mediaControl && activeImageSetting?.type === "image_picker";
  const isImageListMode =
    !mediaControl && activeImageSetting?.type === "image_list";
  const activePropKey = activeImageSetting?.id ?? "backgroundImages";

  const maxImages = mediaControl
    ? mediaControl.type === "backgroundMedia"
      ? (mediaControl.maxImages ?? 3)
      : 3
    : isSinglePickerMode
      ? 1
      : 6;
  const allowAnimation =
    mediaControl && mediaControl.type === "backgroundMedia"
      ? Boolean(mediaControl.allowAnimation)
      : false;
  const allowOpacity =
    overlayControl && overlayControl.type === "overlay"
      ? Boolean(overlayControl.allowOpacity)
      : true;

  const rawSettingValue = activeImageSetting
    ? sectionProps[activePropKey]
    : undefined;
  const images: string[] = mediaControl
    ? Array.isArray(sectionProps.backgroundImages)
      ? sectionProps.backgroundImages
      : sectionProps.backgroundImage
        ? [sectionProps.backgroundImage]
        : []
    : isImageListMode
      ? Array.isArray(rawSettingValue)
        ? rawSettingValue.filter((u): u is string => typeof u === "string" && u.length > 0)
        : []
      : typeof rawSettingValue === "string" && rawSettingValue.length > 0
        ? [rawSettingValue]
        : [];

  const animVal =
    sectionProps.backgroundAnimation === false
      ? "none"
      : sectionProps.backgroundAnimation === true
        ? "ken-burns"
        : String(sectionProps.backgroundAnimation || "crossfade");

  const overlayStyle = String(sectionProps.overlayStyle || "frosted-glass");
  const overlayOpacity =
    typeof sectionProps.overlayOpacity === "number"
      ? sectionProps.overlayOpacity
      : 100;

  const handleAddImage = (url: string, source: "url" | "upload") => {
    if (images.length >= maxImages) {
      showToast(
        "Limit reached",
        `Up to ${maxImages} image${maxImages > 1 ? "s" : ""} allowed here.`,
        "warning",
      );
      return;
    }
    const trimmed = url.trim();
    if (!trimmed) return;
    if (isSinglePickerMode) {
      updateSectionProp(activeId, activePropKey, trimmed);
    } else if (isImageListMode) {
      updateSectionProp(activeId, activePropKey, [...images, trimmed]);
    } else {
      updateSectionProp(activeId, "backgroundImages", [...images, trimmed]);
    }
    setNewImageUrl("");
    setIsAddingUrl(false);
    showToast(
      source === "upload" ? "Image uploaded" : "Image added",
      "Canvas background updated.",
      "success",
    );
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      if (data.url) handleAddImage(data.url, "upload");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Upload failed";
      showToast("Upload failed", msg, "error");
    } finally {
      setIsUploading(false);
      e.target.value = "";
    }
  };

  return (
    <div className="space-y-5 pb-8">
      {/* Media Slot Switcher */}
      <div className="space-y-2">
        <p className="dash-overline">Media slot</p>
        <div className="flex flex-wrap gap-1.5">
          {mediaSectionIds.map((secId) => {
            const active = secId === activeId;
            const secSchema = resolveMediaSchema(secId);
            return (
              <button
                key={secId}
                type="button"
                onClick={() => {
                  setTargetSectionId(secId);
                  setTargetImageSettingId("");
                  setSelectedSectionId(secId);
                }}
                className={`min-h-[38px] lg:min-h-[32px] px-3 rounded-full text-[12px] font-medium border transition-colors duration-150 active:scale-[0.96] ${
                  active
                    ? "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] border-[var(--dash-brand-border)]"
                    : "bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] border-[var(--dash-border)] hover:border-[var(--dash-border-strong)]"
                }`}
              >
                {secSchema?.label || secId}
              </button>
            );
          })}
        </div>
      </div>

      {os2ImageSettings.length > 1 && (
        <div className="space-y-2 pt-3 border-t border-[var(--dash-border)]">
          <p className="dash-overline">Image field</p>
          <div className="flex flex-wrap gap-1.5">
            {os2ImageSettings.map((setting) => {
              const active = setting.id === activeImageSetting?.id;
              return (
                <button
                  key={setting.id}
                  type="button"
                  onClick={() => setTargetImageSettingId(setting.id)}
                  className={`min-h-[34px] lg:min-h-[28px] px-2.5 rounded-lg text-[11.5px] font-medium border transition-colors duration-150 ${
                    active
                      ? "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] border-[var(--dash-brand-border)]"
                      : "bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] border-[var(--dash-border)] hover:border-[var(--dash-border-strong)]"
                  }`}
                >
                  {setting.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Upload & URL Actions */}
      <div className="space-y-3 pt-3 border-t border-[var(--dash-border)]">
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-medium text-[var(--dash-ink-secondary)]">
            Background images ({images.length}/{maxImages})
          </span>
          {images.length < maxImages && (
            <button
              type="button"
              onClick={() => setIsAddingUrl((prev) => !prev)}
              className="min-h-[36px] px-2.5 rounded-lg text-[11.5px] font-medium text-[var(--dash-brand)] bg-[var(--dash-brand-soft)] border border-[var(--dash-brand-border)] inline-flex items-center gap-1 active:scale-[0.96] transition-transform"
            >
              <PlusIcon className="w-3.5 h-3.5" />
              <span>Paste URL</span>
            </button>
          )}
        </div>

        {images.length < maxImages && (
          <label className="flex items-center justify-center gap-2 w-full min-h-[44px] rounded-[12px] border border-dashed border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] hover:border-[var(--dash-brand)] text-[12.5px] font-medium text-[var(--dash-ink)] cursor-pointer transition-colors duration-150">
            <UploadIcon className="w-4 h-4 text-[var(--dash-brand)]" />
            <span>Upload image from device</span>
            <input
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
        )}

        {isAddingUrl && images.length < maxImages && (
          <div className="flex gap-2 items-center">
            <div className="flex-1 min-w-0">
              <FloatingLabelInput
                name={`media-url-${activeId}`}
                placeholder="https://..."
                value={newImageUrl}
                onChange={(e) => setNewImageUrl(e.target.value)}
              />
            </div>
            <button
              type="button"
              onClick={() => handleAddImage(newImageUrl, "url")}
              className="h-12 px-4 rounded-[10px] bg-[var(--dash-brand)] hover:bg-[var(--dash-brand-hover)] text-white text-[12.5px] font-medium shrink-0 active:scale-[0.96] transition-[background-color,transform] duration-150"
            >
              Apply
            </button>
          </div>
        )}

        {isUploading && (
          <div className="h-14 rounded-[12px] border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] flex items-center justify-center gap-2 text-[12px] text-[var(--dash-ink-secondary)]">
            <Loader2Icon className="w-4 h-4 animate-spin text-[var(--dash-brand)]" />
            <span>Uploading image…</span>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {images.map((img, i) => (
            <div
              key={`${img}-${i}`}
              className="group relative aspect-square rounded-[12px] overflow-hidden border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)]"
            >
              <img
                src={img}
                alt={`Section media ${i + 1}`}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => {
                  const nextImages = images.filter((_, idx2) => idx2 !== i);
                  if (isSinglePickerMode) {
                    updateSectionProp(activeId, activePropKey, "");
                  } else if (isImageListMode) {
                    updateSectionProp(activeId, activePropKey, nextImages);
                  } else {
                    updateSectionProp(activeId, "backgroundImages", nextImages);
                    if (nextImages.length === 0) {
                      updateSectionProp(
                        activeId,
                        "backgroundImage",
                        undefined,
                      );
                    }
                  }
                }}
                aria-label={`Remove image ${i + 1}`}
                title="Remove image"
                className="absolute top-1.5 right-1.5 w-8 h-8 lg:w-6 lg:h-6 rounded-full inline-flex items-center justify-center bg-black/75 text-white opacity-100 lg:opacity-0 lg:group-hover:opacity-100 focus-visible:opacity-100 active:scale-[0.96] transition-[opacity,transform] duration-150"
              >
                <Trash2Icon className="w-3.5 h-3.5 lg:w-3 lg:h-3" />
              </button>
            </div>
          ))}
          {images.length === 0 && !isUploading && (
            <div className="col-span-full h-16 rounded-[12px] border border-dashed border-[var(--dash-border)] flex items-center justify-center gap-2 text-[12px] text-[var(--dash-ink-tertiary)]">
              <ImageIcon className="w-4 h-4" />
              <span>Using default template photo</span>
            </div>
          )}
        </div>
      </div>

      {/* Motion Effect */}
      {allowAnimation && images.length > 0 && (
        <div className="space-y-2 pt-3 border-t border-[var(--dash-border)]">
          <p className="dash-overline">Motion effect</p>
          <div className="grid grid-cols-3 gap-1 p-1 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)]">
            {(
              [
                { value: "none", label: "None" },
                { value: "crossfade", label: "Fade" },
                { value: "ken-burns", label: "Zoom" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() =>
                  updateSectionProp(activeId, "backgroundAnimation", opt.value)
                }
                className={`h-10 lg:h-7 rounded-md text-[12px] lg:text-[11.5px] font-medium transition-colors duration-150 ${
                  animVal === opt.value
                    ? "bg-[var(--dash-surface)] text-[var(--dash-brand)] shadow-xs"
                    : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Atmospheric Overlay */}
      {overlayControl && (
        <div className="space-y-3 pt-3 border-t border-[var(--dash-border)]">
          <p className="dash-overline">Overlay &amp; contrast</p>
          <FloatingLabelSelect
            name={`media-overlay-${activeId}`}
            placeholder="Overlay style"
            value={overlayStyle}
            onChange={(val) =>
              updateSectionProp(activeId, "overlayStyle", String(val))
            }
            options={OVERLAY_OPTIONS.map((o) => ({
              value: o.value,
              label: `${o.label} — ${o.desc}`,
            }))}
          />
          {allowOpacity && overlayStyle !== "none" && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[12px]">
                <span className="text-[var(--dash-ink-secondary)] font-medium">
                  Overlay strength
                </span>
                <span className="font-mono tabular-nums text-[var(--dash-ink-tertiary)]">
                  {overlayOpacity}%
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                step={5}
                value={overlayOpacity}
                onChange={(e) =>
                  updateSectionProp(
                    activeId,
                    "overlayOpacity",
                    Number(e.target.value),
                  )
                }
                className="w-full h-6 accent-[var(--dash-brand)] cursor-pointer"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
