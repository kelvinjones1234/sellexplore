import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  captureZoomAnchorFromRect,
  clientToCanvasPoint,
  computeAnchoredScrollPosition,
  computeVisibleCanvasSlice,
  domRectToCanvasRect,
  MAX_SNAP_CANVAS_BACKING_AREA,
  MAX_SNAP_CANVAS_BACKING_DIM,
  measureCanvasMetrics,
} from "../src/builder/utils/canvas-coordinates";

describe("Zoom anchor preservation across mobile and desktop scales", () => {
  it("keeps the exact content point pinned beneath the finger midpoint across mobile zoom steps", () => {
    // 390x720 mobile workspace showing 375x5000 mobile canvas scrolled down to y=900
    const workspaceW = 390;
    const workspaceH = 720;
    const logicalW = 375;
    const logicalH = 5000;
    const padX = 12;
    const padY = 16;

    const prevScale = 1.0;
    const prevScrollLeft = 0;
    const prevScrollTop = 900;
    const prevCanvasLeft = padX - prevScrollLeft;
    const prevCanvasTop = padY - prevScrollTop;

    const fingerMidX = 210;
    const fingerMidY = 380;

    const anchor = captureZoomAnchorFromRect(
      fingerMidX,
      fingerMidY,
      {
        left: prevCanvasLeft,
        top: prevCanvasTop,
        width: logicalW * prevScale,
        height: logicalH * prevScale,
      },
      logicalW,
      prevScale,
    );
    assert.ok(anchor);
    assert.equal(anchor.x, 198);
    assert.equal(anchor.y, 1264);

    // Commit zoom to 125% (scale = 1.25)
    const nextScale = 1.25;
    const nextContentW = Math.round(logicalW * nextScale) + padX * 2;
    const nextContentH = Math.round(logicalH * nextScale) + padY * 2;
    const maxL = Math.max(0, nextContentW - workspaceW);
    const maxT = Math.max(0, nextContentH - workspaceH);

    // Canvas rect right after scale commits before scroll adjustment
    const nextCanvasRectBeforeScroll = {
      left: padX - prevScrollLeft,
      top: padY - prevScrollTop,
      width: logicalW * nextScale,
      height: logicalH * nextScale,
    };

    const scrolled = computeAnchoredScrollPosition({
      anchor,
      nextScale,
      canvasRect: nextCanvasRectBeforeScroll,
      currentScrollLeft: prevScrollLeft,
      currentScrollTop: prevScrollTop,
      maxScrollLeft: maxL,
      maxScrollTop: maxT,
    });

    const resultingClientX = padX - scrolled.scrollLeft + anchor.x * nextScale;
    const resultingClientY = padY - scrolled.scrollTop + anchor.y * nextScale;

    assert.ok(
      Math.abs(resultingClientX - fingerMidX) <= 1,
      `Expected anchored X near ${fingerMidX}, got ${resultingClientX}`,
    );
    assert.ok(
      Math.abs(resultingClientY - fingerMidY) <= 1,
      `Expected anchored Y near ${fingerMidY}, got ${resultingClientY}`,
    );
  });

  it("preserves anchor across repeated pinch-in and pinch-out in 1920px desktop preview on a phone", () => {
    const workspaceW = 390;
    const workspaceH = 720;
    const logicalW = 1920;
    const logicalH = 6000;
    const padX = 12;
    const padY = 20;

    // Start at desktop fit on mobile (~30% -> 0.625 * 0.30 = 0.1875), pinch to 125% (0.78125), then back to 50% (0.3125)
    let scale = 0.1875;
    let scrollLeft = 0;
    let scrollTop = 200;

    const focusX = 240;
    const focusY = 340;

    for (const nextScale of [0.78125, 0.3125, 0.625]) {
      const anchor = captureZoomAnchorFromRect(
        focusX,
        focusY,
        {
          left: padX - scrollLeft,
          top: padY - scrollTop,
          width: logicalW * scale,
          height: logicalH * scale,
        },
        logicalW,
        scale,
      );
      assert.ok(anchor);

      const maxL = Math.max(0, Math.round(logicalW * nextScale) + padX * 2 - workspaceW);
      const maxT = Math.max(0, Math.round(logicalH * nextScale) + padY * 2 - workspaceH);

      const next = computeAnchoredScrollPosition({
        anchor,
        nextScale,
        canvasRect: {
          left: padX - scrollLeft,
          top: padY - scrollTop,
          width: logicalW * nextScale,
          height: logicalH * nextScale,
        },
        currentScrollLeft: scrollLeft,
        currentScrollTop: scrollTop,
        maxScrollLeft: maxL,
        maxScrollTop: maxT,
      });

      scrollLeft = next.scrollLeft;
      scrollTop = next.scrollTop;
      scale = nextScale;

      assert.ok(scrollLeft >= 0 && scrollLeft <= maxL);
      assert.ok(scrollTop >= 0 && scrollTop <= maxT);

      // When unclamped, anchored point must remain directly under focus
      if (scrollLeft > 0 && scrollLeft < maxL) {
        const clientX = padX - scrollLeft + anchor.x * scale;
        assert.ok(Math.abs(clientX - focusX) <= 1);
      }
      if (scrollTop > 0 && scrollTop < maxT) {
        const clientY = padY - scrollTop + anchor.y * scale;
        assert.ok(Math.abs(clientY - focusY) <= 1);
      }
    }
  });

  it("maintains exact measureCanvasMetrics & clientToCanvasPoint round-trips after zoom commits", () => {
    for (const { logicalW, logicalH, scale } of [
      { logicalW: 375, logicalH: 5000, scale: 0.5 },
      { logicalW: 375, logicalH: 5000, scale: 1.25 },
      { logicalW: 1920, logicalH: 6000, scale: 0.1875 },
      { logicalW: 1920, logicalH: 6000, scale: 0.625 },
    ]) {
      const host = {
        offsetWidth: logicalW,
        offsetHeight: logicalH,
        getBoundingClientRect: () => ({
          left: -140,
          top: -620,
          width: logicalW * scale,
          height: logicalH * scale,
        }),
      };

      const metrics = measureCanvasMetrics(host, 1);
      assert.ok(Math.abs(metrics.scale - scale) < 1e-9);

      const pt = clientToCanvasPoint(-140 + 400 * scale, -620 + 1200 * scale, metrics);
      assert.ok(Math.abs(pt.x - 400) < 1e-6);
      assert.ok(Math.abs(pt.y - 1200) < 1e-6);

      const rect = domRectToCanvasRect(
        {
          left: -140 + 100 * scale,
          top: -620 + 250 * scale,
          width: 300 * scale,
          height: 80 * scale,
        },
        metrics,
      );
      assert.ok(Math.abs(rect.x - 100) < 1e-6);
      assert.ok(Math.abs(rect.y - 250) < 1e-6);
      assert.ok(Math.abs(rect.width - 300) < 1e-6);
      assert.ok(Math.abs(rect.height - 80) < 1e-6);
    }
  });
});

describe("SnapLinesOverlay viewport-sliced backing store bounds", () => {
  it("slices a tall 1920x8000 desktop canvas on a 3x DPR phone to <= 16 MB while tracking scroll", () => {
    const scale = 0.625; // 100% desktop preview on mobile
    const rawDpr = 3;
    const scrollLeft = 450;
    const scrollTop = 2200;

    const slice = computeVisibleCanvasSlice({
      logicalWidth: 1920,
      logicalHeight: 8000,
      hostRect: {
        left: 12 - scrollLeft,
        top: 52 - scrollTop,
        width: 1920 * scale,
        height: 8000 * scale,
      },
      viewportRect: {
        left: 0,
        top: 52,
        width: 390,
        height: 700,
      },
      scale,
      rawDpr,
    });

    assert.ok(slice);
    // Visible slice should track scrolled logical coordinates, NOT start at 0
    assert.ok(slice.left > 600 && slice.left < 760);
    assert.ok(slice.top > 3400 && slice.top < 3600);
    assert.ok(slice.backingWidth <= MAX_SNAP_CANVAS_BACKING_DIM);
    assert.ok(slice.backingHeight <= MAX_SNAP_CANVAS_BACKING_DIM);
    assert.ok(
      slice.backingWidth * slice.backingHeight <= MAX_SNAP_CANVAS_BACKING_AREA,
      `Backing area ${slice.backingWidth * slice.backingHeight} exceeded ${MAX_SNAP_CANVAS_BACKING_AREA}`,
    );
  });

  it("caps backing area even on a huge desktop 4K viewport at 3x DPR", () => {
    const slice = computeVisibleCanvasSlice({
      logicalWidth: 1920,
      logicalHeight: 12000,
      hostRect: {
        left: 0,
        top: 0,
        width: 1920,
        height: 12000,
      },
      viewportRect: {
        left: 0,
        top: 0,
        width: 2560,
        height: 1440,
      },
      scale: 1,
      rawDpr: 3,
    });

    assert.ok(slice);
    assert.ok(slice.backingWidth <= MAX_SNAP_CANVAS_BACKING_DIM);
    assert.ok(slice.backingHeight <= MAX_SNAP_CANVAS_BACKING_DIM);
    assert.ok(
      slice.backingWidth * slice.backingHeight <=
        MAX_SNAP_CANVAS_BACKING_AREA + 10_000,
    );
  });

  it("returns null when the canvas is completely scrolled outside the viewport", () => {
    const slice = computeVisibleCanvasSlice({
      logicalWidth: 375,
      logicalHeight: 1000,
      hostRect: {
        left: 0,
        top: -2000,
        width: 375,
        height: 1000,
      },
      viewportRect: {
        left: 0,
        top: 0,
        width: 390,
        height: 700,
      },
      scale: 1,
      rawDpr: 3,
    });

    assert.equal(slice, null);
  });
});

describe("Builder stability invariants (source contracts)", () => {
  const read = (rel: string) =>
    fs.readFileSync(path.join(process.cwd(), rel), "utf8");

  it("enforces lg (1024px) conditional mounting, no --canvas-scale writes, and deferred touch pinch", () => {
    const constants = read("src/builder/os2/os2-editor-constants.ts");
    const editor = read("src/builder/os2/os2-theme-editor.tsx");

    assert.match(constants, /DESKTOP_PANEL_QUERY\s*=\s*"\(min-width:\s*1024px\)"/);
    assert.doesNotMatch(editor, /--canvas-scale/);
    assert.match(editor, /isDesktopPanelViewport\s*&&\s*\(\s*<OS2DesktopLeftRail/);
    assert.match(editor, /isDesktopPanelViewport\s*&&\s*\(\s*<aside/);
    assert.match(editor, /GESTURE_COOLDOWN_MS/);
  });

  it("enforces CanvasNode idle transform omission and multi-touch pointer cancellation", () => {
    const node = read("src/builder/canvas-node.tsx");
    assert.match(node, /offsetX !== 0 \|\| offsetY !== 0/);
    assert.match(node, /if\s*\(!e\.isPrimary \|\| sessionRef\.current\)\s*return;/);
    assert.match(node, /e\.pointerId !== sessionRef\.current\.pointerId/);
    assert.match(node, /e\.touches\.length >= 2/);
  });

  it("releases SnapLinesOverlay canvas buffer to 0x0 on clear", () => {
    const overlay = read("src/builder/utils/snap-lines-overlay.tsx");
    assert.match(overlay, /canvas\.width = 0;\s*canvas\.height = 0;/);
    assert.match(overlay, /canvas\.style\.display = "none"/);
  });

  it("restricts FeaturedProductsSection 12-item preview cap and notice strictly to isDesignMode", () => {
    const featured = read("src/templates/default-template/sections/featured-section.tsx");
    assert.match(featured, /DESIGN_MODE_FEATURED_PRODUCT_LIMIT\s*=\s*12/);
    assert.match(featured, /Boolean\(isDesignMode\)/);
    assert.match(featured, /Editor preview: showing/);
  });
});
