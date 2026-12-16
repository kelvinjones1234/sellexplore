import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  TEXT_AUTOFIT_CONFIG,
  clampResizedRectToMinSize,
  createRafFitScheduler,
  fitTextElementToBox,
  measureMinimumRequiredHeight,
  measureMinimumRequiredWidth,
  solveTextAutofit,
  type AutofitBoxElement,
  type AutofitContentElement,
  type AutofitStyleDeclaration,
  type AutofitStyledElement,
  type ResizeActiveEdges,
} from "../src/storefront-core/text-box-autofit";
import { snapResizeRect } from "../src/builder/utils/snapping";

interface MockStyle extends AutofitStyleDeclaration {
  readonly customProperties: Map<string, string>;
  getPropertyValue(property: string): string;
}

function createMockStyle(initialFontSize = ""): MockStyle {
  const customProperties = new Map<string, string>();
  const style: MockStyle = {
    fontSize: initialFontSize,
    lineHeight: "",
    customProperties,
    setProperty(property: string, value: string | null): void {
      if (value === null) {
        customProperties.delete(property);
        return;
      }
      customProperties.set(property, value);
      if (property === "font-size") {
        style.fontSize = value;
      }
    },
    removeProperty(property: string): string {
      const prev = customProperties.get(property) ?? "";
      customProperties.delete(property);
      if (property === "font-size") {
        style.fontSize = "";
      }
      return prev;
    },
    getPropertyValue(property: string): string {
      if (property === "font-size") return style.fontSize;
      if (property === "line-height") return style.lineHeight;
      return customProperties.get(property) ?? "";
    },
  };
  return style;
}

function createMockStyledElement(initialFontSize = ""): AutofitStyledElement & {
  style: MockStyle;
  attributes: Map<string, string>;
} {
  const attributes = new Map<string, string>();
  return {
    style: createMockStyle(initialFontSize),
    attributes,
    getAttribute(qualifiedName: string): string | null {
      return attributes.get(qualifiedName) ?? null;
    },
    setAttribute(qualifiedName: string, value: string): void {
      attributes.set(qualifiedName, value);
    },
  };
}

interface LayoutModelOptions {
  text: string;
  boxWidth: number;
  boxHeight: number;
  charWidthFactor?: number;
  unbreakableTokenChars?: number;
  children?: Array<AutofitStyledElement & { style: MockStyle }>;
}

function createMockDomPair(options: LayoutModelOptions): {
  box: { clientWidth: number; clientHeight: number };
  content: AutofitContentElement & { style: MockStyle };
} {
  const charFactor = options.charWidthFactor ?? 0.55;
  const children = options.children ?? [];
  const attributes = new Map<string, string>();
  const style = createMockStyle();

  const readFontSize = (): number => {
    const parsed = Number.parseFloat(style.fontSize);
    return Number.isFinite(parsed) && parsed > 0
      ? parsed
      : TEXT_AUTOFIT_CONFIG.DEFAULT_FONT_SIZE_PX;
  };

  const readLineHeight = (): number => {
    const parsed = Number.parseFloat(style.lineHeight);
    return Number.isFinite(parsed) && parsed > 0
      ? parsed
      : TEXT_AUTOFIT_CONFIG.DEFAULT_LINE_HEIGHT;
  };

  const box = {
    clientWidth: options.boxWidth,
    clientHeight: options.boxHeight,
  };

  const content: AutofitContentElement & { style: MockStyle } = {
    style,
    textContent: options.text,
    getAttribute(qualifiedName: string): string | null {
      return attributes.get(qualifiedName) ?? null;
    },
    setAttribute(qualifiedName: string, value: string): void {
      attributes.set(qualifiedName, value);
    },
    querySelectorAll(): ArrayLike<unknown> {
      return children;
    },
    get scrollWidth(): number {
      if (!options.unbreakableTokenChars) {
        return Math.min(box.clientWidth, options.text.length * readFontSize() * charFactor);
      }
      return options.unbreakableTokenChars * readFontSize() * charFactor;
    },
    get scrollHeight(): number {
      const fontSize = readFontSize();
      const lineHeight = readLineHeight();
      const charWidth = fontSize * charFactor;
      const charsPerLine = Math.max(1, Math.floor(box.clientWidth / charWidth));
      const lines = Math.max(1, Math.ceil(options.text.length / charsPerLine));
      return lines * fontSize * lineHeight;
    },
  };

  return { box, content };
}

function makeWrapLayoutFitPredicate(params: {
  textLength: number;
  boxWidth: number;
  boxHeight: number;
  charWidthFactor?: number;
  unbreakableTokenChars?: number;
}): (lineHeight: number, fontSizePx: number) => boolean {
  const factor = params.charWidthFactor ?? 0.55;
  return (lineHeight: number, fontSizePx: number) => {
    const charWidth = fontSizePx * factor;
    if (
      params.unbreakableTokenChars &&
      params.unbreakableTokenChars * charWidth >
        params.boxWidth + TEXT_AUTOFIT_CONFIG.FIT_TOLERANCE_PX
    ) {
      return false;
    }
    const charsPerLine = Math.max(1, Math.floor(params.boxWidth / charWidth));
    const lines = Math.max(1, Math.ceil(params.textLength / charsPerLine));
    const height = lines * fontSizePx * lineHeight;
    return height <= params.boxHeight + TEXT_AUTOFIT_CONFIG.FIT_TOLERANCE_PX;
  };
}

describe("solveTextAutofit", () => {
  it("1. returns exact authored values immediately for empty text", () => {
    let calls = 0;
    const result = solveTextAutofit(
      {
        authoredFontSizePx: 24,
        authoredLineHeight: 1.5,
        isEmpty: true,
      },
      () => {
        calls += 1;
        return false;
      },
    );

    assert.equal(calls, 0);
    assert.deepEqual(result, {
      lineHeight: 1.5,
      fontSizePx: 24,
      scale: 1,
      fits: true,
      hitFloor: false,
    });
  });

  it("2. returns authored values (scale: 1) for single-line and multi-line text that already fits", () => {
    const singleLine = solveTextAutofit(
      { authoredFontSizePx: 20, authoredLineHeight: 1.4 },
      makeWrapLayoutFitPredicate({ textLength: 10, boxWidth: 200, boxHeight: 40 }),
    );
    assert.deepEqual(singleLine, {
      lineHeight: 1.4,
      fontSizePx: 20,
      scale: 1,
      fits: true,
      hitFloor: false,
    });

    const multiLine = solveTextAutofit(
      { authoredFontSizePx: 16, authoredLineHeight: 1.5 },
      makeWrapLayoutFitPredicate({ textLength: 60, boxWidth: 180, boxHeight: 120 }),
    );
    assert.deepEqual(multiLine, {
      lineHeight: 1.5,
      fontSizePx: 16,
      scale: 1,
      fits: true,
      hitFloor: false,
    });
  });

  it("3. moderate height shrink reduces ONLY lineHeight while preserving fontSizePx", () => {
    // At fontSize=20, charWidth=11 -> 18 chars/line; 36 chars = 2 lines.
    // Authored height = 2 * 20 * 1.5 = 60px. At MIN_LINE_HEIGHT=0.9 -> 36px.
    // Box height = 46px fits at lineHeight ~1.15 without shrinking fontSize.
    const result = solveTextAutofit(
      { authoredFontSizePx: 20, authoredLineHeight: 1.5 },
      makeWrapLayoutFitPredicate({ textLength: 36, boxWidth: 200, boxHeight: 46 }),
    );

    assert.equal(result.fits, true);
    assert.equal(result.hitFloor, false);
    assert.equal(result.fontSizePx, 20);
    assert.equal(result.scale, 1);
    assert.ok(result.lineHeight >= TEXT_AUTOFIT_CONFIG.MIN_LINE_HEIGHT);
    assert.ok(result.lineHeight < 1.5);
    assert.ok(Math.abs(result.lineHeight - 46.5 / 40) < 0.01);
  });

  it("4. aggressive height shrink hits MIN_LINE_HEIGHT then shrinks fontSizePx proportionally", () => {
    // 40 chars in width 160 -> needs font shrink when height is 24px.
    const result = solveTextAutofit(
      { authoredFontSizePx: 24, authoredLineHeight: 1.4 },
      makeWrapLayoutFitPredicate({ textLength: 40, boxWidth: 160, boxHeight: 24 }),
    );

    assert.equal(result.fits, true);
    assert.equal(result.hitFloor, false);
    assert.equal(result.lineHeight, TEXT_AUTOFIT_CONFIG.MIN_LINE_HEIGHT);
    assert.ok(result.fontSizePx >= TEXT_AUTOFIT_CONFIG.MIN_FONT_SIZE_PX);
    assert.ok(result.fontSizePx < 24);
    assert.equal(result.scale, result.fontSizePx / 24);
  });

  it("5. below-floor box returns fits: false, hitFloor: true at both minimums", () => {
    const result = solveTextAutofit(
      { authoredFontSizePx: 20, authoredLineHeight: 1.4 },
      makeWrapLayoutFitPredicate({ textLength: 200, boxWidth: 80, boxHeight: 20 }),
    );

    assert.equal(result.fits, false);
    assert.equal(result.hitFloor, true);
    assert.equal(result.lineHeight, TEXT_AUTOFIT_CONFIG.MIN_LINE_HEIGHT);
    assert.equal(result.fontSizePx, TEXT_AUTOFIT_CONFIG.MIN_FONT_SIZE_PX);
    assert.equal(result.scale, TEXT_AUTOFIT_CONFIG.MIN_FONT_SIZE_PX / 20);
  });

  it("6. growing the box back restores fontSizePx first, then lineHeight, with zero drift across cycles", () => {
    const authored = { authoredFontSizePx: 24, authoredLineHeight: 1.5 };
    const { box, content } = createMockDomPair({
      text: "Repeated shrink and grow should never drift authored size",
      boxWidth: 180,
      boxHeight: 200,
    });

    const initial = fitTextElementToBox(box, content, {
      fontSizePx: authored.authoredFontSizePx,
      lineHeight: authored.authoredLineHeight,
    });
    assert.equal(initial.fontSizePx, 24);
    assert.equal(initial.lineHeight, 1.5);

    // Cycle 1: aggressive shrink -> fontSize shrinks at MIN_LINE_HEIGHT
    box.clientHeight = 38;
    const shrunkFont = fitTextElementToBox(box, content, {
      fontSizePx: authored.authoredFontSizePx,
      lineHeight: authored.authoredLineHeight,
    });
    assert.equal(shrunkFont.lineHeight, TEXT_AUTOFIT_CONFIG.MIN_LINE_HEIGHT);
    assert.ok(shrunkFont.fontSizePx < 24);

    // Grow partially -> fontSize restores fully to 24 while lineHeight stays tightened
    box.clientHeight = 140;
    const restoredFontTightLine = fitTextElementToBox(box, content, {
      fontSizePx: authored.authoredFontSizePx,
      lineHeight: authored.authoredLineHeight,
    });
    assert.equal(restoredFontTightLine.fontSizePx, 24);
    assert.equal(restoredFontTightLine.scale, 1);
    assert.ok(restoredFontTightLine.lineHeight >= TEXT_AUTOFIT_CONFIG.MIN_LINE_HEIGHT);
    assert.ok(restoredFontTightLine.lineHeight < 1.5);

    // Grow fully -> exact authored values restored; repeat cycle
    box.clientHeight = 220;
    const restoredFull = fitTextElementToBox(box, content, {
      fontSizePx: authored.authoredFontSizePx,
      lineHeight: authored.authoredLineHeight,
    });
    assert.equal(restoredFull.fontSizePx, 24);
    assert.equal(restoredFull.lineHeight, 1.5);
    assert.equal(restoredFull.scale, 1);

    box.clientHeight = 38;
    const shrunkAgain = fitTextElementToBox(box, content, {
      fontSizePx: authored.authoredFontSizePx,
      lineHeight: authored.authoredLineHeight,
    });
    assert.equal(shrunkAgain.fontSizePx, shrunkFont.fontSizePx);
    assert.equal(shrunkAgain.lineHeight, shrunkFont.lineHeight);
  });

  it("7. width shrink triggering extra line wraps reduces lineHeight then fontSizePx", () => {
    const authored = { authoredFontSizePx: 20, authoredLineHeight: 1.4 };

    // Wide box: 40 chars fits in 2 lines (2 * 20 * 1.4 = 56px <= 70px)
    const wide = solveTextAutofit(
      authored,
      makeWrapLayoutFitPredicate({ textLength: 40, boxWidth: 250, boxHeight: 70 }),
    );
    assert.equal(wide.scale, 1);
    assert.equal(wide.lineHeight, 1.4);

    // Moderate width shrink: 40 chars wraps to 3 lines (3 * 20 * 1.4 = 84px > 70px,
    // while 3 * 20 * 0.9 = 54px <= 70px) -> shrinks lineHeight only
    const mediumWidth = solveTextAutofit(
      authored,
      makeWrapLayoutFitPredicate({ textLength: 40, boxWidth: 165, boxHeight: 70 }),
    );
    assert.equal(mediumWidth.fontSizePx, 20);
    assert.equal(mediumWidth.scale, 1);
    assert.ok(mediumWidth.lineHeight < 1.4);
    assert.ok(mediumWidth.lineHeight >= TEXT_AUTOFIT_CONFIG.MIN_LINE_HEIGHT);

    // Narrow width shrink: wraps to many lines -> hits MIN_LINE_HEIGHT and shrinks fontSizePx
    const narrowWidth = solveTextAutofit(
      authored,
      makeWrapLayoutFitPredicate({ textLength: 40, boxWidth: 90, boxHeight: 70 }),
    );
    assert.equal(narrowWidth.lineHeight, TEXT_AUTOFIT_CONFIG.MIN_LINE_HEIGHT);
    assert.ok(narrowWidth.fontSizePx < 20);
    assert.equal(narrowWidth.fits, true);
  });

  it("8. unbreakable long word failing horizontal width check shrinks fontSize until scrollWidth <= clientWidth", () => {
    const { box, content } = createMockDomPair({
      text: "Supercalifragilisticexpialidocious",
      boxWidth: 180,
      boxHeight: 200,
      unbreakableTokenChars: 34,
    });

    const result = fitTextElementToBox(box, content, {
      fontSizePx: 24,
      lineHeight: 1.4,
    });

    assert.equal(result.fits, true);
    assert.equal(result.lineHeight, TEXT_AUTOFIT_CONFIG.MIN_LINE_HEIGHT);
    assert.ok(result.fontSizePx < 24);
    assert.ok(result.fontSizePx >= TEXT_AUTOFIT_CONFIG.MIN_FONT_SIZE_PX);
    assert.ok(content.scrollWidth <= box.clientWidth + TEXT_AUTOFIT_CONFIG.FIT_TOLERANCE_PX);
  });

  it("never expands authored values that are already below configured floors", () => {
    const result = solveTextAutofit(
      { authoredFontSizePx: 7, authoredLineHeight: 0.8 },
      () => false,
    );
    assert.equal(result.fontSizePx, 7);
    assert.equal(result.lineHeight, 0.8);
    assert.equal(result.scale, 1);
    assert.equal(result.fits, false);
    assert.equal(result.hitFloor, true);
  });
});

describe("fitTextElementToBox & rich-text proportional scaling", () => {
  it("9. scales nested rich-text elements by scale = fitted / authored with zero drift", () => {
    const headingSpan = createMockStyledElement("30px");
    const captionSpan = createMockStyledElement("12px");

    const { box, content } = createMockDomPair({
      text: "Multi-size rich text content that overflows when shrunk tightly",
      boxWidth: 160,
      boxHeight: 28,
      children: [headingSpan, captionSpan],
    });

    const shrunk = fitTextElementToBox(box, content, {
      fontSizePx: 20,
      lineHeight: 1.4,
    });

    assert.equal(shrunk.fits, true);
    assert.ok(shrunk.scale < 1);
    assert.equal(shrunk.scale, shrunk.fontSizePx / 20);
    assert.equal(headingSpan.style.fontSize, `${30 * shrunk.scale}px`);
    assert.equal(captionSpan.style.fontSize, `${12 * shrunk.scale}px`);
    assert.equal(headingSpan.getAttribute("data-authored-font-size"), "30");
    assert.equal(captionSpan.getAttribute("data-authored-font-size"), "12");
    assert.equal(
      content.style.getPropertyValue("--text-fit-scale"),
      String(shrunk.scale),
    );

    // Shrinking a second time reads cached authored sizes (no compounding drift)
    box.clientHeight = 20;
    const shrunkFurther = fitTextElementToBox(box, content, {
      fontSizePx: 20,
      lineHeight: 1.4,
    });
    assert.ok(shrunkFurther.scale <= shrunk.scale);
    assert.equal(headingSpan.style.fontSize, `${30 * shrunkFurther.scale}px`);
    assert.equal(captionSpan.style.fontSize, `${12 * shrunkFurther.scale}px`);

    // Growing back restores exact authored child sizes when scale === 1
    box.clientHeight = 240;
    const restored = fitTextElementToBox(box, content, {
      fontSizePx: 20,
      lineHeight: 1.4,
    });
    assert.equal(restored.scale, 1);
    assert.equal(headingSpan.style.fontSize, "30px");
    assert.equal(captionSpan.style.fontSize, "12px");
  });

  it("measureMinimumRequiredHeight measures at minimums and restores prior inline styles", () => {
    const child = createMockStyledElement("24px");
    const { box, content } = createMockDomPair({
      text: "Measure minimum height cleanly without mutating live styles",
      boxWidth: 150,
      boxHeight: 100,
      children: [child],
    });
    content.style.fontSize = "18px";
    content.style.lineHeight = "1.2";
    content.style.setProperty("--text-fit-scale", "0.9");
    child.style.fontSize = "21.6px";
    child.setAttribute("data-authored-font-size", "24");
    child.setAttribute("data-authored-font-size-inline", "1");

    const minHeight = measureMinimumRequiredHeight(box, content, {
      fontSizePx: 20,
      lineHeight: 1.4,
    });

    assert.ok(minHeight > 0);
    assert.equal(content.style.fontSize, "18px");
    assert.equal(content.style.lineHeight, "1.2");
    assert.equal(content.style.getPropertyValue("--text-fit-scale"), "0.9");
    assert.equal(child.style.fontSize, "21.6px");
  });

  it("measureMinimumRequiredWidth measures unbreakable token at minimums and restores prior styles", () => {
    const { box, content } = createMockDomPair({
      text: "Supercalifragilistic",
      boxWidth: 1,
      boxHeight: 100,
      unbreakableTokenChars: 20,
    });
    content.style.fontSize = "22px";
    content.style.lineHeight = "1.3";
    content.style.setProperty("--text-fit-scale", "0.8");

    const minWidth = measureMinimumRequiredWidth(box, content, {
      fontSizePx: 24,
      lineHeight: 1.4,
    });

    // 20 chars * 8px min font * 0.55 charFactor = 88px
    assert.equal(minWidth, 88);
    assert.equal(content.style.fontSize, "22px");
    assert.equal(content.style.lineHeight, "1.3");
    assert.equal(content.style.getPropertyValue("--text-fit-scale"), "0.8");
  });

  it("restores exact fit across Desktop <-> Mobile authored switches and Undo/Redo box snapshots", () => {
    const { box, content } = createMockDomPair({
      text: "Seasonal collection launch headline for storefront parity",
      boxWidth: 320,
      boxHeight: 120,
    });

    // Desktop authored: 32px / 1.4
    const desktopBefore = fitTextElementToBox(box, content, {
      fontSizePx: 32,
      lineHeight: 1.4,
    });
    assert.equal(desktopBefore.scale, 1);
    assert.equal(desktopBefore.fontSizePx, 32);

    // Shrink box on Desktop -> autofit scales down
    box.clientWidth = 180;
    box.clientHeight = 42;
    const desktopShrunk = fitTextElementToBox(box, content, {
      fontSizePx: 32,
      lineHeight: 1.4,
    });
    assert.ok(desktopShrunk.scale < 1);
    assert.equal(desktopShrunk.lineHeight, TEXT_AUTOFIT_CONFIG.MIN_LINE_HEIGHT);

    // Switch to Mobile preview: 20px / 1.3 in 260x90 box
    box.clientWidth = 260;
    box.clientHeight = 90;
    const mobileFit = fitTextElementToBox(box, content, {
      fontSizePx: 20,
      lineHeight: 1.3,
    });
    assert.equal(mobileFit.fontSizePx, 20);
    assert.equal(mobileFit.scale, 1);

    // Switch back to Desktop shrunk snapshot, then Undo to 320x120, then Redo to 180x42
    box.clientWidth = 180;
    box.clientHeight = 42;
    const backToDesktopShrunk = fitTextElementToBox(box, content, {
      fontSizePx: 32,
      lineHeight: 1.4,
    });
    assert.equal(backToDesktopShrunk.fontSizePx, desktopShrunk.fontSizePx);
    assert.equal(backToDesktopShrunk.lineHeight, desktopShrunk.lineHeight);

    box.clientWidth = 320;
    box.clientHeight = 120;
    const undone = fitTextElementToBox(box, content, {
      fontSizePx: 32,
      lineHeight: 1.4,
    });
    assert.deepEqual(undone, desktopBefore);

    box.clientWidth = 180;
    box.clientHeight = 42;
    const redone = fitTextElementToBox(box, content, {
      fontSizePx: 32,
      lineHeight: 1.4,
    });
    assert.deepEqual(redone, desktopShrunk);
  });
});

describe("clampResizedRectToMinSize", () => {
  it("10. locks bottom edge on top handles (n/nw/ne) and right edge on left handles (w/nw/sw)", () => {
    const startRect = { x: 100, y: 200, width: 300, height: 150 };
    const minW = 80;
    const minH = 40;

    // Dragging top edge ('n') past minHeight: bottom (200 + 150 = 350) stays locked
    const northClamped = clampResizedRectToMinSize(
      startRect,
      { x: 100, y: 335, width: 300, height: 15 },
      { top: true },
      minW,
      minH,
    );
    assert.deepEqual(northClamped, {
      x: 100,
      y: 310,
      width: 300,
      height: 40,
    });
    assert.equal(northClamped.y + northClamped.height, startRect.y + startRect.height);

    // Dragging 'ne' past minHeight: bottom stays locked
    const northEastClamped = clampResizedRectToMinSize(
      startRect,
      { x: 100, y: 340, width: 220, height: 10 },
      { top: true, right: true },
      minW,
      minH,
    );
    assert.deepEqual(northEastClamped, {
      x: 100,
      y: 310,
      width: 220,
      height: 40,
    });

    // Dragging 'w' past minWidth: right (100 + 300 = 400) stays locked
    const westClamped = clampResizedRectToMinSize(
      startRect,
      { x: 370, y: 200, width: 30, height: 150 },
      { left: true },
      minW,
      minH,
    );
    assert.deepEqual(westClamped, {
      x: 320,
      y: 200,
      width: 80,
      height: 150,
    });
    assert.equal(westClamped.x + westClamped.width, startRect.x + startRect.width);

    // Dragging 'sw' past minWidth: right stays locked
    const southWestClamped = clampResizedRectToMinSize(
      startRect,
      { x: 360, y: 200, width: 40, height: 180 },
      { bottom: true, left: true },
      minW,
      minH,
    );
    assert.deepEqual(southWestClamped, {
      x: 320,
      y: 200,
      width: 80,
      height: 180,
    });

    // Dragging 'nw' past both minimums: bottom and right both stay locked
    const northWestClamped = clampResizedRectToMinSize(
      startRect,
      { x: 380, y: 340, width: 20, height: 10 },
      { top: true, left: true },
      minW,
      minH,
    );
    assert.deepEqual(northWestClamped, {
      x: 320,
      y: 310,
      width: 80,
      height: 40,
    });

    // Dragging 'se' past minimums: top-left origin stays unchanged
    const southEastClamped = clampResizedRectToMinSize(
      startRect,
      { x: 100, y: 200, width: 20, height: 10 },
      { bottom: true, right: true },
      minW,
      minH,
    );
    assert.deepEqual(southEastClamped, {
      x: 100,
      y: 200,
      width: 80,
      height: 40,
    });
  });

  it("cooperates with snapResizeRect across all 8 handles without shifting opposite anchored edges", () => {
    const startRect = { x: 100, y: 200, width: 300, height: 150 };
    const rightAnchor = startRect.x + startRect.width;
    const bottomAnchor = startRect.y + startRect.height;
    const minW = 84;
    const minH = 44;

    const handles: Array<{ name: string; edges: ResizeActiveEdges }> = [
      { name: "n", edges: { top: true } },
      { name: "s", edges: { bottom: true } },
      { name: "e", edges: { right: true } },
      { name: "w", edges: { left: true } },
      { name: "ne", edges: { top: true, right: true } },
      { name: "nw", edges: { top: true, left: true } },
      { name: "se", edges: { bottom: true, right: true } },
      { name: "sw", edges: { bottom: true, left: true } },
    ];

    for (const { name, edges } of handles) {
      const resizedX = Boolean(edges.left || edges.right);
      const resizedY = Boolean(edges.top || edges.bottom);
      const candidateW = resizedX ? 30 : startRect.width;
      const candidateH = resizedY ? 12 : startRect.height;
      const rawCandidate = {
        x: edges.left ? rightAnchor - candidateW : startRect.x,
        y: edges.top ? bottomAnchor - candidateH : startRect.y,
        width: candidateW,
        height: candidateH,
      };

      const snapped = snapResizeRect({
        startRect,
        candidateRect: rawCandidate,
        activeEdges: edges,
        gridSize: 8,
        maxWidth: 1000,
      });
      const clamped = clampResizedRectToMinSize(
        startRect,
        snapped.rect,
        edges,
        resizedX ? minW : 0,
        resizedY ? minH : 0,
      );

      if (resizedX) {
        assert.equal(clamped.width, minW, `${name}: width clamped to minW`);
      } else {
        assert.equal(clamped.width, startRect.width, `${name}: width unchanged`);
      }
      if (resizedY) {
        assert.equal(clamped.height, minH, `${name}: height clamped to minH`);
      } else {
        assert.equal(clamped.height, startRect.height, `${name}: height unchanged`);
      }

      if (edges.left) {
        assert.equal(
          clamped.x + clamped.width,
          rightAnchor,
          `${name}: right edge stays locked`,
        );
      } else {
        assert.equal(clamped.x, startRect.x, `${name}: left edge stays locked`);
      }

      if (edges.top) {
        assert.equal(
          clamped.y + clamped.height,
          bottomAnchor,
          `${name}: bottom edge stays locked`,
        );
      } else {
        assert.equal(clamped.y, startRect.y, `${name}: top edge stays locked`);
      }
    }
  });
});

describe("createRafFitScheduler", () => {
  it("coalesces rapid schedule calls to at most one execution per frame and cancels cleanly", () => {
    const queue = new Map<number, (ts: number) => void>();
    let nextId = 1;
    const scheduler = createRafFitScheduler({
      requestAnimationFrame(cb) {
        const id = nextId;
        nextId += 1;
        queue.set(id, cb);
        return id;
      },
      cancelAnimationFrame(handle) {
        queue.delete(handle);
      },
    });

    const log: string[] = [];
    scheduler.schedule(() => log.push("first"));
    scheduler.schedule(() => log.push("second"));
    scheduler.schedule(() => log.push("latest"));

    assert.equal(queue.size, 1);
    assert.equal(scheduler.isScheduled(), true);

    const frame = queue.values().next().value as ((ts: number) => void) | undefined;
    queue.clear();
    frame?.(16);

    assert.deepEqual(log, ["latest"]);
    assert.equal(scheduler.isScheduled(), false);

    scheduler.schedule(() => log.push("cancelled"));
    assert.equal(queue.size, 1);
    scheduler.cancel();
    assert.equal(queue.size, 0);
    assert.equal(scheduler.isScheduled(), false);
    assert.deepEqual(log, ["latest"]);
  });
});

// Keep AutofitBoxElement explicitly referenced to verify structural compatibility.
const _boxTypeCheck: AutofitBoxElement = { clientWidth: 100, clientHeight: 50 };
assert.equal(_boxTypeCheck.clientWidth, 100);
