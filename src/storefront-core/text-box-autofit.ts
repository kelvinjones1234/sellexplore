/**
 * Isolated, reusable text-box auto-fit solver, DOM measurement adapter,
 * resize minimum-size clamping math, and rAF scheduling helper.
 */

export interface TextAutofitConfig {
  MIN_LINE_HEIGHT: number;
  MIN_FONT_SIZE_PX: number;
  MAX_BINARY_SEARCH_ITERATIONS: number;
  FIT_TOLERANCE_PX: number;
  DEFAULT_LINE_HEIGHT: number;
  DEFAULT_FONT_SIZE_PX: number;
}

export const TEXT_AUTOFIT_CONFIG: Readonly<TextAutofitConfig> = Object.freeze({
  MIN_LINE_HEIGHT: 0.9,
  MIN_FONT_SIZE_PX: 8,
  MAX_BINARY_SEARCH_ITERATIONS: 12,
  FIT_TOLERANCE_PX: 0.5,
  DEFAULT_LINE_HEIGHT: 1.4,
  DEFAULT_FONT_SIZE_PX: 16,
});

export interface SolveTextAutofitParams {
  authoredFontSizePx: number;
  authoredLineHeight: number;
  isEmpty?: boolean;
  config?: Partial<TextAutofitConfig>;
}

export interface TextAutofitResult {
  lineHeight: number;
  fontSizePx: number;
  scale: number;
  fits: boolean;
  hitFloor: boolean;
}

export type MeasureFitsFn = (lineHeight: number, fontSizePx: number) => boolean;

export interface AuthoredTextStyle {
  fontSizePx?: number | null;
  lineHeight?: number | "normal" | null;
  isEmpty?: boolean;
}

export interface AutofitBoxElement {
  readonly clientWidth: number;
  readonly clientHeight: number;
}

export interface AutofitStyleDeclaration {
  fontSize: string;
  lineHeight: string;
  setProperty(property: string, value: string | null): void;
  removeProperty(property: string): string;
  getPropertyValue?(property: string): string;
}

export interface AutofitStyledElement {
  readonly style: AutofitStyleDeclaration;
  getAttribute(qualifiedName: string): string | null;
  setAttribute(qualifiedName: string, value: string): void;
}

export interface AutofitContentElement extends AutofitStyledElement {
  readonly scrollWidth: number;
  readonly scrollHeight: number;
  readonly textContent: string | null;
  querySelectorAll(selectors: string): ArrayLike<unknown>;
}

export interface AutofitRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ResizeActiveEdges {
  top?: boolean;
  right?: boolean;
  bottom?: boolean;
  left?: boolean;
}

export interface RafSchedulerEnvironment {
  requestAnimationFrame?: (callback: (timestamp: number) => void) => number;
  cancelAnimationFrame?: (handle: number) => void;
}

export interface RafFitScheduler {
  schedule(callback: () => void): void;
  cancel(): void;
  flush(): void;
  isScheduled(): boolean;
}

interface RichTextChildSnapshot {
  el: AutofitStyledElement;
  authoredFontSizePx: number;
  hadInlineFontSize: boolean;
}

const AUTHORED_FONT_SIZE_ATTR = "data-authored-font-size";
const AUTHORED_FONT_SIZE_INLINE_ATTR = "data-authored-font-size-inline";

function isPositiveFinite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function isNonNegativeFinite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function resolveConfig(override?: Partial<TextAutofitConfig>): TextAutofitConfig {
  return {
    MIN_LINE_HEIGHT: isPositiveFinite(override?.MIN_LINE_HEIGHT)
      ? override.MIN_LINE_HEIGHT
      : TEXT_AUTOFIT_CONFIG.MIN_LINE_HEIGHT,
    MIN_FONT_SIZE_PX: isPositiveFinite(override?.MIN_FONT_SIZE_PX)
      ? override.MIN_FONT_SIZE_PX
      : TEXT_AUTOFIT_CONFIG.MIN_FONT_SIZE_PX,
    MAX_BINARY_SEARCH_ITERATIONS:
      typeof override?.MAX_BINARY_SEARCH_ITERATIONS === "number" &&
      Number.isFinite(override.MAX_BINARY_SEARCH_ITERATIONS) &&
      override.MAX_BINARY_SEARCH_ITERATIONS >= 1
        ? Math.floor(override.MAX_BINARY_SEARCH_ITERATIONS)
        : TEXT_AUTOFIT_CONFIG.MAX_BINARY_SEARCH_ITERATIONS,
    FIT_TOLERANCE_PX: isNonNegativeFinite(override?.FIT_TOLERANCE_PX)
      ? override.FIT_TOLERANCE_PX
      : TEXT_AUTOFIT_CONFIG.FIT_TOLERANCE_PX,
    DEFAULT_LINE_HEIGHT: isPositiveFinite(override?.DEFAULT_LINE_HEIGHT)
      ? override.DEFAULT_LINE_HEIGHT
      : TEXT_AUTOFIT_CONFIG.DEFAULT_LINE_HEIGHT,
    DEFAULT_FONT_SIZE_PX: isPositiveFinite(override?.DEFAULT_FONT_SIZE_PX)
      ? override.DEFAULT_FONT_SIZE_PX
      : TEXT_AUTOFIT_CONFIG.DEFAULT_FONT_SIZE_PX,
  };
}

function binarySearchLargestFitting(
  low: number,
  high: number,
  iterations: number,
  predicate: (candidate: number) => boolean,
): number {
  let lo = low;
  let hi = high;
  let best = low;

  for (let i = 0; i < iterations; i += 1) {
    const mid = (lo + hi) / 2;
    if (predicate(mid)) {
      best = mid;
      lo = mid;
    } else {
      hi = mid;
    }
  }

  return best;
}

/**
 * Pure two-stage binary-search solver with zero DOM dependency.
 * Stage 1 shrinks line-height down to `MIN_LINE_HEIGHT`; Stage 2 shrinks
 * font-size proportionally down to `MIN_FONT_SIZE_PX` at the line-height floor.
 */
export function solveTextAutofit(
  params: SolveTextAutofitParams,
  measureFits: MeasureFitsFn,
): TextAutofitResult {
  const cfg = resolveConfig(params.config);
  const authoredFontSizePx = isPositiveFinite(params.authoredFontSizePx)
    ? params.authoredFontSizePx
    : cfg.DEFAULT_FONT_SIZE_PX;
  const authoredLineHeight = isPositiveFinite(params.authoredLineHeight)
    ? params.authoredLineHeight
    : cfg.DEFAULT_LINE_HEIGHT;

  if (params.isEmpty) {
    return {
      lineHeight: authoredLineHeight,
      fontSizePx: authoredFontSizePx,
      scale: 1,
      fits: true,
      hitFloor: false,
    };
  }

  if (measureFits(authoredLineHeight, authoredFontSizePx)) {
    return {
      lineHeight: authoredLineHeight,
      fontSizePx: authoredFontSizePx,
      scale: 1,
      fits: true,
      hitFloor: false,
    };
  }

  const effectiveMinLineHeight = Math.min(cfg.MIN_LINE_HEIGHT, authoredLineHeight);

  if (
    authoredLineHeight > effectiveMinLineHeight &&
    measureFits(effectiveMinLineHeight, authoredFontSizePx)
  ) {
    const fittedLineHeight = binarySearchLargestFitting(
      effectiveMinLineHeight,
      authoredLineHeight,
      cfg.MAX_BINARY_SEARCH_ITERATIONS,
      (candidateLineHeight) => measureFits(candidateLineHeight, authoredFontSizePx),
    );
    return {
      lineHeight: fittedLineHeight,
      fontSizePx: authoredFontSizePx,
      scale: 1,
      fits: true,
      hitFloor: false,
    };
  }

  const effectiveMinFontSizePx = Math.min(cfg.MIN_FONT_SIZE_PX, authoredFontSizePx);

  if (!measureFits(effectiveMinLineHeight, effectiveMinFontSizePx)) {
    return {
      lineHeight: effectiveMinLineHeight,
      fontSizePx: effectiveMinFontSizePx,
      scale: effectiveMinFontSizePx / authoredFontSizePx,
      fits: false,
      hitFloor: true,
    };
  }

  const fittedFontSizePx = binarySearchLargestFitting(
    effectiveMinFontSizePx,
    authoredFontSizePx,
    cfg.MAX_BINARY_SEARCH_ITERATIONS,
    (candidateFontSizePx) => measureFits(effectiveMinLineHeight, candidateFontSizePx),
  );

  return {
    lineHeight: effectiveMinLineHeight,
    fontSizePx: fittedFontSizePx,
    scale: Math.min(1, fittedFontSizePx / authoredFontSizePx),
    fits: true,
    hitFloor: false,
  };
}

function parsePxValue(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const match = /^\s*([0-9]+(?:\.[0-9]+)?)px\s*$/i.exec(raw);
  if (!match) return null;
  const parsed = Number(match[1]);
  return isPositiveFinite(parsed) ? parsed : null;
}

function getComputedFontSizePx(el: unknown): number | null {
  if (
    typeof globalThis.getComputedStyle !== "function" ||
    typeof Element === "undefined" ||
    !(el instanceof Element)
  ) {
    return null;
  }
  return parsePxValue(globalThis.getComputedStyle(el).fontSize);
}

function isAutofitStyledElement(node: unknown): node is AutofitStyledElement {
  if (typeof node !== "object" || node === null) return false;
  if (!("style" in node) || !("getAttribute" in node) || !("setAttribute" in node)) {
    return false;
  }
  const candidate = node as {
    style?: unknown;
    getAttribute?: unknown;
    setAttribute?: unknown;
  };
  if (
    typeof candidate.getAttribute !== "function" ||
    typeof candidate.setAttribute !== "function" ||
    typeof candidate.style !== "object" ||
    candidate.style === null
  ) {
    return false;
  }
  const style = candidate.style as {
    fontSize?: unknown;
    setProperty?: unknown;
    removeProperty?: unknown;
  };
  return (
    typeof style.fontSize === "string" &&
    typeof style.setProperty === "function" &&
    typeof style.removeProperty === "function"
  );
}

function snapshotRichTextChildren(
  contentEl: AutofitContentElement,
  rootAuthoredFontSizePx: number,
): RichTextChildSnapshot[] {
  const snapshots: RichTextChildSnapshot[] = [];
  const nodes = contentEl.querySelectorAll("*");

  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i];
    if (!isAutofitStyledElement(node)) continue;

    const cachedRaw = node.getAttribute(AUTHORED_FONT_SIZE_ATTR);
    const cachedPx = cachedRaw !== null ? Number(cachedRaw) : NaN;
    if (isPositiveFinite(cachedPx)) {
      const hadInline = node.getAttribute(AUTHORED_FONT_SIZE_INLINE_ATTR) === "1";
      snapshots.push({
        el: node,
        authoredFontSizePx: cachedPx,
        hadInlineFontSize: hadInline,
      });
      continue;
    }

    const inlinePx = parsePxValue(node.style.fontSize);
    if (inlinePx !== null) {
      node.setAttribute(AUTHORED_FONT_SIZE_ATTR, String(inlinePx));
      node.setAttribute(AUTHORED_FONT_SIZE_INLINE_ATTR, "1");
      snapshots.push({
        el: node,
        authoredFontSizePx: inlinePx,
        hadInlineFontSize: true,
      });
      continue;
    }

    const computedPx = getComputedFontSizePx(node);
    if (
      computedPx !== null &&
      Math.abs(computedPx - rootAuthoredFontSizePx) > 0.01
    ) {
      node.setAttribute(AUTHORED_FONT_SIZE_ATTR, String(computedPx));
      node.setAttribute(AUTHORED_FONT_SIZE_INLINE_ATTR, "0");
      snapshots.push({
        el: node,
        authoredFontSizePx: computedPx,
        hadInlineFontSize: false,
      });
    }
  }

  return snapshots;
}

function applyTypography(
  contentEl: AutofitContentElement,
  children: readonly RichTextChildSnapshot[],
  lineHeight: number,
  fontSizePx: number,
  scale: number,
): void {
  contentEl.style.lineHeight = String(lineHeight);
  contentEl.style.fontSize = `${fontSizePx}px`;
  contentEl.style.setProperty("--text-fit-scale", String(scale));

  for (const child of children) {
    if (scale === 1) {
      if (child.hadInlineFontSize) {
        child.el.style.fontSize = `${child.authoredFontSizePx}px`;
      } else {
        child.el.style.removeProperty("font-size");
      }
    } else {
      child.el.style.fontSize = `${child.authoredFontSizePx * scale}px`;
    }
  }
}

function resolveAuthoredTypography(
  contentEl: AutofitContentElement,
  authored: AuthoredTextStyle,
  cfg: TextAutofitConfig,
): {
  authoredFontSizePx: number;
  authoredLineHeight: number;
  isEmpty: boolean;
} {
  let authoredFontSizePx: number;
  if (isPositiveFinite(authored.fontSizePx)) {
    authoredFontSizePx = authored.fontSizePx;
  } else {
    const cachedRaw = contentEl.getAttribute(AUTHORED_FONT_SIZE_ATTR);
    const cachedPx = cachedRaw !== null ? Number(cachedRaw) : NaN;
    if (isPositiveFinite(cachedPx)) {
      authoredFontSizePx = cachedPx;
    } else {
      const inlinePx = parsePxValue(contentEl.style.fontSize);
      const computedPx = inlinePx ?? getComputedFontSizePx(contentEl);
      authoredFontSizePx = computedPx ?? cfg.DEFAULT_FONT_SIZE_PX;
      if (computedPx !== null) {
        contentEl.setAttribute(AUTHORED_FONT_SIZE_ATTR, String(computedPx));
      }
    }
  }

  const authoredLineHeight =
    authored.lineHeight !== "normal" && isPositiveFinite(authored.lineHeight)
      ? authored.lineHeight
      : cfg.DEFAULT_LINE_HEIGHT;

  const isEmpty =
    typeof authored.isEmpty === "boolean"
      ? authored.isEmpty
      : (contentEl.textContent ?? "").trim().length === 0;

  return {
    authoredFontSizePx,
    authoredLineHeight,
    isEmpty,
  };
}

/**
 * Fits `contentEl` inside `boxEl` by running `solveTextAutofit` against live
 * `scrollWidth` / `scrollHeight` vs `clientWidth` / `clientHeight` checks and
 * proportionally scaling any nested rich-text elements without drift.
 */
export function fitTextElementToBox(
  boxEl: AutofitBoxElement,
  contentEl: AutofitContentElement,
  authored: AuthoredTextStyle,
  config?: Partial<TextAutofitConfig>,
): TextAutofitResult {
  const cfg = resolveConfig(config);
  const resolved = resolveAuthoredTypography(contentEl, authored, cfg);
  const children = snapshotRichTextChildren(contentEl, resolved.authoredFontSizePx);

  const result = solveTextAutofit(
    {
      authoredFontSizePx: resolved.authoredFontSizePx,
      authoredLineHeight: resolved.authoredLineHeight,
      isEmpty: resolved.isEmpty,
      config: cfg,
    },
    (lineHeight, fontSizePx) => {
      const scale = fontSizePx / resolved.authoredFontSizePx;
      applyTypography(contentEl, children, lineHeight, fontSizePx, scale);
      return (
        contentEl.scrollHeight <= boxEl.clientHeight + cfg.FIT_TOLERANCE_PX &&
        contentEl.scrollWidth <= boxEl.clientWidth + cfg.FIT_TOLERANCE_PX
      );
    },
  );

  applyTypography(
    contentEl,
    children,
    result.lineHeight,
    result.fontSizePx,
    result.scale,
  );

  return result;
}

function measureMinimumDimension(
  contentEl: AutofitContentElement,
  authored: AuthoredTextStyle,
  config: Partial<TextAutofitConfig> | undefined,
  readDimension: (el: AutofitContentElement) => number,
): number {
  const cfg = resolveConfig(config);
  const resolved = resolveAuthoredTypography(contentEl, authored, cfg);
  if (resolved.isEmpty) {
    return 0;
  }

  const children = snapshotRichTextChildren(contentEl, resolved.authoredFontSizePx);
  const prevFontSize = contentEl.style.fontSize;
  const prevLineHeight = contentEl.style.lineHeight;
  const prevScale = contentEl.style.getPropertyValue?.("--text-fit-scale") ?? "";
  const prevChildFontSizes = children.map((child) => child.el.style.fontSize);

  const minLineHeight = Math.min(cfg.MIN_LINE_HEIGHT, resolved.authoredLineHeight);
  const minFontSizePx = Math.min(cfg.MIN_FONT_SIZE_PX, resolved.authoredFontSizePx);
  const minScale = minFontSizePx / resolved.authoredFontSizePx;

  try {
    applyTypography(contentEl, children, minLineHeight, minFontSizePx, minScale);
    return Math.max(0, Math.ceil(readDimension(contentEl)));
  } finally {
    contentEl.style.fontSize = prevFontSize;
    contentEl.style.lineHeight = prevLineHeight;
    if (prevScale) {
      contentEl.style.setProperty("--text-fit-scale", prevScale);
    } else {
      contentEl.style.removeProperty("--text-fit-scale");
    }

    for (let i = 0; i < children.length; i += 1) {
      const prevChildSize = prevChildFontSizes[i];
      if (prevChildSize) {
        children[i].el.style.fontSize = prevChildSize;
      } else {
        children[i].el.style.removeProperty("font-size");
      }
    }
  }
}

/**
 * Measures the minimum required box height when text is rendered at the
 * configured minimum line-height and font-size floors, then restores all prior
 * inline styles without leaving side effects.
 */
export function measureMinimumRequiredHeight(
  _boxEl: AutofitBoxElement,
  contentEl: AutofitContentElement,
  authored: AuthoredTextStyle,
  config?: Partial<TextAutofitConfig>,
): number {
  return measureMinimumDimension(contentEl, authored, config, (el) => el.scrollHeight);
}

/**
 * Measures the minimum required box width (for unbreakable tokens) when text
 * is rendered at the configured minimum line-height and font-size floors, then
 * restores all prior inline styles without leaving side effects.
 */
export function measureMinimumRequiredWidth(
  _boxEl: AutofitBoxElement,
  contentEl: AutofitContentElement,
  authored: AuthoredTextStyle,
  config?: Partial<TextAutofitConfig>,
): number {
  return measureMinimumDimension(contentEl, authored, config, (el) => el.scrollWidth);
}

/**
 * Clamps a resized candidate rectangle to `[minWidth, minHeight]` while keeping
 * the opposite edge anchored when dragging `left` or `top` resize handles.
 */
export function clampResizedRectToMinSize(
  startRect: AutofitRect,
  candidateRect: AutofitRect,
  activeEdges: ResizeActiveEdges,
  minWidth: number,
  minHeight: number,
): AutofitRect {
  const safeMinWidth = Math.max(0, Number.isFinite(minWidth) ? minWidth : 0);
  const safeMinHeight = Math.max(0, Number.isFinite(minHeight) ? minHeight : 0);

  let x = candidateRect.x;
  let y = candidateRect.y;
  let width = candidateRect.width;
  let height = candidateRect.height;

  if (width < safeMinWidth) {
    width = safeMinWidth;
    if (activeEdges.left) {
      x = startRect.x + startRect.width - safeMinWidth;
    }
  }

  if (height < safeMinHeight) {
    height = safeMinHeight;
    if (activeEdges.top) {
      y = startRect.y + startRect.height - safeMinHeight;
    }
  }

  return { x, y, width, height };
}

/**
 * Coalesces rapid resize or text-edit events so auto-fit runs at most once per
 * animation frame and cancels cleanly on unmount.
 */
export function createRafFitScheduler(
  env?: RafSchedulerEnvironment,
): RafFitScheduler {
  const requestFrame =
    env?.requestAnimationFrame ??
    (typeof globalThis.requestAnimationFrame === "function"
      ? (cb: (ts: number) => void) => globalThis.requestAnimationFrame(cb)
      : (cb: (ts: number) => void) =>
          Number(setTimeout(() => cb(Date.now()), 0)));

  const cancelFrame =
    env?.cancelAnimationFrame ??
    (typeof globalThis.cancelAnimationFrame === "function"
      ? (handle: number) => globalThis.cancelAnimationFrame(handle)
      : (handle: number) => clearTimeout(handle));

  let pendingHandle: number | null = null;
  let pendingCallback: (() => void) | null = null;

  return {
    schedule(callback: () => void): void {
      pendingCallback = callback;
      if (pendingHandle !== null) return;
      pendingHandle = requestFrame(() => {
        const next = pendingCallback;
        pendingHandle = null;
        pendingCallback = null;
        next?.();
      });
    },
    cancel(): void {
      if (pendingHandle !== null) {
        cancelFrame(pendingHandle);
        pendingHandle = null;
      }
      pendingCallback = null;
    },
    flush(): void {
      if (pendingHandle !== null) {
        cancelFrame(pendingHandle);
        pendingHandle = null;
      }
      const next = pendingCallback;
      pendingCallback = null;
      next?.();
    },
    isScheduled(): boolean {
      return pendingHandle !== null;
    },
  };
}
