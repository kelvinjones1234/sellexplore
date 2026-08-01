"use client";

import { useBuilderStore } from "@/src/builder/store/useBuilderStore";
import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  useEffect,
} from "react";
import { CanvasNode, CanvasNodeProps } from "../CanvasNode";

export interface EditableButtonProps extends Omit<
  CanvasNodeProps,
  "children" | "cornerMode"
> {
  defaultText: string;
  icon?: React.ReactNode;
  iconPosition?: "left" | "right";
}

const EMPTY_ARRAY: string[] = [];

export default function EditableButton({
  id,
  defaultText,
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
  const textValue = useBuilderStore((state) => {
    if (state.activeBreakpoint === "mobile" && id in state.mobileContent)
      return state.mobileContent[id];
    return state.content[id] || defaultText;
  });

  const activeFontFamily = useBuilderStore((state) => state.fontFamily?.[id]);
  const activeTextTransform = useBuilderStore((state) => {
    const pb = state.textTransform?.[id];
    return pb?.[state.activeBreakpoint] ?? pb?.desktop ?? "none";
  });
  const activeCustomFontSize = useBuilderStore((state) => {
    const pb = state.fontSize?.[id];
    return pb?.[state.activeBreakpoint] ?? pb?.desktop;
  });
  const activeTextColor = useBuilderStore((state) => state.textColor?.[id]);
  const activeFormats = useBuilderStore(
    (state) => state.textFormats?.[id] ?? EMPTY_ARRAY,
  );
  const activeLetterSpacing = useBuilderStore((state) => {
    const pb = state.letterSpacing?.[id];
    return (
      pb?.[state.activeBreakpoint] ?? pb?.desktop ?? style?.letterSpacing ?? 0
    );
  });

  const setSelectedBlockId = useBuilderStore(
    (state) => state.setSelectedBlockId,
  );
  const setIsEditingText = useBuilderStore((state) => state.setIsEditingText);
  const isSelected = useBuilderStore((state) => state.selectedBlockId === id);
  const isEditingText = useBuilderStore((state) => state.isEditingText);

  const isEditingThis = isSelected && isEditingText;

  const [baseFontSize, setBaseFontSize] = useState<number | null>(null);
  const probeRef = useRef<HTMLButtonElement>(null);
  const visibleRef = useRef<HTMLSpanElement>(null);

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

  // Auto-focus text span when double-clicked
  useEffect(() => {
    if (isEditingThis && visibleRef.current) {
      visibleRef.current.focus();
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(visibleRef.current);
      range.collapse(false);
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
  }, [isEditingThis]);

  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setSelectedBlockId(id);
    },
    [id, setSelectedBlockId],
  );

  const handleDoubleClick = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setSelectedBlockId(id);
      setIsEditingText(true);
    },
    [id, setSelectedBlockId, setIsEditingText],
  );

  const handleBlur = useCallback(
    (e: React.FocusEvent<HTMLElement>) => {
      updateContent(id, e.currentTarget.innerText, activeBreakpoint);
    },
    [id, activeBreakpoint, updateContent],
  );

  return (
    <CanvasNode
      id={id}
      label="Button"
      cornerMode="scale"
      onClick={handleClick}
      onDoubleClick={handleDoubleClick}
      // 🟢 FIX 1: Set this to an empty string so the wrapper doesn't duplicate the button styles!
      className=""
      style={style}
      {...canvasProps}
    >
      {({ fontScale }) => {
        const computedFontSize =
          fontScale !== 1 && baseFontSize != null
            ? `${baseFontSize * fontScale}px`
            : style?.fontSize;

        const defaultFont = "var(--font-body)";

        const computedStyle: React.CSSProperties = {
          ...style,
          fontSize: activeCustomFontSize
            ? `${activeCustomFontSize}px`
            : computedFontSize,
          fontFamily: activeFontFamily || style?.fontFamily || defaultFont,
          textTransform:
            activeTextTransform as React.CSSProperties["textTransform"],
          ...(activeFormats.includes("bold") && { fontWeight: "bold" }),
          ...(activeFormats.includes("italic") && { fontStyle: "italic" }),
          ...(activeFormats.includes("underline") && {
            textDecoration: "underline",
          }),
          color: activeTextColor || style?.color || "inherit",

          // 🟢 Background & Radius
          ...(activeBgColor && { background: activeBgColor }),
          ...(activeRadius && { borderRadius: activeRadius }),

          // 🟢 NEW: Border Styles
          ...(activeBorderWidth && {
            borderWidth: activeBorderWidth,
            borderStyle: activeBorderWidth !== "0px" ? "solid" : "none",
          }),
          ...(activeBorderColor && { borderColor: activeBorderColor }),

          letterSpacing: `${activeLetterSpacing}px`,
          outline: "none",
        };

        return (
          <>
            {/* Invisible probe for measuring font scales */}
            <button
              data-snap-target="button"
              ref={probeRef}
              aria-hidden="true"
              className={className}
              style={{
                ...style,
                position: "absolute",
                visibility: "hidden",
                pointerEvents: "none",
                height: 0,
                width: "max-content",
                overflow: "hidden",
              }}
            >
              {iconPosition === "left" && icon}
              <span>{textValue}</span>
              {iconPosition === "right" && icon}
            </button>

            {/* Visible Canvas Button */}
            <button
              data-snap-target="button"
              style={computedStyle}
              // 🟢 FIX 2: Added focus:outline-none focus:ring-0 to kill the browser's native blue focus ring
              className={`${className} w-full h-full focus:outline-none focus:ring-0 transition-[font-size] duration-150 ease-out`}
            >
              {iconPosition === "left" && icon}
              <span
                ref={visibleRef}
                contentEditable={isEditingThis}
                suppressContentEditableWarning={true}
                onBlur={handleBlur}
                className={`whitespace-nowrap outline-none ${
                  isEditingThis ? "cursor-text" : "cursor-move"
                }`}
                style={{
                  minWidth: isEditingThis ? "2px" : "auto",
                  display: "inline-block",
                }}
              >
                {textValue}
              </span>
              {iconPosition === "right" && icon}
            </button>
          </>
        );
      }}
    </CanvasNode>
  );
}
