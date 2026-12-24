"use client";

import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import {
  TEXT_AUTOFIT_CONFIG,
  createRafFitScheduler,
  fitTextElementToBox,
  measureMinimumRequiredHeight,
  measureMinimumRequiredWidth,
  type AuthoredTextStyle,
  type AutofitBoxElement,
  type TextAutofitConfig,
  type TextAutofitResult,
} from "./text-box-autofit";

export interface UseTextBoxAutofitOptions {
  boxRef: React.RefObject<HTMLElement | null>;
  contentRef: React.RefObject<HTMLElement | null>;
  constrainHeight: boolean;
  constrainWidth: boolean;
  getLiveConstraints?: () => { constrainHeight: boolean; constrainWidth: boolean };
  authoredFontSizePx?: number | null;
  authoredLineHeight?: number | "normal" | null;
  text?: string;
  fontFamily?: string;
  fontWeight?: React.CSSProperties["fontWeight"];
  fontStyle?: React.CSSProperties["fontStyle"];
  letterSpacing?: React.CSSProperties["letterSpacing"];
  textTransform?: React.CSSProperties["textTransform"];
  triggerKey?: string | number | boolean;
  restoreInlineFontSize?: string;
  restoreInlineLineHeight?: string;
  onAfterFit?: () => void;
  config?: Partial<TextAutofitConfig>;
}

export interface UseTextBoxAutofitReturn {
  scheduleFit: () => void;
  fitNow: () => TextAutofitResult | null;
  measureMinSize: (candidateWidth: number) => { minWidth: number; minHeight: number };
}

function parsePxOrZero(raw: string | null | undefined): number {
  if (!raw) return 0;
  const parsed = Number.parseFloat(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function resolveAuthored(
  boxEl: HTMLElement,
  contentEl: HTMLElement,
  opts: UseTextBoxAutofitOptions,
): AuthoredTextStyle {
  let fontSizePx: number | null | undefined = opts.authoredFontSizePx;
  if (
    (typeof fontSizePx !== "number" || !Number.isFinite(fontSizePx) || fontSizePx <= 0) &&
    boxEl !== contentEl
  ) {
    const computedSize = Number.parseFloat(getComputedStyle(boxEl).fontSize);
    if (Number.isFinite(computedSize) && computedSize > 0) {
      fontSizePx = computedSize;
    }
  }

  let lineHeight: number | "normal" | null | undefined = opts.authoredLineHeight;
  if (lineHeight == null && boxEl !== contentEl) {
    const rawLh = getComputedStyle(boxEl).lineHeight;
    if (rawLh === "normal") {
      lineHeight = "normal";
    } else {
      const parsedLh = Number.parseFloat(rawLh);
      if (
        Number.isFinite(parsedLh) &&
        parsedLh > 0 &&
        typeof fontSizePx === "number" &&
        Number.isFinite(fontSizePx) &&
        fontSizePx > 0
      ) {
        lineHeight = parsedLh / fontSizePx;
      }
    }
  }

  const rawText = opts.text ?? contentEl.textContent ?? "";
  const isEmpty = rawText.trim().length === 0;

  return {
    fontSizePx,
    lineHeight,
    isEmpty,
  };
}

function getBoxInsets(boxEl: HTMLElement): {
  padX: number;
  padY: number;
  borderX: number;
  borderY: number;
} {
  const cs = getComputedStyle(boxEl);
  return {
    padX: parsePxOrZero(cs.paddingLeft) + parsePxOrZero(cs.paddingRight),
    padY: parsePxOrZero(cs.paddingTop) + parsePxOrZero(cs.paddingBottom),
    borderX: parsePxOrZero(cs.borderLeftWidth) + parsePxOrZero(cs.borderRightWidth),
    borderY: parsePxOrZero(cs.borderTopWidth) + parsePxOrZero(cs.borderBottomWidth),
  };
}

function restoreAuthoredStyles(
  contentEl: HTMLElement,
  opts: UseTextBoxAutofitOptions,
): void {
  if (opts.restoreInlineFontSize) {
    contentEl.style.fontSize = opts.restoreInlineFontSize;
  } else {
    contentEl.style.removeProperty("font-size");
  }

  if (opts.restoreInlineLineHeight) {
    contentEl.style.lineHeight = opts.restoreInlineLineHeight;
  } else {
    contentEl.style.removeProperty("line-height");
  }

  contentEl.style.removeProperty("--text-fit-scale");

  const children = contentEl.querySelectorAll("[data-authored-font-size]");
  for (let i = 0; i < children.length; i += 1) {
    const node = children[i];
    if (!(node instanceof HTMLElement)) continue;
    const rawPx = node.getAttribute("data-authored-font-size");
    const parsedPx = rawPx !== null ? Number(rawPx) : NaN;
    const hadInline = node.getAttribute("data-authored-font-size-inline") === "1";
    if (hadInline && Number.isFinite(parsedPx) && parsedPx > 0) {
      node.style.fontSize = `${parsedPx}px`;
    } else {
      node.style.removeProperty("font-size");
    }
  }
}

/**
 * Shared runtime auto-fit hook for builder and live storefront text boxes.
 * Applies fitted `lineHeight`, `fontSize`, and `--text-fit-scale` exclusively
 * to rendered DOM styles without ever mutating authored store/DB values.
 */
export function useTextBoxAutofit(
  options: UseTextBoxAutofitOptions,
): UseTextBoxAutofitReturn {
  const optionsRef = useRef<UseTextBoxAutofitOptions>(options);
  const schedulerRef = useRef<ReturnType<typeof createRafFitScheduler> | null>(null);

  useLayoutEffect(() => {
    optionsRef.current = options;
  });

  const fitNow = useCallback((): TextAutofitResult | null => {
    const opts = optionsRef.current;
    const boxEl = opts.boxRef.current;
    const contentEl = opts.contentRef.current;
    if (!boxEl || !contentEl) return null;

    const live = opts.getLiveConstraints
      ? opts.getLiveConstraints()
      : {
          constrainHeight: opts.constrainHeight,
          constrainWidth: opts.constrainWidth,
        };

    if (!live.constrainHeight && !live.constrainWidth) {
      restoreAuthoredStyles(contentEl, opts);
      return null;
    }

    const { padX, padY } = getBoxInsets(boxEl);
    const innerW = Math.max(0, boxEl.clientWidth - padX);
    const innerH = Math.max(0, boxEl.clientHeight - padY);
    if (innerW <= 0 || (live.constrainHeight && innerH <= 0)) {
      return null;
    }

    const authored = resolveAuthored(boxEl, contentEl, opts);
    const targetBox: AutofitBoxElement = {
      clientWidth: innerW,
      clientHeight: live.constrainHeight ? innerH : Number.POSITIVE_INFINITY,
    };

    const result = fitTextElementToBox(targetBox, contentEl, authored, opts.config);

    const resolvedAuthoredLineHeight =
      authored.lineHeight !== "normal" &&
      typeof authored.lineHeight === "number" &&
      Number.isFinite(authored.lineHeight) &&
      authored.lineHeight > 0
        ? authored.lineHeight
        : (opts.config?.DEFAULT_LINE_HEIGHT ?? TEXT_AUTOFIT_CONFIG.DEFAULT_LINE_HEIGHT);

    if (result.scale === 1) {
      if (opts.restoreInlineFontSize) {
        contentEl.style.fontSize = opts.restoreInlineFontSize;
      } else {
        contentEl.style.removeProperty("font-size");
      }
      contentEl.style.removeProperty("--text-fit-scale");
    }

    if (Math.abs(result.lineHeight - resolvedAuthoredLineHeight) < 1e-6) {
      if (opts.restoreInlineLineHeight) {
        contentEl.style.lineHeight = opts.restoreInlineLineHeight;
      } else {
        contentEl.style.removeProperty("line-height");
      }
    }

    return result;
  }, []);

  const scheduleFit = useCallback(() => {
    if (!schedulerRef.current) {
      schedulerRef.current = createRafFitScheduler();
    }
    schedulerRef.current.schedule(() => {
      fitNow();
      optionsRef.current.onAfterFit?.();
    });
  }, [fitNow]);

  const measureMinSize = useCallback((candidateWidth: number) => {
    const opts = optionsRef.current;
    const boxEl = opts.boxRef.current;
    const contentEl = opts.contentRef.current;
    if (!boxEl || !contentEl) {
      return { minWidth: 0, minHeight: 0 };
    }

    const authored = resolveAuthored(boxEl, contentEl, opts);
    if (authored.isEmpty) {
      return { minWidth: 0, minHeight: 0 };
    }

    const { padX, padY, borderX, borderY } = getBoxInsets(boxEl);
    let contentBorderX = 0;
    let contentBorderY = 0;
    if (boxEl !== contentEl) {
      const contentCs = getComputedStyle(contentEl);
      contentBorderX =
        parsePxOrZero(contentCs.borderLeftWidth) +
        parsePxOrZero(contentCs.borderRightWidth);
      contentBorderY =
        parsePxOrZero(contentCs.borderTopWidth) +
        parsePxOrZero(contentCs.borderBottomWidth);
    }

    const prevWidth = contentEl.style.width;
    const prevMaxWidth = contentEl.style.maxWidth;
    const prevMinWidth = contentEl.style.minWidth;
    const prevHeight = contentEl.style.height;
    const prevMinHeight = contentEl.style.minHeight;
    const prevTransition = contentEl.style.transition;

    try {
      contentEl.style.transition = "none";
      contentEl.style.height = "auto";
      contentEl.style.minHeight = "0px";
      contentEl.style.minWidth = "0px";

      contentEl.style.width = "1px";
      contentEl.style.maxWidth = "none";
      const rawMinWidth = measureMinimumRequiredWidth(
        { clientWidth: 1, clientHeight: 0 },
        contentEl,
        authored,
        opts.config,
      );
      const minWidth =
        rawMinWidth > 0 ? rawMinWidth + padX + borderX + contentBorderX : 0;

      const effectiveCandidateWidth = Math.max(candidateWidth, minWidth);
      const testInnerW = Math.max(1, effectiveCandidateWidth - padX - borderX);
      contentEl.style.width = `${testInnerW}px`;
      contentEl.style.maxWidth = `${testInnerW}px`;
      const rawMinHeight = measureMinimumRequiredHeight(
        { clientWidth: testInnerW, clientHeight: 0 },
        contentEl,
        authored,
        opts.config,
      );
      const minHeight =
        rawMinHeight > 0 ? rawMinHeight + padY + borderY + contentBorderY : 0;

      return { minWidth, minHeight };
    } finally {
      contentEl.style.width = prevWidth;
      contentEl.style.maxWidth = prevMaxWidth;
      contentEl.style.minWidth = prevMinWidth;
      contentEl.style.height = prevHeight;
      contentEl.style.minHeight = prevMinHeight;
      contentEl.style.transition = prevTransition;
    }
  }, []);

  useLayoutEffect(() => {
    fitNow();
  }, [
    fitNow,
    options.constrainHeight,
    options.constrainWidth,
    options.authoredFontSizePx,
    options.authoredLineHeight,
    options.text,
    options.fontFamily,
    options.fontWeight,
    options.fontStyle,
    options.letterSpacing,
    options.textTransform,
    options.triggerKey,
    options.restoreInlineFontSize,
    options.restoreInlineLineHeight,
  ]);

  useEffect(() => {
    const boxEl = options.boxRef.current;
    if (!boxEl || typeof ResizeObserver === "undefined") {
      return () => {
        schedulerRef.current?.cancel();
      };
    }

    const ro = new ResizeObserver(() => {
      scheduleFit();
    });
    ro.observe(boxEl);

    return () => {
      ro.disconnect();
      schedulerRef.current?.cancel();
    };
  }, [options.boxRef, scheduleFit]);

  useEffect(() => {
    if (typeof document === "undefined" || !("fonts" in document)) return;
    const fonts = document.fonts;
    if (!fonts) return;

    let cancelled = false;
    const handleFontsLoaded = () => {
      if (!cancelled) scheduleFit();
    };

    void fonts.ready.then(handleFontsLoaded);
    fonts.addEventListener?.("loadingdone", handleFontsLoaded);

    return () => {
      cancelled = true;
      fonts.removeEventListener?.("loadingdone", handleFontsLoaded);
    };
  }, [scheduleFit, options.fontFamily]);

  return { scheduleFit, fitNow, measureMinSize };
}
