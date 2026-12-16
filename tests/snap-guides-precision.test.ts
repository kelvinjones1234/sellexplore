import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  canvasToClientPoint,
  clientDeltaToCanvasDelta,
  clientToCanvasPoint,
  createCanvasMetrics,
  domRectToCanvasRect,
  measureCanvasMetrics,
  resolveCanvasScale,
  type CanvasRect,
} from "../src/builder/utils/canvas-coordinates";
import {
  EMPTY_SNAP_LOCK,
  EPSILON,
  snapRect,
  snapResizeRect,
  type SnapOptions,
  type SnapRectInput,
} from "../src/builder/utils/snapping";

const CONTAINER: CanvasRect = { x: 0, y: 0, width: 1200, height: 800 };

function baseOptions(overrides: Partial<SnapOptions> = {}): SnapOptions {
  return {
    zoom: 1,
    snapEnabled: true,
    showGrid: false,
    gridSize: 8,
    thresholdPx: 6,
    releaseThresholdPx: 10,
    lockAxis: null,
    ...overrides,
  };
}

describe("canvas-coordinates canonical conversion", () => {
  it("converts client points and DOMRects in exact unrounded floats across zoom, scroll, and transform offsets", () => {
    const metrics = createCanvasMetrics(
      { left: 120.5, top: 64.25, width: 600, height: 400 },
      0.625,
      { scrollLeft: 40, scrollTop: 15.5, offsetX: 10, offsetY: -4 },
    );

    const point = clientToCanvasPoint(255.5, 185.25, metrics);
    // x = (255.5 - (120.5 + 10)) / 0.625 + 40 = 125 / 0.625 + 40 = 240
    // y = (185.25 - (64.25 - 4)) / 0.625 + 15.5 = 125 / 0.625 + 15.5 = 215.5
    assert.equal(point.x, 240);
    assert.equal(point.y, 215.5);

    const roundTrip = canvasToClientPoint(point, metrics);
    assert.ok(Math.abs(roundTrip.x - 255.5) < 1e-9);
    assert.ok(Math.abs(roundTrip.y - 185.25) < 1e-9);

    const fractionalPoint = clientToCanvasPoint(131.5, 61.25, metrics);
    // Preserves unrounded fractional floats: (131.5 - 130.5) / 0.625 + 40 = 41.6
    assert.ok(Math.abs(fractionalPoint.x - 41.6) < 1e-9);
    assert.notEqual(fractionalPoint.x, Math.round(fractionalPoint.x));

    const rect = domRectToCanvasRect(
      { left: 255.5, top: 185.25, width: 125, height: 62.5 },
      metrics,
    );
    assert.deepEqual(rect, { x: 240, y: 215.5, width: 200, height: 100 });

    const delta = clientDeltaToCanvasDelta(12.5, -25, metrics);
    assert.deepEqual(delta, { x: 20, y: -40 });
  });

  it("measures exact per-axis scale from a structural canvas element", () => {
    const metrics = measureCanvasMetrics({
      getBoundingClientRect: () => ({ left: 50, top: 20, width: 1200, height: 625 }),
      offsetWidth: 1920,
      offsetHeight: 1000,
      scrollLeft: 0,
      scrollTop: 0,
    });
    assert.equal(metrics.scale, 1200 / 1920);
    assert.equal(metrics.scaleX, 0.625);
    assert.equal(metrics.scaleY, 0.625);
    assert.equal(
      resolveCanvasScale({ left: 0, top: 0, width: 0, height: 0 }, 1920, 0.75),
      0.75,
    );
  });
});

describe("snapRect — 1. exact alignment (edge, center, container)", () => {
  it("snaps edge-to-edge (left-to-left, left-to-right, right-to-left, bottom-to-top)", () => {
    const sibling: SnapRectInput = { id: "sib-1", x: 200, y: 150, width: 120, height: 80 };

    // Left edge near sibling left edge (200) and top near sibling bottom (230)
    const leftSnap = snapRect(
      { x: 204, y: 233, width: 100, height: 60 },
      [sibling],
      CONTAINER,
      baseOptions(),
    );
    assert.deepEqual(leftSnap.rect, { x: 200, y: 230, width: 100, height: 60 });
    assert.ok(leftSnap.guides.some((g) => g.axis === "x" && g.position === 200 && g.source === "element"));
    assert.ok(leftSnap.guides.some((g) => g.axis === "y" && g.position === 230 && g.source === "element"));

    // Left edge near sibling right edge (320)
    const rightToLeft = snapRect(
      { x: 317, y: 400, width: 90, height: 50 },
      [sibling],
      CONTAINER,
      baseOptions(),
    );
    assert.equal(rightToLeft.rect.x, 320);
    assert.ok(rightToLeft.guides.some((g) => g.axis === "x" && g.position === 320));

    // Right edge near sibling left edge (200) -> x = 100
    const leftToRight = snapRect(
      { x: 96, y: 400, width: 100, height: 50 },
      [sibling],
      CONTAINER,
      baseOptions(),
    );
    assert.equal(leftToRight.rect.x, 100);
    assert.ok(leftToRight.guides.some((g) => g.axis === "x" && g.position === 200));
  });

  it("snaps center-to-center against siblings and container center", () => {
    const sibling: SnapRectInput = { id: "sib-c", x: 200, y: 100, width: 100, height: 60 };
    // Sibling center = (250, 130). Moving width=60 -> center at x+30 => x=220 aligns center X.
    const sibCenter = snapRect(
      { x: 224, y: 300, width: 60, height: 40 },
      [sibling],
      CONTAINER,
      baseOptions(),
    );
    assert.equal(sibCenter.rect.x, 220);
    assert.ok(
      sibCenter.guides.some(
        (g) => g.axis === "x" && g.position === 250 && g.anchor === "center" && g.source === "element",
      ),
    );

    // Container center = (600, 400). Moving 100x80 -> centered at (550, 360).
    const containerCenter = snapRect(
      { x: 554, y: 356, width: 100, height: 80 },
      [],
      CONTAINER,
      baseOptions(),
    );
    assert.deepEqual(containerCenter.rect, { x: 550, y: 360, width: 100, height: 80 });
    assert.ok(
      containerCenter.guides.some(
        (g) => g.axis === "x" && g.position === 600 && g.source === "container",
      ),
    );
    assert.ok(
      containerCenter.guides.some(
        (g) => g.axis === "y" && g.position === 400 && g.source === "container",
      ),
    );
  });
});

describe("snapRect — 2. threshold boundaries & EPSILON tolerance", () => {
  it("snaps just inside threshold and within 0.01 epsilon, and does not snap just outside", () => {
    const sibling: SnapRectInput = { id: "t1", x: 300, y: 300, width: 100, height: 100 };
    const opts = baseOptions({ thresholdPx: 6, zoom: 1 });

    // 5.99px away -> snaps
    const inside = snapRect({ x: 294.01, y: 50, width: 100, height: 50 }, [sibling], null, opts);
    assert.equal(inside.rect.x, 300);

    // Exactly 6.0px away -> snaps
    const exactBoundary = snapRect({ x: 294, y: 50, width: 100, height: 50 }, [sibling], null, opts);
    assert.equal(exactBoundary.rect.x, 300);

    // Within EPSILON (0.01) of 6.0 -> 6.005px away -> snaps
    const withinEpsilon = snapRect(
      { x: 300 - (6 + EPSILON * 0.5), y: 50, width: 100, height: 50 },
      [sibling],
      null,
      opts,
    );
    assert.equal(withinEpsilon.rect.x, 300);

    // Strictly outside 6 + EPSILON -> 6.02px away -> does NOT snap
    const outside = snapRect(
      { x: 300 - (6 + EPSILON * 2), y: 50, width: 100, height: 50 },
      [sibling],
      null,
      opts,
    );
    assert.equal(outside.rect.x, 294);
    assert.equal(outside.guides.length, 0);
    assert.equal(outside.nextLock.x, null);
  });

  it("respects lockAxis by snapping only the unconstrained axis", () => {
    const sibling: SnapRectInput = { id: "lock-sib", x: 300, y: 300, width: 100, height: 100 };

    const xOnly = snapRect(
      { x: 297, y: 297, width: 100, height: 100 },
      [sibling],
      null,
      baseOptions({ lockAxis: "x" }),
    );
    assert.equal(xOnly.rect.x, 300);
    assert.equal(xOnly.rect.y, 297);
    assert.ok(xOnly.guides.every((g) => g.axis === "x"));

    const yOnly = snapRect(
      { x: 297, y: 297, width: 100, height: 100 },
      [sibling],
      null,
      baseOptions({ lockAxis: "y" }),
    );
    assert.equal(yOnly.rect.x, 297);
    assert.equal(yOnly.rect.y, 300);
    assert.ok(yOnly.guides.every((g) => g.axis === "y"));
  });
});

describe("snapRect — 3. zoom scaling at 0.5 (50%) and 2.0 (200%)", () => {
  it("produces identical 6px screen-pixel engage feel at 50% and 200% zoom", () => {
    const sibling: SnapRectInput = { id: "z-sib", x: 400, y: 200, width: 100, height: 80 };

    // At 0.5 zoom: 6 screen px = 12 logical canvas px.
    // 11.5 canvas px (= 5.75 screen px) MUST snap; 12.5 canvas px (= 6.25 screen px) MUST NOT snap.
    const halfInside = snapRect(
      { x: 388.5, y: 50, width: 100, height: 50 },
      [sibling],
      null,
      baseOptions({ zoom: 0.5, thresholdPx: 6 }),
    );
    assert.equal(halfInside.rect.x, 400);

    const halfOutside = snapRect(
      { x: 387.5, y: 50, width: 100, height: 50 },
      [sibling],
      null,
      baseOptions({ zoom: 0.5, thresholdPx: 6 }),
    );
    assert.equal(halfOutside.rect.x, 388);
    assert.equal(halfOutside.guides.length, 0);

    // At 2.0 zoom: 6 screen px = 3 logical canvas px.
    // 2.9 canvas px (= 5.8 screen px) MUST snap; 3.2 canvas px (= 6.4 screen px) MUST NOT snap.
    const doubleInside = snapRect(
      { x: 397.1, y: 50, width: 100, height: 50 },
      [sibling],
      null,
      baseOptions({ zoom: 2.0, thresholdPx: 6 }),
    );
    assert.equal(doubleInside.rect.x, 400);

    const doubleOutside = snapRect(
      { x: 396.8, y: 50, width: 100, height: 50 },
      [sibling],
      null,
      baseOptions({ zoom: 2.0, thresholdPx: 6 }),
    );
    assert.equal(doubleOutside.rect.x, 397);
    assert.equal(doubleOutside.guides.length, 0);
  });
});

describe("snapRect — 4. priority & tie-breaking", () => {
  it("strictly prefers element > container > grid on equal distance (within EPSILON)", () => {
    // Grid size = 10 -> grid line at 200. Sibling edge at 208.
    // Moving x = 204 is equidistant (4px) from grid 200 and sibling 208.
    // Element edge (208) MUST beat grid (200).
    const sibling: SnapRectInput = { id: "tie-sib", x: 208, y: 50, width: 57, height: 50 };
    const elemVsGrid = snapRect(
      { x: 204, y: 300, width: 53, height: 50 },
      [sibling],
      null,
      baseOptions({ showGrid: true, gridSize: 10, thresholdPx: 6 }),
    );
    assert.equal(elemVsGrid.rect.x, 208);
    assert.ok(elemVsGrid.guides.some((g) => g.position === 208 && g.source === "element"));

    // Container line at 504 vs grid line at 500; moving x = 502 -> equidistant (2px).
    // Container (504) MUST beat grid (500).
    const cleanContainerVsGrid = snapRect(
      { x: 502, y: 300, width: 51, height: 50 },
      [],
      { x: 0, y: 0, width: 1200, height: 800 },
      baseOptions({
        showGrid: true,
        gridSize: 20,
        thresholdPx: 6,
        extraContainerLinesX: [504],
      }),
    );
    assert.equal(cleanContainerVsGrid.rect.x, 504);
    assert.ok(
      cleanContainerVsGrid.guides.some((g) => g.position === 504 && g.source === "container"),
    );

    // Element edge at 508 vs container line at 504; moving x = 506 -> equidistant (2px).
    // Element (508) MUST beat container (504).
    const elemVsContainer = snapRect(
      { x: 506, y: 300, width: 51, height: 50 },
      [{ id: "prio-elem", x: 508, y: 50, width: 51, height: 50 }],
      { x: 0, y: 0, width: 1200, height: 800 },
      baseOptions({
        showGrid: true,
        gridSize: 20,
        thresholdPx: 6,
        extraContainerLinesX: [504],
      }),
    );
    assert.equal(elemVsContainer.rect.x, 508);
    assert.ok(elemVsContainer.guides.some((g) => g.position === 508 && g.source === "element"));
  });
});

describe("snapRect — 5. full post-snap multi-guide collection", () => {
  it("returns every guide aligned within EPSILON with accurate spans across matched elements", () => {
    const topCard: SnapRectInput = { id: "top-card", x: 100, y: 20, width: 100, height: 40 };
    const bottomRightCard: SnapRectInput = {
      id: "br-card",
      x: 200,
      y: 260,
      width: 80,
      height: 50,
    };
    const rowPeer: SnapRectInput = { id: "row-peer", x: 350, y: 120, width: 90, height: 60 };

    // Moving rect (100x60) near (100, 120):
    // After snap to (100, 120):
    // X=100 aligns with topCard.left (span y: [20, 180])
    // X=150 aligns with topCard.center (span y: [20, 180])
    // X=200 aligns with topCard.right AND bottomRightCard.left (span y: [20, 310])
    // Y=120 aligns with rowPeer.top (span x: [100, 440])
    // Y=150 aligns with rowPeer.middle (span x: [100, 440])
    // Y=180 aligns with rowPeer.bottom (span x: [100, 440])
    const result = snapRect(
      { x: 103, y: 117, width: 100, height: 60 },
      [topCard, bottomRightCard, rowPeer],
      null,
      baseOptions(),
    );

    assert.deepEqual(result.rect, { x: 100, y: 120, width: 100, height: 60 });

    const xGuides = result.guides.filter((g) => g.axis === "x");
    const yGuides = result.guides.filter((g) => g.axis === "y");
    assert.equal(xGuides.length, 3);
    assert.equal(yGuides.length, 3);

    const g100 = xGuides.find((g) => g.position === 100);
    const g150 = xGuides.find((g) => g.position === 150);
    const g200 = xGuides.find((g) => g.position === 200);
    assert.ok(g100 && g100.start === 20 && g100.end === 180);
    assert.ok(g150 && g150.start === 20 && g150.end === 180);
    assert.ok(g200 && g200.start === 20 && g200.end === 310);
    assert.deepEqual(g200.targetIds, ["top-card", "br-card"]);

    const gy120 = yGuides.find((g) => g.position === 120);
    const gy150 = yGuides.find((g) => g.position === 150);
    const gy180 = yGuides.find((g) => g.position === 180);
    assert.ok(gy120 && gy120.start === 100 && gy120.end === 440);
    assert.ok(gy150 && gy150.start === 100 && gy150.end === 440);
    assert.ok(gy180 && gy180.start === 100 && gy180.end === 440);
  });
});

describe("snapRect — 6. equal spacing (between two neighbors & adjacent matching gap)", () => {
  it("snaps element centered between two aligned neighbors and emits both spacing guides", () => {
    const leftBox: SnapRectInput = { id: "L", x: 50, y: 100, width: 100, height: 80 };
    const rightBox: SnapRectInput = { id: "R", x: 330, y: 100, width: 100, height: 80 };
    // Space between L.right (150) and R.left (330) is 180.
    // Moving width=100 -> centered gap = (180 - 100) / 2 = 40 -> ideal x = 190.
    const result = snapRect(
      { x: 193, y: 100, width: 100, height: 80 },
      [leftBox, rightBox],
      null,
      baseOptions(),
    );

    assert.equal(result.rect.x, 190);
    assert.equal(result.spacingGuides.length, 2);
    assert.equal(result.spacingGuides[0].axis, "x");
    assert.equal(result.spacingGuides[0].start, 150);
    assert.equal(result.spacingGuides[0].end, 190);
    assert.equal(result.spacingGuides[0].distance, 40);
    assert.equal(result.spacingGuides[0].crossPosition, 140);

    assert.equal(result.spacingGuides[1].axis, "x");
    assert.equal(result.spacingGuides[1].start, 290);
    assert.equal(result.spacingGuides[1].end, 330);
    assert.equal(result.spacingGuides[1].distance, 40);
    assert.equal(result.spacingGuides[1].crossPosition, 140);
  });

  it("snaps element adjacent to a pair matching their existing gap (horizontal & vertical)", () => {
    const a: SnapRectInput = { id: "A", x: 100, y: 200, width: 80, height: 60 };
    const b: SnapRectInput = { id: "B", x: 204, y: 200, width: 80, height: 60 };
    // Existing horizontal gap = 204 - 180 = 24.
    // Right of B: ideal x = 284 + 24 = 308.
    const rightAdj = snapRect(
      { x: 311, y: 200, width: 80, height: 60 },
      [a, b],
      null,
      baseOptions(),
    );
    assert.equal(rightAdj.rect.x, 308);
    assert.equal(rightAdj.spacingGuides.length, 2);
    assert.ok(rightAdj.spacingGuides.every((g) => g.axis === "x" && g.distance === 24));
    assert.ok(rightAdj.spacingGuides.some((g) => g.start === 180 && g.end === 204));
    assert.ok(rightAdj.spacingGuides.some((g) => g.start === 284 && g.end === 308));

    // Left of A: ideal x = 100 - 24 - 80 = -4 -> move pair right so positive:
    const topBox: SnapRectInput = { id: "T", x: 200, y: 100, width: 100, height: 50 };
    const midBox: SnapRectInput = { id: "M", x: 200, y: 180, width: 100, height: 50 };
    // Vertical gap = 30. Below M: ideal y = 230 + 30 = 260.
    const belowAdj = snapRect(
      { x: 200, y: 256, width: 100, height: 50 },
      [topBox, midBox],
      null,
      baseOptions(),
    );
    assert.equal(belowAdj.rect.y, 260);
    assert.equal(belowAdj.spacingGuides.length, 2);
    assert.ok(belowAdj.spacingGuides.every((g) => g.axis === "y" && g.distance === 30));
  });

  it("ignores equal spacing when neighbors do not overlap on the perpendicular axis", () => {
    const a: SnapRectInput = { id: "A", x: 100, y: 0, width: 80, height: 50 };
    const b: SnapRectInput = { id: "B", x: 204, y: 0, width: 80, height: 50 };
    // Moving rect is at y=400 (zero vertical overlap with A/B at y=[0, 50])
    const noOverlap = snapRect(
      { x: 310, y: 400, width: 80, height: 50 },
      [a, b],
      null,
      baseOptions(),
    );
    assert.equal(noOverlap.rect.x, 310);
    assert.equal(noOverlap.spacingGuides.length, 0);
  });
});

describe("snapRect — 7. sticky hysteresis (engage ~6px, release ~10px without flicker)", () => {
  it("engages at <=6px, holds up to 10px, releases past 10px, and overrides for strictly closer non-grid targets", () => {
    const sibling: SnapRectInput = { id: "sticky-1", x: 200, y: 100, width: 100, height: 80 };
    const opts = baseOptions({
      zoom: 1,
      thresholdPx: 6,
      releaseThresholdPx: 10,
      showGrid: true,
      gridSize: 8,
    });

    // Frame 1: enter within 6px (x=196 is 4px from sibling 200 and 4px from grid 192 -> element wins)
    const f1 = snapRect({ x: 196, y: 300, width: 100, height: 50 }, [sibling], null, opts);
    assert.equal(f1.rect.x, 200);
    assert.ok(f1.nextLock.x !== null);

    // Frame 2: drag to 207 (7px from 200: outside 6px engage, inside 10px release;
    // even though grid line 208 is only 1px away, grid must NOT steal an element lock!)
    const f2 = snapRect(
      { x: 207, y: 300, width: 100, height: 50 },
      [sibling],
      null,
      opts,
      f1.nextLock,
    );
    assert.equal(f2.rect.x, 200);
    assert.equal(f2.nextLock.x?.snappedCoord, 200);

    // Frame 3: drag to 209.8 (9.8px <= 10px) -> still held cleanly at 200
    const f3 = snapRect(
      { x: 209.8, y: 300, width: 100, height: 50 },
      [sibling],
      null,
      opts,
      f2.nextLock,
    );
    assert.equal(f3.rect.x, 200);

    // Frame 4: drag past 10px to 210.5 -> releases lock cleanly (disable grid to check pure release)
    const f4 = snapRect(
      { x: 210.5, y: 300, width: 100, height: 50 },
      [sibling],
      null,
      baseOptions({ zoom: 1, thresholdPx: 6, releaseThresholdPx: 10, showGrid: false }),
      f3.nextLock,
    );
    assert.equal(f4.rect.x, 211);
    assert.equal(f4.nextLock.x, null);

    // Frame 5: move slightly back to 208 (8px from 200, no active lock) -> does NOT flicker back
    const f5 = snapRect(
      { x: 208, y: 300, width: 100, height: 50 },
      [sibling],
      null,
      baseOptions({ zoom: 1, thresholdPx: 6, releaseThresholdPx: 10, showGrid: false }),
      f4.nextLock,
    );
    assert.equal(f5.rect.x, 208);
    assert.equal(f5.nextLock.x, null);

    // Override case: while locked at 200 and rawX = 207 (lockDist = 7),
    // another sibling edge at 209 (dist = 2 < 7, inside engage = 6) cleanly takes over.
    const secondSibling: SnapRectInput = { id: "sticky-2", x: 209, y: 500, width: 80, height: 40 };
    const override = snapRect(
      { x: 207, y: 300, width: 100, height: 50 },
      [sibling, secondSibling],
      null,
      baseOptions({ zoom: 1, thresholdPx: 6, releaseThresholdPx: 10, showGrid: false }),
      f1.nextLock,
    );
    assert.equal(override.rect.x, 209);
    assert.equal(override.nextLock.x?.snappedCoord, 209);
  });
});

describe("snapResizeRect — 8. edge-only snapping & sibling size matching", () => {
  it("snaps only dragged edges while keeping opposite edges strictly anchored", () => {
    const sibling: SnapRectInput = { id: "r-sib", x: 300, y: 100, width: 150, height: 120 };

    // Dragging RIGHT edge: left=100 must remain strictly anchored; right=297 snaps to 300.
    const dragRight = snapResizeRect(
      { x: 100, y: 260, width: 197, height: 80 },
      { right: true },
      [sibling],
      CONTAINER,
      baseOptions(),
    );
    assert.deepEqual(dragRight.rect, { x: 100, y: 260, width: 200, height: 80 });
    assert.equal(dragRight.guides.length, 1);
    assert.equal(dragRight.guides[0].axis, "x");
    assert.equal(dragRight.guides[0].position, 300);
    assert.equal(dragRight.guides[0].anchor, "right");

    // Dragging LEFT edge: right=500 must remain strictly anchored; left=303 snaps to 300 -> width=200.
    const dragLeft = snapResizeRect(
      { x: 303, y: 260, width: 197, height: 80 },
      { left: true },
      [sibling],
      CONTAINER,
      baseOptions(),
    );
    assert.deepEqual(dragLeft.rect, { x: 300, y: 260, width: 200, height: 80 });
    assert.equal(dragLeft.rect.x + dragLeft.rect.width, 500);
    assert.equal(dragLeft.guides[0].anchor, "left");

    // Dragging TOP + LEFT corner: bottom (400) and right (500) stay strictly anchored.
    const dragTopLeft = snapResizeRect(
      { x: 302.4, y: 223.2, width: 197.6, height: 176.8 },
      { top: true, left: true },
      [sibling],
      CONTAINER,
      baseOptions(),
    );
    // left snaps to 300 (sib.left), top snaps to 220 (sib.bottom)
    assert.deepEqual(dragTopLeft.rect, { x: 300, y: 220, width: 200, height: 180 });
    assert.equal(dragTopLeft.rect.x + dragTopLeft.rect.width, 500);
    assert.equal(dragTopLeft.rect.y + dragTopLeft.rect.height, 400);
  });

  it("snaps dragged width and height to matching sibling dimensions and emits sizeGuides", () => {
    const sibling: SnapRectInput = { id: "size-peer", x: 500, y: 400, width: 180, height: 95 };

    // Dragging bottom-right corner from origin (100, 100) to candidate 177x98:
    // Matches sibling width 180 (diff 3) and sibling height 95 (diff 3).
    const matched = snapResizeRect(
      { x: 100, y: 100, width: 177, height: 98 },
      { right: true, bottom: true },
      [sibling],
      CONTAINER,
      baseOptions(),
    );

    assert.deepEqual(matched.rect, { x: 100, y: 100, width: 180, height: 95 });
    assert.equal(matched.sizeGuides.length, 2);

    const widthGuide = matched.sizeGuides.find((g) => g.axis === "x");
    const heightGuide = matched.sizeGuides.find((g) => g.axis === "y");
    assert.ok(widthGuide && widthGuide.size === 180 && widthGuide.roundedSize === 180);
    assert.equal(widthGuide.matchedId, "size-peer");
    assert.ok(heightGuide && heightGuide.size === 95 && heightGuide.roundedSize === 95);
    assert.equal(heightGuide.matchedId, "size-peer");
  });
});

describe("snapEnabled: false — 9. disables all snapping and emits empty guides", () => {
  it("returns single-rounded rect with zero guides and empty lock for drag and resize", () => {
    const sibling: SnapRectInput = { id: "off-sib", x: 200, y: 200, width: 100, height: 80 };
    const offOpts = baseOptions({ snapEnabled: false, showGrid: true, gridSize: 8 });

    const dragResult = snapRect(
      { x: 199.4, y: 200.6, width: 100, height: 80 },
      [sibling],
      CONTAINER,
      offOpts,
      {
        x: { targetValue: 200, anchor: "left", source: "element", snappedCoord: 200 },
        y: { targetValue: 200, anchor: "top", source: "element", snappedCoord: 200 },
      },
    );
    assert.deepEqual(dragResult.rect, { x: 199, y: 201, width: 100, height: 80 });
    assert.deepEqual(dragResult.guides, []);
    assert.deepEqual(dragResult.spacingGuides, []);
    assert.deepEqual(dragResult.nextLock, EMPTY_SNAP_LOCK);

    const resizeResult = snapResizeRect(
      { x: 100, y: 100, width: 99.6, height: 79.4 },
      { right: true, bottom: true },
      [sibling],
      CONTAINER,
      offOpts,
    );
    assert.deepEqual(resizeResult.rect, { x: 100, y: 100, width: 100, height: 79 });
    assert.deepEqual(resizeResult.guides, []);
    assert.deepEqual(resizeResult.sizeGuides, []);
    assert.deepEqual(resizeResult.nextLock, EMPTY_SNAP_LOCK);
  });
});
