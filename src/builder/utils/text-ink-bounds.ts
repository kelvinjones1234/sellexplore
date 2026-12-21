/**
 * Pixel-accurate visual ink bounding box measurement for canvas text nodes.
 *
 * CSS layout boxes include line-height half-leading, font ascender/descender
 * headroom, glyph left/right sidebearings, trailing letter-spacing, and
 * multi-line wrap slack (CSS `width: fit-content; max-width: 100%` expands to
 * 100% of the parent width as soon as text wraps onto 2+ lines).
 *
 * This module combines DOM `Range` character rects with Canvas 2D `measureText`
 * glyph ink metrics (`actualBoundingBox*` / `fontBoundingBox*`) to locate the
 * exact 4 outer ink edges of rendered text in unscaled logical CSS pixels.
 */

export interface TextInkInsets {
  /** Distance from container top edge down to top-most ink pixel (logical px). */
  top: number;
  /** Distance from container right edge inward to right-most ink pixel (logical px). */
  right: number;
  /** Distance from container bottom edge upward to bottom-most ink pixel (logical px). */
  bottom: number;
  /** Distance from container left edge rightward to left-most ink pixel (logical px). */
  left: number;
  /** Tight ink bounding width (logical px). */
  inkWidth: number;
  /** Tight ink bounding height (logical px). */
  inkHeight: number;
  /** Container width at measurement time (logical px). */
  containerWidth: number;
  /** Container height at measurement time (logical px). */
  containerHeight: number;
  /** Pure glyph left sidebearing (excluding container/wrap slack). */
  sidebearingLeft: number;
  /** Pure glyph right sidebearing + trailing letter-spacing (excluding wrap slack). */
  sidebearingRight: number;
  /** Pure vertical headroom above first line ink (half-leading + ascender gap). */
  leadingTop: number;
  /** Pure vertical headroom below last line ink (half-leading + descender gap). */
  leadingBottom: number;
}

export interface GlyphMetricsLike {
  actualBoundingBoxLeft?: number;
  actualBoundingBoxRight?: number;
  actualBoundingBoxAscent?: number;
  actualBoundingBoxDescent?: number;
  fontBoundingBoxAscent?: number;
  fontBoundingBoxDescent?: number;
  width?: number;
}

export interface LineInkInput {
  /** Local logical X of the visually leftmost visible character's advance box. */
  leftCharRectLeft: number;
  /** Local logical X right edge of the visually leftmost visible character's advance box. */
  leftCharRectRight: number;
  /** Local logical X of the visually rightmost visible character's advance box. */
  rightCharRectLeft: number;
  /** Local logical X right edge of the visually rightmost visible character's advance box. */
  rightCharRectRight: number;
  /** Local logical Y top of the line's Range inline box. */
  lineRectTop: number;
  /** Local logical Y bottom of the line's Range inline box. */
  lineRectBottom: number;
  /** Font size in logical CSS px. */
  fontSizePx: number;
  /** Whether CSS text-decoration includes underline. */
  hasUnderline?: boolean;
  /** Canvas measureText result for the visually leftmost character. */
  leftCharMetrics: GlyphMetricsLike;
  /** Canvas measureText result for the visually rightmost character. */
  rightCharMetrics: GlyphMetricsLike;
  /** Canvas measureText result for the full trimmed visual line. */
  lineMetrics: GlyphMetricsLike;
}

export interface LineInkRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
  domLeft: number;
  domRight: number;
  domTop: number;
  domBottom: number;
}

export interface SelectionChromeGeometry {
  borderTop: number;
  borderRight: number;
  borderBottom: number;
  borderLeft: number;
  handleTop: number;
  handleRight: number;
  handleBottom: number;
  handleLeft: number;
  labelLeft: number;
  labelBottomOffset: number;
  centerXExpr: string;
}

const EPSILON = 0.05;

/**
 * Mirrors CSS `text-transform` on a text string so Canvas 2D `measureText`
 * measures the exact rendered glyph shapes (e.g. uppercase caps vs lowercase).
 */
export function applyCssTextTransform(
  text: string,
  textTransform: string | null | undefined,
): string {
  if (!text || !textTransform) return text;
  switch (textTransform.trim().toLowerCase()) {
    case "uppercase":
      return text.toLocaleUpperCase();
    case "lowercase":
      return text.toLocaleLowerCase();
    case "capitalize":
      return text.replace(/(^|[\s\u00A0\-\u2013\u2014/([{"'])(\p{L})/gu, (_, sep: string, ch: string) => {
        return sep + ch.toLocaleUpperCase();
      });
    default:
      return text;
  }
}

/**
 * Splits a string into UTF-16 code-unit boundary offsets aligned to Unicode
 * code points so Range slicing never splits surrogate pairs.
 */
export function getCodePointOffsets(text: string): number[] {
  const offsets: number[] = [0];
  let i = 0;
  while (i < text.length) {
    const code = text.charCodeAt(i);
    const step = code >= 0xd800 && code <= 0xdbff && i + 1 < text.length ? 2 : 1;
    i += step;
    offsets.push(i);
  }
  return offsets;
}

function isFiniteNum(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/**
 * Pure math: computes the exact visual ink rectangle of one visual line from
 * its DOM Range bounds and Canvas 2D `measureText` metrics.
 */
export function computeLineInkBounds(input: LineInkInput): LineInkRect {
  const {
    leftCharRectLeft,
    leftCharRectRight,
    rightCharRectLeft,
    rightCharRectRight,
    lineRectTop,
    lineRectBottom,
    fontSizePx,
    hasUnderline = false,
    leftCharMetrics,
    rightCharMetrics,
    lineMetrics,
  } = input;

  const lineRectHeight = Math.max(0, lineRectBottom - lineRectTop);

  // Horizontal ink left:
  // In Canvas 2D spec, actualBoundingBoxLeft is distance LEFTWARD from origin.
  // Negative means ink starts to the right of origin (left sidebearing).
  // Positive means ink overhangs left of origin (e.g. italic 'f').
  const inkLeft = isFiniteNum(leftCharMetrics.actualBoundingBoxLeft)
    ? leftCharRectLeft - leftCharMetrics.actualBoundingBoxLeft
    : leftCharRectLeft;

  // Horizontal ink right:
  // Starts at rightCharRectLeft (origin of the last visible char) so trailing
  // CSS letter-spacing and right sidebearing are both eliminated.
  const inkRight = isFiniteNum(rightCharMetrics.actualBoundingBoxRight)
    ? rightCharRectLeft + rightCharMetrics.actualBoundingBoxRight
    : rightCharRectRight;

  // Vertical alphabetic baseline inside the DOM Range inline box:
  const fontAscent = isFiniteNum(lineMetrics.fontBoundingBoxAscent)
    ? lineMetrics.fontBoundingBoxAscent
    : fontSizePx * 0.88;
  const fontDescent = isFiniteNum(lineMetrics.fontBoundingBoxDescent)
    ? lineMetrics.fontBoundingBoxDescent
    : fontSizePx * 0.22;
  const fontBoxH = fontAscent + fontDescent;

  let baselineY: number;
  if (fontBoxH > 0 && lineRectHeight > 0) {
    if (lineRectHeight >= fontBoxH) {
      // Split any extra internal lineGap evenly (e.g. Firefox hhea lineGap).
      const extraGap = lineRectHeight - fontBoxH;
      baselineY = lineRectTop + extraGap / 2 + fontAscent;
    } else {
      baselineY = lineRectTop + lineRectHeight * (fontAscent / fontBoxH);
    }
  } else {
    baselineY = lineRectTop + lineRectHeight * 0.8;
  }

  const hasVerticalActual =
    isFiniteNum(lineMetrics.actualBoundingBoxAscent) &&
    isFiniteNum(lineMetrics.actualBoundingBoxDescent);

  let inkTop: number;
  let inkBottom: number;

  if (hasVerticalActual) {
    const actualAscent = lineMetrics.actualBoundingBoxAscent!;
    const actualDescent = hasUnderline
      ? Math.max(lineMetrics.actualBoundingBoxDescent!, fontSizePx * 0.18)
      : lineMetrics.actualBoundingBoxDescent!;
    inkTop = baselineY - actualAscent;
    inkBottom = baselineY + actualDescent;
    if (inkBottom <= inkTop) {
      inkTop = lineRectTop;
      inkBottom = lineRectBottom;
    }
  } else {
    inkTop = lineRectTop;
    inkBottom = lineRectBottom;
  }

  const finalLeft = Math.min(inkLeft, inkRight);
  const finalRight = Math.max(inkLeft, inkRight);

  return {
    left: finalLeft,
    right: finalRight,
    top: inkTop,
    bottom: inkBottom,
    domLeft: Math.min(leftCharRectLeft, rightCharRectLeft),
    domRight: Math.max(leftCharRectRight, rightCharRectRight),
    domTop: lineRectTop,
    domBottom: lineRectBottom,
  };
}

/**
 * Combines per-line ink rects into container-relative `TextInkInsets`, clamping
 * to `[0, containerWidth] x [0, containerHeight]` when the text container clips
 * overflow (`overflow: hidden`).
 */
export function combineLineInkBounds(
  lines: readonly LineInkRect[],
  containerWidth: number,
  containerHeight: number,
  clipToContainer = true,
  contentHeight?: number,
): TextInkInsets | null {
  if (
    lines.length === 0 ||
    !Number.isFinite(containerWidth) ||
    !Number.isFinite(containerHeight) ||
    containerWidth <= 0 ||
    containerHeight <= 0
  ) {
    return null;
  }

  let minLeft = Number.POSITIVE_INFINITY;
  let maxRight = Number.NEGATIVE_INFINITY;
  let minTop = Number.POSITIVE_INFINITY;
  let maxBottom = Number.NEGATIVE_INFINITY;

  let minDomLeft = Number.POSITIVE_INFINITY;
  let maxDomRight = Number.NEGATIVE_INFINITY;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.left < minLeft) minLeft = line.left;
    if (line.right > maxRight) maxRight = line.right;
    if (line.top < minTop) minTop = line.top;
    if (line.bottom > maxBottom) maxBottom = line.bottom;
    if (line.domLeft < minDomLeft) minDomLeft = line.domLeft;
    if (line.domRight > maxDomRight) maxDomRight = line.domRight;
  }

  if (
    !Number.isFinite(minLeft) ||
    !Number.isFinite(maxRight) ||
    !Number.isFinite(minTop) ||
    !Number.isFinite(maxBottom)
  ) {
    return null;
  }

  const clampedLeft = clipToContainer
    ? Math.max(0, Math.min(containerWidth, minLeft))
    : minLeft;
  const clampedRight = clipToContainer
    ? Math.max(clampedLeft, Math.min(containerWidth, maxRight))
    : Math.max(clampedLeft, maxRight);
  const clampedTop = clipToContainer
    ? Math.max(0, Math.min(containerHeight, minTop))
    : minTop;
  const clampedBottom = clipToContainer
    ? Math.max(clampedTop, Math.min(containerHeight, maxBottom))
    : Math.max(clampedTop, maxBottom);

  const inkWidth = clampedRight - clampedLeft;
  const inkHeight = clampedBottom - clampedTop;

  if (inkWidth <= 0 || inkHeight <= 0) {
    return null;
  }

  const left = clampedLeft;
  const right = containerWidth - clampedRight;
  const top = clampedTop;
  const bottom = containerHeight - clampedBottom;

  const sidebearingLeft = Math.max(0, clampedLeft - Math.max(0, minDomLeft));
  const sidebearingRight = Math.max(
    0,
    Math.min(containerWidth, maxDomRight) - clampedRight,
  );

  // Vertical leading headroom above first line / below last line (pure font
  // leading + ascender/descender room, excluding extra empty container height).
  const effectiveContentHeight =
    isFiniteNum(contentHeight) && contentHeight > 0
      ? Math.min(containerHeight, contentHeight)
      : containerHeight;
  const leadingTop = Math.max(0, top);
  const leadingBottom = Math.max(0, effectiveContentHeight - clampedBottom);

  return {
    top: Math.round(top * 100) / 100,
    right: Math.round(right * 100) / 100,
    bottom: Math.round(bottom * 100) / 100,
    left: Math.round(left * 100) / 100,
    inkWidth: Math.round(inkWidth * 100) / 100,
    inkHeight: Math.round(inkHeight * 100) / 100,
    containerWidth: Math.round(containerWidth * 100) / 100,
    containerHeight: Math.round(containerHeight * 100) / 100,
    sidebearingLeft: Math.round(sidebearingLeft * 100) / 100,
    sidebearingRight: Math.round(sidebearingRight * 100) / 100,
    leadingTop: Math.round(leadingTop * 100) / 100,
    leadingBottom: Math.round(leadingBottom * 100) / 100,
  };
}

/**
 * Pure helper computing border, resize-handle, and label-badge offsets so the
 * inner face of the selection border touches the exact ink corners (0px gap,
 * 0px occlusion of thin glyph strokes) and resize handles sit centered on the
 * border centerline.
 */
export function computeSelectionChromeGeometry(
  insetTop: number,
  insetRight: number,
  insetBottom: number,
  insetLeft: number,
  borderPx: number,
): SelectionChromeGeometry {
  const halfBorder = borderPx / 2;
  return {
    borderTop: insetTop - borderPx,
    borderRight: insetRight - borderPx,
    borderBottom: insetBottom - borderPx,
    borderLeft: insetLeft - borderPx,
    handleTop: insetTop - halfBorder,
    handleRight: insetRight - halfBorder,
    handleBottom: insetBottom - halfBorder,
    handleLeft: insetLeft - halfBorder,
    labelLeft: insetLeft - borderPx,
    labelBottomOffset: insetTop - borderPx,
    centerXExpr: `calc(${insetLeft}px + (100% - ${insetLeft + insetRight}px) / 2)`,
  };
}

/**
 * Compares two `TextInkInsets` values within a sub-pixel epsilon so React state
 * never re-renders unnecessarily when measured ink bounds haven't changed.
 */
export function areInkInsetsEqual(
  a: TextInkInsets | null,
  b: TextInkInsets | null,
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    Math.abs(a.top - b.top) < EPSILON &&
    Math.abs(a.right - b.right) < EPSILON &&
    Math.abs(a.bottom - b.bottom) < EPSILON &&
    Math.abs(a.left - b.left) < EPSILON &&
    Math.abs(a.inkWidth - b.inkWidth) < EPSILON &&
    Math.abs(a.inkHeight - b.inkHeight) < EPSILON
  );
}

// ---------------------------------------------------------------------------
// DOM + Canvas 2D runtime measurement
// ---------------------------------------------------------------------------

let sharedMeasureCtx: CanvasRenderingContext2D | null = null;

function getMeasureContext(): CanvasRenderingContext2D | null {
  if (sharedMeasureCtx) return sharedMeasureCtx;
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  sharedMeasureCtx = canvas.getContext("2d");
  return sharedMeasureCtx;
}

function getCharClientRect(
  range: Range,
  node: Text,
  startOffset: number,
  endOffset: number,
): DOMRect | null {
  range.setStart(node, startOffset);
  range.setEnd(node, endOffset);
  const rects = range.getClientRects();
  for (let i = 0; i < rects.length; i += 1) {
    const r = rects[i];
    if (r.width > 0 || r.height > 0) return r;
  }
  return null;
}

function isSameVisualLine(a: DOMRect, b: DOMRect): boolean {
  const centerA = (a.top + a.bottom) / 2;
  const centerB = (b.top + b.bottom) / 2;
  const tolerance = Math.max(a.height, b.height, 4) * 0.5;
  return Math.abs(centerA - centerB) < tolerance;
}

function isWhitespaceChar(ch: string): boolean {
  return /\s/.test(ch);
}

/**
 * Measures the exact rendered visual ink bounding box of `textEl` relative to
 * `containerEl`, in unscaled logical CSS pixels.
 *
 * Returns `null` when `textEl` has no visible non-whitespace glyphs or when
 * running outside a browser DOM.
 */
export function measureTextInkInsets(
  containerEl: HTMLElement,
  textEl: HTMLElement,
): TextInkInsets | null {
  if (typeof document === "undefined") return null;

  const containerLogicalW = containerEl.offsetWidth;
  const containerLogicalH = containerEl.offsetHeight;
  if (containerLogicalW <= 0 || containerLogicalH <= 0) return null;

  const containerDomRect = containerEl.getBoundingClientRect();
  if (containerDomRect.width <= 0 || containerDomRect.height <= 0) return null;

  // Prefer deriving visual scale from the full #builder-canvas frame (1920px or
  // 375px logical width) rather than a small container's integer-rounded
  // offsetWidth/offsetHeight so small text nodes stay sub-pixel accurate across
  // all zoom levels (25%–150%).
  const canvasEl = containerEl.closest("#builder-canvas") as HTMLElement | null;
  let scaleX = containerDomRect.width / containerLogicalW;
  let scaleY = containerDomRect.height / containerLogicalH;
  if (canvasEl && canvasEl.offsetWidth > 0 && canvasEl.offsetHeight > 0) {
    const canvasDomRect = canvasEl.getBoundingClientRect();
    if (canvasDomRect.width > 0 && canvasDomRect.height > 0) {
      scaleX = canvasDomRect.width / canvasEl.offsetWidth;
      scaleY = canvasDomRect.height / canvasEl.offsetHeight;
    }
  }
  if (!Number.isFinite(scaleX) || !Number.isFinite(scaleY) || scaleX <= 0 || scaleY <= 0) {
    return null;
  }

  const toLocalX = (domX: number) => (domX - containerDomRect.left) / scaleX;
  const toLocalY = (domY: number) => (domY - containerDomRect.top) / scaleY;

  const ctx = getMeasureContext();
  const range = document.createRange();
  const lines: LineInkRect[] = [];

  const walker = document.createTreeWalker(textEl, NodeFilter.SHOW_TEXT);
  let currentNode = walker.nextNode() as Text | null;

  while (currentNode) {
    const rawData = currentNode.data;
    if (rawData && rawData.trim().length > 0) {
      const styleTarget = currentNode.parentElement ?? textEl;
      const cs = getComputedStyle(styleTarget);
      const fontSizePx = Number.parseFloat(cs.fontSize);
      const safeFontSize = Number.isFinite(fontSizePx) && fontSizePx > 0 ? fontSizePx : 16;
      const transformed = applyCssTextTransform(rawData, cs.textTransform);
      const hasUnderline = (cs.textDecorationLine || cs.textDecoration || "").includes(
        "underline",
      );

      if (ctx) {
        const fontStyle = cs.fontStyle || "normal";
        const fontVariant = cs.fontVariant === "small-caps" ? "small-caps" : "normal";
        const fontWeight = cs.fontWeight || "400";
        const fontFamily = cs.fontFamily || "sans-serif";
        ctx.font = `${fontStyle} ${fontVariant} ${fontWeight} ${safeFontSize}px ${fontFamily}`;
        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
      }

      const offsets = getCodePointOffsets(rawData);
      const charCount = offsets.length - 1;
      const transformedOffsets =
        transformed.length === rawData.length ? offsets : getCodePointOffsets(transformed);

      const getTransformedSlice = (startCp: number, endCp: number): string => {
        if (transformed.length === rawData.length) {
          return transformed.slice(offsets[startCp], offsets[endCp]);
        }
        const safeStart = Math.min(startCp, transformedOffsets.length - 1);
        const safeEnd = Math.min(endCp, transformedOffsets.length - 1);
        return transformed.slice(
          transformedOffsets[safeStart],
          transformedOffsets[safeEnd],
        );
      };

      const charRectAt = (cpIdx: number): DOMRect | null =>
        getCharClientRect(range, currentNode!, offsets[cpIdx], offsets[cpIdx + 1]);

      const rawCharAt = (cpIdx: number): string =>
        rawData.slice(offsets[cpIdx], offsets[cpIdx + 1]);

      let idx = 0;
      while (idx < charCount) {
        // Advance past whitespace and non-rendering characters to first visible glyph of line.
        let lineStart = idx;
        let startRect: DOMRect | null = null;
        while (lineStart < charCount) {
          const ch = rawCharAt(lineStart);
          if (!isWhitespaceChar(ch)) {
            const rect = charRectAt(lineStart);
            if (rect) {
              startRect = rect;
              break;
            }
          }
          lineStart += 1;
        }
        if (lineStart >= charCount || !startRect) break;

        // Limit search to before the next hard newline character.
        let paragraphEnd = lineStart;
        while (paragraphEnd + 1 < charCount && rawCharAt(paragraphEnd + 1) !== "\n") {
          paragraphEnd += 1;
        }

        // Fast path: check if the last visible non-whitespace character in this
        // paragraph is already on the same visual line (covers all single-line text).
        let lastParaVisible = paragraphEnd;
        let lastParaRect: DOMRect | null = null;
        while (lastParaVisible >= lineStart) {
          if (!isWhitespaceChar(rawCharAt(lastParaVisible))) {
            const rect = charRectAt(lastParaVisible);
            if (rect) {
              lastParaRect = rect;
              break;
            }
          }
          lastParaVisible -= 1;
        }

        let lineEnd: number;
        let endRect: DOMRect;

        if (lastParaRect && isSameVisualLine(startRect, lastParaRect)) {
          lineEnd = lastParaVisible;
          endRect = lastParaRect;
        } else {
          // Binary search for the last character index on the same visual line as startRect.
          let lo = lineStart;
          let hi = Math.max(lineStart, lastParaVisible);
          let bestSameLine = lineStart;

          while (lo <= hi) {
            const mid = (lo + hi) >> 1;
            // Find nearest non-whitespace character near mid to probe line Y reliably.
            let probe = mid;
            let probeRect: DOMRect | null = null;
            while (probe <= hi) {
              if (!isWhitespaceChar(rawCharAt(probe))) {
                const r = charRectAt(probe);
                if (r) {
                  probeRect = r;
                  break;
                }
              }
              probe += 1;
            }
            if (!probeRect) {
              hi = mid - 1;
              continue;
            }

            if (isSameVisualLine(startRect, probeRect)) {
              bestSameLine = probe;
              lo = probe + 1;
            } else {
              hi = mid - 1;
            }
          }

          lineEnd = bestSameLine;
          endRect = charRectAt(lineEnd) ?? startRect;
        }

        const trimmedLine = getTransformedSlice(lineStart, lineEnd + 1);
        const firstChar = getTransformedSlice(lineStart, lineStart + 1);
        const lastChar = getTransformedSlice(lineEnd, lineEnd + 1);

        // Handle both LTR and RTL visual ordering of the line's endpoints.
        const isLtrOrder = startRect.left <= endRect.left;
        const leftRect = isLtrOrder ? startRect : endRect;
        const rightRect = isLtrOrder ? endRect : startRect;
        const leftChar = isLtrOrder ? firstChar : lastChar;
        const rightChar = isLtrOrder ? lastChar : firstChar;

        const leftCharMetrics: GlyphMetricsLike = ctx
          ? ctx.measureText(leftChar)
          : {};
        const rightCharMetrics: GlyphMetricsLike = ctx
          ? ctx.measureText(rightChar)
          : {};
        const lineMetrics: GlyphMetricsLike = ctx
          ? ctx.measureText(trimmedLine)
          : {};

        lines.push(
          computeLineInkBounds({
            leftCharRectLeft: toLocalX(leftRect.left),
            leftCharRectRight: toLocalX(leftRect.right),
            rightCharRectLeft: toLocalX(rightRect.left),
            rightCharRectRight: toLocalX(rightRect.right),
            lineRectTop: toLocalY(Math.min(startRect.top, endRect.top)),
            lineRectBottom: toLocalY(Math.max(startRect.bottom, endRect.bottom)),
            fontSizePx: safeFontSize,
            hasUnderline,
            leftCharMetrics,
            rightCharMetrics,
            lineMetrics,
          }),
        );

        idx = lineEnd + 1;
      }
    }

    currentNode = walker.nextNode() as Text | null;
  }

  const textLogicalH = textEl.offsetHeight;
  return combineLineInkBounds(
    lines,
    containerLogicalW,
    containerLogicalH,
    true,
    textLogicalH > 0 ? textLogicalH : containerLogicalH,
  );
}
