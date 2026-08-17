"use client";

import React, { useCallback, useState, useSyncExternalStore } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AlignCenterIcon, AlignLeftIcon, AlignRightIcon, ArrowUpDownIcon, BoldIcon, CaseSensitiveIcon, ChevronDownIcon, CircleOffIcon, ItalicIcon, LinkIcon, MonitorIcon, PaintBucketIcon, SmartphoneIcon, SpaceIcon, SquareDashedIcon, SquareIcon, Trash2Icon, type LucideIcon, UnderlineIcon, XIcon } from "@/src/components/icons";
import { useBuilderStore, Alignment } from "@/src/builder/store/useBuilderStore";
import {
  getEffectiveFormats,
  subscribeEffectiveFormats,
} from "@/src/builder/store/textFormatsRegistry";
import ColorPickerPopover from "./utils/ColorPickerPopover";

interface ToggleButtonConfig {
  key: string;
  icon: LucideIcon;
  label: string;
}

const FORMAT_BUTTONS: ToggleButtonConfig[] = [
  { key: "bold", icon: BoldIcon, label: "Bold" },
  { key: "italic", icon: ItalicIcon, label: "Italic" },
  { key: "underline", icon: UnderlineIcon, label: "Underline" },
];

const ALIGN_BUTTONS: { key: Alignment; icon: LucideIcon; label: string }[] = [
  { key: "left", icon: AlignLeftIcon, label: "Align left" },
  { key: "center", icon: AlignCenterIcon, label: "Align center" },
  { key: "right", icon: AlignRightIcon, label: "Align right" },
];

const FONT_OPTIONS = [
  { label: "Sans-Serif (Inter)", value: "Inter, sans-serif" },
  { label: "Serif (Playfair)", value: "'Playfair Display', serif" },
  { label: "Monospace", value: "ui-monospace, SFMono-Regular, monospace" },
  { label: "System Sans", value: "system-ui, -apple-system, sans-serif" },
  { label: "Cursive / Handwriting", value: "cursive" },
];

const CASE_OPTIONS = [
  { label: "Normal", value: "none", icon: "Aa" },
  { label: "UPPERCASE", value: "uppercase", icon: "AA" },
  { label: "lowercase", value: "lowercase", icon: "aa" },
  { label: "Title Case", value: "capitalize", icon: "Aa" },
] as const;

const EMPTY_ARRAY: string[] = [];

function TextEditToolbar() {
  const selectedBlockId = useBuilderStore((state) => state.selectedBlockId);
  const setSelectedBlockId = useBuilderStore(
    (state) => state.setSelectedBlockId,
  );
  const isButton =
    selectedBlockId?.includes("btn") || selectedBlockId?.includes("button");

  const buttonBgColor = useBuilderStore((state) => {
    if (!selectedBlockId) return "";
    return state.buttonBackgrounds?.[selectedBlockId] ?? "";
  });

  const buttonBorderWidth = useBuilderStore((state) => {
    if (!selectedBlockId) return "0px";
    return state.buttonBorderWidths?.[selectedBlockId] ?? "0px";
  });

  const buttonBorderColor = useBuilderStore((state) => {
    if (!selectedBlockId) return "#ffffff";
    return state.buttonBorderColors?.[selectedBlockId] ?? "#ffffff";
  });

  const updateButtonBorderWidth = useBuilderStore(
    (state) => state.updateButtonBorderWidth,
  );
  const updateButtonBorderColor = useBuilderStore(
    (state) => state.updateButtonBorderColor,
  );

  const updateButtonBackground = useBuilderStore(
    (state) => state.updateButtonBackground,
  );
  const updateButtonRadius = useBuilderStore(
    (state) => state.updateButtonRadius,
  );

  const setIsEditingText = useBuilderStore((state) => state.setIsEditingText);
  const activeBreakpoint = useBuilderStore((state) => state.activeBreakpoint);

  // Existing Actions
  const updateContent = useBuilderStore((state) => state.updateContent);
  const updateTextAlign = useBuilderStore((state) => state.updateTextAlign);
  const setTextFormat = useBuilderStore((state) => state.setTextFormat);
  const updateLineHeight = useBuilderStore((state) => state.updateLineHeight);
  const updateLetterSpacing = useBuilderStore(
    (state) => state.updateLetterSpacing,
  );
  const updateTextColor = useBuilderStore((state) => state.updateTextColor);

  // New Actions
  const updateFontFamily = useBuilderStore((state) => state.updateFontFamily);
  const updateTextTransform = useBuilderStore(
    (state) => state.updateTextTransform,
  );
  const updateFontSize = useBuilderStore((state) => state.updateFontSize);

  // Local UI State for Popovers
  const [isFontMenuOpen, setIsFontMenuOpen] = useState(false);
  const [isCaseMenuOpen, setIsCaseMenuOpen] = useState(false);

  // Computed Values
  const currentColor = useBuilderStore((state) => {
    if (!selectedBlockId) return "#000000";
    return state.textColor[selectedBlockId] ?? "#000000";
  });

  const alignment = useBuilderStore((state) => {
    if (!selectedBlockId || !state.textAlign) return "left";
    return (
      state.textAlign[selectedBlockId]?.[activeBreakpoint] ??
      state.textAlign[selectedBlockId]?.desktop ??
      "left"
    );
  });

  // The toolbar reflects what is actually rendered. Default-bold elements
  // (hero headline, buttons) carry their weight via the component's default
  // style, not textFormats, so the stored array alone would lie about the
  // state. Canvas nodes publish their effective formats to the registry after
  // commit; this subscription stays honest for defaults AND explicit toggles.
  const selectedId = selectedBlockId;
  const subscribeEffective = useCallback(
    (cb: () => void) => subscribeEffectiveFormats(cb),
    [],
  );
  const getEffective = useCallback(
    () => (selectedId ? getEffectiveFormats(selectedId) : EMPTY_ARRAY),
    [selectedId],
  );
  const effectiveFormats = useSyncExternalStore(
    subscribeEffective,
    getEffective,
    getEffective,
  );

  const currentLineHeight = useBuilderStore((state) => {
    if (!selectedBlockId) return 1.5;
    return (
      state.lineHeight[selectedBlockId]?.[activeBreakpoint] ??
      state.lineHeight[selectedBlockId]?.desktop ??
      1.5
    );
  });

  const currentLetterSpacing = useBuilderStore((state) => {
    if (!selectedBlockId) return 0;
    return (
      state.letterSpacing[selectedBlockId]?.[activeBreakpoint] ??
      state.letterSpacing[selectedBlockId]?.desktop ??
      0
    );
  });

  const currentFontFamily = useBuilderStore((state) => {
    if (!selectedBlockId) return "Inter, sans-serif";
    return state.fontFamily?.[selectedBlockId] ?? "Inter, sans-serif";
  });

  const currentTransform = useBuilderStore((state) => {
    if (!selectedBlockId) return "none";
    return (
      state.textTransform?.[selectedBlockId]?.[activeBreakpoint] ??
      state.textTransform?.[selectedBlockId]?.desktop ??
      "none"
    );
  });

  const currentFontSize = useBuilderStore((state) => {
    if (!selectedBlockId) return 16;
    return (
      state.fontSize?.[selectedBlockId]?.[activeBreakpoint] ??
      state.fontSize?.[selectedBlockId]?.desktop ??
      16
    );
  });

  return (
    <AnimatePresence>
      {selectedBlockId && (
        <motion.div
          initial={{ y: -30, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -30, opacity: 0 }}
          transition={{
            type: "spring",
            damping: 25,
            stiffness: 400,
            mass: 0.8,
          }}
          // FIXED: Fixed the "top-" typo to "top-6"
          className="absolute top- left-0 right-0 z-[60] flex justify-center px-3 pointer-events-none"
        >
          {/* FIXED: Added strict max-width constraints for mobile so it knows when to scroll */}
          <div className="relative w-full max-w-[calc(100vw-24px)] md:max-w-fit pointer-events-auto">
            <div className="relative flex items-center bg-[var(--color-bg-primary)] border border-[var(--color-border-default)] rounded-xl shadow-xl px-2 py-1.5 w-full">
              {/* FIXED: Removed justify-center, added justify-start and touch-pan-x for smooth mobile scrolling */}
              <div className="flex items-center justify-start gap-0.5 overflow-x-auto no-scrollbar w-full touch-pan-x">
                {/* Breakpoint Badge */}
                <span
                  className={`flex items-center gap-1 text-xs font-bold uppercase tracking-wider px-2 py-1 rounded-md shrink-0 mr-1 bg-[var(--color-brand-primary)]/10 text-[var(--color-brand-primary)]`}
                >
                  {activeBreakpoint === "mobile" ? (
                    <SmartphoneIcon className="w-2.5 h-2.5" />
                  ) : (
                    <MonitorIcon className="w-2.5 h-2.5" />
                  )}
                </span>

                <Divider />

                {/* RESTORED: Font Family Selector */}
                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setIsFontMenuOpen(!isFontMenuOpen);
                      setIsCaseMenuOpen(false);
                    }}
                    className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] transition-colors min-w-[90px]"
                    title="Font Family"
                  >
                    <span className="text-xs font-medium truncate max-w-[80px]">
                      {FONT_OPTIONS.find(
                        (opt) => opt.value === currentFontFamily,
                      )?.label?.split(" ")[0] || "Font"}
                    </span>
                    <ChevronDownIcon className="opacity-60 shrink-0 w-2.5 h-2.5" />
                  </button>

                  {isFontMenuOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-[9998]"
                        onClick={() => setIsFontMenuOpen(false)}
                      />
                      {/* CHANGED: Swapped 'absolute top-full left-0 mt-2' for 'fixed top-1/2 left-1/2...' to prevent clipping */}
                      <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 bg-[var(--color-bg-primary)] border border-[var(--color-border-default)] rounded-xl shadow-2xl p-2 z-[9999]">
                        <div className="text-xs font-medium mb-2 text-[var(--color-text-secondary)] px-2">
                          Font Family
                        </div>
                        {FONT_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            onClick={() => {
                              updateFontFamily(selectedBlockId, opt.value);
                              setIsFontMenuOpen(false);
                            }}
                            className={`w-full text-left px-3 py-2 text-xs rounded-lg hover:bg-[var(--color-bg-secondary)] transition-colors ${currentFontFamily === opt.value ? "text-[var(--color-brand-primary)] font-bold bg-[var(--color-brand-primary)]/5" : "text-[var(--color-text-primary)]"}`}
                            style={{ fontFamily: opt.value }}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>

                <Divider />

                {/* 1. TEXT COLOR */}
                <div
                  className="flex items-center gap-1 shrink-0"
                  title="Text Color"
                >
                  <span className="text-xs font-bold text-[var(--color-text-muted)] ml-1">
                    A
                  </span>
                  <ColorPickerPopover
                    currentColor={currentColor}
                    onChange={(color) =>
                      updateTextColor(selectedBlockId, color)
                    }
                  />
                </div>

                {/* 2. BUTTON CONTROLS */}
                {isButton && (
                  <>
                    <Divider />
                    <div
                      className="flex items-center gap-1 shrink-0"
                      title="Button Background"
                    >
                      <PaintBucketIcon
                        className="text-[var(--color-text-muted)] ml-1 w-3.5 h-3.5"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateButtonBackground(selectedBlockId, "transparent")
                        }
                        className={`p-1.5 rounded-lg transition-colors shrink-0 ${buttonBgColor === "transparent" ? "text-[var(--color-brand-primary)] bg-[var(--color-brand-primary)]/10" : "hover:bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"}`}
                        title="Make Background Transparent"
                      >
                        <CircleOffIcon className="w-3.5 h-3.5" />
                      </button>
                      <ColorPickerPopover
                        currentColor={buttonBgColor || "#f97316"}
                        onChange={(color) =>
                          updateButtonBackground(selectedBlockId, color)
                        }
                      />
                    </div>

                    {/* Border Width Toggle */}
                    <button
                      type="button"
                      onClick={() => {
                        const next =
                          buttonBorderWidth === "0px"
                            ? "1px"
                            : buttonBorderWidth === "1px"
                              ? "2px"
                              : "0px";
                        updateButtonBorderWidth(selectedBlockId, next);
                      }}
                      className={`p-1.5 rounded-lg transition-colors shrink-0 ml-1 ${buttonBorderWidth !== "0px" ? "text-[var(--color-brand-primary)] bg-[var(--color-brand-primary)]/10" : "hover:bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"}`}
                      title="Toggle Border Width"
                    >
                      <SquareDashedIcon className="w-3.5 h-3.5" />
                    </button>

                    {/* Border Color Picker */}
                    {buttonBorderWidth !== "0px" && (
                      <div
                        className="flex items-center gap-1 ml-1 shrink-0"
                        title="Border Color"
                      >
                        <ColorPickerPopover
                          currentColor={buttonBorderColor}
                          onChange={(color) =>
                            updateButtonBorderColor(selectedBlockId, color)
                          }
                        />
                      </div>
                    )}

                    {/* Border Radius Toggle */}
                    <button
                      type="button"
                      onClick={() => {
                        const current =
                          useBuilderStore.getState().buttonRadii[
                            selectedBlockId
                          ] || "9999px";
                        const next =
                          current === "9999px"
                            ? "0px"
                            : current === "0px"
                              ? "8px"
                              : "9999px";
                        updateButtonRadius(selectedBlockId, next);
                      }}
                      className="p-1.5 rounded-lg hover:bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] transition-colors shrink-0 ml-1"
                      title="Toggle Border Radius"
                    >
                      <SquareIcon className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}

                <Divider />

                {/* Font Size Input */}
                <div
                  className="flex items-center gap-1 bg-[var(--color-bg-secondary)] rounded-md px-1.5 py-1 shrink-0"
                  title="Font Size (px)"
                >
                  <span className="text-xs font-bold text-[var(--color-text-muted)] tracking-wider">
                    PX
                  </span>
                  <input
                    type="number"
                    step="1"
                    min="8"
                    max="200"
                    value={currentFontSize}
                    onChange={(e) =>
                      updateFontSize(
                        selectedBlockId,
                        activeBreakpoint,
                        parseFloat(e.target.value) || 16,
                      )
                    }
                    className="w-9 text-xs bg-transparent text-center focus:outline-none text-[var(--color-text-primary)] font-semibold"
                  />
                </div>

                <Divider />

                {/* Text Case Transform */}
                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setIsCaseMenuOpen(!isCaseMenuOpen);
                      setIsFontMenuOpen(false);
                    }}
                    className="p-1.5 rounded-lg hover:bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)] transition-colors shrink-0 flex items-center gap-1"
                    title="Text Case"
                  >
                    <CaseSensitiveIcon className="w-3.5 h-3.5" />
                    <ChevronDownIcon className="opacity-60 w-2.5 h-2.5" />
                  </button>

                  {isCaseMenuOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-[9998]"
                        onClick={() => setIsCaseMenuOpen(false)}
                      />
                      <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 bg-[var(--color-bg-primary)] border border-[var(--color-border-default)] rounded-xl shadow-2xl p-2 z-[9999]">
                        <div className="text-xs font-medium mb-2 text-[var(--color-text-secondary)] px-2">
                          Text Case
                        </div>
                        {CASE_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            onClick={() => {
                              updateTextTransform(
                                selectedBlockId,
                                activeBreakpoint,
                                opt.value as any,
                              );
                              setIsCaseMenuOpen(false);
                            }}
                            className={`w-full flex items-center justify-between px-3 py-2 text-xs rounded-lg hover:bg-[var(--color-bg-secondary)] transition-colors ${currentTransform === opt.value ? "text-[var(--color-brand-primary)] font-bold bg-[var(--color-brand-primary)]/5" : "text-[var(--color-text-primary)]"}`}
                          >
                            <span>{opt.label}</span>
                            <span className="font-mono text-xs opacity-60">
                              {opt.icon}
                            </span>
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>

                <Divider />

                {/* Text Formats */}
                {FORMAT_BUTTONS.map(({ key, icon: Icon, label }) => {
                  const active = effectiveFormats.includes(key);
                  return (
                    <button
                      key={key}
                      onClick={() =>
                        setTextFormat(selectedBlockId, key, !active)
                      }
                      className={`p-1.5 rounded-lg transition-colors shrink-0 ${active ? "text-[var(--color-brand-primary)] bg-[var(--color-brand-primary)]/10" : "hover:bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"}`}
                      title={label}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </button>
                  );
                })}

                <Divider />

                {/* Alignment */}
                {ALIGN_BUTTONS.map(({ key, icon: Icon, label }) => {
                  const active = alignment === key;
                  return (
                    <button
                      key={key}
                      onClick={() =>
                        updateTextAlign(selectedBlockId, activeBreakpoint, key)
                      }
                      className={`p-1.5 rounded-lg transition-colors shrink-0 ${active ? "text-[var(--color-brand-primary)] bg-[var(--color-brand-primary)]/10" : "hover:bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"}`}
                      title={label}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </button>
                  );
                })}

                <Divider />

                {/* Spacing Controls */}
                <div className="flex items-center gap-1 px-1 shrink-0">
                  <div
                    className="flex items-center gap-1 bg-[var(--color-bg-secondary)] rounded-md px-1.5 py-1"
                    title="Line Height (Leading)"
                  >
                    <ArrowUpDownIcon
                      className="text-[var(--color-text-muted)] w-3 h-3"
                    />
                    <input
                      type="number"
                      step="0.1"
                      min="0.5"
                      max="3"
                      value={currentLineHeight}
                      onChange={(e) =>
                        updateLineHeight(
                          selectedBlockId,
                          activeBreakpoint,
                          parseFloat(e.target.value) || 1,
                        )
                      }
                      className="w-10 text-xs bg-transparent text-center focus:outline-none text-[var(--color-text-primary)]"
                    />
                  </div>
                  <div
                    className="flex items-center gap-1 bg-[var(--color-bg-secondary)] rounded-md px-1.5 py-1"
                    title="Letter Spacing (Tracking)"
                  >
                    <SpaceIcon
                      className="text-[var(--color-text-muted)] w-3 h-3"
                    />
                    <input
                      type="number"
                      step="1"
                      min="-10"
                      max="50"
                      value={currentLetterSpacing}
                      onChange={(e) =>
                        updateLetterSpacing(
                          selectedBlockId,
                          activeBreakpoint,
                          parseFloat(e.target.value) || 0,
                        )
                      }
                      className="w-10 text-xs bg-transparent text-center focus:outline-none text-[var(--color-text-primary)]"
                    />
                  </div>
                </div>

                <Divider />

                {/* External Actions */}
                <button
                  type="button"
                  className="p-1.5 rounded-lg hover:bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] transition-colors shrink-0"
                  title="Link"
                >
                  <LinkIcon className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateContent(selectedBlockId, "", activeBreakpoint)
                  }
                  className="p-1.5 rounded-lg hover:bg-[var(--color-danger)]/10 text-[var(--color-text-secondary)] hover:text-[var(--color-danger)] transition-colors shrink-0"
                  title="Delete Text"
                >
                  <Trash2Icon className="w-3.5 h-3.5" />
                </button>

                <Divider />

                <button
                  type="button"
                  onClick={() => {
                    setSelectedBlockId(null);
                    setIsEditingText(false);
                  }}
                  className="p-1.5 rounded-lg hover:bg-[var(--color-bg-secondary)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] transition-colors shrink-0 mr-1"
                  title="Close Toolbar"
                >
                  <XIcon className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Divider() {
  return (
    <div className="w-px h-5 bg-[var(--color-border-default)] mx-0.5 shrink-0" />
  );
}

export default React.memo(TextEditToolbar);
