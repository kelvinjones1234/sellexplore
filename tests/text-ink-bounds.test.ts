import test from "node:test";
import assert from "node:assert/strict";
import {
  applyCssTextTransform,
  areInkInsetsEqual,
  combineLineInkBounds,
  computeLineInkBounds,
  computeSelectionChromeGeometry,
  getCodePointOffsets,
} from "../src/builder/utils/text-ink-bounds.ts";

test("applyCssTextTransform mirrors CSS uppercase, lowercase, and capitalize", () => {
  assert.equal(applyCssTextTransform("Elevate Your Lifestyle", "uppercase"), "ELEVATE YOUR LIFESTYLE");
  assert.equal(applyCssTextTransform("Elevate Your Lifestyle", "lowercase"), "elevate your lifestyle");
  assert.equal(applyCssTextTransform("elevate your-lifestyle", "capitalize"), "Elevate Your-Lifestyle");
  assert.equal(applyCssTextTransform("Keep As-Is", "none"), "Keep As-Is");
});

test("getCodePointOffsets preserves UTF-16 surrogate pairs without splitting", () => {
  const offsets = getCodePointOffsets("A🔥B");
  assert.deepEqual(offsets, [0, 1, 3, 4]);
});

test("computeLineInkBounds strips vertical ascender/descender headroom, sidebearings, and trailing letter-spacing", () => {
  // 96px uppercase heading with generous line-height (120px) and +12px letter-spacing.
  // Range inline box sits at y=[2, 118] (height 116 = fontAscent 93 + fontDescent 23).
  // Actual uppercase glyphs sit 70px above baseline and 0px below baseline.
  // First char 'E' has 7px left sidebearing (actualBoundingBoxLeft = -7).
  // Last char 'E' starts at x=500, advance+letterSpacing reaches x=566, ink ends at +50px.
  const line = computeLineInkBounds({
    leftCharRectLeft: 0,
    leftCharRectRight: 66,
    rightCharRectLeft: 500,
    rightCharRectRight: 566,
    lineRectTop: 2,
    lineRectBottom: 118,
    fontSizePx: 96,
    leftCharMetrics: { actualBoundingBoxLeft: -7, actualBoundingBoxRight: 50 },
    rightCharMetrics: { actualBoundingBoxLeft: -7, actualBoundingBoxRight: 50 },
    lineMetrics: {
      fontBoundingBoxAscent: 93,
      fontBoundingBoxDescent: 23,
      actualBoundingBoxAscent: 70,
      actualBoundingBoxDescent: 0,
    },
  });

  // baselineY = 2 + 93 = 95; inkTop = 95 - 70 = 25; inkBottom = 95 + 0 = 95
  assert.equal(line.top, 25);
  assert.equal(line.bottom, 95);
  // inkLeft = 0 - (-7) = 7; inkRight = 500 + 50 = 550 (drops 16px sidebearing + letter-spacing)
  assert.equal(line.left, 7);
  assert.equal(line.right, 550);
});

test("computeLineInkBounds includes descenders when present and italic left overhang", () => {
  const line = computeLineInkBounds({
    leftCharRectLeft: 10,
    leftCharRectRight: 40,
    rightCharRectLeft: 200,
    rightCharRectRight: 235,
    lineRectTop: 12,
    lineRectBottom: 128,
    fontSizePx: 96,
    leftCharMetrics: { actualBoundingBoxLeft: 5, actualBoundingBoxRight: 32 }, // italic 'f' overhangs 5px left
    rightCharMetrics: { actualBoundingBoxLeft: -3, actualBoundingBoxRight: 38 }, // italic overhang 3px right
    lineMetrics: {
      fontBoundingBoxAscent: 93,
      fontBoundingBoxDescent: 23,
      actualBoundingBoxAscent: 72,
      actualBoundingBoxDescent: 20, // 'y' descender
    },
  });

  assert.equal(line.left, 5); // 10 - 5
  assert.equal(line.right, 238); // 200 + 38
  assert.equal(line.top, 12 + 93 - 72); // 33
  assert.equal(line.bottom, 12 + 93 + 20); // 125
});

test("computeLineInkBounds expands bottom for underline decoration", () => {
  const line = computeLineInkBounds({
    leftCharRectLeft: 0,
    leftCharRectRight: 20,
    rightCharRectLeft: 80,
    rightCharRectRight: 100,
    lineRectTop: 0,
    lineRectBottom: 24,
    fontSizePx: 20,
    hasUnderline: true,
    leftCharMetrics: { actualBoundingBoxLeft: -1 },
    rightCharMetrics: { actualBoundingBoxRight: 18 },
    lineMetrics: {
      fontBoundingBoxAscent: 19,
      fontBoundingBoxDescent: 5,
      actualBoundingBoxAscent: 15,
      actualBoundingBoxDescent: 0,
    },
  });

  // baselineY = 19; underline extends at least 0.18 * 20 = 3.6px below baseline
  assert.equal(line.bottom, 22.6);
});

test("combineLineInkBounds strips multi-line wrap slack and separates container height slack from font leading", () => {
  // Wrapped 2-line heading inside a 768x300 box where natural text height is 240:
  // Line 1: ink x=[6, 566], y=[24, 96]
  // Line 2: ink x=[6, 412], y=[144, 216]
  const insets = combineLineInkBounds(
    [
      {
        left: 6,
        right: 566,
        top: 24,
        bottom: 96,
        domLeft: 0,
        domRight: 572,
        domTop: 4,
        domBottom: 118,
      },
      {
        left: 6,
        right: 412,
        top: 144,
        bottom: 216,
        domLeft: 0,
        domRight: 418,
        domTop: 124,
        domBottom: 238,
      },
    ],
    768,
    300,
    true,
    240,
  );

  assert.ok(insets);
  // Selection box tightly wraps [6..566] x [24..216]
  assert.equal(insets.left, 6);
  assert.equal(insets.right, 768 - 566); // 202px wrap slack + right sidebearing eliminated
  assert.equal(insets.top, 24);
  assert.equal(insets.bottom, 300 - 216); // 84px container slack + bottom leading eliminated
  assert.equal(insets.inkWidth, 560);
  assert.equal(insets.inkHeight, 192);

  // Pure font allowances exclude container wrap/height slack so resizing has zero dead zone
  assert.equal(insets.sidebearingLeft, 6);
  assert.equal(insets.sidebearingRight, 6);
  assert.equal(insets.leadingTop, 24);
  assert.equal(insets.leadingBottom, 240 - 216); // 24px pure bottom leading, NOT 84px
});

test("computeSelectionChromeGeometry places inner border edge flush on exact ink corners at every zoom", () => {
  const borderPx = 1.5 / 0.625; // 62.5% desktop zoom => 2.4 logical px
  const chrome = computeSelectionChromeGeometry(24, 202, 24, 6, borderPx);

  // Inner face of border-box border sits at borderOffset + borderPx === inkInset (0.00px gap)
  assert.ok(Math.abs(chrome.borderTop + borderPx - 24) < 1e-9);
  assert.ok(Math.abs(chrome.borderRight + borderPx - 202) < 1e-9);
  assert.ok(Math.abs(chrome.borderBottom + borderPx - 24) < 1e-9);
  assert.ok(Math.abs(chrome.borderLeft + borderPx - 6) < 1e-9);

  // Handles sit centered directly on the border centerline
  assert.ok(Math.abs(chrome.handleTop - (24 - borderPx / 2)) < 1e-9);
  assert.ok(Math.abs(chrome.handleLeft - (6 - borderPx / 2)) < 1e-9);

  // Label badge sits flush on top-left outer corner of border
  assert.equal(chrome.labelLeft, chrome.borderLeft);
  assert.equal(chrome.labelBottomOffset, chrome.borderTop);
});

test("areInkInsetsEqual avoids redundant state churn within sub-pixel epsilon", () => {
  const base = combineLineInkBounds(
    [
      {
        left: 4,
        right: 120,
        top: 8,
        bottom: 32,
        domLeft: 0,
        domRight: 124,
        domTop: 0,
        domBottom: 40,
      },
    ],
    200,
    40,
  );
  assert.ok(base);
  assert.equal(areInkInsetsEqual(base, { ...base, left: base.left + 0.01 }), true);
  assert.equal(areInkInsetsEqual(base, { ...base, left: base.left + 1 }), false);
  assert.equal(areInkInsetsEqual(base, null), false);
});
