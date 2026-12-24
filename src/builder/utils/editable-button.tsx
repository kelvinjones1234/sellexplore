"use client";

import { useBuilderStore } from "@/src/builder/store/use-builder-store";
import {
  cssColorToHex,
  deriveStyleFormats,
  setNodeRuntimeMetrics,
} from "@/src/builder/store/node-runtime-registry";
import { getIconComponent } from "@/src/builder/icon-registry";
import { RegistryIcon } from "@/src/builder/registry-icon";
import { LinkIcon } from "@/src/components/icons";
import { resolveFontCssFamily } from "@/src/templates/font-registry";
import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useEffect,
} from "react";
import { CanvasNode, CanvasNodeProps } from "../canvas-node";
import {
  domRectToCanvasRect,
  measureCanvasMetrics,
} from "./canvas-coordinates";
import { roundRect } from "./snapping";
import {
  insertPlainTextOnPaste,
  normalizeInlineText,
  placeCaretAtEnd,
} from "../editable-text";

function normalizeComputedRadius(raw?: string, fallback = "9999px"): string {
  if (!raw) return fallback;
  const match = raw.trim().match(/^(\d+(?:\.\d+)?)/);
  if (!match) return fallback;
  const n = parseFloat(match[1]);
  if (!Number.isFinite(n)) return fallback;
  return n >= 999 ? "9999px" : `${Math.round(n)}px`;
}

function normalizeComputedBorderWidth(raw?: string, fallback = "0px"): string {
  if (!raw) return fallback;
  const match = raw.trim().match(/^(\d+(?:\.\d+)?)/);
  if (!match) return fallback;
  const n = parseFloat(match[1]);
  if (!Number.isFinite(n)) return fallback;
  return `${Math.round(n)}px`;
}

export interface EditableButtonProps extends Omit<
  CanvasNodeProps,
  "children" | "cornerMode"
> {
  defaultText: string;
  supportsLink?: boolean;
  defaultIconName?: string;
  defaultIconSize?: number;
  icon?: React.ReactNode;
  iconPosition?: "left" | "right";
}

export default function EditableButton({
  id,
  defaultText,
  supportsLink = true,
  defaultIconName,
  defaultIconSize = 20,
  icon,
  iconPosition = "left",
  className = "",
  style,
  ...canvasProps
}: EditableButtonProps) {
  const activeBreakpoint = useBuilderStore((state) => state.activeBreakpoint);
  const updateContent = useBuilderStore((state) => state.updateContent);
  const activeBgColor = useBuilderStore(
    (state) => state.buttonBackgrounds?.[id],
  );
  const activeBorderWidth = useBuilderStore(
    (state) => state.buttonBorderWidths?.[id],
  );
  const activeBorderColor = useBuilderStore(
    (state) => state.buttonBorderColors?.[id],
  );
  const activeRadius = useBuilderStore((state) => state.buttonRadii?.[id]);
  const activeButtonLink = useBuilderStore((state) => state.buttonLinks?.[id]);
  const activeIconConfig = useBuilderStore((state) => state.iconProps?.[id]);
  const textValue = useBuilderStore((state) => {
    if (state.activeBreakpoint === "mobile" && id in state.mobileContent)
      return state.mobileContent[id];
    return state.content[id] ?? defaultText;
  });

  const rawActiveFontFamily = useBuilderStore((state) => state.fontFamily?.[id]);
  const activeFontFamily = rawActiveFontFamily
    ? resolveFontCssFamily(rawActiveFontFamily, rawActiveFontFamily)
    : undefined;
  const activeTextAlign = useBuilderStore((state) => {
    const pb = state.textAlign?.[id];
    return pb?.[state.activeBreakpoint] ?? pb?.desktop;
  });
  const activeTextTransform = useBuilderStore((state) => {
    const pb = state.textTransform?.[id];
    return pb?.[state.activeBreakpoint] ?? pb?.desktop ?? "none";
  });
  const activeCustomFontSize = useBuilderStore((state) => {
    const pb = state.fontSize?.[id];
    return pb?.[state.activeBreakpoint] ?? pb?.desktop;
  });
  const activeTextColor = useBuilderStore((state) => state.textColor?.[id]);
  const activeFormats = useBuilderStore((state) => state.textFormats?.[id]);

  const styleFontWeight = style?.fontWeight;
  const styleFontStyle = style?.fontStyle;
  const styleTextDecoration = style?.textDecoration;
  const styleColor = style?.color;
  const styleFontFamily = style?.fontFamily;
  const styleBackgroundColor = style?.backgroundColor;
  const styleBorderColor = style?.borderColor;
  const styleBorderWidth = style?.borderWidth;
  const styleBorderRadius = style?.borderRadius;

  // The formats actually applied to the rendered button: the persisted array
  // when it exists, otherwise the caller's default style (buttons are
  // default-bold via `style`). Published to the toolbar so B/I/U reflect what
  // is really on the canvas.
  const effectiveFormats = useMemo<string[]>(
    () =>
      Array.isArray(activeFormats)
        ? activeFormats
        : deriveStyleFormats({
            fontWeight: styleFontWeight,
            fontStyle: styleFontStyle,
            textDecoration: styleTextDecoration,
          }),
    [activeFormats, styleFontWeight, styleFontStyle, styleTextDecoration],
  );

  const activeLetterSpacing = useBuilderStore((state) => {
    const pb = state.letterSpacing?.[id];
    // Only pin an explicit value; otherwise tracking-* utilities on className
    // keep the canvas button in sync with the storefront.
    return pb?.[state.activeBreakpoint] ?? pb?.desktop ?? style?.letterSpacing;
  });

  const effectiveIconName = activeIconConfig?.name ?? defaultIconName;
  const effectiveIconPos = activeIconConfig?.position ?? iconPosition;
  const effectiveIconSize =
    activeIconConfig?.size?.[activeBreakpoint] ??
    activeIconConfig?.size?.desktop ??
    defaultIconSize;
  const effectiveIconColor = activeIconConfig?.color;
  const effectiveIconRotation = activeIconConfig?.rotation ?? 0;

  const hasDynamicIcon = Boolean(
    effectiveIconName &&
      effectiveIconName !== "none" &&
      getIconComponent(effectiveIconName, defaultIconName || "none"),
  );

  const resolvedIconNode =
    effectiveIconName === "none"
      ? null
      : hasDynamicIcon
        ? (
            <RegistryIcon
              name={effectiveIconName}
              fallback={defaultIconName || "none"}
              className="shrink-0"
              style={{
                width: `${effectiveIconSize}px`,
                height: `${effectiveIconSize}px`,
                ...(effectiveIconColor ? { color: effectiveIconColor } : {}),
                ...(effectiveIconRotation
                  ? { transform: `rotate(${effectiveIconRotation}deg)` }
                  : {}),
              }}
            />
          )
        : icon;

  const setSelectedBlockId = useBuilderStore(
    (state) => state.setSelectedBlockId,
  );
  const setIsEditingText = useBuilderStore((state) => state.setIsEditingText);
  const requestOpenIconPicker = useBuilderStore(
    (state) => state.requestOpenIconPicker,
  );
  const isSelected = useBuilderStore((state) => state.selectedBlockId === id);
  const isEditingText = useBuilderStore((state) => state.isEditingText);

  const isEditingThis = isSelected && isEditingText;

  const [baseFontSize, setBaseFontSize] = useState<number | null>(null);
  const probeRef = useRef<HTMLDivElement>(null);
  const visibleRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const el = visibleRef.current?.closest("[data-layout-node]") as HTMLElement | null;
    const cs = el ? getComputedStyle(el) : null;
    const computedSize = cs ? parseFloat(cs.fontSize) : baseFontSize ?? 16;
    const frame =
      typeof document !== "undefined"
        ? document.getElementById("builder-canvas")
        : null;
    let rect = { x: 0, y: 0, width: 0, height: 0 };
    if (el && frame) {
      const metrics = measureCanvasMetrics(frame);
      rect = roundRect(domRectToCanvasRect(el.getBoundingClientRect(), metrics));
    }

    const literalStyleBg =
      typeof styleBackgroundColor === "string" &&
      !styleBackgroundColor.includes("var(")
        ? styleBackgroundColor
        : undefined;

    setNodeRuntimeMetrics(id, {
      id,
      label: "Button",
      kind: "button",
      defaultText,
      supportsLink,
      iconName: effectiveIconName,
      defaultIconName,
      iconSize: effectiveIconSize,
      iconColor: effectiveIconColor,
      iconPosition: effectiveIconPos,
      iconRotation: effectiveIconRotation,
      formats: effectiveFormats,
      fontSize: Math.round(
        activeCustomFontSize ?? (Number.isFinite(computedSize) ? computedSize : 16),
      ),
      lineHeight: 1.2,
      letterSpacing: activeLetterSpacing != null ? Number(activeLetterSpacing) : 0,
      color: cssColorToHex(
        activeTextColor || cs?.color || (styleColor as string),
        "#FFFFFF",
      ),
      fontFamily: activeFontFamily || (styleFontFamily as string) || "Inter, sans-serif",
      backgroundColor:
        activeBgColor ||
        literalStyleBg ||
        (cs ? cssColorToHex(cs.backgroundColor, "#BC5633") : "#BC5633"),
      borderColor: activeBorderColor || (styleBorderColor as string),
      borderWidth:
        activeBorderWidth ||
        normalizeComputedBorderWidth(
          (styleBorderWidth as string) || cs?.borderTopWidth,
          "0px",
        ),
      borderRadius:
        activeRadius ||
        normalizeComputedRadius(
          (styleBorderRadius as string) || cs?.borderTopLeftRadius,
          "9999px",
        ),
      rect,
    });
  }, [
    id,
    defaultText,
    supportsLink,
    effectiveFormats,
    baseFontSize,
    activeCustomFontSize,
    activeLetterSpacing,
    activeTextColor,
    activeFontFamily,
    activeBgColor,
    activeBorderColor,
    activeBorderWidth,
    activeRadius,
    effectiveIconName,
    defaultIconName,
    effectiveIconSize,
    effectiveIconColor,
    effectiveIconPos,
    effectiveIconRotation,
    styleColor,
    styleFontFamily,
    styleBackgroundColor,
    styleBorderColor,
    styleBorderWidth,
    styleBorderRadius,
    textValue,
    activeBreakpoint,
  ]);

  useLayoutEffect(() => {
    const probe = probeRef.current;
    if (!probe) return;
    const measure = () => {
      const computed = parseFloat(getComputedStyle(probe).fontSize);
      if (Number.isFinite(computed)) setBaseFontSize(computed);
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (probe.parentElement) ro.observe(probe.parentElement);
    return () => ro.disconnect();
  }, []);

  const [editingState, setEditingState] = useState<{
    active: boolean;
    seed: string;
  }>({ active: false, seed: textValue });
  if (isEditingThis && !editingState.active) {
    setEditingState({ active: true, seed: textValue });
  } else if (!isEditingThis && editingState.active) {
    setEditingState({ active: false, seed: textValue });
  }

  useLayoutEffect(() => {
    if (!isEditingThis || !visibleRef.current) return;
    if (document.activeElement === visibleRef.current) return;
    const domText = normalizeInlineText(visibleRef.current, true);
    if (domText !== textValue) {
      visibleRef.current.textContent = textValue;
    }
  }, [isEditingThis, textValue]);

  // Auto-focus label span when entering edit mode
  useEffect(() => {
    if (isEditingThis && visibleRef.current) {
      placeCaretAtEnd(visibleRef.current);
    }
  }, [isEditingThis]);

  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const clickedIcon = Boolean(
        (e.target as HTMLElement | null)?.closest('[data-button-icon="true"]'),
      );
      if (clickedIcon) {
        setSelectedBlockId(id);
        setIsEditingText(false);
        requestOpenIconPicker(id);
        return;
      }
      if (isSelected && !isEditingThis) {
        setIsEditingText(true);
        return;
      }
      setSelectedBlockId(id);
    },
    [
      id,
      isSelected,
      isEditingThis,
      requestOpenIconPicker,
      setSelectedBlockId,
      setIsEditingText,
    ],
  );

  const handleDoubleClick = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const clickedIcon = Boolean(
        (e.target as HTMLElement | null)?.closest('[data-button-icon="true"]'),
      );
      if (clickedIcon) {
        setSelectedBlockId(id);
        setIsEditingText(false);
        requestOpenIconPicker(id);
        return;
      }
      setSelectedBlockId(id);
      setIsEditingText(true);
    },
    [id, requestOpenIconPicker, setSelectedBlockId, setIsEditingText],
  );

  const handleInput = useCallback(
    (e: React.FormEvent<HTMLElement>) => {
      updateContent(id, normalizeInlineText(e.currentTarget, true), activeBreakpoint);
    },
    [id, activeBreakpoint, updateContent],
  );

  const handleBlur = useCallback(
    (e: React.FocusEvent<HTMLElement>) => {
      updateContent(
        id,
        normalizeInlineText(e.currentTarget, true).trim(),
        activeBreakpoint,
      );
      setIsEditingText(false);
    },
    [id, activeBreakpoint, updateContent, setIsEditingText],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLElement>) => {
      if (e.key === " " && isEditingThis) {
        e.stopPropagation();
        return;
      }
      if (e.key === "Enter" || e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        updateContent(
          id,
          normalizeInlineText(e.currentTarget, true).trim(),
          activeBreakpoint,
        );
        setIsEditingText(false);
        e.currentTarget.blur();
      }
    },
    [id, activeBreakpoint, isEditingThis, updateContent, setIsEditingText],
  );

  const handlePaste = useCallback(
    (e: React.ClipboardEvent<HTMLElement>) => {
      insertPlainTextOnPaste(e, true);
      updateContent(id, normalizeInlineText(e.currentTarget, true), activeBreakpoint);
    },
    [id, activeBreakpoint, updateContent],
  );

  const nodeWrapperStyle: React.CSSProperties = {
    ...(style?.display ? { display: style.display } : {}),
    ...(style?.width ? { width: style.width } : {}),
    ...(style?.zIndex != null ? { zIndex: style.zIndex } : {}),
  };
  const isFullWidth = style?.display === "block" || style?.width === "100%";
  const usesFlexLayout = /\b(inline-)?flex\b/.test(className);
  const innerBaseStyle: React.CSSProperties | undefined =
    style && usesFlexLayout && style.display === "block"
      ? (({ display: _display, ...rest }) => {
          void _display;
          return rest;
        })(style)
      : style;

  const interactiveIconNode = resolvedIconNode ? (
    <span
      data-button-icon="true"
      title="Click to edit button icon"
      className={`inline-flex items-center justify-center rounded-[4px] p-0.5 -m-0.5 cursor-pointer transition-[outline-color] duration-150 ${
        isSelected
          ? "outline outline-1 outline-dashed outline-current hover:outline-solid"
          : "hover:outline hover:outline-1 hover:outline-dashed hover:outline-current"
      }`}
    >
      {resolvedIconNode}
    </span>
  ) : null;

  const slotContent = (
    <div
      className={`${className} w-full`}
      style={{
        ...innerBaseStyle,
        ...(Array.isArray(activeFormats)
          ? {
              fontWeight: activeFormats.includes("bold") ? "bold" : "normal",
              fontStyle: activeFormats.includes("italic") ? "italic" : "normal",
              textDecoration: activeFormats.includes("underline")
                ? "underline"
                : "none",
            }
          : {}),
        fontSize: activeCustomFontSize
          ? `${activeCustomFontSize}px`
          : style?.fontSize,
        fontFamily: activeFontFamily || style?.fontFamily || "var(--font-body)",
        textTransform:
          activeTextTransform as React.CSSProperties["textTransform"],
        ...(activeBorderWidth && {
          borderWidth: activeBorderWidth,
          borderStyle: activeBorderWidth !== "0px" ? "solid" : "none",
          ...(!activeBorderColor && activeBorderWidth !== "0px"
            ? { borderColor: (style?.borderColor as string) || "currentColor" }
            : {}),
        }),
        ...(activeRadius && { borderRadius: activeRadius }),
        ...(activeLetterSpacing != null && {
          letterSpacing: `${activeLetterSpacing}px`,
        }),
      }}
    >
      {effectiveIconPos === "left" && resolvedIconNode}
      <span className="whitespace-nowrap">{textValue || "\u00A0"}</span>
      {effectiveIconPos === "right" && resolvedIconNode}
    </div>
  );

  return (
    <CanvasNode
      id={id}
      label="Button"
      cornerMode="scale"
      preserveInlineOnMobile={!isFullWidth}
      slotContent={slotContent}
      onClick={handleClick}
      onDoubleClick={handleDoubleClick}
      // Layout-only style on CanvasNode avoids double backgrounds/borders behind shaped buttons.
      className=""
      style={nodeWrapperStyle}
      {...canvasProps}
    >
      {({ fontScale }) => {
        const computedFontSize =
          fontScale !== 1 && baseFontSize != null
            ? `${baseFontSize * fontScale}px`
            : style?.fontSize;

        const defaultFont = "var(--font-body)";
        const justifyFromAlign =
          activeTextAlign === "left"
            ? "flex-start"
            : activeTextAlign === "right"
              ? "flex-end"
              : activeTextAlign === "center"
                ? "center"
                : undefined;

        const computedStyle: React.CSSProperties = {
          ...innerBaseStyle,
          // A persisted textFormats array is the source of truth for weight,
          // style, and decoration (defined-but-empty = "explicitly off", so the
          // bold toggle can undo a default-bold button). With no saved formats
          // the caller's default style applies.
          ...(Array.isArray(activeFormats)
            ? {
                fontWeight: activeFormats.includes("bold")
                  ? "bold"
                  : "normal",
                fontStyle: activeFormats.includes("italic")
                  ? "italic"
                  : "normal",
                textDecoration: activeFormats.includes("underline")
                  ? "underline"
                  : "none",
              }
            : {}),
          fontSize: activeCustomFontSize
            ? `${activeCustomFontSize}px`
            : computedFontSize,
          fontFamily: activeFontFamily || style?.fontFamily || defaultFont,
          textTransform:
            activeTextTransform as React.CSSProperties["textTransform"],
          ...(justifyFromAlign && { justifyContent: justifyFromAlign }),
          color: activeTextColor || style?.color || "inherit",

          // Background & Radius (clear any gradient-image when custom/transparent fill is active)
          ...(activeBgColor && {
            backgroundColor: activeBgColor,
            backgroundImage: "none",
          }),
          ...(activeRadius && { borderRadius: activeRadius }),

          // Border Styles
          ...(activeBorderWidth && {
            borderWidth: activeBorderWidth,
            borderStyle: activeBorderWidth !== "0px" ? "solid" : "none",
            ...(!activeBorderColor && activeBorderWidth !== "0px"
              ? { borderColor: (style?.borderColor as string) || "currentColor" }
              : {}),
          }),
          ...(activeBorderColor && { borderColor: activeBorderColor }),

          ...(activeLetterSpacing != null && {
            letterSpacing: `${activeLetterSpacing}px`,
          }),
          outline: "none",
        };

        return (
          <>
            {/* Invisible probe for measuring font scales */}
            <div
              data-snap-target="button"
              ref={probeRef}
              aria-hidden="true"
              className={className}
              style={{
                ...innerBaseStyle,
                position: "absolute",
                visibility: "hidden",
                pointerEvents: "none",
                height: 0,
                width: "max-content",
                overflow: "hidden",
              }}
            >
              {effectiveIconPos === "left" && resolvedIconNode}
              <span>{textValue}</span>
              {effectiveIconPos === "right" && resolvedIconNode}
            </div>

            {/* Visible Canvas Button (role="button" so inline contentEditable is valid HTML & supports Spacebar) */}
            <div
              role="button"
              tabIndex={0}
              draggable={false}
              data-snap-target="button"
              data-layout-node={id}
              data-os2-inline-editing={isEditingThis ? "true" : undefined}
              style={computedStyle}
              onDragStart={(e) => {
                if (isEditingThis) e.preventDefault();
              }}
              onMouseDown={(e) => {
                if (isEditingThis && e.target !== visibleRef.current) {
                  e.preventDefault();
                  visibleRef.current?.focus();
                }
              }}
              className={`${className} relative w-full h-full select-none focus:outline-none focus:ring-0 transition-[font-size] duration-150 ease-out`}
            >
              {effectiveIconPos === "left" && interactiveIconNode}
              <span
                ref={visibleRef}
                draggable={false}
                contentEditable={isEditingThis}
                suppressContentEditableWarning={true}
                onDragStart={(e) => e.preventDefault()}
                onInput={handleInput}
                onPaste={handlePaste}
                onBlur={handleBlur}
                onKeyDown={handleKeyDown}
                onKeyUp={(e) => {
                  if (isEditingThis && e.key === " ") {
                    e.preventDefault();
                    e.stopPropagation();
                  }
                }}
                className={`whitespace-nowrap outline-none select-text ${
                  isEditingThis ? "cursor-text" : "cursor-move"
                }`}
                style={{
                  minWidth: isEditingThis ? "6px" : "auto",
                  display: "inline-block",
                }}
              >
                {isEditingThis ? editingState.seed : textValue}
              </span>
              {effectiveIconPos === "right" && interactiveIconNode}
              {isSelected && supportsLink && activeButtonLink && (
                <span
                  title={`Linked to ${activeButtonLink}`}
                  className="ml-1.5 inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#0F0E0D] text-white shrink-0"
                >
                  <LinkIcon className="w-2.5 h-2.5" strokeWidth={2} />
                </span>
              )}
            </div>
          </>
        );
      }}
    </CanvasNode>
  );
}
