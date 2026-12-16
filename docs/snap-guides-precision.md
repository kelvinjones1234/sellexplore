# Snap Guides & Canvas Precision Audit

## Progress

- [x] **Chunk 1 — Targeted Audit & Root-Cause Spec**
  - [x] `docs/snap-guides-precision.md` (created)
- [x] **Chunk 2 — Pure Coordinate & Snap Engine + Unit Tests**
  - [x] `src/builder/utils/canvas-coordinates.ts` (created)
  - [x] `src/builder/utils/snapping.ts` (refactored)
  - [x] `tests/snap-guides-precision.test.ts` (created)
- [x] **Chunk 3 — Canvas Pointer Wiring, Imperative Guides & History**
  - [x] `src/builder/canvas-node.tsx` (modified)
  - [x] `src/builder/utils/snap-lines-overlay.tsx` (modified)
  - [x] `src/builder/store/use-builder-store.ts` (modified)
  - [x] `src/builder/os2/os2-theme-editor.tsx` (modified)
  - [x] `src/builder/editable-text.tsx` (modified — shared coord helper)
  - [x] `src/builder/utils/editable-button.tsx` (modified — shared coord helper)
  - [x] `src/builder/editable-icon.tsx` (modified — shared coord helper)
- [x] **Chunk 4 — Full Verification & Storefront Parity**
  - [x] Run unit tests, `npx tsc --noEmit`, `npm run lint`, `npm run build`, and Desktop/Mobile parity audit

## Frozen Canvas & Snap File Map

- **Pointer drag & resize handlers**: `src/builder/canvas-node.tsx` (`startMove`, `startResize`, `applyMove`, `computeCornerResize`, `handlePointerMove`, `handlePointerUp`, `reportBounds`)
- **Snapping engine**: `src/builder/utils/snapping.ts` (`calculateSnapping`, `snapResizeRect`)
- **Guide & grid overlay**: `src/builder/utils/snap-lines-overlay.tsx` (`SnapLinesOverlay`)
- **Position / size / bounds store & undo history**: `src/builder/store/use-builder-store.ts` (`positions`, `sizes`, `elementBounds`, `activeSnapLines`, `updatePosition`, `updateSize`, `updateGeometry`, `updateElementBounds`, `zundo` `temporal` partialize/equality)
- **OS2 overlay persistence bridge**: `src/builder/os2/os2-store-bridge.ts` (`projectOS2PageIntoFlatSlices`, `packFlatSlicesIntoOS2Containers`) & `src/templates/os2.types.ts` (`OS2CanvasLayoutOverlay`)
- **Storefront geometry parity**: `src/storefront-core/layout-utils.ts` (`resolveSpatial`, `resolveElementStyles`, `resolveSpatialStyles`, `MobileLayoutStyles`), `src/storefront-core/os2/canvas-primitives.tsx`, `src/storefront-core/design-constants.ts`
- **Canvas viewport, CSS zoom & scroll container**: `src/builder/os2/os2-theme-editor.tsx` (`#builder-canvas`, `transform: scale(totalVisualScale)`, `workspaceRef`, `handleDeviceChange`, `setCanvasVisualScale`)
- **Grid / snap / zoom UI & shortcuts**: `src/builder/os2/os2-studio-top-bar.tsx`, `src/builder/os2/os2-mobile-actions-modal.tsx`, `src/builder/os2/os2-tool-body.tsx` (`gridSize`), `src/builder/use-builder-shortcuts.ts` (`G`, `Cmd/Ctrl+Z/Y`, zoom)
- **Duplicated coordinate helpers (7 sites)**: `src/builder/canvas-node.tsx` (L528, L585, L659, L711), `src/builder/editable-text.tsx` (L305), `src/builder/utils/editable-button.tsx` (L181), `src/builder/editable-icon.tsx` (L100)

## Root Causes of Inaccuracy

1. **7 duplicate coordinate conversions** compute `cRect.width / frame.offsetWidth || 1` ad-hoc while UI chrome uses `canvasVisualScale` with mismatched clamps (`0.25..2` in `SnapLinesOverlay` vs `0.3..2` in `CanvasNode`), causing subpixel scale divergence.
2. **Mid-drag scroll drift**: `startMove` snapshots `clientX/Y` and `baseCoords` at pointerdown, so scrolling `workspaceRef` during drag shifts `#builder-canvas` without updating the pointer delta.
3. **Unflushed final rAF on drop**: `handlePointerUp` (`canvas-node.tsx:962`) calls `cancelAnimationFrame` without flushing `latestMoveEvent`, dropping the last pointer move before store commit.
4. **Mid-transition bounds capture**: `CanvasNode` animates `transform` for `150ms` when `!isBusy`, while `reportBounds` fires after `50ms`, recording mid-animation coordinates into `elementBounds`.
5. **Stale & mismatched bounds**: `reportBounds` never re-runs on breakpoint switch, zoom change, or sibling reflow; `calculateSnapping` mixes integer `offsetWidth/Height` for the active node with fractional `elRect / scale` for siblings.
6. **Drag ignores `gridSize` and visual columns**: `calculateSnapping` never snaps dragged nodes to `gridSize` (4/8/16px) or the 12/4-col overlay rendered by `SnapLinesOverlay`.
7. **Broken resize snapping**: `snapResizeRect` rounds `width/height` unconditionally (not within a threshold) instead of snapping canvas edges to grid/siblings; `computeCornerResize` (`scale`) computes `snappedWidth` without applying it; `resize` uses a `0.5px` threshold.
8. **Float drift & inconsistent rounding**: free drag (`!snapEnabled || Alt`) rounds offsets to integers, whereas snapped drag stores raw unrounded floats (`snappedX - baseCoords.x`) with no epsilon normalization.
9. **Fixed logical snap threshold**: `SNAP_THRESHOLD = 6` ignores `canvasVisualScale`, feeling too tight at desktop fit zoom (~2.1 screen px) and overly sticky when zoomed in.
10. **Strict `<` drops simultaneous guides**: `checkX`/`checkY` use strict `<` without epsilon, emitting at most one full-canvas X and Y line instead of finite aligned spans across all co-aligned edges.
11. **Stale measurement lines & missing axis overlap**: equidistant gap loop (`snapping.ts:203-317`) pushes lines before finding the minimum diff (leaking losing gaps and suppressing edge lines at L325) and never checks perpendicular overlap with the dragged node.
12. **Desktop→Mobile coordinate bleed**: `CanvasNode` (L286-313) and store getters inherit `desktop` `positions`/`sizes` in `mobile` preview, whereas storefront `MobileLayoutStyles` does not—causing 1920px offsets to leak onto the 375px canvas.
13. **Hot-path re-renders & listener thrashing**: `applyMove` writes `activeSnapLines` to Zustand and updates 5 React states every rAF, forces multiple `getBoundingClientRect` reflows per frame, and `elementBounds`/`isMoving` in the `useEffect` deps tear down `document` pointer listeners mid-drag.
14. **Arrow-nudge history spam**: `CanvasNode` keydown nudge commits `updatePosition` on every repeat event (no batching), filling the 50-step `zundo` stack and triggering full-state `JSON.stringify` equality checks.

## Coordinate & Snap Contracts

- **Canonical logical canvas space (design px)**:
  - **Desktop**: `DESIGN_WIDTH = 1920`, `CONTENT_FRAME_WIDTH = 1168`, `BUILDER_CANVAS_WIDTH = 1200`, `totalVisualScale = (1200 / 1920) * (calculatedZoom / 100)`.
  - **Mobile**: `MOBILE_DESIGN_WIDTH = 375`, `CONTENT_FRAME_WIDTH_MOBILE = 375`, `totalVisualScale = calculatedZoom / 100`.
  - **CSS transform**: `#builder-canvas` is `width: ${logicalCanvasWidth}px` with `transform-origin: top left; transform: scale(totalVisualScale)`.
- **Persisted geometry storage (`OS2CanvasLayoutOverlay` & `useBuilderStore`)**:
  - `positions[id][bp] = { x: number, y: number }` — CSS `translate(x px, y px)` displacement from natural flow slot in logical design px (`desktop` and `mobile` are strictly independent; mobile must NOT fall back to desktop `positions`/`sizes` when rendering or dragging).
  - `sizes[id][bp] = { width?: number, height?: number, fontScale: number }` — authored box size in logical design px (`fontScale` unitless multiplier).
  - `elementBounds[id][bp] = { x, y, width, height }` — transient editor-only `#builder-canvas`-origin rects in logical design px (excluded from `zundo` history and OS2 persistence).
- **Precision rules (to enforce in Chunks 2–3)**:
  - Single client↔canvas conversion using live `#builder-canvas` rect + `totalVisualScale` (compensating for scroll).
  - Zoom-normalized snap threshold: `logicalThreshold = screenThresholdPx / effectiveScale` (clamped).
  - Epsilon (`1e-4`) tie-breaking for co-aligned guides; snap output normalized to integer/0.5px precision only at commit boundary, never incrementally accumulated.
  - Guide overlay driven imperatively (off Zustand `pointermove` path); single atomic history commit per drag, resize, or debounced nudge burst.
- **Test runner (already available, zero new deps)**:
  - `node --experimental-strip-types --import ./scripts/test-loader.mjs --test tests/snap-guides-precision.test.ts`
  - Regression check: `node --experimental-strip-types --import ./scripts/test-loader.mjs --test tests/text-box-autofit.test.ts`
- **Chunk 2 files**: create `src/builder/utils/canvas-coordinates.ts`, refactor `src/builder/utils/snapping.ts`, create `tests/snap-guides-precision.test.ts`.
- **Chunk 3 files**: modify `src/builder/canvas-node.tsx`, `src/builder/utils/snap-lines-overlay.tsx`, `src/builder/store/use-builder-store.ts`, `src/builder/os2/os2-theme-editor.tsx`, `src/builder/editable-text.tsx`, `src/builder/utils/editable-button.tsx`, `src/builder/editable-icon.tsx`.

## Chunk 2 Exported API & Test Command

- **`src/builder/utils/canvas-coordinates.ts`** (pure floating-point, zero DOM/React):
  - `resolveSafeScale(scale: number, fallback?: number): number`
  - `resolveCanvasScale(canvasRect: DomRectLike, logicalWidth: number, fallbackScale?: number): number`
  - `createCanvasMetrics(canvasRect: DomRectLike, scale: number, options?: CanvasMetricsOptions): CanvasMetrics`
  - `measureCanvasMetrics(canvasElement: CanvasElementLike, fallbackScale?: number): CanvasMetrics`
  - `clientToCanvasPoint(clientX: number, clientY: number, metrics: CanvasMetrics): CanvasPoint`
  - `canvasToClientPoint(point: CanvasPoint, metrics: CanvasMetrics): CanvasPoint`
  - `clientDeltaToCanvasDelta(deltaX: number, deltaY: number, metrics: Pick<CanvasMetrics, "scale" | "scaleX" | "scaleY">): CanvasPoint`
  - `domRectToCanvasRect(domRect: DomRectLike, metrics: CanvasMetrics): CanvasRect`
- **`src/builder/utils/snapping.ts`** (`EPSILON = 0.01`, pure TS strict, zero DOM/React/store):
  - `roundRect(rect: CanvasRect): CanvasRect`
  - `snapRect(movingRect: CanvasRect, otherRects: readonly SnapRectInput[], containerRect: CanvasRect | null, options: SnapOptions, prevLock?: SnapLockState | null): SnapRectResult`
  - `snapResizeRect(movingRect: CanvasRect, activeEdges: ResizeActiveEdges, otherRects: readonly SnapRectInput[], containerRect: CanvasRect | null, options: SnapOptions, prevLock?: SnapLockState | null): SnapResizeResult` (plus legacy 1-arg overload `snapResizeRect(params: SnapResizeRectParams): SnapResizeRectResult` and `calculateSnapping(...)` adapter until Chunk 3)
- **Verified test command**:
  - `node --experimental-strip-types --import ./scripts/test-loader.mjs --test tests/snap-guides-precision.test.ts tests/text-box-autofit.test.ts` (32/32 passing)

## File-by-File Summary

- `src/builder/utils/canvas-coordinates.ts` (created): Single canonical pure floating-point client↔canvas coordinate and `DOMRect` converter (`clientToCanvasPoint`, `domRectToCanvasRect`, `measureCanvasMetrics`, `canvasToClientPoint`, `clientDeltaToCanvasDelta`).
- `src/builder/utils/snapping.ts` (refactored): Pure strict-TS smart-snap engine (`EPSILON = 0.01`, zero DOM/React/`any`) implementing `snapRect` (zoom-scaled engage/release hysteresis, element > container > grid tie-breaking, equal spacing, full post-snap guides, single final round) and `snapResizeRect` (dragged-edge-only snapping + sibling width/height matching).
- `tests/snap-guides-precision.test.ts` (created): 16 unit tests covering coordinate conversions, exact alignment, threshold/epsilon bounds, 50%/200% zoom scaling, tie-breaking, multi-guide spans, equal spacing, sticky hysteresis, edge/size resize snapping, and `snapEnabled: false`.
- `src/builder/utils/snap-lines-overlay.tsx` (modified): Imperative `SnapOverlayHandle` (`setGuides`/`clear`) + `snapOverlayController` scheduled via `requestAnimationFrame` with DPR-aligned 1px `#BC5633` `<canvas>` lines, solid-surface `tabular-nums` spacing/size badges, and zero React `setState` on `pointermove`.
- `src/builder/canvas-node.tsx` (modified): Wired canonical pointer capture, single-snapshot `otherRects`/`containerRect` on `pointerdown`, non-accumulating `startRect + (pointerNow - pointerStart)` drag/resize math, live `Alt`/`Ctrl`/`Cmd` bypass & `Shift` axis lock, final-rAF drop flush, 1 history commit per drag/resize/debounced arrow-nudge burst, and strict Desktop/Mobile geometry isolation.
- `src/builder/store/use-builder-store.ts` (modified): Removed Desktop→Mobile fallback in `getSize`/`getPosition` to prevent 1920px offsets leaking onto the 375px canvas, and deduplicated no-op `updateElementBounds` writes.
- `src/builder/os2/os2-theme-editor.tsx` (modified): Wired `snapOverlayRef` to `<SnapLinesOverlay />` and cleared active guides + synced `activeBreakpoint` synchronously on Desktop/Mobile and page switches.
- `src/builder/editable-text.tsx`, `src/builder/utils/editable-button.tsx`, `src/builder/editable-icon.tsx` (modified): Replaced the 3 remaining ad-hoc coordinate math sites with `measureCanvasMetrics` + `domRectToCanvasRect` + `roundRect`.

## Manual Browser Checklist

- [ ] **Desktop vs Mobile preview toggle + drag accuracy**: Drag an element on Desktop, switch to Mobile (`375px`), confirm Desktop offsets/sizes do not bleed onto Mobile, drag on Mobile, and switch back to Desktop verifying both breakpoints retain exact independent positions.
- [ ] **Zoom at 50%, 100%, and 200%**: Drag elements near sibling edges at `50%`, `100%`, and `200%` zoom; verify snap engagement feels constant (~6 screen px) and `#BC5633` guide strokes stay razor-sharp 1px without blur.
- [ ] **Sticky snap release (no flicker)**: Engage an edge snap within ~6px, slowly pull 7–9px away (confirm element holds cleanly without flickering), then pull past ~10px to confirm clean release.
- [ ] **Equal spacing (centered & adjacent)**: Place an element centered between 2 horizontally/vertically aligned neighbors, and adjacent to a pair of neighbors; verify exact equal-gap snap and crisp solid `#BC5633` `tabular-nums` distance badges (e.g. `24px`).
- [ ] **Resize edge snap + sibling width/height matching**: Drag `n`/`s`/`e`/`w` and corner handles; confirm opposite edges never drift, dragged edges snap to sibling/container edges, and matching a sibling's width or height snaps with clean `W ...px` / `H ...px` badges.
- [ ] **Modifiers & keyboard nudging**: Hold `Alt` or `Ctrl`/`Cmd` mid-drag to verify snap disables and guides clear live; hold `Shift` to lock horizontal/vertical axis; press `Arrow` (`1px`) and `Shift+Arrow` (`10px`) on a selected node (and confirm inputs/`contentEditable` are skipped and page does not scroll).
- [ ] **Touch emulation in DevTools**: Enable touch device emulation, drag a selected element via drag handle or body, and confirm wider touch snap/release thresholds (~10px / ~14px) and reliable pointer capture.
- [ ] **`showGrid`, `snapEnabled`, & Undo/Redo single-step**: Toggle `showGrid` (column + `gridSize` snapping) and `snapEnabled` off (zero snapping, zero guides); perform one drag, one resize, and one arrow-nudge burst, then press `Cmd/Ctrl+Z` / `Cmd/Ctrl+Shift+Z` to confirm each gesture is exactly one history entry.
