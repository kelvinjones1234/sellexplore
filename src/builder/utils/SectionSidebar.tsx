"use client";

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AlignCenterIcon, AlignLeftIcon, AlignRightIcon, FilmIcon, ImageIcon, LayersIcon, LinkIcon, Loader2Icon, MonitorIcon, PlusIcon, SmartphoneIcon, Trash2Icon, UploadIcon, XIcon } from "@/src/components/icons";
import { useBuilderStore } from "@/src/builder/store/useBuilderStore";
import { useToast } from "@/src/context/ToastContext";
import { OverlayType } from "../../templates/default-template/storefront/sections/HeroUI";

const OVERLAY_OPTIONS: { value: OverlayType; label: string; desc: string }[] = [
  {
    value: "frosted-glass",
    label: "Frosted Glass",
    desc: "Clean blur & slight fade",
  },
  {
    value: "classic-noir",
    label: "Classic Noir",
    desc: "High contrast dark vignette",
  },
  {
    value: "warm-cinematic",
    label: "Warm Cinematic",
    desc: "Curated lifestyle fade",
  },
  { value: "accent-glow", label: "Accent Glow", desc: "Brand color overlay" },
  { value: "subtle", label: "Subtle", desc: "Barely there gradient" },
];

export default function SectionSidebar() {
  const { showToast } = useToast();
  const selectedSectionId = useBuilderStore((state) => state.selectedSectionId);
  const setSelectedSectionId = useBuilderStore(
    (state) => state.setSelectedSectionId,
  );
  const sectionProps = useBuilderStore((state) =>
    selectedSectionId ? state.sectionProps[selectedSectionId] : null,
  );
  const updateSectionProp = useBuilderStore((state) => state.updateSectionProp);
  const isEditingText = useBuilderStore((state) => state.isEditingText);
  const activeBreakpoint = useBuilderStore((state) => state.activeBreakpoint);

  useEffect(() => {
    if (isEditingText && selectedSectionId) {
      setSelectedSectionId(null);
    }
  }, [isEditingText, selectedSectionId, setSelectedSectionId]);

  const posProp = sectionProps?.position || "left";
  const posConfig =
    typeof posProp === "string" ? { desktop: posProp } : posProp;
  const currentPosition =
    posConfig[activeBreakpoint] || posConfig.desktop || "left";

  const images: string[] =
    sectionProps?.backgroundImages ||
    (sectionProps?.backgroundImage ? [sectionProps.backgroundImage] : []);

  const [isAddingImage, setIsAddingImage] = useState(false);
  const [newImageUrl, setNewImageUrl] = useState("");
  const [isUploading, setIsUploading] = useState(false);

  const handleAddImage = (url: string, source: "url" | "upload" = "url") => {
    if (images.length >= 3) {
      showToast(
        "Limit reached",
        "A section can hold up to 3 background images. Remove one to add another.",
        "warning",
      );
      return;
    }
    if (!url.trim()) return;
    updateSectionProp(selectedSectionId!, "backgroundImages", [
      ...images,
      url.trim(),
    ]);
    setNewImageUrl("");
    setIsAddingImage(false);
    showToast(
      source === "upload" ? "Image uploaded" : "Image added",
      "Your background will update on the canvas.",
      "success",
    );
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setIsAddingImage(false); // Close the add menu while uploading

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) throw new Error("Failed to upload to server");

      const data = await response.json();
      if (data.url) handleAddImage(data.url, "upload");
    } catch (error) {
      console.error("Error uploading image:", error);
      showToast(
        "Upload failed",
        "We couldn't upload that image. Try again or paste a URL instead.",
        "error",
      );
    } finally {
      setIsUploading(false);
      // Reset input value so the same file can be uploaded again if needed
      e.target.value = "";
    }
  };

  const handleRemoveImage = (index: number) => {
    const updated = images.filter((_, i) => i !== index);
    updateSectionProp(selectedSectionId!, "backgroundImages", updated);
    showToast(
      "Image removed",
      "It's gone from this section's background.",
      "info",
    );
  };

  return (
    <AnimatePresence>
      {selectedSectionId && !isEditingText && (
        <motion.div
          initial={{ x: "100%", opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: "100%", opacity: 0 }}
          transition={{ type: "spring", damping: 30, stiffness: 350 }}
          className="fixed top-0 right-0 h-full w-[340px] bg-[var(--color-bg-primary)] border-l border-[var(--color-border-default)] shadow-2xl z-[9999] flex flex-col"
        >
          {/* Glassmorphism Header */}
          <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 border-b border-[var(--color-border-default)] bg-[var(--color-bg-primary)]/80 backdrop-blur-md">
            <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">
              Section Settings
            </h3>
            <button
              onClick={() => setSelectedSectionId(null)}
              className="p-2 rounded-full hover:bg-[var(--color-bg-secondary)] border border-[var(--color-border-strong)]"
            >
              <XIcon className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-6 space-y-8 no-scrollbar">
            {/* --- Layout Section --- */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-xs font-semibold text-[var(--color-text-secondary)] uppercase tracking-[0.05em]">
                  Alignment
                </label>
                <div
                  className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider px-2 py-1 rounded-xl bg-[var(--color-bg-secondary)] text-[var(--color-text-primary)] border border-[var(--color-border-default)]"
                  title="Currently editing for this device"
                >
                  {activeBreakpoint === "mobile" ? (
                    <SmartphoneIcon className="w-3 h-3" />
                  ) : (
                    <MonitorIcon className="w-3 h-3" />
                  )}
                  {activeBreakpoint}
                </div>
              </div>

              <div className="flex bg-[var(--color-bg-secondary)] p-1 rounded-xl border border-[var(--color-border-default)]">
                {(["left", "center", "right"] as const).map((pos) => (
                  <button
                    key={pos}
                    onClick={() => {
                      updateSectionProp(selectedSectionId, "position", {
                        ...posConfig,
                        [activeBreakpoint]: pos,
                      });
                    }}
                    className={`flex-1 flex justify-center py-2 rounded-lg text-sm transition-all duration-200 ${
                      currentPosition === pos
                        ? "bg-[var(--color-bg-primary)] shadow-sm font-medium text-[var(--color-brand-primary)] border border-[var(--color-border-default)]"
                        : "text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] border border-transparent"
                    }`}
                  >
                    {pos === "left" && <AlignLeftIcon className="w-4 h-4" />}
                    {pos === "center" && <AlignCenterIcon className="w-4 h-4" />}
                    {pos === "right" && <AlignRightIcon className="w-4 h-4" />}
                  </button>
                ))}
              </div>
            </div>

            <hr className="border-[var(--color-border-default)]" />

            {/* --- Background Media Section --- */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-xs font-semibold text-[var(--color-text-secondary)] uppercase tracking-[0.05em]">
                  <ImageIcon
                    className="text-[var(--color-text-muted)] w-3.5 h-3.5"
                  />
                  Background Media
                </label>
                <span className="text-xs text-[var(--color-text-muted)] font-medium bg-[var(--color-bg-secondary)] px-2 py-0.5 rounded-full">
                  {images.length}/3
                </span>
              </div>

              {/* Image Grid */}
              <div className="grid grid-cols-3 gap-3">
                {images.map((img, idx) => (
                  <div
                    key={idx}
                    className="relative aspect-square rounded-xl overflow-hidden border border-[var(--color-border-default)] group bg-[var(--color-bg-secondary)] shadow-sm"
                  >
                    <img
                      src={img}
                      alt={`Background ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-[2px]">
                      <button
                        onClick={() => handleRemoveImage(idx)}
                        className="p-2 bg-[var(--color-danger)] text-[var(--color-on-danger)] rounded-full hover:opacity-90 transition-opacity shadow-lg transform hover:scale-105"
                        title="Remove image"
                      >
                        <Trash2Icon className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}

                {/* Uploading Skeleton */}
                {isUploading && (
                  <div className="flex flex-col items-center justify-center gap-2 aspect-square rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-secondary)] animate-pulse shadow-inner">
                    <Loader2Icon className="w-5 h-5 text-[var(--color-brand-primary)] animate-spin" />
                  </div>
                )}

                {/* Add Button */}
                {images.length < 3 && !isUploading && !isAddingImage && (
                  <button
                    onClick={() => setIsAddingImage(true)}
                    className="flex flex-col items-center justify-center gap-1.5 aspect-square rounded-xl border-2 border-dashed border-[var(--color-border-strong)] text-[var(--color-text-muted)] hover:text-[var(--color-brand-primary)] hover:border-[var(--color-brand-primary)] hover:bg-[var(--color-brand-primary)]/5 transition-all"
                  >
                    <PlusIcon className="w-[18px] h-[18px]" />
                    <span className="text-xs font-semibold uppercase tracking-wider">
                      Add
                    </span>
                  </button>
                )}
              </div>

              {/* Add Image Controls (Expanded) */}
              <AnimatePresence>
                {isAddingImage && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="p-3 bg-[var(--color-bg-secondary)] rounded-xl border border-[var(--color-border-default)] space-y-3"
                  >
                    <label className="flex items-center justify-center w-full bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] py-2 rounded-lg text-xs font-semibold hover:bg-[var(--color-brand-hover)] cursor-pointer transition-colors shadow-sm">
                      <UploadIcon className="mr-2 w-3.5 h-3.5" />
                      Upload from Computer
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleFileUpload}
                      />
                    </label>

                    <div className="flex items-center gap-2">
                      <div className="h-px bg-[var(--color-border-default)] flex-1"></div>
                      <span className="text-xs text-[var(--color-text-muted)] font-medium uppercase">
                        or link
                      </span>
                      <div className="h-px bg-[var(--color-border-default)] flex-1"></div>
                    </div>

                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <LinkIcon
                          className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)] w-3 h-3"
                        />
                        <input
                          type="text"
                          value={newImageUrl}
                          onChange={(e) => setNewImageUrl(e.target.value)}
                          onKeyDown={(e) =>
                            e.key === "Enter" && handleAddImage(newImageUrl)
                          }
                          placeholder="Paste image URL..."
                          className="w-full bg-[var(--color-bg-primary)] border border-[var(--color-border-default)] rounded-lg pl-7 pr-3 py-1.5 text-xs text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-brand-primary)] transition-colors placeholder-[var(--color-text-muted)]"
                        />
                      </div>
                      <button
                        onClick={() => handleAddImage(newImageUrl)}
                        disabled={!newImageUrl.trim()}
                        className="bg-[var(--color-bg-primary)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] px-3 rounded-lg text-xs font-semibold hover:border-[var(--color-brand-primary)] hover:text-[var(--color-brand-primary)] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Add
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Animation Dropdown */}
              {images.length > 1 && (
                <div className="pt-2 flex items-center justify-between">
                  <label className="flex items-center gap-2 text-xs font-semibold text-[var(--color-text-secondary)]">
                    <FilmIcon
                      className="text-[var(--color-text-muted)] w-3.5 h-3.5"
                    />
                    Transition Style
                  </label>
                  <select
                    value={sectionProps?.backgroundAnimation || "crossfade"}
                    onChange={(e) =>
                      updateSectionProp(
                        selectedSectionId,
                        "backgroundAnimation",
                        e.target.value,
                      )
                    }
                    className="bg-[var(--color-bg-secondary)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs rounded-lg px-2.5 py-1.5 outline-none focus:border-[var(--color-brand-primary)] cursor-pointer hover:border-[var(--color-border-strong)] transition-colors"
                  >
                    <option value="none">None</option>
                    <option value="crossfade">Crossfade</option>
                    <option value="ken-burns">Ken Burns (Pan)</option>
                  </select>
                </div>
              )}
            </div>

            <hr className="border-[var(--color-border-default)]" />

            {/* --- Overlay Presets Section --- */}
            <div className="space-y-4 pb-6">
              <label className="flex items-center gap-2 text-xs font-semibold text-[var(--color-text-secondary)] uppercase tracking-[0.05em]">
                <LayersIcon className="text-[var(--color-text-muted)] w-3.5 h-3.5" />
                Atmospheric Overlay
              </label>

              <div className="space-y-2">
                {OVERLAY_OPTIONS.map((overlay) => {
                  const isActive = sectionProps?.overlayStyle === overlay.value;
                  return (
                    <button
                      key={overlay.value}
                      onClick={() =>
                        updateSectionProp(
                          selectedSectionId,
                          "overlayStyle",
                          overlay.value,
                        )
                      }
                      className={`w-full flex items-center justify-between px-2 py-3 rounded-xl border-1 transition-all duration-200 group ${
                        isActive
                          ? "border-[var(--color-brand-primary)] bg-[var(--color-brand-primary)]/5 shadow-[0_0_0_1px_var(--color-brand-primary)]"
                          : "border-[var(--color-border-default)] bg-[var(--color-bg-primary)] hover:border-[var(--color-border-strong)] hover:shadow-sm"
                      }`}
                    >
                      <div className="flex flex-col items-start text-left">
                        <span
                          className={`text-[13px] font-medium transition-colors ${isActive ? "text-[var(--color-brand-primary)]" : "text-[var(--color-text-primary)] group-hover:text-[var(--color-brand-primary)]"}`}
                        >
                          {overlay.label}
                        </span>
                        <span
                          className={`text-xs mt-0.5 transition-colors ${isActive ? "text-[var(--color-brand-primary)]/70" : "text-[var(--color-text-muted)]"}`}
                        >
                          {overlay.desc}
                        </span>
                      </div>

                      {/* Premium Radio Indicator */}
                      <div
                        className={`w-4 h-4 rounded-full border flex items-center justify-center transition-colors duration-200 ${
                          isActive
                            ? "border-[var(--color-brand-primary)]"
                            : "border-[var(--color-border-strong)] group-hover:border-[var(--color-brand-primary)]/50"
                        }`}
                      >
                        <div
                          className={`w-2 h-2 rounded-full transition-transform duration-300 ${isActive ? "bg-[var(--color-brand-primary)] scale-100" : "bg-transparent scale-0"}`}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
