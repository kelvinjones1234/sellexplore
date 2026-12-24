import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  applyRichTextCornerScale,
  computeCornerScaledTextRect,
  restoreRichTextChildFontSizes,
  snapshotRichTextChildFontSizes,
  type CornerHandle,
  type CornerScaleRect,
} from "../src/storefront-core/text-corner-scale";
import {
  solveTextAutofit,
  type AutofitContentElement,
  type AutofitStyledElement,
} from "../src/storefront-core/text-box-autofit";
import { EMPTY_SNAP_LOCK } from "../src/builder/utils/snapping";
import {
  buildAtomicGeometryPatch,
  computeFreeResizeFrame,
  computeTextCornerScaleFrame,
  normalizeBaseSlot,
  resolveCornerScaleStartRect,
  resolveEffectiveSelectionInsets,
  type GeometryBaseSlotState,
  type GeometryBreakpoint,
  type GeometrySizeState,
  type GeometrySliceState,
  type GeometryTypographyPatch,
} from "../src/builder/utils/selection-resize";
import {
  hasBreakpointSpatialOverride,
  resolveBaseSlot,
  type LayoutShape,
} from "../src/storefront-core/layout-utils";
import { normalizeOS2SectionInstance } from "../src/templates/os2-normalizer";
import type { OS2SectionInstance } from "../src/templates/os2.types";
import { combineLineInkBounds } from "../src/builder/utils/text-ink-bounds";
import { createStore } from "zustand/vanilla";
import { temporal } from "zundo";

const ALL_CORNERS: CornerHandle[] = ["nw", "ne", "sw", "se"];

function assertOppositeCornerLocked(
  corner: CornerHandle,
  startRect: CornerScaleRect,
  nextRect: CornerScaleRect,
  label: string,
): void {
  const startRight = startRect.x + startRect.width;
  const startBottom = startRect.y + startRect.height;

  switch (corner) {
    case "nw":
      assert.equal(
        nextRect.x + nextRect.width,
        startRight,
        `${label}: nw must lock right edge`,
      );
      assert.equal(
        nextRect.y + nextRect.height,
        startBottom,
        `${label}: nw must lock bottom edge`,
      );
      break;
    case "ne":
      assert.equal(nextRect.x, startRect.x, `${label}: ne must lock left edge`);
      assert.equal(
        nextRect.y + nextRect.height,
        startBottom,
        `${label}: ne must lock bottom edge`,
      );
      break;
    case "sw":
      assert.equal(
        nextRect.x + nextRect.width,
        startRight,
        `${label}: sw must lock right edge`,
      );
      assert.equal(nextRect.y, startRect.y, `${label}: sw must lock top edge`);
      break;
    case "se":
      assert.equal(nextRect.x, startRect.x, `${label}: se must lock left edge`);
      assert.equal(nextRect.y, startRect.y, `${label}: se must lock top edge`);
      break;
  }
}

function createFakeStyledChild(initialFontSize = ""): AutofitStyledElement & {
  removeAttribute(name: string): void;
  attrs: Map<string, string>;
} {
  const attrs = new Map<string, string>();
  const styleState = {
    fontSize: initialFontSize,
    lineHeight: "",
    props: new Map<string, string>(),
    setProperty(property: string, value: string | null) {
      if (value === null) {
        this.props.delete(property);
        if (property === "font-size") this.fontSize = "";
      } else {
        this.props.set(property, value);
        if (property === "font-size") this.fontSize = value;
      }
    },
    removeProperty(property: string) {
      const prev = this.props.get(property) ?? "";
      this.props.delete(property);
      if (property === "font-size") this.fontSize = "";
      return prev;
    },
    getPropertyValue(property: string) {
      return this.props.get(property) ?? "";
    },
  };

  return {
    attrs,
    style: styleState,
    getAttribute(name: string) {
      return attrs.get(name) ?? null;
    },
    setAttribute(name: string, value: string) {
      attrs.set(name, value);
    },
    removeAttribute(name: string) {
      attrs.delete(name);
    },
  };
}

function createFakeContentEl(
  children: readonly AutofitStyledElement[],
): AutofitContentElement {
  const base = createFakeStyledChild("24px");
  return {
    style: base.style,
    getAttribute: base.getAttribute.bind(base),
    setAttribute: base.setAttribute.bind(base),
    scrollWidth: 200,
    scrollHeight: 60,
    textContent: "Rich text sample",
    querySelectorAll() {
      return children;
    },
  };
}

describe("computeCornerScaledTextRect — pure proportional corner scaling", () => {
  const startRect: CornerScaleRect = { x: 200, y: 150, width: 300, height: 100 };

  it("grows and shrinks proportionally from all 4 corners while locking the opposite anchor", () => {
    const outwardDeltas: Record<CornerHandle, { dx: number; dy: number }> = {
      se: { dx: 150, dy: 50 }, // 1.5x along diagonal
      sw: { dx: -150, dy: 50 },
      ne: { dx: 150, dy: -50 },
      nw: { dx: -150, dy: -50 },
    };

    const inwardDeltas: Record<CornerHandle, { dx: number; dy: number }> = {
      se: { dx: -150, dy: -50 }, // 0.5x along diagonal
      sw: { dx: 150, dy: -50 },
      ne: { dx: -150, dy: 50 },
      nw: { dx: 150, dy: 50 },
    };

    for (const corner of ALL_CORNERS) {
      const grown = computeCornerScaledTextRect({
        startRect,
        startFontSizePx: 24,
        pointerDelta: outwardDeltas[corner],
        corner,
      });

      assert.equal(grown.fontSizePx, 36, `${corner} grow fontSizePx`);
      assert.equal(grown.effectiveScale, 1.5, `${corner} grow effectiveScale`);
      assert.equal(grown.rect.width, 450, `${corner} grow width`);
      assert.equal(grown.rect.height, 150, `${corner} grow height`);
      assert.equal(grown.clampedMin, false);
      assert.equal(grown.clampedMax, false);
      assertOppositeCornerLocked(corner, startRect, grown.rect, `${corner} grow`);

      const shrunk = computeCornerScaledTextRect({
        startRect,
        startFontSizePx: 24,
        pointerDelta: inwardDeltas[corner],
        corner,
      });

      assert.equal(shrunk.fontSizePx, 12, `${corner} shrink fontSizePx`);
      assert.equal(shrunk.effectiveScale, 0.5, `${corner} shrink effectiveScale`);
      assert.equal(shrunk.rect.width, 150, `${corner} shrink width`);
      assert.equal(shrunk.rect.height, 50, `${corner} shrink height`);
      assert.equal(shrunk.clampedMin, false);
      assert.equal(shrunk.clampedMax, false);
      assertOppositeCornerLocked(
        corner,
        startRect,
        shrunk.rect,
        `${corner} shrink`,
      );
    }
  });

  it("locks box dimensions strictly to minFontSizePx and maxFontSizePx without pulling away", () => {
    const startFontSizePx = 32;

    for (const corner of ALL_CORNERS) {
      const signX = corner === "ne" || corner === "se" ? 1 : -1;
      const signY = corner === "sw" || corner === "se" ? 1 : -1;

      // Drag far inward past the opposite corner -> hits minFontSizePx = 8
      const atMin1 = computeCornerScaledTextRect({
        startRect,
        startFontSizePx,
        pointerDelta: { dx: -signX * 400, dy: -signY * 200 },
        corner,
        minFontSizePx: 8,
        maxFontSizePx: 160,
      });
      const atMin2 = computeCornerScaledTextRect({
        startRect,
        startFontSizePx,
        pointerDelta: { dx: -signX * 900, dy: -signY * 600 },
        corner,
        minFontSizePx: 8,
        maxFontSizePx: 160,
      });

      assert.equal(atMin1.fontSizePx, 8, `${corner} min fontSizePx`);
      assert.equal(atMin1.effectiveScale, 0.25, `${corner} min effectiveScale`);
      assert.equal(atMin1.rect.width, 75, `${corner} min width locked to 8/32`);
      assert.equal(atMin1.rect.height, 25, `${corner} min height locked to 8/32`);
      assert.equal(atMin1.clampedMin, true);
      assert.deepEqual(
        atMin2.rect,
        atMin1.rect,
        `${corner} dragging further past min must not move box`,
      );
      assertOppositeCornerLocked(corner, startRect, atMin1.rect, `${corner} min`);

      // Drag far outward -> hits maxFontSizePx = 160 (5x)
      const atMax1 = computeCornerScaledTextRect({
        startRect,
        startFontSizePx,
        pointerDelta: { dx: signX * 1500, dy: signY * 500 },
        corner,
        minFontSizePx: 8,
        maxFontSizePx: 160,
      });
      const atMax2 = computeCornerScaledTextRect({
        startRect,
        startFontSizePx,
        pointerDelta: { dx: signX * 3000, dy: signY * 1200 },
        corner,
        minFontSizePx: 8,
        maxFontSizePx: 160,
      });

      assert.equal(atMax1.fontSizePx, 160, `${corner} max fontSizePx`);
      assert.equal(atMax1.effectiveScale, 5, `${corner} max effectiveScale`);
      assert.equal(atMax1.rect.width, 1500, `${corner} max width locked to 160/32`);
      assert.equal(atMax1.rect.height, 500, `${corner} max height locked to 160/32`);
      assert.equal(atMax1.clampedMax, true);
      assert.deepEqual(
        atMax2.rect,
        atMax1.rect,
        `${corner} dragging further past max must not pull box away from text`,
      );
      assertOppositeCornerLocked(corner, startRect, atMax1.rect, `${corner} max`);
    }
  });

  it("has zero compounding drift across repeated scale cycles within a drag and across exact round-trips", () => {
    const startFontSizePx = 24;

    // 1. Repeated back-and-forth pointer frames within one drag gesture always
    // compute from startRect + startFontSizePx + pointerDelta -> zero drift.
    const frames = [
      { dx: 60, dy: 20 },
      { dx: 180, dy: 60 },
      { dx: -120, dy: -40 },
      { dx: 240, dy: 80 },
      { dx: -210, dy: -70 },
      { dx: 0, dy: 0 },
    ];

    for (const corner of ALL_CORNERS) {
      let last = computeCornerScaledTextRect({
        startRect,
        startFontSizePx,
        pointerDelta: { dx: 0, dy: 0 },
        corner,
      });
      for (let cycle = 0; cycle < 10; cycle += 1) {
        for (const delta of frames) {
          last = computeCornerScaledTextRect({
            startRect,
            startFontSizePx,
            pointerDelta: delta,
            corner,
          });
        }
      }
      assert.deepEqual(last.rect, startRect, `${corner} returned to exact startRect`);
      assert.equal(last.fontSizePx, startFontSizePx, `${corner} exact fontSizePx`);
      assert.equal(last.effectiveScale, 1);
    }

    // 2. Repeated sequential commit cycles (grow 2x -> shrink 0.5x, 20 times)
    let rect: CornerScaleRect = { ...startRect };
    let font = 24;
    for (let i = 0; i < 20; i += 1) {
      const up = computeCornerScaledTextRect({
        startRect: rect,
        startFontSizePx: font,
        pointerDelta: { dx: rect.width, dy: rect.height },
        corner: "nw",
        snappedScale: 2,
      });
      assertOppositeCornerLocked("nw", rect, up.rect, `cycle ${i} up`);
      const down = computeCornerScaledTextRect({
        startRect: up.rect,
        startFontSizePx: up.fontSizePx,
        pointerDelta: { dx: 0, dy: 0 },
        corner: "nw",
        snappedScale: 0.5,
      });
      assertOppositeCornerLocked("nw", up.rect, down.rect, `cycle ${i} down`);
      rect = down.rect;
      font = down.fontSizePx;
    }

    assert.deepEqual(rect, startRect);
    assert.equal(font, 24);
  });
});

describe("computeTextCornerScaleFrame — snap cooperation & zero snap-back", () => {
  it("derives one uniform scale from a snapped edge so snapping never stretches text", () => {
    // Box [200..500] x [100..200] (300x100, 3:1 aspect), fontSize=24.
    // Drag `se` near sibling left edge at x=650 (width=450 -> exact 1.5x scale).
    const res = computeTextCornerScaleFrame({
      corner: "se",
      dx: 147, // raw right = 647 (3px inside 6px snap threshold of 650)
      dy: 49,
      startRect: { x: 200, y: 100, width: 300, height: 100 },
      startDomRect: { x: 200, y: 100, width: 300, height: 100 },
      startOffsetX: 0,
      startOffsetY: 0,
      startFontSizePx: 24,
      otherRects: [{ id: "sib-right", x: 650, y: 100, width: 120, height: 100 }],
      containerRect: { x: 0, y: 0, width: 1920, height: 1080 },
      zoom: 1,
      snapEnabled: true,
      showGrid: false,
      gridSize: 8,
      pointerType: "mouse",
      prevSnapLock: EMPTY_SNAP_LOCK,
    });

    assert.equal(res.didSnap, true);
    assert.equal(res.width, 450);
    assert.equal(res.height, 150, "height scaled uniformly with snapped width");
    assert.equal(res.fontSizePx, 36, "fontSize scaled uniformly to 24 * 1.5");
    assert.equal(res.offsetX, 0);
    assert.equal(res.offsetY, 0);
    assert.ok(res.guides.some((g) => g.axis === "x" && g.position === 650));

    // With snap disabled (Alt/Ctrl or snapEnabled: false), no snapping or guides
    const unsnapped = computeTextCornerScaleFrame({
      corner: "se",
      dx: 147,
      dy: 49,
      startRect: { x: 200, y: 100, width: 300, height: 100 },
      startDomRect: { x: 200, y: 100, width: 300, height: 100 },
      startOffsetX: 0,
      startOffsetY: 0,
      startFontSizePx: 24,
      otherRects: [{ id: "sib-right", x: 650, y: 100, width: 120, height: 100 }],
      containerRect: { x: 0, y: 0, width: 1920, height: 1080 },
      zoom: 1,
      snapEnabled: false,
      showGrid: false,
      gridSize: 8,
      pointerType: "mouse",
      prevSnapLock: EMPTY_SNAP_LOCK,
    });

    assert.equal(unsnapped.didSnap, false);
    assert.equal(unsnapped.guides.length, 0);
    assert.notEqual(unsnapped.width, 450);
  });

  it("handles untouched centered auto-sized text with zero post-release snap-back", () => {
    const startDomRect = { x: 100, y: 200, width: 600, height: 100 };
    const startVisualRect = { x: 263, y: 218, width: 274, height: 64 };
    const insets = combineLineInkBounds(
      [
        {
          left: 163,
          right: 437,
          top: 18,
          bottom: 82,
          domLeft: 160,
          domRight: 440,
          domTop: 0,
          domBottom: 100,
        },
      ],
      600,
      100,
      true,
      100,
    );
    assert.ok(insets);

    const startScaleRect = resolveCornerScaleStartRect({
      startRect: startVisualRect,
      startDomRect,
      initialWidth: undefined,
      initialHeight: undefined,
      selectionInsets: insets,
    });
    // Preserves CSS advance width (280 = 274 + 3 + 3) and full CSS line-box height (100)
    assert.deepEqual(startScaleRect, { x: 260, y: 200, width: 280, height: 100 });

    const frame = computeTextCornerScaleFrame({
      corner: "nw",
      dx: -140,
      dy: -50,
      startRect: startScaleRect,
      startDomRect,
      startOffsetX: 0,
      startOffsetY: 0,
      startFontSizePx: 24,
      otherRects: [],
      containerRect: { x: 0, y: 0, width: 1920, height: 1080 },
      zoom: 1,
      snapEnabled: false,
      showGrid: false,
      gridSize: 8,
      pointerType: "mouse",
      prevSnapLock: EMPTY_SNAP_LOCK,
    });

    assert.equal(frame.fontSizePx, 36);
    assert.equal(frame.width, 420);
    assert.equal(frame.height, 150);
    // Bottom-right of startScaleRect (540, 300) remains strictly locked
    assert.equal(frame.visualRect.x + frame.visualRect.width, 540);
    assert.equal(frame.visualRect.y + frame.visualRect.height, 300);

    // After pointer-up both width and height are explicit -> 0 insets -> 0px snap-back
    const postInsets = resolveEffectiveSelectionInsets({
      selectionInsets: insets,
      selectionPaddingX: 0,
      selectionPaddingY: 0,
      hasExplicitWidth: true,
      hasExplicitHeight: true,
      activeHandle: null,
    });
    assert.deepEqual(postInsets, { top: 0, right: 0, bottom: 0, left: 0 });
  });
});

describe("rich-text mixed-size span corner scaling", () => {
  it("scales nested spans proportionally from drag-start snapshot and restores on cancel", () => {
    const titleSpan = createFakeStyledChild("32px");
    const captionSpan = createFakeStyledChild("14px");
    const contentEl = createFakeContentEl([titleSpan, captionSpan]);

    const snapshot = snapshotRichTextChildFontSizes(contentEl, 20);
    assert.equal(snapshot.length, 2);

    // Frame 1: scale 1.5x
    applyRichTextCornerScale(snapshot, 1.5);
    assert.equal(titleSpan.style.fontSize, "48px");
    assert.equal(captionSpan.style.fontSize, "21px");
    assert.equal(titleSpan.getAttribute("data-authored-font-size"), "48");
    assert.equal(captionSpan.getAttribute("data-authored-font-size"), "21");

    // Frame 2: scale 0.5x from same snapshot -> zero compounding drift
    applyRichTextCornerScale(snapshot, 0.5);
    assert.equal(titleSpan.style.fontSize, "16px");
    assert.equal(captionSpan.style.fontSize, "7px");

    // Cancel gesture -> restores original inline sizes & attributes cleanly
    restoreRichTextChildFontSizes(snapshot);
    assert.equal(titleSpan.style.fontSize, "32px");
    assert.equal(captionSpan.style.fontSize, "14px");
    assert.equal(titleSpan.getAttribute("data-authored-font-size"), null);
  });
});

describe("useBuilderStore.updateGeometry — atomic undo/redo & breakpoint isolation", () => {
  it("commits rect + fontSize + lineHeight in ONE undo/redo entry and isolates Desktop vs Mobile", () => {
    interface TestGeometryStore extends GeometrySliceState {
      updateGeometry: (
        id: string,
        breakpoint: GeometryBreakpoint,
        size: Partial<GeometrySizeState>,
        pos?: { x?: number; y?: number },
        typography?: GeometryTypographyPatch,
      ) => void;
    }

    const testStore = createStore<TestGeometryStore>()(
      temporal((set) => ({
        sizes: {},
        positions: {},
        fontSize: {},
        lineHeight: {},
        updateGeometry: (id, breakpoint, size, pos, typography) =>
          set((state) =>
            buildAtomicGeometryPatch(state, id, breakpoint, size, pos, typography),
          ),
      })),
    );

    const id = "corner-scale-test-node";

    // Seed desktop baseline and reset history
    testStore.getState().updateGeometry(
      id,
      "desktop",
      { width: 300, height: 100, fontScale: 1 },
      { x: 10, y: 20 },
      { fontSize: 24, lineHeight: 1.2 },
    );
    testStore.temporal.getState().clear();
    assert.equal(testStore.temporal.getState().pastStates.length, 0);

    // Single corner-drag commit on desktop
    testStore
      .getState()
      .updateGeometry(
        id,
        "desktop",
        { width: 450, height: 150, fontScale: 1 },
        { x: -140, y: -30 },
        { fontSize: 36, lineHeight: 1.2 },
      );

    assert.equal(testStore.temporal.getState().pastStates.length, 1);
    assert.equal(testStore.getState().sizes[id]?.desktop?.width, 450);
    assert.equal(testStore.getState().sizes[id]?.desktop?.height, 150);
    assert.deepEqual(testStore.getState().positions[id]?.desktop, {
      x: -140,
      y: -30,
    });
    assert.equal(testStore.getState().fontSize[id]?.desktop, 36);
    assert.equal(testStore.getState().sizes[id]?.mobile, undefined);
    assert.equal(testStore.getState().fontSize[id]?.mobile, undefined);

    // Single mobile corner-drag commit must NOT alter desktop overrides
    testStore
      .getState()
      .updateGeometry(
        id,
        "mobile",
        { width: 220, height: 74, fontScale: 1 },
        { x: 4, y: 8 },
        { fontSize: 18 },
      );

    assert.equal(testStore.temporal.getState().pastStates.length, 2);
    assert.equal(testStore.getState().fontSize[id]?.mobile, 18);
    assert.equal(testStore.getState().sizes[id]?.mobile?.width, 220);
    assert.equal(testStore.getState().fontSize[id]?.desktop, 36);
    assert.equal(testStore.getState().sizes[id]?.desktop?.width, 450);

    // Undo mobile commit in 1 step
    testStore.temporal.getState().undo();
    assert.equal(testStore.getState().fontSize[id]?.mobile, undefined);
    assert.equal(testStore.getState().sizes[id]?.mobile, undefined);
    assert.equal(testStore.getState().fontSize[id]?.desktop, 36);

    // Undo desktop commit in 1 step -> restores both rect AND fontSize together
    testStore.temporal.getState().undo();
    assert.equal(testStore.getState().sizes[id]?.desktop?.width, 300);
    assert.equal(testStore.getState().sizes[id]?.desktop?.height, 100);
    assert.deepEqual(testStore.getState().positions[id]?.desktop, {
      x: 10,
      y: 20,
    });
    assert.equal(testStore.getState().fontSize[id]?.desktop, 24);

    // Redo restores desktop commit in 1 step
    testStore.temporal.getState().redo();
    assert.equal(testStore.getState().sizes[id]?.desktop?.width, 450);
    assert.equal(testStore.getState().fontSize[id]?.desktop, 36);
  });
});

describe("CanvasNode & EditableText corner-scaling wiring contracts", () => {
  const read = (rel: string) =>
    fs.readFileSync(path.join(process.cwd(), rel), "utf8");

  it("wires EditableText to cornerMode='text-scale', store to buildAtomicGeometryPatch, and HUD to solid tabular-nums", () => {
    const editableText = read("src/builder/editable-text.tsx");
    const canvasNode = read("src/builder/canvas-node.tsx");
    const builderStore = read("src/builder/store/use-builder-store.ts");

    assert.match(editableText, /cornerMode="text-scale"/);
    assert.match(editableText, /getCornerScaleSnapshot=\{getCornerScaleSnapshot\}/);
    assert.match(editableText, /liveFontSize: liveFontSizePx/);

    assert.match(builderStore, /buildAtomicGeometryPatch/);

    assert.match(canvasNode, /computeTextCornerScaleFrame/);
    assert.match(canvasNode, /applyRichTextCornerScale/);
    assert.match(canvasNode, /restoreRichTextChildFontSizes/);
    assert.match(canvasNode, /tabular-nums/);
    assert.doesNotMatch(canvasNode, /backdrop-blur/);
    assert.doesNotMatch(canvasNode, /transition-all/);
  });

  it("harmonizes corner enlargement with text-box-autofit without shrinking back to pre-drag size", () => {
    // 2 lines of 24px text at unitless lineHeight 1.25 inside a 300x60 box
    const startRect: CornerScaleRect = { x: 100, y: 100, width: 300, height: 60 };
    const startFontSizePx = 24;
    const unitlessLineHeight = 1.25;

    const scaled = computeCornerScaledTextRect({
      startRect,
      startFontSizePx,
      pointerDelta: { dx: 150, dy: 30 }, // 1.5x -> 450x90, 36px
      corner: "se",
    });

    assert.equal(scaled.fontSizePx, 36);
    assert.equal(scaled.rect.width, 450);
    assert.equal(scaled.rect.height, 90);

    // Autofit runs against the NEW authored fontSizePx (36) and NEW box (450x90)
    // 2 lines at 36px * 1.25 = 90px height, 450px width -> fits at scale=1 without shrink-back
    const autofit = solveTextAutofit(
      {
        authoredFontSizePx: scaled.fontSizePx,
        authoredLineHeight: unitlessLineHeight,
      },
      (lh, fs) => {
        const lineCount = 2;
        const neededH = lineCount * fs * lh;
        const neededW = (fs / startFontSizePx) * startRect.width;
        return neededH <= scaled.rect.height + 0.5 && neededW <= scaled.rect.width + 0.5;
      },
    );

    assert.equal(autofit.scale, 1);
    assert.equal(autofit.fontSizePx, 36);
    assert.equal(autofit.lineHeight, unitlessLineHeight);
    assert.equal(autofit.fits, true);
  });

  it("keeps side handles (e/w) width-only and top/bottom handles (n/s) height/autofit-clamped", () => {
    const startRect = { x: 100, y: 100, width: 300, height: 80 };

    const east = computeFreeResizeFrame({
      handle: "e",
      dx: -80,
      dy: 0,
      isCenterMode: false,
      startRect,
      startDomRect: startRect,
      startOffsetX: 0,
      startOffsetY: 0,
      initialWidth: 300,
      initialHeight: 80,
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
    assert.equal(east.width, 220);
    assert.equal(east.height, 80);
    assert.equal(east.fontScale, 1);

    const northClamped = computeFreeResizeFrame({
      handle: "n",
      dx: 0,
      dy: 100, // attempt to shrink below 40px autofit floor
      isCenterMode: false,
      startRect,
      startDomRect: startRect,
      startOffsetX: 0,
      startOffsetY: 0,
      initialWidth: 300,
      initialHeight: 80,
      startFontScale: 1,
      minWidth: 60,
      maxWidth: 1920,
      measureMinSize: () => ({ minWidth: 60, minHeight: 40 }),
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
    assert.equal(northClamped.height, 40);
    assert.equal(northClamped.visualRect.y + northClamped.visualRect.height, 180);
  });

  it("aligns toolbar/inspector stepper bounds [8, 160] and preserves live storefront overlay keys", () => {
    const quickBar = read("src/builder/quick-bar/element-quick-bar.tsx");
    const inspector = read("src/builder/panels/inspector-panel.tsx");
    const textPanel = read("src/builder/panels/text-panel.tsx");
    const layoutUtils = read("src/storefront-core/layout-utils.ts");

    assert.match(quickBar, /Math\.max\(8, Math\.round\(currentFontSize\) - 2\)/);
    assert.match(quickBar, /Math\.min\(160, Math\.round\(currentFontSize\) \+ 2\)/);
    assert.match(inspector, /min=\{8\}/);
    assert.match(inspector, /max=\{160\}/);
    assert.match(textPanel, /min=\{8\}/);
    assert.match(textPanel, /max=\{160\}/);
    // Live storefront renders persisted fontSize & lineHeight on both Desktop & Mobile
    assert.match(layoutUtils, /style\.fontSize = `\$\{fontSize\}px`/);
    assert.match(layoutUtils, /font-size:\$\{fontSize\}px!important;/);
  });

  it("locks edited outer wrapper to fixed baseSlot in both CanvasNode and live storefront DecoupledNode", () => {
    const canvasNode = read("src/builder/canvas-node.tsx");
    const editableText = read("src/builder/editable-text.tsx");
    const decoupledNode = read("src/storefront-core/decoupled-node.tsx");
    const canvasPrimitives = read("src/storefront-core/os2/canvas-primitives.tsx");
    const bridge = read("src/builder/os2/os2-store-bridge.ts");

    assert.match(canvasNode, /state\.baseSlots\[id\]\?.\[activeBreakpoint\]/);
    assert.match(canvasNode, /ref=\{wrapperRef\}/);
    assert.match(canvasNode, /hasFixedSlot/);
    assert.match(editableText, /authoredFontSizePx \?\? ""/);
    assert.match(decoupledNode, /baseSlot\?: DecoupledNodeBaseSlot/);
    assert.match(canvasPrimitives, /resolveBaseSlot/);
    assert.match(canvasPrimitives, /hasBreakpointSpatialOverride/);
    assert.match(bridge, /"baseSlots"/);
  });
});

describe("Fixed-Slot Wrapper (baseSlots) — zero sibling reflow, anchor lock & normalizer sanitization", () => {
  it("keeps opposite corner pinned and sibling flow footprint (baseSlot) constant across ne, nw, se, and sw resizes", () => {
    interface FixedSlotStore extends GeometrySliceState {
      baseSlots: Record<
        string,
        Partial<Record<GeometryBreakpoint, GeometryBaseSlotState>>
      >;
      updateGeometry: (
        id: string,
        breakpoint: GeometryBreakpoint,
        size: Partial<GeometrySizeState>,
        pos?: { x?: number; y?: number },
        typography?: GeometryTypographyPatch,
        baseSlot?: GeometryBaseSlotState,
      ) => void;
      resetElementGeometry: (id: string, breakpoint: GeometryBreakpoint) => void;
    }

    const store = createStore<FixedSlotStore>()(
      temporal((set) => ({
        sizes: {},
        positions: {},
        fontSize: {},
        lineHeight: {},
        baseSlots: {},
        updateGeometry: (id, breakpoint, size, pos, typography, baseSlot) =>
          set((state) =>
            buildAtomicGeometryPatch(
              state,
              id,
              breakpoint,
              size,
              pos,
              typography,
              baseSlot,
            ),
          ),
        resetElementGeometry: (id, breakpoint) =>
          set((state) => {
            const nextPos = { ...state.positions };
            const nextSize = { ...state.sizes };
            const nextSlots = { ...state.baseSlots };
            for (const map of [nextPos, nextSize, nextSlots]) {
              if (map[id]) {
                const bpMap = { ...map[id] };
                delete bpMap[breakpoint];
                if (Object.keys(bpMap).length === 0) delete map[id];
                else map[id] = bpMap;
              }
            }
            return { positions: nextPos, sizes: nextSize, baseSlots: nextSlots };
          }),
      })),
    );

    const id = "hero-1-headline";
    // Stacked elements in flex-col/justify-center/items-center:
    // Top element untouched outer slot is 280x60 at (244, 238); neighbor sits 24px below at y=322.
    const baseSlot: GeometryBaseSlotState = { width: 280, height: 60 };
    const slotOrigin = { x: 244, y: 238 };
    const neighborStartY = slotOrigin.y + baseSlot.height + 24; // 322

    const deltasByCorner: Record<CornerHandle, { dx: number; dy: number }> = {
      ne: { dx: 140, dy: -30 }, // grow 1.5x up-right
      nw: { dx: -140, dy: -30 }, // grow 1.5x up-left
      se: { dx: 140, dy: 30 }, // grow 1.5x down-right
      sw: { dx: -140, dy: 30 }, // grow 1.5x down-left
    };

    for (const corner of ALL_CORNERS) {
      store.getState().resetElementGeometry(id, "desktop");
      store.temporal.getState().clear();

      const startVisualRect: CornerScaleRect = {
        x: slotOrigin.x,
        y: slotOrigin.y,
        width: baseSlot.width,
        height: baseSlot.height,
      };

      // Drag 1: untouched -> captures baseSlot once and commits in 1 undo step
      const frame1 = computeTextCornerScaleFrame({
        corner,
        dx: deltasByCorner[corner].dx,
        dy: deltasByCorner[corner].dy,
        startRect: startVisualRect,
        startDomRect: startVisualRect,
        startOffsetX: 0,
        startOffsetY: 0,
        startFontSizePx: 48,
        otherRects: [],
        containerRect: { x: 0, y: 0, width: 1920, height: 1080 },
        zoom: 1,
        snapEnabled: false,
        showGrid: false,
        gridSize: 8,
        pointerType: "mouse",
        prevSnapLock: EMPTY_SNAP_LOCK,
      });

      store.getState().updateGeometry(
        id,
        "desktop",
        { width: frame1.width, height: frame1.height, fontScale: 1 },
        { x: frame1.offsetX, y: frame1.offsetY },
        { fontSize: frame1.fontSizePx, lineHeight: 1.2 },
        baseSlot,
      );

      assert.equal(store.temporal.getState().pastStates.length, 1);
      assert.deepEqual(store.getState().baseSlots[id]?.desktop, baseSlot);
      assert.equal(store.getState().baseSlots[id]?.mobile, undefined);

      // Outer slot stays locked at baseSlot -> sibling stays at exact y=322 (0px gap drift)
      const lockedSlot = store.getState().baseSlots[id]!.desktop!;
      const neighborAfterDrag1Y = slotOrigin.y + lockedSlot.height + 24;
      assert.equal(neighborAfterDrag1Y, neighborStartY, `${corner}: sibling must not move`);

      // Rendered inner box = fixed slot origin + committed translate offset
      const rendered1: CornerScaleRect = {
        x: slotOrigin.x + (store.getState().positions[id]?.desktop?.x ?? 0),
        y: slotOrigin.y + (store.getState().positions[id]?.desktop?.y ?? 0),
        width: store.getState().sizes[id]!.desktop!.width!,
        height: store.getState().sizes[id]!.desktop!.height!,
      };
      assertOppositeCornerLocked(corner, startVisualRect, rendered1, `${corner} drag 1`);

      // Drag 2: further corner resize must NOT overwrite baseSlot even if a different candidate is passed
      const frame2 = computeTextCornerScaleFrame({
        corner,
        dx: -deltasByCorner[corner].dx / 2,
        dy: -deltasByCorner[corner].dy / 2,
        startRect: rendered1,
        startDomRect: rendered1,
        startOffsetX: frame1.offsetX,
        startOffsetY: frame1.offsetY,
        startFontSizePx: frame1.fontSizePx,
        otherRects: [],
        containerRect: { x: 0, y: 0, width: 1920, height: 1080 },
        zoom: 1,
        snapEnabled: false,
        showGrid: false,
        gridSize: 8,
        pointerType: "mouse",
        prevSnapLock: EMPTY_SNAP_LOCK,
      });
      store.getState().updateGeometry(
        id,
        "desktop",
        { width: frame2.width, height: frame2.height, fontScale: 1 },
        { x: frame2.offsetX, y: frame2.offsetY },
        { fontSize: frame2.fontSizePx, lineHeight: 1.2 },
        { width: 999, height: 999 },
      );

      assert.deepEqual(
        store.getState().baseSlots[id]?.desktop,
        baseSlot,
        `${corner}: baseSlot must remain immutable after first capture`,
      );
      const rendered2: CornerScaleRect = {
        x: slotOrigin.x + (store.getState().positions[id]?.desktop?.x ?? 0),
        y: slotOrigin.y + (store.getState().positions[id]?.desktop?.y ?? 0),
        width: store.getState().sizes[id]!.desktop!.width!,
        height: store.getState().sizes[id]!.desktop!.height!,
      };
      assertOppositeCornerLocked(corner, rendered1, rendered2, `${corner} drag 2`);

      // Undo twice restores untouched flow (baseSlot cleared)
      store.temporal.getState().undo();
      store.temporal.getState().undo();
      assert.equal(store.getState().baseSlots[id]?.desktop, undefined);
      assert.equal(store.getState().sizes[id]?.desktop, undefined);
    }

    // Resetting element geometry clears baseSlots[id][bp] while keeping other breakpoint intact
    store.getState().updateGeometry(
      id,
      "desktop",
      { width: 420, height: 90, fontScale: 1 },
      { x: 0, y: -30 },
      { fontSize: 72 },
      { width: 280, height: 60 },
    );
    store.getState().updateGeometry(
      id,
      "mobile",
      { width: 260, height: 64, fontScale: 1 },
      { x: 0, y: -16 },
      { fontSize: 36 },
      { width: 220, height: 48 },
    );
    store.getState().resetElementGeometry(id, "desktop");
    assert.equal(store.getState().baseSlots[id]?.desktop, undefined);
    assert.deepEqual(store.getState().baseSlots[id]?.mobile, {
      width: 220,
      height: 48,
    });
  });

  it("preserves valid baseSlots and strips invalid, negative, zero, and NaN entries in os2-normalizer", () => {
    const rawInstance: OS2SectionInstance = {
      type: "hero-banner",
      settings: {},
      canvas: {
        sizes: {
          "hero-1-headline": { desktop: { width: 420, height: 90, fontScale: 1 } },
        },
        baseSlots: {
          "hero-1-headline": {
            desktop: { width: 280.126, height: 60.5 },
            mobile: { width: -10, height: 48 },
          },
          "hero-1-subheading": {
            desktop: { width: Number.NaN, height: 40 },
            mobile: { width: 240, height: 42 },
          },
          "hero-1-bad-zero": {
            desktop: { width: 0, height: 50 },
            mobile: { width: 100, height: Number.POSITIVE_INFINITY },
          },
        },
      },
    };

    const normalized = normalizeOS2SectionInstance(rawInstance, undefined);
    assert.deepEqual(normalized.canvas?.baseSlots, {
      "hero-1-headline": { desktop: { width: 280.13, height: 60.5 } },
      "hero-1-subheading": { mobile: { width: 240, height: 42 } },
    });

    // Non-record / all-invalid baseSlots are stripped cleanly
    const stripped = normalizeOS2SectionInstance(
      {
        type: "hero-banner",
        settings: {},
        canvas: {
          baseSlots: {
            broken: { desktop: { width: -5, height: -5 } },
          },
        },
      },
      undefined,
    );
    assert.equal(stripped.canvas?.baseSlots, undefined);

    // Graceful backward compatibility for legacy stores without baseSlots
    const legacyLayout: LayoutShape = {
      sizes: { "hero-1-headline": { desktop: { width: 420, height: 90, fontScale: 1 } } },
      positions: { "hero-1-headline": { desktop: { x: 10, y: -20 } } },
    };
    assert.equal(resolveBaseSlot(legacyLayout, "hero-1-headline", "desktop"), undefined);
    assert.equal(hasBreakpointSpatialOverride(legacyLayout, "hero-1-headline", "desktop"), true);
    assert.equal(hasBreakpointSpatialOverride(legacyLayout, "hero-1-headline", "mobile"), false);
    assert.equal(normalizeBaseSlot({ width: Number.NaN, height: 60 }), undefined);
    assert.equal(normalizeBaseSlot({ width: 0, height: 60 }), undefined);
  });
});
