"use client";

import { useBuilderStore } from "@/src/builder/store/useBuilderStore";
import { CanvasNode, CanvasNodeProps } from "./CanvasNode";
import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  useEffect,
} from "react";

export interface EditableTextProps extends Omit<
  CanvasNodeProps,
  "children" | "cornerMode"
> {
  as?: React.ElementType;
  defaultText: string;
  readOnly?: boolean;
}

const EMPTY_ARRAY: string[] = [];

export default function EditableText({
  id,
  as: Tag = "p",
  defaultText,
  readOnly = false,
  className = "",
  style,
  ...canvasProps
}: EditableTextProps) {
  const activeBreakpoint = useBuilderStore((state) => state.activeBreakpoint);
  const updateContent = useBuilderStore((state) => state.updateContent);
  const isHeading = typeof Tag === "string" && /^h[1-6]$/.test(Tag);
  const defaultFont = isHeading ? "var(--font-heading)" : "var(--font-body)";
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

  const textAlign = useBuilderStore((state) => {
    if (!state.textAlign) return style?.textAlign;
    return (
      state.textAlign[id]?.[state.activeBreakpoint] ??
      state.textAlign[id]?.desktop ??
      style?.textAlign
    );
  });

  const activeFormats = useBuilderStore(
    (state) => state.textFormats?.[id] ?? EMPTY_ARRAY,
  );

  const activeLineHeight = useBuilderStore((state) => {
    const pb = state.lineHeight?.[id];
    return (
      pb?.[state.activeBreakpoint] ?? pb?.desktop ?? style?.lineHeight ?? 1.2
    );
  });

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
  const probeRef = useRef<HTMLElement>(null);
  const visibleRef = useRef<HTMLElement>(null);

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

  // 1. Auto-focus and place cursor at the end when double-clicked
  useEffect(() => {
    if (isEditingThis && !readOnly && visibleRef.current) {
      visibleRef.current.focus();
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(visibleRef.current);
      range.collapse(false); // true = start, false = end
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
  }, [isEditingThis, readOnly]);

  const elementLabel =
    typeof Tag === "string" && /^h[1-6]$/.test(Tag)
      ? "Heading"
      : typeof Tag === "string" && (Tag === "button" || Tag === "a")
        ? "Button"
        : "Text";

  // 2. Single click JUST selects now. No auto-edit.
  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setSelectedBlockId(id);
    },
    [id, setSelectedBlockId],
  );

  // 3. Double click enters edit mode!
  const handleDoubleClick = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setSelectedBlockId(id);
      setIsEditingText(true);
    },
    [id, setSelectedBlockId, setIsEditingText],
  );

  // 4. Save content back to store when the user clicks away
  const handleBlur = useCallback(
    (e: React.FocusEvent<HTMLElement>) => {
      if (readOnly) return;
      updateContent(id, e.currentTarget.innerText, activeBreakpoint);
    },
    [id, activeBreakpoint, readOnly, updateContent],
  );

  return (
    <CanvasNode
      id={id}
      label={elementLabel}
      cornerMode="scale"
      onClick={handleClick}
      onDoubleClick={handleDoubleClick}
      className="" // FIX: Removed className={className} to prevent double margins!
      style={style}
      {...canvasProps}
    >
      {({ fontScale, isSelected }) => {
        const computedFontSize =
          fontScale !== 1 && baseFontSize != null
            ? `${baseFontSize * fontScale}px`
            : style?.fontSize;

        const computedStyle: React.CSSProperties = {
          ...style,
          fontSize: activeCustomFontSize
            ? `${activeCustomFontSize}px`
            : computedFontSize,
          fontFamily: activeFontFamily || style?.fontFamily || defaultFont,
          textTransform:
            activeTextTransform as React.CSSProperties["textTransform"],
          textAlign: textAlign as React.CSSProperties["textAlign"],
          ...(activeFormats.includes("bold") && { fontWeight: "bold" }),
          ...(activeFormats.includes("italic") && { fontStyle: "italic" }),
          ...(activeFormats.includes("underline") && {
            textDecoration: "underline",
          }),
          color: activeTextColor || style?.color || "inherit",
          lineHeight: activeLineHeight,
          letterSpacing: `${activeLetterSpacing}px`,
          wordBreak: "break-word",
          whiteSpace: "pre-wrap",
          margin: 0,
          padding: 0,
          textIndent: 0,
          marginLeft: textAlign === "left" || !textAlign ? "-0.04em" : "0",
          outline: "none",
        };

        return (
          <>
            <Tag
              data-snap-target="text"
              ref={probeRef as any}
              aria-hidden="true"
              className={className}
              style={{
                ...style, // Only the raw parent style, no computed styles
                position: "absolute",
                visibility: "hidden",
                pointerEvents: "none",
                height: 0,
                width: "max-content",
                overflow: "hidden",
              }}
            >
              {textValue}
            </Tag>

            {/* Note: {textValue} is kept on the same line as <Tag> to prevent JSX from injecting physical spaces */}
            <Tag
              data-snap-target="text"
              ref={visibleRef as any}
              contentEditable={isEditingThis && !readOnly}
              suppressContentEditableWarning={true}
              onBlur={handleBlur}
              style={computedStyle} // The visible tag still gets the full computed styles
              className={`${className} w-full h-full outline-none transition-[font-size] duration-150 ease-out ${isEditingThis && !readOnly ? "cursor-text" : "cursor-move"}`}
            >
              {textValue}
            </Tag>
          </>
        );
      }}
    </CanvasNode>
  );
}
