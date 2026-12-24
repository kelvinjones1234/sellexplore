"use client";

import { useBuilderStore } from "@/src/builder/store/use-builder-store";
import {
  cssColorToHex,
  deriveStyleFormats,
  setNodeRuntimeMetrics,
} from "@/src/builder/store/node-runtime-registry";
import { useTextBoxAutofit } from "@/src/storefront-core/use-text-box-autofit";
import { snapshotRichTextChildFontSizes } from "@/src/storefront-core/text-corner-scale";
import { resolveFontCssFamily } from "@/src/templates/font-registry";
import {
  CanvasNode,
  type CanvasNodeProps,
  type TextCornerScaleSnapshot,
} from "./canvas-node";
import {
  domRectToCanvasRect,
  measureCanvasMetrics,
} from "./utils/canvas-coordinates";
import { roundRect } from "./utils/snapping";
import {
  areInkInsetsEqual,
  measureTextInkInsets,
  type TextInkInsets,
} from "./utils/text-ink-bounds";
import {
  useCallback,
  useLayoutEffect,
  useMemo,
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

function parseAuthoredLineHeight(
  raw: number | string | undefined,
  fontSizePx: number | null,
  fallback: number | "normal" | null,
): number | "normal" | null {
  if (typeof raw === "number") {
    return Number.isFinite(raw) && raw > 0 ? raw : fallback;
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return fallback;
    if (trimmed === "normal") return "normal";
    if (trimmed.endsWith("px")) {
      const px = Number.parseFloat(trimmed);
      if (Number.isFinite(px) && px > 0 && fontSizePx != null && fontSizePx > 0) {
        return px / fontSizePx;
      }
      return fallback;
    }
    const parsed = Number(trimmed);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return fallback;
}

export interface EditableTextProps extends Omit<
  CanvasNodeProps,
  "children" | "cornerMode"
> {
  as?: React.ElementType;
  defaultText: string;
  readOnly?: boolean;
  singleLine?: boolean;
  ariaLabel?: string;
}

export default function EditableText({
  id,
  as: Tag = "p",
  defaultText,
  readOnly = false,
  singleLine = false,
  ariaLabel,
  className = "",
  style,
  ...canvasProps
}: EditableTextProps) {
  const activeBreakpoint = useBuilderStore((state) => state.activeBreakpoint);
  const updateContent = useBuilderStore((state) => state.updateContent);
  const isHeading = typeof Tag === "string" && /^h[1-6]$/.test(Tag);
  const defaultFont = isHeading ? "var(--font-heading)" : "var(--font-body)";
  const textValue = useBuilderStore((state) => {
    if (readOnly) return defaultText;
    if (state.activeBreakpoint === "mobile" && id in state.mobileContent)
      return state.mobileContent[id];
    return state.content[id] ?? defaultText;
  });

  const rawActiveFontFamily = useBuilderStore((state) => state.fontFamily?.[id]);
  const activeFontFamily = rawActiveFontFamily
    ? resolveFontCssFamily(rawActiveFontFamily, rawActiveFontFamily)
    : undefined;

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

  const styleFontSize = style?.fontSize;
  const styleFontFamily = style?.fontFamily;
  const styleFontWeight = style?.fontWeight;
  const styleFontStyle = style?.fontStyle;
  const styleTextDecoration = style?.textDecoration;
  const styleTextTransform = style?.textTransform;
  const styleTextAlign = style?.textAlign;
  const styleLineHeight = style?.lineHeight;
  const styleLetterSpacing = style?.letterSpacing;
  const styleColor = style?.color;
  const styleWhiteSpace = style?.whiteSpace;

  // The formats actually applied to the rendered node: the persisted array when
  // it exists, otherwise the caller's default (headings and default-bold text
  // carry their weight through style, invisible to `textFormats`). Published to
  // the toolbar so B/I/U reflect what is really on the canvas.
  const effectiveFormats = useMemo<string[]>(
    () =>
      Array.isArray(activeFormats)
        ? activeFormats
        : deriveStyleFormats(
            {
              fontWeight: styleFontWeight,
              fontStyle: styleFontStyle,
              textDecoration: styleTextDecoration,
            },
            isHeading,
          ),
    [
      activeFormats,
      isHeading,
      styleFontWeight,
      styleFontStyle,
      styleTextDecoration,
    ],
  );

  const elementKind: "heading" | "text" | "button" =
    typeof Tag === "string" && /^h[1-6]$/.test(Tag)
      ? "heading"
      : typeof Tag === "string" && (Tag === "button" || Tag === "a")
        ? "button"
        : "text";

  const elementLabel =
    canvasProps.label ||
    (elementKind === "heading"
      ? "Heading"
      : elementKind === "button"
        ? "Button"
        : "Text");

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

  // Strictly read activeBreakpoint geometry (matching CanvasNode) so Desktop
  // 1920px dimensions never bleed into 375px Mobile autofit constraints.
  const storeWidth = useBuilderStore(
    (state) => state.sizes[id]?.[state.activeBreakpoint]?.width,
  );
  const storeHeight = useBuilderStore(
    (state) => state.sizes[id]?.[state.activeBreakpoint]?.height,
  );
  const storeFontScale = useBuilderStore(
    (state) => state.sizes[id]?.[state.activeBreakpoint]?.fontScale ?? 1,
  );

  const setSelectedBlockId = useBuilderStore(
    (state) => state.setSelectedBlockId,
  );
  const setIsEditingText = useBuilderStore((state) => state.setIsEditingText);
  const isSelected = useBuilderStore((state) => state.selectedBlockId === id);
  const isEditingText = useBuilderStore((state) => state.isEditingText);

  const isEditingThis = isSelected && isEditingText;

  const [baseFontSize, setBaseFontSize] = useState<number | null>(null);
  const [baseLineHeight, setBaseLineHeight] = useState<number | "normal" | null>(
    null,
  );
  const [inkInsets, setInkInsets] = useState<TextInkInsets | null>(null);
  const [liveResizeSize, setLiveResizeSize] = useState<{
    width: number | undefined;
    height: number | undefined;
    fontScale: number;
    fontSizePx?: number;
    lineHeight?: number;
  } | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const probeRef = useRef<HTMLElement>(null);
  const visibleRef = useRef<HTMLElement>(null);
  const inkRafRef = useRef<number | null>(null);
  const isResizingRef = useRef(false);

  const effectiveWidth = liveResizeSize ? liveResizeSize.width : storeWidth;
  const effectiveHeight = liveResizeSize ? liveResizeSize.height : storeHeight;
  const effectiveFontScale = liveResizeSize
    ? liveResizeSize.fontScale
    : storeFontScale;
  const liveFontSizePx = liveResizeSize?.fontSizePx;
  const liveLineHeight = liveResizeSize?.lineHeight;
  const effectiveLineHeight = liveLineHeight ?? activeLineHeight;

  const measureInkNow = useCallback(() => {
    if (isResizingRef.current) return;
    const boxEl = boxRef.current;
    const textEl = visibleRef.current;
    if (!boxEl || !textEl) return;
    const containerEl = boxEl.parentElement ?? boxEl;
    const next = measureTextInkInsets(containerEl, textEl);
    setInkInsets((prev) => (areInkInsetsEqual(prev, next) ? prev : next));
  }, []);
  const liveSizeRef = useRef<{
    width: number | undefined;
    height: number | undefined;
    fontScale: number;
  }>({
    width: effectiveWidth,
    height: effectiveHeight,
    fontScale: effectiveFontScale,
  });

  useLayoutEffect(() => {
    liveSizeRef.current = {
      width: effectiveWidth,
      height: effectiveHeight,
      fontScale: effectiveFontScale,
    };
  }, [effectiveWidth, effectiveHeight, effectiveFontScale]);

  const authoredFontSizePx =
    liveFontSizePx ??
    activeCustomFontSize ??
    (baseFontSize != null ? baseFontSize * effectiveFontScale : null);
  const authoredLineHeight = parseAuthoredLineHeight(
    effectiveLineHeight,
    authoredFontSizePx,
    baseLineHeight,
  );

  const restoreInlineFontSize =
    liveFontSizePx != null
      ? `${liveFontSizePx}px`
      : activeCustomFontSize
        ? `${activeCustomFontSize}px`
        : effectiveFontScale !== 1 && baseFontSize != null
          ? `${baseFontSize * effectiveFontScale}px`
          : style?.fontSize != null
            ? String(style.fontSize)
            : "";
  const restoreInlineLineHeight =
    effectiveLineHeight != null ? String(effectiveLineHeight) : "";

  const getLiveConstraints = useCallback(
    () => ({
      constrainHeight: liveSizeRef.current.height != null,
      constrainWidth: liveSizeRef.current.width != null,
    }),
    [],
  );

  const { scheduleFit, measureMinSize } = useTextBoxAutofit({
    boxRef,
    contentRef: visibleRef,
    constrainHeight: effectiveHeight != null,
    constrainWidth: effectiveWidth != null,
    getLiveConstraints,
    authoredFontSizePx,
    authoredLineHeight,
    text: textValue,
    fontFamily: activeFontFamily || style?.fontFamily || defaultFont,
    fontWeight: Array.isArray(activeFormats)
      ? activeFormats.includes("bold")
        ? "bold"
        : "normal"
      : style?.fontWeight,
    fontStyle: Array.isArray(activeFormats)
      ? activeFormats.includes("italic")
        ? "italic"
        : "normal"
      : style?.fontStyle,
    letterSpacing: activeLetterSpacing,
    textTransform: activeTextTransform as React.CSSProperties["textTransform"],
    triggerKey: `${activeBreakpoint}:${effectiveWidth ?? ""}:${effectiveHeight ?? ""}:${effectiveFontScale}:${authoredFontSizePx ?? ""}:${effectiveLineHeight ?? ""}`,
    restoreInlineFontSize,
    restoreInlineLineHeight,
    onAfterFit: measureInkNow,
  });

  const scheduleInkMeasure = useCallback(() => {
    if (typeof window === "undefined") return;
    if (inkRafRef.current !== null) {
      cancelAnimationFrame(inkRafRef.current);
    }
    inkRafRef.current = requestAnimationFrame(() => {
      inkRafRef.current = null;
      measureInkNow();
    });
  }, [measureInkNow]);

  // Runs strictly after useTextBoxAutofit's useLayoutEffect so fitted DOM
  // fontSize / lineHeight are already committed before ink bounds are measured.
  useLayoutEffect(() => {
    measureInkNow();
  }, [
    measureInkNow,
    textValue,
    activeFontFamily,
    activeTextTransform,
    activeCustomFontSize,
    activeLineHeight,
    activeLetterSpacing,
    activeFormats,
    textAlign,
    storeWidth,
    storeHeight,
    storeFontScale,
    liveResizeSize,
    baseFontSize,
    baseLineHeight,
    activeBreakpoint,
    isEditingThis,
    className,
    styleFontSize,
    styleFontFamily,
    styleFontWeight,
    styleFontStyle,
    styleTextDecoration,
    styleTextTransform,
    styleTextAlign,
    styleLineHeight,
    styleLetterSpacing,
    styleWhiteSpace,
  ]);

  useEffect(() => {
    const boxEl = boxRef.current;
    const textEl = visibleRef.current;
    if (!boxEl || !textEl) return;

    const containerEl = boxEl.parentElement ?? boxEl;
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => {
        scheduleInkMeasure();
      });
      ro.observe(containerEl);
      ro.observe(boxEl);
      ro.observe(textEl);
    }

    const handleTransitionEnd = () => scheduleInkMeasure();
    containerEl.addEventListener("transitionend", handleTransitionEnd);

    let cancelled = false;
    const fonts = typeof document !== "undefined" ? document.fonts : undefined;
    const handleFontsLoaded = () => {
      if (!cancelled) scheduleInkMeasure();
    };
    if (fonts) {
      void fonts.ready.then(handleFontsLoaded);
      fonts.addEventListener?.("loadingdone", handleFontsLoaded);
    }

    return () => {
      cancelled = true;
      ro?.disconnect();
      containerEl.removeEventListener("transitionend", handleTransitionEnd);
      fonts?.removeEventListener?.("loadingdone", handleFontsLoaded);
      if (inkRafRef.current !== null) {
        cancelAnimationFrame(inkRafRef.current);
        inkRafRef.current = null;
      }
    };
  }, [scheduleInkMeasure]);

  useLayoutEffect(() => {
    const el = visibleRef.current;
    const cs = el ? getComputedStyle(el) : null;
    const reportedFontSize =
      authoredFontSizePx ?? (baseFontSize != null ? baseFontSize : 16);
    const reportedLineHeight =
      typeof authoredLineHeight === "number" && Number.isFinite(authoredLineHeight)
        ? Math.round(authoredLineHeight * 100) / 100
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
      const boundsEl =
        (el
          .closest("[data-canvas-node-id]")
          ?.querySelector<HTMLElement>(":scope > [data-canvas-bounds='true']") ??
          el);
      const metrics = measureCanvasMetrics(frame);
      rect = roundRect(
        domRectToCanvasRect(boundsEl.getBoundingClientRect(), metrics),
      );
    }

    setNodeRuntimeMetrics(id, {
      id,
      label: elementLabel,
      kind: elementKind,
      defaultText,
      readOnly,
      formats: effectiveFormats,
      fontSize: Math.round(
        Number.isFinite(reportedFontSize) ? reportedFontSize : 16,
      ),
      liveFontSize: liveFontSizePx,
      lineHeight: reportedLineHeight,
      letterSpacing: computedLetterSpacing,
      color: cssColorToHex(
        activeTextColor || cs?.color || (styleColor as string),
        "#1F2937",
      ),
      fontFamily: activeFontFamily || (styleFontFamily as string) || "Inter, sans-serif",
      rect,
    });
  }, [
    id,
    elementLabel,
    elementKind,
    defaultText,
    readOnly,
    effectiveFormats,
    baseFontSize,
    authoredFontSizePx,
    authoredLineHeight,
    activeCustomFontSize,
    liveFontSizePx,
    liveLineHeight,
    activeLineHeight,
    activeLetterSpacing,
    activeTextColor,
    activeFontFamily,
    styleColor,
    styleFontFamily,
    textValue,
    activeBreakpoint,
    inkInsets,
  ]);

  useLayoutEffect(() => {
    const probe = probeRef.current;
    if (!probe) return;
    const measure = () => {
      const cs = getComputedStyle(probe);
      const computedSize = parseFloat(cs.fontSize);
      if (Number.isFinite(computedSize)) setBaseFontSize(computedSize);
      if (cs.lineHeight === "normal") {
        setBaseLineHeight("normal");
      } else {
        const parsedLh = parseFloat(cs.lineHeight);
        if (
          Number.isFinite(parsedLh) &&
          Number.isFinite(computedSize) &&
          computedSize > 0
        ) {
          setBaseLineHeight(parsedLh / computedSize);
        }
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (probe.parentElement) ro.observe(probe.parentElement);
    return () => ro.disconnect();
  }, [className, style?.fontSize, style?.lineHeight, activeBreakpoint]);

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
      updateContent(
        id,
        normalizeInlineText(e.currentTarget, singleLine),
        activeBreakpoint,
      );
      scheduleFit();
      scheduleInkMeasure();
    },
    [
      id,
      activeBreakpoint,
      readOnly,
      singleLine,
      updateContent,
      scheduleFit,
      scheduleInkMeasure,
    ],
  );

  const handleBlur = useCallback(
    (e: React.FocusEvent<HTMLElement>) => {
      if (readOnly) return;
      updateContent(
        id,
        normalizeInlineText(e.currentTarget, singleLine),
        activeBreakpoint,
      );
      setIsEditingText(false);
    },
    [id, activeBreakpoint, readOnly, singleLine, updateContent, setIsEditingText],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLElement>) => {
      if (e.key === " " && isEditingThis) {
        e.stopPropagation();
        return;
      }
      if (
        e.key === "Escape" ||
        (singleLine && e.key === "Enter") ||
        ((e.metaKey || e.ctrlKey) && e.key === "Enter")
      ) {
        e.preventDefault();
        e.stopPropagation();
        if (!readOnly) {
          updateContent(
            id,
            normalizeInlineText(e.currentTarget, singleLine),
            activeBreakpoint,
          );
        }
        setIsEditingText(false);
        e.currentTarget.blur();
      }
    },
    [
      id,
      activeBreakpoint,
      isEditingThis,
      readOnly,
      singleLine,
      updateContent,
      setIsEditingText,
    ],
  );

  const handlePaste = useCallback(
    (e: React.ClipboardEvent<HTMLElement>) => {
      insertPlainTextOnPaste(e, singleLine);
      updateContent(
        id,
        normalizeInlineText(e.currentTarget, singleLine),
        activeBreakpoint,
      );
      scheduleFit();
      scheduleInkMeasure();
    },
    [
      id,
      activeBreakpoint,
      singleLine,
      updateContent,
      scheduleFit,
      scheduleInkMeasure,
    ],
  );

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

  const SafeTag: React.ElementType =
    Tag === "button" || Tag === "a" ? "span" : Tag;

  const slotContent = (
    <SafeTag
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
        display: style?.display ?? "block",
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
    </SafeTag>
  );

  const getCornerScaleSnapshot = useCallback((): TextCornerScaleSnapshot => {
    let startFontSizePx =
      activeCustomFontSize ??
      (baseFontSize != null ? baseFontSize * storeFontScale : null);
    if (
      (startFontSizePx == null ||
        !Number.isFinite(startFontSizePx) ||
        startFontSizePx <= 0) &&
      visibleRef.current
    ) {
      const computed = parseFloat(getComputedStyle(visibleRef.current).fontSize);
      if (Number.isFinite(computed) && computed > 0) {
        startFontSizePx = computed;
      }
    }
    const resolvedStartFontSize =
      startFontSizePx != null &&
      Number.isFinite(startFontSizePx) &&
      startFontSizePx > 0
        ? startFontSizePx
        : 16;

    const isAlreadyUnitlessLineHeight =
      (typeof activeLineHeight === "number" &&
        Number.isFinite(activeLineHeight) &&
        activeLineHeight > 0) ||
      (typeof activeLineHeight === "string" &&
        /^\s*[0-9]+(?:\.[0-9]+)?\s*$/.test(activeLineHeight));
    const unitlessLineHeight =
      !isAlreadyUnitlessLineHeight &&
      typeof baseLineHeight === "number" &&
      Number.isFinite(baseLineHeight) &&
      baseLineHeight > 0
        ? Math.round(baseLineHeight * 100) / 100
        : undefined;

    const richTextChildren = snapshotRichTextChildFontSizes(
      visibleRef.current,
      resolvedStartFontSize,
    );

    return {
      startFontSizePx: resolvedStartFontSize,
      unitlessLineHeight,
      richTextChildren,
    };
  }, [
    activeCustomFontSize,
    baseFontSize,
    storeFontScale,
    activeLineHeight,
    baseLineHeight,
  ]);

  const handleResizeFrame = useCallback(
    (size: {
      width: number | undefined;
      height: number | undefined;
      fontScale: number;
      fontSizePx?: number;
      lineHeight?: number;
    }) => {
      isResizingRef.current = true;
      liveSizeRef.current = {
        width: size.width,
        height: size.height,
        fontScale: size.fontScale,
      };
      setLiveResizeSize((prev) =>
        prev &&
        prev.width === size.width &&
        prev.height === size.height &&
        prev.fontScale === size.fontScale &&
        prev.fontSizePx === size.fontSizePx &&
        prev.lineHeight === size.lineHeight
          ? prev
          : size,
      );
    },
    [],
  );

  const handleResizeEnd = useCallback(() => {
    isResizingRef.current = false;
    setLiveResizeSize(null);
  }, []);

  return (
    <CanvasNode
      id={id}
      label={elementLabel}
      cornerMode="text-scale"
      getCornerScaleSnapshot={getCornerScaleSnapshot}
      allowInlineEdit={!readOnly}
      measureMinSize={measureMinSize}
      onResizeFrame={handleResizeFrame}
      onResizeEnd={handleResizeEnd}
      slotContent={slotContent}
      onClick={handleClick}
      onDoubleClick={handleDoubleClick}
      className="" // FIX: Removed className={className} to prevent double margins!
      style={nodeWrapperStyle}
      {...canvasProps}
      selectionPaddingX={0}
      selectionPaddingY={0}
      selectionInsets={inkInsets}
    >
      {({ fontScale, width: liveWidth, height: liveHeight }) => {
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
          fontSize:
            liveFontSizePx != null
              ? `${liveFontSizePx}px`
              : activeCustomFontSize
                ? `${activeCustomFontSize}px`
                : computedFontSize,
          fontFamily: activeFontFamily || style?.fontFamily || defaultFont,
          textTransform:
            activeTextTransform as React.CSSProperties["textTransform"],
          textAlign: textAlign as React.CSSProperties["textAlign"],
          color: activeTextColor || style?.color || "inherit",
          ...(effectiveLineHeight != null && { lineHeight: effectiveLineHeight }),
          ...(activeLetterSpacing != null && {
            letterSpacing: `${activeLetterSpacing}px`,
          }),
          width: undefined,
          ...(liveWidth != null ? { maxWidth: "none" } : {}),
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
            <SafeTag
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
            </SafeTag>

            {/* Note: {isEditingThis ? editingState.seed : textValue} keeps DOM untouched during inline input */}
            <div
              ref={boxRef}
              style={{
                width: "100%",
                height: liveHeight != null ? "100%" : "auto",
                overflow: "hidden",
                boxSizing: "border-box",
              }}
            >
              <SafeTag
                data-snap-target="text"
                data-layout-node={id}
                data-os2-inline-editing={isEditingThis ? "true" : undefined}
                role={
                  Tag === "button"
                    ? "button"
                    : Tag === "a"
                      ? "link"
                      : undefined
                }
                aria-label={ariaLabel}
                draggable={false}
                onDragStart={(e: React.DragEvent<HTMLElement>) => {
                  e.preventDefault();
                }}
                ref={(node: HTMLElement | null) => {
                  visibleRef.current = node;
                }}
                contentEditable={isEditingThis && !readOnly}
                suppressContentEditableWarning={true}
                onInput={handleInput}
                onPaste={handlePaste}
                onBlur={handleBlur}
                onKeyDown={handleKeyDown}
                onKeyUp={(e: React.KeyboardEvent<HTMLElement>) => {
                  if (isEditingThis && e.key === " ") {
                    e.preventDefault();
                    e.stopPropagation();
                  }
                }}
                style={{ display: "block", ...computedStyle, boxSizing: "border-box" }} // The visible tag still gets the full computed styles
                className={`${className} w-full outline-none ${isEditingThis && !readOnly ? "cursor-text" : "cursor-move"}`}
              >
                {isEditingThis ? editingState.seed : textValue}
              </SafeTag>
            </div>
          </>
        );
      }}
    </CanvasNode>
  );
}
