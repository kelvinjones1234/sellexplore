"use client";

import { useBuilderStore } from "@/src/builder/store/use-builder-store";
import {
  cssColorToHex,
  deriveStyleFormats,
  setNodeRuntimeMetrics,
} from "@/src/builder/store/node-runtime-registry";
import { CanvasNode, CanvasNodeProps } from "./canvas-node";
import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  useEffect,
} from "react";

export function normalizeInlineText(el: HTMLElement, singleLine = false): string {
  const raw = (el.innerText ?? "")
    .replace(/\u200B/g, "")
    .replace(/\r\n?/g, "\n");
  const cleaned = raw === "\n" ? "" : raw;
  return singleLine ? cleaned.replace(/\n+/g, " ") : cleaned;
}

export function placeCaretAtEnd(el: HTMLElement): void {
  el.focus();
  const selection = window.getSelection();
  if (!selection) return;
  const range = document.createRange();
  range.selectNodeContents(el);
  range.collapse(false);
  selection.removeAllRanges();
  selection.addRange(range);
}

export function insertPlainTextOnPaste(
  e: React.ClipboardEvent<HTMLElement>,
  singleLine = false,
): void {
  e.preventDefault();
  const raw = e.clipboardData.getData("text/plain");
  if (!raw) return;
  const plain = singleLine ? raw.replace(/\r?\n+/g, " ") : raw;
  if (typeof document.execCommand === "function") {
    const inserted = document.execCommand("insertText", false, plain);
    if (inserted) return;
  }
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return;
  const range = selection.getRangeAt(0);
  range.deleteContents();
  const textNode = document.createTextNode(plain);
  range.insertNode(textNode);
  range.setStartAfter(textNode);
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
}

export interface EditableTextProps extends Omit<
  CanvasNodeProps,
  "children" | "cornerMode"
> {
  as?: React.ElementType;
  defaultText: string;
  readOnly?: boolean;
}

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
    return state.content[id] ?? defaultText;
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

  const activeFormats = useBuilderStore((state) => state.textFormats?.[id]);

  // The formats actually applied to the rendered node: the persisted array when
  // it exists, otherwise the caller's default (headings and default-bold text
  // carry their weight through style, invisible to `textFormats`). Published to
  // the toolbar so B/I/U reflect what is really on the canvas.
  const effectiveFormats: string[] = Array.isArray(activeFormats)
    ? activeFormats
    : deriveStyleFormats(style, isHeading);

  const elementKind: "heading" | "text" | "button" =
    typeof Tag === "string" && /^h[1-6]$/.test(Tag)
      ? "heading"
      : typeof Tag === "string" && (Tag === "button" || Tag === "a")
        ? "button"
        : "text";

  const elementLabel =
    elementKind === "heading"
      ? "Heading"
      : elementKind === "button"
        ? "Button"
        : "Text";

  const activeLineHeight = useBuilderStore((state) => {
    const pb = state.lineHeight?.[id];
    // Only an explicitly stored (or section-provided) value is pinned as an
    // inline style. With no value the Tailwind utility on className owns the
    // line-height (e.g. leading-tight / leading-relaxed), exactly like the
    // storefront — an inline 1.2 fallback would silently override the class.
    return pb?.[state.activeBreakpoint] ?? pb?.desktop ?? style?.lineHeight;
  });

  const activeLetterSpacing = useBuilderStore((state) => {
    const pb = state.letterSpacing?.[id];
    // Same rule as line-height: pin only explicit values so tracking-*
    // utilities survive on the canvas and match the storefront.
    return pb?.[state.activeBreakpoint] ?? pb?.desktop ?? style?.letterSpacing;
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
    const el = visibleRef.current;
    const cs = el ? getComputedStyle(el) : null;
    const computedSize = cs ? parseFloat(cs.fontSize) : baseFontSize ?? 16;
    const rawLineHeight = cs ? parseFloat(cs.lineHeight) : NaN;
    const computedLineHeight =
      activeLineHeight != null
        ? Number(activeLineHeight)
        : Number.isFinite(rawLineHeight) && computedSize > 0
          ? Math.round((rawLineHeight / computedSize) * 100) / 100
          : 1.3;
    const rawLetterSpacing = cs ? parseFloat(cs.letterSpacing) : NaN;
    const computedLetterSpacing =
      activeLetterSpacing != null
        ? Number(activeLetterSpacing)
        : Number.isFinite(rawLetterSpacing)
          ? Math.round(rawLetterSpacing * 10) / 10
          : 0;
    const frame =
      typeof document !== "undefined"
        ? document.getElementById("builder-canvas")
        : null;
    let rect = { x: 0, y: 0, width: 0, height: 0 };
    if (el && frame) {
      const cRect = frame.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();
      const scale = cRect.width / frame.offsetWidth || 1;
      rect = {
        x: Math.round((elRect.left - cRect.left) / scale),
        y: Math.round((elRect.top - cRect.top) / scale),
        width: Math.round(elRect.width / scale),
        height: Math.round(elRect.height / scale),
      };
    }

    setNodeRuntimeMetrics(id, {
      id,
      label: elementLabel,
      kind: elementKind,
      defaultText,
      formats: effectiveFormats,
      fontSize: Math.round(
        activeCustomFontSize ?? (Number.isFinite(computedSize) ? computedSize : 16),
      ),
      lineHeight: computedLineHeight,
      letterSpacing: computedLetterSpacing,
      color: cssColorToHex(
        activeTextColor || cs?.color || (style?.color as string),
        "#1F2937",
      ),
      fontFamily: activeFontFamily || (style?.fontFamily as string) || "Inter, sans-serif",
      rect,
    });
  }, [
    id,
    elementLabel,
    elementKind,
    defaultText,
    effectiveFormats,
    baseFontSize,
    activeCustomFontSize,
    activeLineHeight,
    activeLetterSpacing,
    activeTextColor,
    activeFontFamily,
    style,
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

  // Sync external updates (e.g. Inspector textarea, Undo/Redo, breakpoint toggle)
  // without touching the DOM text node while the user is actively typing inline.
  useLayoutEffect(() => {
    if (!isEditingThis || !visibleRef.current) return;
    if (document.activeElement === visibleRef.current) return;
    const domText = normalizeInlineText(visibleRef.current, false);
    if (domText !== textValue) {
      visibleRef.current.textContent = textValue;
    }
  }, [isEditingThis, textValue]);

  // Auto-focus and place cursor at the end when entering edit mode
  useEffect(() => {
    if (isEditingThis && !readOnly && visibleRef.current) {
      placeCaretAtEnd(visibleRef.current);
    }
  }, [isEditingThis, readOnly]);

  // First tap selects; tapping an already-selected node enters edit mode (great for mobile & touch).
  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (isSelected && !isEditingThis && !readOnly) {
        setIsEditingText(true);
        return;
      }
      setSelectedBlockId(id);
    },
    [id, isSelected, isEditingThis, readOnly, setSelectedBlockId, setIsEditingText],
  );

  const handleDoubleClick = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setSelectedBlockId(id);
      if (!readOnly) setIsEditingText(true);
    },
    [id, readOnly, setSelectedBlockId, setIsEditingText],
  );

  const handleInput = useCallback(
    (e: React.FormEvent<HTMLElement>) => {
      if (readOnly) return;
      updateContent(id, normalizeInlineText(e.currentTarget, false), activeBreakpoint);
    },
    [id, activeBreakpoint, readOnly, updateContent],
  );

  const handleBlur = useCallback(
    (e: React.FocusEvent<HTMLElement>) => {
      if (readOnly) return;
      updateContent(id, normalizeInlineText(e.currentTarget, false), activeBreakpoint);
      setIsEditingText(false);
    },
    [id, activeBreakpoint, readOnly, updateContent, setIsEditingText],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLElement>) => {
      if (e.key === "Escape" || ((e.metaKey || e.ctrlKey) && e.key === "Enter")) {
        e.preventDefault();
        e.stopPropagation();
        if (!readOnly) {
          updateContent(id, normalizeInlineText(e.currentTarget, false), activeBreakpoint);
        }
        setIsEditingText(false);
        e.currentTarget.blur();
      }
    },
    [id, activeBreakpoint, readOnly, updateContent, setIsEditingText],
  );

  const handlePaste = useCallback((e: React.ClipboardEvent<HTMLElement>) => {
    insertPlainTextOnPaste(e, false);
    updateContent(id, normalizeInlineText(e.currentTarget, false), activeBreakpoint);
  }, [id, activeBreakpoint, updateContent]);

  const alignSelfFromTextAlign =
    textAlign === "left"
      ? "flex-start"
      : textAlign === "center"
        ? "center"
        : textAlign === "right"
          ? "flex-end"
          : undefined;

  const nodeWrapperStyle: React.CSSProperties = {
    display: style?.display ?? "block",
    ...(style?.width && style.width !== "100%" ? { width: style.width } : {}),
    ...(style?.alignSelf || alignSelfFromTextAlign
      ? { alignSelf: style?.alignSelf ?? alignSelfFromTextAlign }
      : {}),
    ...(style?.zIndex != null ? { zIndex: style.zIndex } : {}),
  };

  const slotContent = (
    <Tag
      className={`${className} w-fit max-w-full`}
      style={{
        ...style,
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
        fontFamily: activeFontFamily || style?.fontFamily || defaultFont,
        textTransform:
          activeTextTransform as React.CSSProperties["textTransform"],
        ...(activeLineHeight != null && { lineHeight: activeLineHeight }),
        ...(activeLetterSpacing != null && {
          letterSpacing: `${activeLetterSpacing}px`,
        }),
        width: "fit-content",
        maxWidth: "100%",
        overflowWrap: "break-word",
        wordBreak: "break-word",
        whiteSpace: "pre-wrap",
        margin: 0,
        padding: 0,
        textIndent: 0,
      }}
    >
      {textValue || "\u00A0"}
    </Tag>
  );

  return (
    <CanvasNode
      id={id}
      label={elementLabel}
      cornerMode="scale"
      slotContent={slotContent}
      onClick={handleClick}
      onDoubleClick={handleDoubleClick}
      className="" // FIX: Removed className={className} to prevent double margins!
      style={nodeWrapperStyle}
      {...canvasProps}
    >
      {({ fontScale }) => {
        const computedFontSize =
          fontScale !== 1 && baseFontSize != null
            ? `${baseFontSize * fontScale}px`
            : style?.fontSize;

        const computedStyle: React.CSSProperties = {
          ...style,
          // A persisted textFormats array is the source of truth for weight,
          // style, and decoration (defined-but-empty = "explicitly off", so the
          // bold toggle can undo a default-bold heading). With no saved formats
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
          textAlign: textAlign as React.CSSProperties["textAlign"],
          color: activeTextColor || style?.color || "inherit",
          ...(activeLineHeight != null && { lineHeight: activeLineHeight }),
          ...(activeLetterSpacing != null && {
            letterSpacing: `${activeLetterSpacing}px`,
          }),
          width: undefined,
          ...(isEditingThis ? { minWidth: "1ch" } : {}),
          overflowWrap: "break-word",
          wordBreak: "break-word",
          whiteSpace: "pre-wrap",
          margin: 0,
          padding: 0,
          textIndent: 0,
          outline: "none",
        };

        return (
          <>
            <Tag
              data-snap-target="text"
              ref={(node: HTMLElement | null) => {
                probeRef.current = node;
              }}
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

            {/* Note: {isEditingThis ? editingState.seed : textValue} keeps DOM untouched during inline input */}
            <Tag
              data-snap-target="text"
              data-layout-node={id}
              ref={(node: HTMLElement | null) => {
                visibleRef.current = node;
              }}
              contentEditable={isEditingThis && !readOnly}
              suppressContentEditableWarning={true}
              onInput={handleInput}
              onPaste={handlePaste}
              onBlur={handleBlur}
              onKeyDown={handleKeyDown}
              style={computedStyle} // The visible tag still gets the full computed styles
              className={`${className} w-full h-full outline-none transition-[font-size] duration-150 ease-out ${isEditingThis && !readOnly ? "cursor-text" : "cursor-move"}`}
            >
              {isEditingThis ? editingState.seed : textValue}
            </Tag>
          </>
        );
      }}
    </CanvasNode>
  );
}
