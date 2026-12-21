import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  clientToCanvasPoint,
  measureCanvasMetrics,
  type CanvasRect,
} from "../src/builder/utils/canvas-coordinates";
import { EMPTY_SNAP_LOCK } from "../src/builder/utils/snapping";
import {
  combineLineInkBounds,
  type TextInkInsets,
} from "../src/builder/utils/text-ink-bounds";
import {
  computeFreeResizeFrame,
  resolveDisplayDimensions,
  resolveEffectiveSelectionInsets,
  type ResizeHandleKey,
} from "../src/builder/utils/selection-resize";

function makeInkInsets(
  containerWidth: number,
  containerHeight: number,
  inkRect: { left: number; right: number; top: number; bottom: number },
  contentHeight = containerHeight,
): TextInkInsets {
  const insets = combineLineInkBounds(
    [
      {
        left: inkRect.left,
        right: inkRect.right,
        top: inkRect.top,
        bottom: inkRect.bottom,
        domLeft: Math.max(0, inkRect.left - 3),
        domRight: Math.min(containerWidth, inkRect.right + 3),
        domTop: Math.max(0, inkRect.top - 6),
        domBottom: Math.min(contentHeight, inkRect.bottom + 6),
      },
    ],
    containerWidth,
    containerHeight,
    true,
    contentHeight,
  );
  assert.ok(insets);
  return insets;
}

/**
 * Computes the post-release visual selection box on screen given the committed
 * DOM box `(domRect)` and the fresh post-release `TextInkInsets` measured by
 * `measureTextInkInsets` (which includes all container/wrap/alignment slack).
 */
function computePostReleaseVisualRect(params: {
  domRect: CanvasRect;
  width: number | undefined;
  height: number | undefined;
  freshInkInsets: TextInkInsets;
}): CanvasRect {
  const insets = resolveEffectiveSelectionInsets({
    selectionInsets: params.freshInkInsets,
    selectionPaddingX: 0,
    selectionPaddingY: 0,
    hasExplicitWidth: params.width != null,
    hasExplicitHeight: params.height != null,
    activeHandle: null,
  });

  return {
    x: params.domRect.x + insets.left,
    y: params.domRect.y + insets.top,
    width: params.domRect.width - insets.left - insets.right,
    height: params.domRect.height - insets.top - insets.bottom,
  };
}

const ALL_HANDLES: ResizeHandleKey[] = [
  "n",
  "s",
  "e",
  "w",
  "ne",
  "nw",
  "se",
  "sw",
];

describe("resolveEffectiveSelectionInsets — auto vs explicit axis ownership", () => {
  const slackyInsets = makeInkInsets(
    600,
    200,
    { left: 70, right: 330, top: 18, bottom: 54 },
    64,
  );

  it("uses tight glyph ink bounds on both axes when untouched (auto width & auto height)", () => {
    const resolved = resolveEffectiveSelectionInsets({
      selectionInsets: slackyInsets,
      selectionPaddingX: 0,
      selectionPaddingY: 0,
      hasExplicitWidth: false,
      hasExplicitHeight: false,
      activeHandle: null,
    });

    assert.equal(resolved.left, slackyInsets.left);
    assert.equal(resolved.right, slackyInsets.right);
    assert.equal(resolved.top, slackyInsets.top);
    assert.equal(resolved.bottom, slackyInsets.bottom);
  });

  it("pins X insets to 0 while preserving tight Y ink bounds when only width is explicit", () => {
    const resolved = resolveEffectiveSelectionInsets({
      selectionInsets: slackyInsets,
      selectionPaddingX: 0,
      selectionPaddingY: 0,
      hasExplicitWidth: true,
      hasExplicitHeight: false,
      activeHandle: null,
    });

    assert.equal(resolved.left, 0);
    assert.equal(resolved.right, 0);
    assert.equal(resolved.top, slackyInsets.top);
    assert.equal(resolved.bottom, slackyInsets.bottom);
  });

  it("pins Y insets to 0 while preserving tight X ink bounds when only height is explicit", () => {
    const resolved = resolveEffectiveSelectionInsets({
      selectionInsets: slackyInsets,
      selectionPaddingX: 0,
      selectionPaddingY: 0,
      hasExplicitWidth: false,
      hasExplicitHeight: true,
      activeHandle: null,
    });

    assert.equal(resolved.left, slackyInsets.left);
    assert.equal(resolved.right, slackyInsets.right);
    assert.equal(resolved.top, 0);
    assert.equal(resolved.bottom, 0);
  });

  it("pins both axes to 0 during corner resize and after both dimensions are explicit", () => {
    const duringCorner = resolveEffectiveSelectionInsets({
      selectionInsets: slackyInsets,
      selectionPaddingX: 0,
      selectionPaddingY: 0,
      hasExplicitWidth: false,
      hasExplicitHeight: false,
      activeHandle: "se",
    });
    const afterCorner = resolveEffectiveSelectionInsets({
      selectionInsets: slackyInsets,
      selectionPaddingX: 0,
      selectionPaddingY: 0,
      hasExplicitWidth: true,
      hasExplicitHeight: true,
      activeHandle: null,
    });

    assert.deepEqual(duringCorner, { top: 0, right: 0, bottom: 0, left: 0 });
    assert.deepEqual(afterCorner, { top: 0, right: 0, bottom: 0, left: 0 });
  });
});

describe("computeFreeResizeFrame — zero snap-back across all 8 handles", () => {
  it("retains exact dimensions and position after pointer-up for every handle on auto-sized centered text", () => {
    // Untouched 2-line centered heading with 70px horizontal centering slack
    // on each side and 24px vertical half-leading top & bottom.
    const startDomRect: CanvasRect = { x: 100, y: 200, width: 600, height: 120 };
    const startRect: CanvasRect = { x: 170, y: 224, width: 460, height: 72 };

    const deltasByHandle: Record<ResizeHandleKey, { dx: number; dy: number }> = {
      e: { dx: 140, dy: 0 },
      w: { dx: -110, dy: 0 },
      s: { dx: 0, dy: 90 },
      n: { dx: 0, dy: -65 },
      se: { dx: 120, dy: 80 },
      sw: { dx: -95, dy: 75 },
      ne: { dx: 115, dy: -55 },
      nw: { dx: -85, dy: -60 },
    };

    for (const handle of ALL_HANDLES) {
      const { dx, dy } = deltasByHandle[handle];
      const res = computeFreeResizeFrame({
        handle,
        dx,
        dy,
        isCenterMode: false,
        startRect,
        startDomRect,
        startOffsetX: 0,
        startOffsetY: 0,
        initialWidth: undefined,
        initialHeight: undefined,
        startFontScale: 1,
        minWidth: 60,
        maxWidth: 1920,
        cachedMinWidthForFixedHeight: null,
        otherRects: [],
        containerRect: { x: 0, y: 0, width: 1920, height: 1080 },
        zoom: 1,
        snapEnabled: false,
        showGrid: false,
        gridSize: 8,
        pointerType: "mouse",
        prevSnapLock: EMPTY_SNAP_LOCK,
      });

      const resizedX = handle.includes("e") || handle.includes("w");
      const resizedY = handle.includes("n") || handle.includes("s");

      // Committed DOM box after pointer-up
      const committedDomRect: CanvasRect = {
        x: startDomRect.x + res.offsetX,
        y: startDomRect.y + res.offsetY,
        width: res.width ?? startDomRect.width,
        height: res.height ?? startDomRect.height,
      };

      // Simulate measureTextInkInsets after pointer-up where the glyph ink
      // itself did NOT grow to fill the new container (massive container slack!).
      const freshInkInsets = makeInkInsets(
        committedDomRect.width,
        committedDomRect.height,
        {
          left: resizedX ? Math.max(4, (committedDomRect.width - 260) / 2) : 70,
          right: resizedX
            ? Math.min(committedDomRect.width - 4, (committedDomRect.width + 260) / 2)
            : 530,
          top: 24,
          bottom: 96,
        },
        120,
      );

      const postReleaseRect = computePostReleaseVisualRect({
        domRect: committedDomRect,
        width: res.width,
        height: res.height,
        freshInkInsets,
      });

      // ZERO SNAP-BACK INVARIANT: post-release selection box equals live drag box
      assert.equal(postReleaseRect.x, res.visualRect.x, `${handle}: X snapped back`);
      assert.equal(postReleaseRect.y, res.visualRect.y, `${handle}: Y snapped back`);
      assert.equal(
        postReleaseRect.width,
        res.visualRect.width,
        `${handle}: width snapped back`,
      );
      assert.equal(
        postReleaseRect.height,
        res.visualRect.height,
        `${handle}: height snapped back`,
      );

      // POINTER TRACKING INVARIANT: dragged edge lands directly on pointer target
      if (handle.includes("e")) {
        assert.equal(
          postReleaseRect.x + postReleaseRect.width,
          startRect.x + startRect.width + dx,
          `${handle}: right edge missed pointer`,
        );
        assert.equal(postReleaseRect.x, startRect.x, `${handle}: left anchor drifted`);
      }
      if (handle.includes("w")) {
        assert.equal(
          postReleaseRect.x,
          startRect.x + dx,
          `${handle}: left edge missed pointer`,
        );
        assert.equal(
          postReleaseRect.x + postReleaseRect.width,
          startRect.x + startRect.width,
          `${handle}: right anchor drifted`,
        );
      }
      if (handle.includes("s")) {
        assert.equal(
          postReleaseRect.y + postReleaseRect.height,
          startRect.y + startRect.height + dy,
          `${handle}: bottom edge missed pointer`,
        );
        assert.equal(
          postReleaseRect.y,
          startDomRect.y,
          `${handle}: top anchor drifted`,
        );
      }
      if (handle.includes("n")) {
        assert.equal(
          postReleaseRect.y,
          startRect.y + dy,
          `${handle}: top edge missed pointer`,
        );
        assert.equal(
          postReleaseRect.y + postReleaseRect.height,
          startDomRect.y + startDomRect.height,
          `${handle}: bottom anchor drifted`,
        );
      }
    }
  });

  it("handles shrinking every handle without snapping back even when text autofits smaller", () => {
    const startDomRect: CanvasRect = { x: 200, y: 150, width: 500, height: 140 };
    const startRect: CanvasRect = { x: 200, y: 150, width: 500, height: 140 };

    const shrinkCases: Array<{
      handle: ResizeHandleKey;
      dx: number;
      dy: number;
      expected: CanvasRect;
    }> = [
      { handle: "e", dx: -180, dy: 0, expected: { x: 200, y: 150, width: 320, height: 140 } },
      { handle: "w", dx: 160, dy: 0, expected: { x: 360, y: 150, width: 340, height: 140 } },
      { handle: "s", dx: 0, dy: -70, expected: { x: 200, y: 150, width: 500, height: 70 } },
      { handle: "n", dx: 0, dy: 60, expected: { x: 200, y: 210, width: 500, height: 80 } },
      { handle: "se", dx: -150, dy: -65, expected: { x: 200, y: 150, width: 350, height: 75 } },
      { handle: "sw", dx: 120, dy: -55, expected: { x: 320, y: 150, width: 380, height: 85 } },
      { handle: "ne", dx: -140, dy: 50, expected: { x: 200, y: 200, width: 360, height: 90 } },
      { handle: "nw", dx: 110, dy: 45, expected: { x: 310, y: 195, width: 390, height: 95 } },
    ];

    for (const tc of shrinkCases) {
      const res = computeFreeResizeFrame({
        handle: tc.handle,
        dx: tc.dx,
        dy: tc.dy,
        isCenterMode: false,
        startRect,
        startDomRect,
        startOffsetX: 20,
        startOffsetY: -10,
        initialWidth: 500,
        initialHeight: 140,
        startFontScale: 1,
        minWidth: 60,
        maxWidth: 1920,
        measureMinSize: () => ({ minWidth: 42, minHeight: 28 }),
        cachedMinWidthForFixedHeight: null,
        otherRects: [],
        containerRect: { x: 0, y: 0, width: 1920, height: 1080 },
        zoom: 1,
        snapEnabled: false,
        showGrid: false,
        gridSize: 8,
        pointerType: "mouse",
        prevSnapLock: EMPTY_SNAP_LOCK,
      });

      assert.deepEqual(res.visualRect, tc.expected, `${tc.handle} shrink visualRect`);

      const committedDom: CanvasRect = {
        x: startDomRect.x + (res.offsetX - 20),
        y: startDomRect.y + (res.offsetY - -10),
        width: res.width ?? startDomRect.width,
        height: res.height ?? startDomRect.height,
      };
      const shrunkAutofitInk = makeInkInsets(
        committedDom.width,
        committedDom.height,
        { left: 2, right: Math.min(committedDom.width - 2, 180), top: 2, bottom: Math.min(committedDom.height - 2, 34) },
        38,
      );
      const postRelease = computePostReleaseVisualRect({
        domRect: committedDom,
        width: res.width,
        height: res.height,
        freshInkInsets: shrunkAutofitInk,
      });
      assert.deepEqual(postRelease, tc.expected, `${tc.handle} post-release snapped back`);
    }
  });

  it("accumulates consecutive multi-handle resizes with zero cumulative drift", () => {
    const baseFlowX = 120;
    const baseFlowY = 180;
    let offsetX = 0;
    let offsetY = 0;
    let width: number | undefined = undefined;
    let height: number | undefined = undefined;
    let domRect: CanvasRect = { x: baseFlowX, y: baseFlowY, width: 400, height: 80 };
    let visualRect: CanvasRect = { x: baseFlowX + 40, y: baseFlowY + 12, width: 320, height: 56 };

    const steps: Array<{ handle: ResizeHandleKey; dx: number; dy: number }> = [
      { handle: "e", dx: 120, dy: 0 },
      { handle: "s", dx: 0, dy: 60 },
      { handle: "w", dx: -45, dy: 0 },
      { handle: "n", dx: 0, dy: -35 },
      { handle: "se", dx: -80, dy: -30 },
      { handle: "nw", dx: 25, dy: 15 },
    ];

    for (const step of steps) {
      const res = computeFreeResizeFrame({
        handle: step.handle,
        dx: step.dx,
        dy: step.dy,
        isCenterMode: false,
        startRect: visualRect,
        startDomRect: domRect,
        startOffsetX: offsetX,
        startOffsetY: offsetY,
        initialWidth: width,
        initialHeight: height,
        startFontScale: 1,
        minWidth: 60,
        maxWidth: 1920,
        cachedMinWidthForFixedHeight: null,
        otherRects: [],
        containerRect: { x: 0, y: 0, width: 1920, height: 1080 },
        zoom: 1,
        snapEnabled: false,
        showGrid: false,
        gridSize: 8,
        pointerType: "mouse",
        prevSnapLock: EMPTY_SNAP_LOCK,
      });

      offsetX = res.offsetX;
      offsetY = res.offsetY;
      width = res.width;
      height = res.height;
      domRect = {
        x: baseFlowX + offsetX,
        y: baseFlowY + offsetY,
        width: width ?? domRect.width,
        height: height ?? domRect.height,
      };

      const freshInk = makeInkInsets(
        domRect.width,
        domRect.height,
        { left: 10, right: Math.min(domRect.width - 10, 210), top: 12, bottom: Math.min(domRect.height - 12, 68) },
        80,
      );
      const nextVisual = computePostReleaseVisualRect({
        domRect,
        width,
        height,
        freshInkInsets: freshInk,
      });

      assert.deepEqual(nextVisual, res.visualRect);
      visualRect = nextVisual;
    }

    // Final dimensions match the exact sum of all user adjustments
    // Width: 320 + 120 (e) + 45 (w) - 80 (se) - 25 (nw) = 380
    assert.equal(width, 380);
    // Height: (80 - 12 = 68 from domTop to visualBottom) + 60 (s) + 35 (n) - 30 (se) - 15 (nw) = 118
    assert.equal(height, 118);
    assert.equal(visualRect.width, 380);
    assert.equal(visualRect.height, 118);
  });

  it("preserves exact pointer-to-edge tracking across zoom levels (25%, 50%, 62.5%, 100%, 125%, 150%)", () => {
    const zoomLevels = [0.25, 0.5, 0.625, 1.0, 1.25, 1.5];

    for (const scale of zoomLevels) {
      const host = {
        offsetWidth: 1920,
        offsetHeight: 4000,
        getBoundingClientRect: () => ({
          left: -120,
          top: -300,
          width: 1920 * scale,
          height: 4000 * scale,
        }),
      };
      const metrics = measureCanvasMetrics(host, scale);

      const startClient = { x: -120 + 500 * scale, y: -300 + 300 * scale };
      const endClient = { x: startClient.x + 150 * scale, y: startClient.y + 80 * scale };

      const pStart = clientToCanvasPoint(startClient.x, startClient.y, metrics);
      const pEnd = clientToCanvasPoint(endClient.x, endClient.y, metrics);

      const res = computeFreeResizeFrame({
        handle: "se",
        dx: pEnd.x - pStart.x,
        dy: pEnd.y - pStart.y,
        isCenterMode: false,
        startRect: { x: 200, y: 200, width: 300, height: 100 },
        startDomRect: { x: 200, y: 200, width: 300, height: 100 },
        startOffsetX: 0,
        startOffsetY: 0,
        initialWidth: 300,
        initialHeight: 100,
        startFontScale: 1,
        minWidth: 60,
        maxWidth: 1920,
        cachedMinWidthForFixedHeight: null,
        otherRects: [],
        containerRect: { x: 0, y: 0, width: 1920, height: 4000 },
        zoom: metrics.scale,
        snapEnabled: false,
        showGrid: false,
        gridSize: 8,
        pointerType: "mouse",
        prevSnapLock: EMPTY_SNAP_LOCK,
      });

      assert.equal(res.width, 450, `zoom=${scale}: width mismatch`);
      assert.equal(res.height, 180, `zoom=${scale}: height mismatch`);
      assert.equal(res.offsetX, 0, `zoom=${scale}: offsetX drifted`);
      assert.equal(res.offsetY, 0, `zoom=${scale}: offsetY drifted`);
    }
  });

  it("never clamps a wide headline (> 1000px) narrower than its starting width and enforces min-size cleanly", () => {
    const wideGrow = computeFreeResizeFrame({
      handle: "e",
      dx: 40,
      dy: 0,
      isCenterMode: false,
      startRect: { x: 100, y: 100, width: 1140, height: 80 },
      startDomRect: { x: 100, y: 100, width: 1140, height: 80 },
      startOffsetX: 0,
      startOffsetY: 0,
      initialWidth: undefined,
      initialHeight: undefined,
      startFontScale: 1,
      minWidth: 60,
      maxWidth: 1920,
      cachedMinWidthForFixedHeight: null,
      otherRects: [],
      containerRect: { x: 0, y: 0, width: 1920, height: 1080 },
      zoom: 1,
      snapEnabled: false,
      showGrid: false,
      gridSize: 8,
      pointerType: "mouse",
      prevSnapLock: EMPTY_SNAP_LOCK,
    });
    assert.equal(wideGrow.width, 1180);

    // Dragging West past the right edge clamps to measured minWidth while keeping right edge pinned
    const clampedWest = computeFreeResizeFrame({
      handle: "w",
      dx: 400,
      dy: 0,
      isCenterMode: false,
      startRect: { x: 200, y: 100, width: 300, height: 60 },
      startDomRect: { x: 200, y: 100, width: 300, height: 60 },
      startOffsetX: 0,
      startOffsetY: 0,
      initialWidth: 300,
      initialHeight: 60,
      startFontScale: 1,
      minWidth: 60,
      maxWidth: 1920,
      measureMinSize: () => ({ minWidth: 84, minHeight: 24 }),
      cachedMinWidthForFixedHeight: null,
      otherRects: [],
      containerRect: { x: 0, y: 0, width: 1920, height: 1080 },
      zoom: 1,
      snapEnabled: false,
      showGrid: false,
      gridSize: 8,
      pointerType: "mouse",
      prevSnapLock: EMPTY_SNAP_LOCK,
    });
    assert.equal(clampedWest.width, 84);
    assert.equal(clampedWest.visualRect.x + clampedWest.visualRect.width, 500);
  });

  it("supports Alt center-mode resize symmetrically around the visual box center", () => {
    const res = computeFreeResizeFrame({
      handle: "e",
      dx: 100, // already doubled for center mode
      dy: 0,
      isCenterMode: true,
      startRect: { x: 170, y: 200, width: 460, height: 80 },
      startDomRect: { x: 100, y: 200, width: 600, height: 80 },
      startOffsetX: 0,
      startOffsetY: 0,
      initialWidth: undefined,
      initialHeight: undefined,
      startFontScale: 1,
      minWidth: 60,
      maxWidth: 1920,
      cachedMinWidthForFixedHeight: null,
      otherRects: [],
      containerRect: { x: 0, y: 0, width: 1920, height: 1080 },
      zoom: 1,
      snapEnabled: true,
      showGrid: false,
      gridSize: 8,
      pointerType: "mouse",
      prevSnapLock: EMPTY_SNAP_LOCK,
    });

    // Center of startRect is 170 + 230 = 400; width grows from 460 -> 560 => [120, 680]
    assert.equal(res.width, 560);
    assert.equal(res.visualRect.x, 120);
    assert.equal(res.visualRect.x + res.visualRect.width, 680);
    assert.equal(res.offsetX, 20);
  });

  it("snaps resized edges against sibling edges without shifting opposite anchor", () => {
    const res = computeFreeResizeFrame({
      handle: "e",
      dx: 97, // raw right = 200 + 300 + 97 = 597, within 6px of sibling left=600
      dy: 0,
      isCenterMode: false,
      startRect: { x: 200, y: 100, width: 300, height: 60 },
      startDomRect: { x: 200, y: 100, width: 300, height: 60 },
      startOffsetX: 0,
      startOffsetY: 0,
      initialWidth: 300,
      initialHeight: 60,
      startFontScale: 1,
      minWidth: 60,
      maxWidth: 1920,
      cachedMinWidthForFixedHeight: null,
      otherRects: [{ id: "sib-1", x: 600, y: 100, width: 120, height: 60 }],
      containerRect: { x: 0, y: 0, width: 1920, height: 1080 },
      zoom: 1,
      snapEnabled: true,
      showGrid: false,
      gridSize: 8,
      pointerType: "mouse",
      prevSnapLock: EMPTY_SNAP_LOCK,
    });

    assert.equal(res.didSnap, true);
    assert.equal(res.width, 400);
    assert.equal(res.visualRect.x, 200);
    assert.equal(res.visualRect.x + res.visualRect.width, 600);
    assert.ok(res.guides.some((g) => g.axis === "x" && g.position === 600));
  });

  it("reports explicit dimensions in HUD once resized and tight ink dimensions when auto", () => {
    const ink = makeInkInsets(400, 120, { left: 20, right: 220, top: 16, bottom: 56 }, 72);

    assert.deepEqual(
      resolveDisplayDimensions({
        width: undefined,
        height: undefined,
        measuredWidth: 400,
        storeWidth: undefined,
        selectionInsets: ink,
      }),
      { width: 200, height: 40 },
    );

    assert.deepEqual(
      resolveDisplayDimensions({
        width: 480,
        height: 150,
        measuredWidth: 400,
        storeWidth: 480,
        selectionInsets: ink,
      }),
      { width: 480, height: 150 },
    );
  });
});

describe("Selection-box interaction contracts (CanvasNode & EditableText)", () => {
  const read = (rel: string) =>
    fs.readFileSync(path.join(process.cwd(), rel), "utf8");

  it("prevents native dragstart, suppresses post-resize click, and removes geometry CSS transitions", () => {
    const canvasNode = read("src/builder/canvas-node.tsx");
    assert.match(canvasNode, /onDragStart=\{\(e\) => e\.preventDefault\(\)\}/);
    assert.match(canvasNode, /suppressNextCanvasClick\(\)/);
    assert.doesNotMatch(
      canvasNode,
      /transition-\[width,height,min-height,transform,box-shadow\]/,
    );
    assert.match(canvasNode, /resolveEffectiveSelectionInsets/);
    assert.match(canvasNode, /computeFreeResizeFrame/);
  });

  it("keeps EditableText strictly per-breakpoint and clears max-w-* caps when explicitly widened", () => {
    const editableText = read("src/builder/editable-text.tsx");
    const canvasPrimitives = read("src/storefront-core/os2/canvas-primitives.tsx");

    assert.match(
      editableText,
      /state\.sizes\[id\]\?\.\[state\.activeBreakpoint\]\?\.width/,
    );
    assert.match(editableText, /liveWidth != null \? \{ maxWidth: "none" \}/);
    assert.match(
      canvasPrimitives,
      /hasExplicitWidth \? \{ maxWidth: "none" \}/,
    );
  });
});
