"use client";

import { useCallback, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  BoldIcon,
  ChevronDownIcon,
  CopyIcon,
  EyeIcon,
  EyeOffIcon,
  ImageIcon,
  ItalicIcon,
  LineHeightIcon,
  MinusIcon,
  PlusIcon,
  SquareDashedIcon,
  Trash2Icon,
  UnderlineIcon,
} from "@/src/components/icons";
import type { OS2EditableImageTarget } from "@/src/storefront-core/os2/editor-context";
import { cssColorToHex } from "@/src/builder/store/node-runtime-registry";
import {
  useBuilderStore,
  type TextTransform,
} from "@/src/builder/store/use-builder-store";
import ColorPickerPopover from "@/src/builder/utils/color-picker-popover";
import FontPickerPopover from "@/src/builder/utils/font-picker-popover";
import IconPickerPopover from "@/src/builder/utils/icon-picker-popover";
import type {
  OS2BlockStyle,
  OS2PageTemplateJson,
  OS2Scope,
} from "@/src/templates/os2.types";
import type { TemplateManifestV2 } from "@/src/templates/template.types";
import {
  ButtonBorderPopover,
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

const EMPTY_OS2_PAGE: OS2PageTemplateJson = { sections: {}, order: [] };

interface OS2BlockQuickBarProps {
  selectedOS2Block: {
    scope: OS2Scope;
    sectionId: string;
    blockId: string;
  };
  os2Manifest: TemplateManifestV2;
  onOpenInspector?: () => void;
  onOpenImageEditor?: (target: OS2EditableImageTarget | null) => void;
}

export default function OS2BlockQuickBar({
  selectedOS2Block,
  os2Manifest,
  onOpenInspector,
  onOpenImageEditor,
}: OS2BlockQuickBarProps) {
  const os2HeaderGroup = useBuilderStore((s) => s.os2HeaderGroup);
  const os2FooterGroup = useBuilderStore((s) => s.os2FooterGroup);
  const os2PagesByKey = useBuilderStore((s) => s.os2PagesByKey);
  const activePageKey = useBuilderStore((s) => s.activePageKey);
  const globalBrand = useBuilderStore((s) => s.globalBrand);
  const pendingIconPickerId = useBuilderStore((s) => s.pendingIconPickerId);

  const requestOpenIconPicker = useBuilderStore(
    (s) => s.requestOpenIconPicker,
  );
  const setSelectedOS2Block = useBuilderStore((s) => s.setSelectedOS2Block);
  const moveOS2Block = useBuilderStore((s) => s.moveOS2Block);
  const duplicateOS2Block = useBuilderStore((s) => s.duplicateOS2Block);
  const toggleOS2BlockDisabled = useBuilderStore(
    (s) => s.toggleOS2BlockDisabled,
  );
  const removeOS2Block = useBuilderStore((s) => s.removeOS2Block);
  const updateOS2BlockStyle = useBuilderStore((s) => s.updateOS2BlockStyle);
  const updateOS2BlockSetting = useBuilderStore((s) => s.updateOS2BlockSetting);

  const [borderPopoverOpen, setBorderPopoverOpen] = useState(false);
  const [spacingPopoverOpen, setSpacingPopoverOpen] = useState(false);
  const [casePopoverOpen, setCasePopoverOpen] = useState(false);
  const [fontPopoverOpen, setFontPopoverOpen] = useState(false);
  const [iconPickerOpen, setIconPickerOpen] = useState(false);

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

  const borderTriggerRef = useRef<HTMLButtonElement>(null);
  const borderPopoverRef = useRef<HTMLDivElement>(null);
  const spacingTriggerRef = useRef<HTMLButtonElement>(null);
  const spacingPopoverRef = useRef<HTMLDivElement>(null);
  const caseTriggerRef = useRef<HTMLButtonElement>(null);
  const casePopoverRef = useRef<HTMLDivElement>(null);

  const closeBorderPopover = useCallback(() => setBorderPopoverOpen(false), []);
  const closeSpacingPopover = useCallback(
    () => setSpacingPopoverOpen(false),
    [],
  );
  const closeCasePopover = useCallback(() => setCasePopoverOpen(false), []);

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

  const pageTemplate =
    os2PagesByKey[activePageKey]?.templateJson ?? EMPTY_OS2_PAGE;
  const scopeContainer =
    selectedOS2Block.scope === "header"
      ? os2HeaderGroup
      : selectedOS2Block.scope === "footer"
        ? os2FooterGroup
        : pageTemplate;
  const section = scopeContainer.sections[selectedOS2Block.sectionId];
  const block = section?.blocks?.[selectedOS2Block.blockId];
  if (!section || !block) return null;

  const secSchema = os2Manifest.os2Sections[section.type];
  const blockSchema = secSchema?.blocks?.find((b) => b.type === block.type);
  const blockLabel = blockSchema?.name || block.type;
  const order = section.blockOrder ?? [];
  const blockIdx = order.indexOf(selectedOS2Block.blockId);
  const blockStyle = block.style ?? {};
  const selectedOS2BlockKey = `${selectedOS2Block.scope}:${selectedOS2Block.sectionId}:${selectedOS2Block.blockId}`;
  const effectiveIconPickerOpen =
    iconPickerOpen || pendingIconPickerId === selectedOS2BlockKey;

  const isBold =
    blockStyle.fontWeight === "700" || blockStyle.fontWeight === "600";
  const isItalic = blockStyle.fontStyle === "italic";
  const isUnderline = blockStyle.textDecoration === "underline";
  const currentFontSize =
    typeof blockStyle.fontSize === "number" ? blockStyle.fontSize : 16;
  const currentLineHeight =
    typeof blockStyle.lineHeight === "number" &&
    Number.isFinite(blockStyle.lineHeight)
      ? blockStyle.lineHeight
      : 1.3;
  const currentLetterSpacing =
    typeof blockStyle.letterSpacing === "number" &&
    Number.isFinite(blockStyle.letterSpacing)
      ? blockStyle.letterSpacing
      : 0;
  const currentTextTransform: TextTransform =
    blockStyle.textTransform ?? "none";
  const currentColorHex = cssColorToHex(
    blockStyle.color,
    globalBrand.textColor,
  );
  const isOS2Button = block.type.includes("button");
  const imageField = blockSchema?.settings.find(
    (s) => s.type === "image_picker",
  );
  const isImageOnlyBlock = Boolean(imageField) && block.type === "post";
  const hasIconSetting = Boolean(
    blockSchema?.settings.some(
      (s) => s.id === "icon" || s.type === "icon_picker",
    ),
  );
  const supportsIcon =
    hasIconSetting ||
    typeof blockStyle.iconName === "string" ||
    isOS2Button ||
    block.type.includes("badge") ||
    block.type.includes("feature");
  const activeIconName = String(
    blockStyle.iconName ||
      block.settings?.icon ||
      (isOS2Button ? "none" : "sparkles"),
  );
  const os2BgHex = cssColorToHex(
    blockStyle.backgroundColor,
    cssColorToHex(globalBrand.primaryColor, "#BC5633"),
  );
  const os2BorderColorHex = cssColorToHex(
    blockStyle.borderColor,
    cssColorToHex(globalBrand.primaryColor, "#BC5633"),
  );
  const os2RadiusRaw = blockStyle.borderRadius || "12px";
  const os2RadiusPx = parseRadiusPx(os2RadiusRaw);
  const os2IsPill = isPillRadius(os2RadiusRaw);
  const os2BorderWidth =
    blockStyle.borderWidth ?? (blockStyle.borderColor ? "1px" : "0px");

  const patchStyle = (patch: Partial<OS2BlockStyle>) =>
    updateOS2BlockStyle(
      selectedOS2Block.scope,
      selectedOS2Block.sectionId,
      selectedOS2Block.blockId,
      patch,
    );

  const toggleBorderPopover = () => {
    if (!borderPopoverOpen && borderTriggerRef.current) {
      setBorderPopoverCoords(
        computePopoverCoords(borderTriggerRef.current, 280, 230),
      );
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
      setBorderPopoverOpen(false);
      setCasePopoverOpen(false);
      setFontPopoverOpen(false);
      setIconPickerOpen(false);
    }
    setSpacingPopoverOpen((prev) => !prev);
  };

  const toggleCasePopover = () => {
    if (!casePopoverOpen && caseTriggerRef.current) {
      setCasePopoverCoords(
        computePopoverCoords(caseTriggerRef.current, 216, 200),
      );
      setBorderPopoverOpen(false);
      setSpacingPopoverOpen(false);
      setFontPopoverOpen(false);
      setIconPickerOpen(false);
    }
    setCasePopoverOpen((prev) => !prev);
  };

  return (
    <QuickBarShell>
      <span className="px-1.5 text-[11.5px] font-semibold text-[var(--dash-ink)] max-w-[110px] truncate shrink-0">
        {blockLabel}
      </span>

      <QuickBarDivider />

      {imageField && onOpenImageEditor && (
        <>
          <button
            type="button"
            data-os2-image-trigger="true"
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              onOpenImageEditor({
                scope: selectedOS2Block.scope,
                sectionId: selectedOS2Block.sectionId,
                blockId: selectedOS2Block.blockId,
                settingKey: imageField.id,
                label: imageField.label || blockLabel,
                mode: "single",
                defaultUrl:
                  typeof imageField.default === "string"
                    ? imageField.default
                    : undefined,
                anchorRect: {
                  top: r.top,
                  left: r.left,
                  width: r.width,
                  height: r.height,
                },
              });
            }}
            title="Change image"
            aria-label="Change image"
            className="h-8 sm:h-7 px-2.5 rounded-[7px] inline-flex items-center gap-1.5 text-[11px] font-semibold bg-[var(--dash-brand)] hover:bg-[var(--dash-brand-hover)] text-white shrink-0 active:scale-[0.96] transition-[background-color,transform] duration-150 cursor-pointer"
          >
            <ImageIcon className="w-3.5 h-3.5 shrink-0" />
            <span>Image</span>
          </button>
          {!isImageOnlyBlock && <QuickBarDivider />}
        </>
      )}

      {!isImageOnlyBlock && (
        <>
          <button
            type="button"
            onClick={() => patchStyle({ fontWeight: isBold ? "400" : "700" })}
            title="Bold"
            aria-label="Toggle bold"
            className={`w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 active:scale-[0.96] transition-[background-color,color,transform] duration-150 ${
              isBold
                ? "bg-[var(--dash-brand)] text-white"
                : "text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-inset)]"
            }`}
          >
            <BoldIcon className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() =>
              patchStyle({ fontStyle: isItalic ? "normal" : "italic" })
            }
            title="Italic"
            aria-label="Toggle italic"
            className={`w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 active:scale-[0.96] transition-[background-color,color,transform] duration-150 ${
              isItalic
                ? "bg-[var(--dash-brand)] text-white"
                : "text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-inset)]"
            }`}
          >
            <ItalicIcon className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() =>
              patchStyle({ textDecoration: isUnderline ? "none" : "underline" })
            }
            title="Underline"
            aria-label="Toggle underline"
            className={`w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 active:scale-[0.96] transition-[background-color,color,transform] duration-150 ${
              isUnderline
                ? "bg-[var(--dash-brand)] text-white"
                : "text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-inset)]"
            }`}
          >
            <UnderlineIcon className="w-3.5 h-3.5" />
          </button>

          <QuickBarDivider />

          <FontPickerPopover
            variant="compact"
            label="Font family"
            allowInherit={true}
            value={blockStyle.fontFamily ?? ""}
            open={fontPopoverOpen}
            onOpenChange={(open) => {
              if (open) {
                setBorderPopoverOpen(false);
                setSpacingPopoverOpen(false);
                setCasePopoverOpen(false);
                setIconPickerOpen(false);
              }
              setFontPopoverOpen(open);
            }}
            onChange={(cssFamily) =>
              patchStyle({ fontFamily: cssFamily || undefined })
            }
          />

          <button
            type="button"
            onClick={() =>
              patchStyle({ fontSize: Math.max(10, currentFontSize - 1) })
            }
            title="Decrease font size"
            aria-label="Decrease font size"
            className="w-7 h-8 sm:w-6 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96]"
          >
            <MinusIcon className="w-3.5 h-3.5" />
          </button>
          <span className="text-[11px] font-mono tabular-nums text-[var(--dash-ink-secondary)] px-1 shrink-0">
            {currentFontSize}px
          </span>
          <button
            type="button"
            onClick={() =>
              patchStyle({ fontSize: Math.min(96, currentFontSize + 1) })
            }
            title="Increase font size"
            aria-label="Increase font size"
            className="w-7 h-8 sm:w-6 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96]"
          >
            <PlusIcon className="w-3.5 h-3.5" />
          </button>

          {!isOS2Button && (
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

          <ColorPickerPopover
            label="Text color"
            currentColor={currentColorHex}
            onChange={(color) => patchStyle({ color })}
          />
        </>
      )}

      {isOS2Button && (
        <>
          <ColorPickerPopover
            label="Button fill"
            currentColor={os2BgHex}
            onChange={(backgroundColor) => patchStyle({ backgroundColor })}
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
              {os2IsPill ? "Pill" : `${os2RadiusPx}px`}
            </span>
          </button>
        </>
      )}

      {supportsIcon && (
        <IconPickerPopover
          variant="compact"
          allowNone={true}
          label="Icon"
          value={activeIconName}
          open={effectiveIconPickerOpen}
          onOpenChange={(open) => {
            if (open) {
              setBorderPopoverOpen(false);
              setSpacingPopoverOpen(false);
              setCasePopoverOpen(false);
              setFontPopoverOpen(false);
            }
            setIconPickerOpen(open);
            if (pendingIconPickerId) requestOpenIconPicker(null);
          }}
          onChange={(name) => {
            if (hasIconSetting) {
              updateOS2BlockSetting(
                selectedOS2Block.scope,
                selectedOS2Block.sectionId,
                selectedOS2Block.blockId,
                "icon",
                name,
              );
            }
            patchStyle({ iconName: name });
          }}
        />
      )}

      <QuickBarDivider />

      {blockIdx !== -1 && (
        <>
          <button
            type="button"
            disabled={blockIdx <= 0}
            onClick={() =>
              moveOS2Block(
                selectedOS2Block.scope,
                selectedOS2Block.sectionId,
                blockIdx,
                blockIdx - 1,
              )
            }
            title="Move block up"
            aria-label="Move block up"
            className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-inset)] disabled:opacity-35 active:scale-[0.96]"
          >
            <ChevronDownIcon className="w-3.5 h-3.5 rotate-180" />
          </button>
          <button
            type="button"
            disabled={blockIdx >= order.length - 1}
            onClick={() =>
              moveOS2Block(
                selectedOS2Block.scope,
                selectedOS2Block.sectionId,
                blockIdx,
                blockIdx + 1,
              )
            }
            title="Move block down"
            aria-label="Move block down"
            className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-inset)] disabled:opacity-35 active:scale-[0.96]"
          >
            <ChevronDownIcon className="w-3.5 h-3.5" />
          </button>
        </>
      )}

      <button
        type="button"
        onClick={() =>
          duplicateOS2Block(
            selectedOS2Block.scope,
            selectedOS2Block.sectionId,
            selectedOS2Block.blockId,
          )
        }
        title="Duplicate block"
        aria-label="Duplicate block"
        className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96]"
      >
        <CopyIcon className="w-3.5 h-3.5" />
      </button>

      <button
        type="button"
        onClick={() =>
          toggleOS2BlockDisabled(
            selectedOS2Block.scope,
            selectedOS2Block.sectionId,
            selectedOS2Block.blockId,
          )
        }
        title={block.disabled ? "Show block" : "Hide block"}
        aria-label="Toggle block visibility"
        className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96]"
      >
        {block.disabled ? (
          <EyeIcon className="w-3.5 h-3.5" />
        ) : (
          <EyeOffIcon className="w-3.5 h-3.5" />
        )}
      </button>

      {onOpenInspector && <QuickBarEditButton onClick={onOpenInspector} />}

      <span className="ml-0.5 pl-1 border-l border-[var(--dash-border)] inline-flex items-center shrink-0">
        <button
          type="button"
          onClick={() =>
            removeOS2Block(
              selectedOS2Block.scope,
              selectedOS2Block.sectionId,
              selectedOS2Block.blockId,
            )
          }
          title="Delete block"
          aria-label="Delete block"
          className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-danger)] hover:bg-[var(--dash-danger)] hover:text-white active:scale-[0.96] transition-[background-color,color,transform] duration-150"
        >
          <Trash2Icon className="w-3.5 h-3.5" />
        </button>
      </span>

      <QuickBarCloseButton
        title="Deselect block"
        onClick={() => {
          setSelectedOS2Block(null);
          setBorderPopoverOpen(false);
          setSpacingPopoverOpen(false);
          setCasePopoverOpen(false);
          setFontPopoverOpen(false);
          setIconPickerOpen(false);
          if (pendingIconPickerId) requestOpenIconPicker(null);
        }}
      />

      {!isOS2Button &&
        spacingPopoverOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <TextSpacingPopover
            popoverRef={spacingPopoverRef}
            coords={spacingPopoverCoords}
            lineHeight={currentLineHeight}
            letterSpacing={currentLetterSpacing}
            onChangeLineHeight={(val) => patchStyle({ lineHeight: val })}
            onChangeLetterSpacing={(val) => patchStyle({ letterSpacing: val })}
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
            onChange={(val) => patchStyle({ textTransform: val })}
            onClose={closeCasePopover}
          />,
          document.body,
        )}

      {isOS2Button &&
        borderPopoverOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <ButtonBorderPopover
            popoverRef={borderPopoverRef}
            coords={borderPopoverCoords}
            radiusPx={os2RadiusPx}
            isPill={os2IsPill}
            borderWidth={os2BorderWidth}
            borderColorHex={os2BorderColorHex}
            onChangeRadius={(borderRadius) => patchStyle({ borderRadius })}
            onChangeBorderWidth={(w) =>
              patchStyle({
                borderWidth: w,
                ...(w !== "0px" && !blockStyle.borderColor
                  ? { borderColor: os2BorderColorHex }
                  : {}),
              })
            }
            onChangeBorderColor={(borderColor) =>
              patchStyle({
                borderColor,
                ...(os2BorderWidth === "0px" ? { borderWidth: "1px" } : {}),
              })
            }
            onClose={closeBorderPopover}
          />,
          document.body,
        )}
    </QuickBarShell>
  );
}
