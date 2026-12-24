"use client";

import { useCallback, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  BoldIcon,
  CaseSensitiveIcon,
  ChevronDownIcon,
  ItalicIcon,
  LineHeightIcon,
  LinkIcon,
  MinusIcon,
  PlusIcon,
  RefreshCwIcon,
  SquareDashedIcon,
  Trash2Icon,
  UnderlineIcon,
} from "@/src/components/icons";
import {
  cssColorToHex,
  type EffectiveNodeMetrics,
} from "@/src/builder/store/node-runtime-registry";
import {
  useBuilderStore,
  type TextTransform,
} from "@/src/builder/store/use-builder-store";
import ColorPickerPopover from "@/src/builder/utils/color-picker-popover";
import FontPickerPopover from "@/src/builder/utils/font-picker-popover";
import IconPickerPopover from "@/src/builder/utils/icon-picker-popover";
import {
  ButtonBorderPopover,
  ButtonLinkPopover,
  TextCasePopover,
  TextSpacingPopover,
  getCaseLabel,
  getCaseTriggerGlyph,
} from "./quick-bar-popovers";
import {
  QuickBarCloseButton,
  QuickBarDivider,
  QuickBarEditButton,
  QuickBarShell,
  computePopoverCoords,
  isPillRadius,
  parseRadiusPx,
  usePopoverDismiss,
} from "./quick-bar-shared";

interface ElementQuickBarProps {
  selectedBlockId: string;
  metrics?: EffectiveNodeMetrics;
  iconPickerOpen: boolean;
  onIconPickerOpenChange: (open: boolean) => void;
  onOpenInspector?: () => void;
}

export default function ElementQuickBar({
  selectedBlockId,
  metrics,
  iconPickerOpen,
  onIconPickerOpenChange,
  onOpenInspector,
}: ElementQuickBarProps) {
  const activeBreakpoint = useBuilderStore((s) => s.activeBreakpoint);
  const globalBrand = useBuilderStore((s) => s.globalBrand);

  const fontFamily = useBuilderStore((s) => s.fontFamily[selectedBlockId]);
  const fontSize = useBuilderStore((s) => s.fontSize[selectedBlockId]);
  const lineHeight = useBuilderStore((s) => s.lineHeight[selectedBlockId]);
  const letterSpacing = useBuilderStore(
    (s) => s.letterSpacing[selectedBlockId],
  );
  const textTransform = useBuilderStore(
    (s) => s.textTransform[selectedBlockId],
  );
  const textColor = useBuilderStore((s) => s.textColor[selectedBlockId]);
  const buttonBackground = useBuilderStore(
    (s) => s.buttonBackgrounds?.[selectedBlockId],
  );
  const buttonBorderWidth = useBuilderStore(
    (s) => s.buttonBorderWidths?.[selectedBlockId],
  );
  const buttonBorderColor = useBuilderStore(
    (s) => s.buttonBorderColors?.[selectedBlockId],
  );
  const buttonRadius = useBuilderStore(
    (s) => s.buttonRadii?.[selectedBlockId],
  );
  const buttonLink = useBuilderStore((s) => s.buttonLinks?.[selectedBlockId]);
  const iconConfig = useBuilderStore((s) => s.iconProps?.[selectedBlockId]);

  const setTextFormat = useBuilderStore((s) => s.setTextFormat);
  const updateFontFamily = useBuilderStore((s) => s.updateFontFamily);
  const updateFontSize = useBuilderStore((s) => s.updateFontSize);
  const updateLineHeight = useBuilderStore((s) => s.updateLineHeight);
  const updateLetterSpacing = useBuilderStore((s) => s.updateLetterSpacing);
  const updateTextTransform = useBuilderStore((s) => s.updateTextTransform);
  const updateTextColor = useBuilderStore((s) => s.updateTextColor);
  const updateButtonBackground = useBuilderStore(
    (s) => s.updateButtonBackground,
  );
  const updateButtonBorderWidth = useBuilderStore(
    (s) => s.updateButtonBorderWidth,
  );
  const updateButtonBorderColor = useBuilderStore(
    (s) => s.updateButtonBorderColor,
  );
  const updateButtonRadius = useBuilderStore((s) => s.updateButtonRadius);
  const updateButtonLink = useBuilderStore((s) => s.updateButtonLink);
  const updateIconProp = useBuilderStore((s) => s.updateIconProp);
  const resetElementGeometry = useBuilderStore((s) => s.resetElementGeometry);
  const deleteElement = useBuilderStore((s) => s.deleteElement);
  const setSelectedBlockId = useBuilderStore((s) => s.setSelectedBlockId);
  const setIsEditingText = useBuilderStore((s) => s.setIsEditingText);

  const [linkPopoverOpen, setLinkPopoverOpen] = useState(false);
  const [borderPopoverOpen, setBorderPopoverOpen] = useState(false);
  const [spacingPopoverOpen, setSpacingPopoverOpen] = useState(false);
  const [casePopoverOpen, setCasePopoverOpen] = useState(false);
  const [fontPopoverOpen, setFontPopoverOpen] = useState(false);

  const [popoverCoords, setPopoverCoords] = useState({ top: 0, left: 12 });
  const [borderPopoverCoords, setBorderPopoverCoords] = useState({
    top: 0,
    left: 12,
  });
  const [spacingPopoverCoords, setSpacingPopoverCoords] = useState({
    top: 0,
    left: 12,
  });
  const [casePopoverCoords, setCasePopoverCoords] = useState({
    top: 0,
    left: 12,
  });

  const linkTriggerRef = useRef<HTMLButtonElement>(null);
  const linkPopoverRef = useRef<HTMLDivElement>(null);
  const borderTriggerRef = useRef<HTMLButtonElement>(null);
  const borderPopoverRef = useRef<HTMLDivElement>(null);
  const spacingTriggerRef = useRef<HTMLButtonElement>(null);
  const spacingPopoverRef = useRef<HTMLDivElement>(null);
  const caseTriggerRef = useRef<HTMLButtonElement>(null);
  const casePopoverRef = useRef<HTMLDivElement>(null);

  const closeLinkPopover = useCallback(() => setLinkPopoverOpen(false), []);
  const closeBorderPopover = useCallback(() => setBorderPopoverOpen(false), []);
  const closeSpacingPopover = useCallback(
    () => setSpacingPopoverOpen(false),
    [],
  );
  const closeCasePopover = useCallback(() => setCasePopoverOpen(false), []);

  usePopoverDismiss(
    linkPopoverOpen,
    linkTriggerRef,
    linkPopoverRef,
    closeLinkPopover,
  );
  usePopoverDismiss(
    borderPopoverOpen,
    borderTriggerRef,
    borderPopoverRef,
    closeBorderPopover,
    "[data-color-picker-portal='true']",
  );
  usePopoverDismiss(
    spacingPopoverOpen,
    spacingTriggerRef,
    spacingPopoverRef,
    closeSpacingPopover,
  );
  usePopoverDismiss(
    casePopoverOpen,
    caseTriggerRef,
    casePopoverRef,
    closeCasePopover,
  );

  const isReadOnly = Boolean(metrics?.readOnly);
  const isButton =
    metrics?.kind === "button" ||
    selectedBlockId.includes("button") ||
    selectedBlockId.includes("cta") ||
    selectedBlockId.includes("btn");
  const formats = metrics?.formats ?? [];
  const currentFontSize =
    metrics?.liveFontSize ??
    fontSize?.[activeBreakpoint] ??
    fontSize?.desktop ??
    metrics?.fontSize ??
    16;
  const currentLineHeight =
    lineHeight?.[activeBreakpoint] ??
    lineHeight?.desktop ??
    metrics?.lineHeight ??
    1.3;
  const currentLetterSpacing =
    letterSpacing?.[activeBreakpoint] ??
    letterSpacing?.desktop ??
    metrics?.letterSpacing ??
    0;
  const currentTextTransform: TextTransform =
    textTransform?.[activeBreakpoint] ?? textTransform?.desktop ?? "none";
  const currentHex = cssColorToHex(
    textColor || metrics?.color,
    cssColorToHex(globalBrand.textColor, "#0F0E0D"),
  );
  const currentButtonBgHex = cssColorToHex(
    buttonBackground || metrics?.backgroundColor,
    cssColorToHex(globalBrand.primaryColor, "#BC5633"),
  );
  const effectiveBorderColorHex = cssColorToHex(
    buttonBorderColor || metrics?.borderColor,
    cssColorToHex(globalBrand.primaryColor, "#BC5633"),
  );
  const effectiveBorderWidth =
    buttonBorderWidth || metrics?.borderWidth || "0px";
  const effectiveButtonRadius =
    buttonRadius || metrics?.borderRadius || "9999px";
  const buttonRadiusPx = parseRadiusPx(effectiveButtonRadius);
  const buttonIsPill = isPillRadius(effectiveButtonRadius);
  const activeButtonIcon =
    iconConfig?.name ?? metrics?.iconName ?? metrics?.defaultIconName ?? "none";

  const toggleLinkPopover = () => {
    if (!linkPopoverOpen && linkTriggerRef.current) {
      setPopoverCoords(computePopoverCoords(linkTriggerRef.current, 260, 190));
      setBorderPopoverOpen(false);
      setSpacingPopoverOpen(false);
      setCasePopoverOpen(false);
      setFontPopoverOpen(false);
    }
    setLinkPopoverOpen((prev) => !prev);
  };

  const toggleBorderPopover = () => {
    if (!borderPopoverOpen && borderTriggerRef.current) {
      setBorderPopoverCoords(
        computePopoverCoords(borderTriggerRef.current, 280, 230),
      );
      setLinkPopoverOpen(false);
      setSpacingPopoverOpen(false);
      setCasePopoverOpen(false);
      setFontPopoverOpen(false);
    }
    setBorderPopoverOpen((prev) => !prev);
  };

  const toggleSpacingPopover = () => {
    if (!spacingPopoverOpen && spacingTriggerRef.current) {
      setSpacingPopoverCoords(
        computePopoverCoords(spacingTriggerRef.current, 280, 276),
      );
      setLinkPopoverOpen(false);
      setBorderPopoverOpen(false);
      setCasePopoverOpen(false);
      setFontPopoverOpen(false);
      onIconPickerOpenChange(false);
    }
    setSpacingPopoverOpen((prev) => !prev);
  };

  const toggleCasePopover = () => {
    if (!casePopoverOpen && caseTriggerRef.current) {
      setCasePopoverCoords(
        computePopoverCoords(caseTriggerRef.current, 216, 200),
      );
      setLinkPopoverOpen(false);
      setBorderPopoverOpen(false);
      setSpacingPopoverOpen(false);
      setFontPopoverOpen(false);
      onIconPickerOpenChange(false);
    }
    setCasePopoverOpen((prev) => !prev);
  };

  const handleFontOpenChange = (open: boolean) => {
    if (open) {
      setLinkPopoverOpen(false);
      setBorderPopoverOpen(false);
      setSpacingPopoverOpen(false);
      setCasePopoverOpen(false);
      onIconPickerOpenChange(false);
    }
    setFontPopoverOpen(open);
  };

  const handleIconOpenChange = (open: boolean) => {
    if (open) {
      setLinkPopoverOpen(false);
      setBorderPopoverOpen(false);
      setSpacingPopoverOpen(false);
      setCasePopoverOpen(false);
      setFontPopoverOpen(false);
    }
    onIconPickerOpenChange(open);
  };

  return (
    <QuickBarShell>
      <span className="hidden sm:inline-block px-1.5 text-[11px] font-medium text-[var(--dash-ink-tertiary)] max-w-[110px] truncate shrink-0">
        {metrics?.label || selectedBlockId}
      </span>

      <QuickBarDivider hideOnMobile />

      {/* 1-tap Edit Copy (hidden for dynamic read-only text) */}
      {!isReadOnly && (
        <button
          type="button"
          title="Edit text"
          aria-label="Edit text"
          onClick={() => {
            if (
              typeof window !== "undefined" &&
              window.innerWidth < 1024 &&
              onOpenInspector
            ) {
              onOpenInspector();
            } else {
              setIsEditingText(true);
            }
          }}
          className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-inset)] hover:text-[var(--dash-brand)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
        >
          <CaseSensitiveIcon className="w-3.5 h-3.5" />
        </button>
      )}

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
            className={`w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 active:scale-[0.96] transition-[background-color,color,transform] duration-150 ${
              active
                ? "bg-[var(--dash-brand)] text-white"
                : "text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-inset)] hover:text-[var(--dash-ink)]"
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
          </button>
        );
      })}

      <QuickBarDivider />

      {/* Font family picker */}
      <FontPickerPopover
        variant="compact"
        label="Typeface"
        allowInherit={true}
        value={fontFamily || ""}
        open={fontPopoverOpen}
        onOpenChange={handleFontOpenChange}
        onChange={(cssFamily) => updateFontFamily(selectedBlockId, cssFamily)}
      />

      {/* Font size stepper */}
      <div className="flex items-center gap-0.5 bg-[var(--dash-surface-subtle)] border border-[var(--dash-border-strong)] rounded-[7px] px-1 h-8 sm:h-7 shrink-0">
        <button
          type="button"
          title="Decrease font size"
          aria-label="Decrease font size"
          onMouseDown={(e) => {
            e.preventDefault();
            updateFontSize(
              selectedBlockId,
              activeBreakpoint,
              Math.max(8, Math.round(currentFontSize) - 2),
            );
          }}
          className="w-6 h-6 sm:w-5 sm:h-5 flex items-center justify-center rounded text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-transform"
        >
          <MinusIcon className="w-3 h-3" />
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
              Math.min(160, Math.round(currentFontSize) + 2),
            );
          }}
          className="w-6 h-6 sm:w-5 sm:h-5 flex items-center justify-center rounded text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-transform"
        >
          <PlusIcon className="w-3 h-3" />
        </button>
      </div>

      {/* Line height & letter spacing */}
      {!isButton && (
        <button
          ref={spacingTriggerRef}
          type="button"
          title="Line height & letter spacing"
          aria-label="Line height and letter spacing"
          aria-haspopup="dialog"
          aria-expanded={spacingPopoverOpen}
          onMouseDown={(e) => e.preventDefault()}
          onClick={toggleSpacingPopover}
          className={`h-8 sm:h-7 px-2 rounded-[7px] inline-flex items-center gap-1 text-[11px] font-medium border shrink-0 active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 ${
            spacingPopoverOpen
              ? "bg-[var(--dash-brand)] text-white border-[var(--dash-brand)]"
              : "border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)]"
          }`}
        >
          <LineHeightIcon className="w-3.5 h-3.5" />
          <span className="tabular-nums">{currentLineHeight.toFixed(2)}</span>
        </button>
      )}

      {/* Text case (Uppercase / Title case / Lowercase / Default) */}
      <button
        ref={caseTriggerRef}
        type="button"
        title={`Text case: ${getCaseLabel(currentTextTransform)}`}
        aria-label={`Text case: ${getCaseLabel(currentTextTransform)}`}
        aria-haspopup="dialog"
        aria-expanded={casePopoverOpen}
        onMouseDown={(e) => e.preventDefault()}
        onClick={toggleCasePopover}
        className={`h-8 sm:h-7 px-2 rounded-[7px] inline-flex items-center gap-0.5 text-[11px] font-semibold border shrink-0 active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 ${
          casePopoverOpen || currentTextTransform !== "none"
            ? "bg-[var(--dash-brand)] text-white border-[var(--dash-brand)]"
            : "border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)]"
        }`}
      >
        <span>{getCaseTriggerGlyph(currentTextTransform)}</span>
        <ChevronDownIcon className="w-3 h-3 opacity-75" />
      </button>

      {/* Text color */}
      <ColorPickerPopover
        label="Text color"
        currentColor={currentHex}
        onChange={(color) => updateTextColor(selectedBlockId, color)}
      />

      {/* Button Quick Controls: Fill Color, Border & Roundness, Icon, Link */}
      {isButton && (
        <>
          <ColorPickerPopover
            label="Button fill"
            currentColor={currentButtonBgHex}
            onChange={(color) =>
              updateButtonBackground(selectedBlockId, color)
            }
          />

          <button
            ref={borderTriggerRef}
            type="button"
            title="Button border & corner roundness"
            aria-label="Button border & corner roundness"
            onClick={toggleBorderPopover}
            className={`h-8 sm:h-7 px-2 rounded-[7px] inline-flex items-center gap-1 text-[11px] font-medium border shrink-0 active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 ${
              borderPopoverOpen
                ? "bg-[var(--dash-brand)] text-white border-[var(--dash-brand)]"
                : "border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)]"
            }`}
          >
            <SquareDashedIcon className="w-3.5 h-3.5" />
            <span className="tabular-nums">
              {buttonIsPill ? "Pill" : `${buttonRadiusPx}px`}
            </span>
          </button>

          <IconPickerPopover
            variant="compact"
            allowNone={true}
            label="Button icon"
            value={activeButtonIcon}
            open={iconPickerOpen}
            onOpenChange={handleIconOpenChange}
            onChange={(name) => updateIconProp(selectedBlockId, { name })}
          />

          {metrics?.supportsLink !== false && (
            <button
              ref={linkTriggerRef}
              type="button"
              title="Edit button destination link"
              onClick={toggleLinkPopover}
              className={`h-8 sm:h-7 px-2 rounded-[7px] inline-flex items-center gap-1 text-[11px] font-medium border shrink-0 active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 ${
                linkPopoverOpen || buttonLink
                  ? "bg-[var(--dash-brand)] text-white border-[var(--dash-brand)]"
                  : "border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)]"
              }`}
            >
              <LinkIcon className="w-3.5 h-3.5" />
              <span className="hidden md:inline max-w-[80px] truncate">
                {buttonLink || "Link"}
              </span>
            </button>
          )}
        </>
      )}

      {onOpenInspector && (
        <QuickBarEditButton
          onClick={onOpenInspector}
          title="Open element inspector"
        />
      )}

      <QuickBarDivider />

      <button
        type="button"
        title="Reset position & size"
        aria-label="Reset position & size"
        onClick={() => resetElementGeometry(selectedBlockId, activeBreakpoint)}
        className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
      >
        <RefreshCwIcon className="w-3.5 h-3.5" />
      </button>

      <span className="ml-0.5 pl-1 border-l border-[var(--dash-border)] inline-flex items-center shrink-0">
        <button
          type="button"
          title="Hide element"
          aria-label="Hide element"
          onClick={() => deleteElement(selectedBlockId)}
          className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-danger)] hover:bg-[var(--dash-danger)] hover:text-white active:scale-[0.96] transition-[background-color,color,transform] duration-150"
        >
          <Trash2Icon className="w-3.5 h-3.5" />
        </button>
      </span>

      <QuickBarCloseButton
        title="Close bar"
        onClick={() => {
          setIsEditingText(false);
          setSelectedBlockId(null);
          setLinkPopoverOpen(false);
          setBorderPopoverOpen(false);
          setSpacingPopoverOpen(false);
          setCasePopoverOpen(false);
          setFontPopoverOpen(false);
          onIconPickerOpenChange(false);
        }}
      />

      {!isButton &&
        spacingPopoverOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <TextSpacingPopover
            popoverRef={spacingPopoverRef}
            coords={spacingPopoverCoords}
            lineHeight={currentLineHeight}
            letterSpacing={currentLetterSpacing}
            onChangeLineHeight={(val) =>
              updateLineHeight(selectedBlockId, activeBreakpoint, val)
            }
            onChangeLetterSpacing={(val) =>
              updateLetterSpacing(selectedBlockId, activeBreakpoint, val)
            }
            onClose={closeSpacingPopover}
          />,
          document.body,
        )}

      {casePopoverOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <TextCasePopover
            popoverRef={casePopoverRef}
            coords={casePopoverCoords}
            value={currentTextTransform}
            onChange={(val) =>
              updateTextTransform(selectedBlockId, activeBreakpoint, val)
            }
            onClose={closeCasePopover}
          />,
          document.body,
        )}

      {isButton &&
        borderPopoverOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <ButtonBorderPopover
            popoverRef={borderPopoverRef}
            coords={borderPopoverCoords}
            radiusPx={buttonRadiusPx}
            isPill={buttonIsPill}
            borderWidth={effectiveBorderWidth}
            borderColorHex={effectiveBorderColorHex}
            onChangeRadius={(val) => updateButtonRadius(selectedBlockId, val)}
            onChangeBorderWidth={(w) => {
              updateButtonBorderWidth(selectedBlockId, w);
              if (w !== "0px" && !buttonBorderColor) {
                updateButtonBorderColor(
                  selectedBlockId,
                  effectiveBorderColorHex,
                );
              }
            }}
            onChangeBorderColor={(c) => {
              updateButtonBorderColor(selectedBlockId, c);
              if (effectiveBorderWidth === "0px") {
                updateButtonBorderWidth(selectedBlockId, "1px");
              }
            }}
            onClose={closeBorderPopover}
          />,
          document.body,
        )}

      {isButton &&
        linkPopoverOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <ButtonLinkPopover
            popoverRef={linkPopoverRef}
            coords={popoverCoords}
            value={buttonLink || ""}
            onChange={(href) => updateButtonLink(selectedBlockId, href)}
            onClose={closeLinkPopover}
          />,
          document.body,
        )}
    </QuickBarShell>
  );
}
