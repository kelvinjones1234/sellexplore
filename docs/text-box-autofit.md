# Text Box Auto-Fit & Minimum-Size Clamping (OS 2.0)

## Progress

- [x] **Chunk 1 — Targeted Audit & Plan Doc**
  - [x] `docs/text-box-autofit.md`
- [x] **Chunk 2 — Pure Autofit, Min-Size Clamp & Resize-Anchor Math + Unit Tests**
  - [x] `src/storefront-core/text-box-autofit.ts`
  - [x] `src/builder/utils/snapping.ts` (`snapResizeRect` integrated in Chunk 3; `clampResizedRectToMinSize` exported in `text-box-autofit.ts`)
  - [x] `tests/text-box-autofit.test.ts`
- [x] **Chunk 3 — Builder Resize Clamping & Runtime Autofit Integration**
  - [x] `src/storefront-core/text-box-autofit.ts` (`measureMinimumRequiredWidth`)
  - [x] `src/builder/utils/snapping.ts` (`snapResizeRect`)
  - [x] `src/storefront-core/use-text-box-autofit.ts`
  - [x] `src/builder/canvas-node.tsx`
  - [x] `src/builder/editable-text.tsx`
  - [x] `src/storefront-core/os2/canvas-primitives.tsx`
- [x] **Chunk 4 — Live Storefront Parity & End-to-End Verification**
  - [x] `src/storefront-core/os2/canvas-primitives.tsx`
  - [x] `src/storefront-core/layout-utils.ts` (verified compatible with fixed-height mobile rules)
  - [x] `tests/text-box-autofit.test.ts` (parity & regression cases)

## Frozen Text & Resize File Map

- **Text entry & live storefront renderer**: `src/storefront-core/os2/canvas-primitives.tsx` (`OS2CanvasText`, `LiveCanvasText`), `src/storefront-core/decoupled-node.tsx` (`DecoupledNode`), `src/storefront-core/use-scaled-text-style.ts` (`useScaledTextStyle`), `src/storefront-core/layout-utils.ts` (`resolveTextStyles`, `resolveSpatialStyles`, `MobileLayoutStyles`).
- **Builder text wrapper**: `src/builder/editable-text.tsx` (`EditableText`, injected into `OS2CanvasText` via `editorContext.renderCanvasText` in `src/builder/os2/os2-theme-editor.tsx`). Note: `src/storefront-core/os2/editable-primitives.tsx` (`OS2EditableText`) is non-resizable inline block text (no `CanvasNode`).
- **Selection box & 8 resize handles (`n,s,e,w,ne,nw,se,sw`)**: `src/builder/canvas-node.tsx` (`CanvasNode`, `computeCornerResize`, `computeEdgeResize`, `startResize`, `applyMove`, `handlePointerUp`).
- **Snap integration**: `src/builder/utils/snapping.ts` (`calculateSnapping` for drag-move only; `snapResizeRect` does not exist yet — resize currently snaps via grid-step `snapValue` in `src/builder/canvas-node.tsx`).
- **Authored typography state & persistence**:
  - Store: `src/builder/store/use-builder-store.ts` (`fontSize`, `lineHeight`, `sizes`, `positions`, `updateFontSize`, `updateLineHeight`).
  - Bridge & schema: `src/builder/os2/os2-store-bridge.ts` (`CANVAS_OVERLAY_KEYS`, `projectOS2PageIntoFlatSlices`, `packFlatSlicesIntoOS2Containers`), `src/templates/os2.types.ts` (`OS2CanvasLayoutOverlay`).
  - Editors: `src/builder/floating-quick-bar.tsx`, `src/builder/panels/inspector-panel.tsx`, `src/builder/panels/text-panel.tsx`.
  - Runtime toolbar metrics: `src/builder/store/node-runtime-registry.ts` (`setNodeRuntimeMetrics`).
- **Undo/redo commit**: `useBuilderStore` (`zundo` `temporal` middleware, `limit: 50`, transient UI excluded in `partialize`). `CanvasNode` commits a single history entry on `pointerup` via `updateGeometry` (when `offsetX`/`offsetY` change) or `updateSize` (dimensions/scale only). Wired via `useBuilderStore.temporal` in `src/builder/os2/os2-theme-editor.tsx` and `src/builder/use-builder-shortcuts.ts`.

## Integration Plan

- **Keep authored typography immutable**:
  - Authored `fontSize` and `lineHeight` live exclusively in `useBuilderStore` (`fontSize[id][bp]`, `lineHeight[id][bp]`) and persist to `OS2CanvasLayoutOverlay` via `os2-store-bridge.ts`.
  - Runtime autofit MUST NEVER call `updateFontSize`, `updateLineHeight`, or mutate `OS2CanvasLayoutOverlay`.
  - `EditableText` continues reporting authored `fontSize` / `lineHeight` to `setNodeRuntimeMetrics` so the inspector and floating bar display authored values even while visually shrunk.
- **Runtime fitted DOM attachment (builder + live storefront parity)**:
  - `EditableText` (builder) and `LiveCanvasText` (storefront) both consume the shared `useTextBoxAutofit` hook when explicit box dimensions (`width` and/or `height`) constrain the node.
  - When text overflows the constrained box (`scrollWidth > clientWidth` or `scrollHeight > clientHeight`), the solver first tightens `lineHeight` down to a readable floor (if needed) and then binary-searches `--text-fit-scale` in `[minScale, 1]` to compute fitted `fontSize` (clamped to a readable minimum px floor) and fitted `lineHeight`, applying them only to rendered DOM inline styles (`--text-fit-scale`, `fontSize`, `lineHeight`) with `overflow: hidden` / `box-sizing: border-box` guardrails.
  - Both `LiveCanvasText` and `EditableText` honor explicit box `height` consistently (removing `minHeight`-only expansion when a fixed height box is authored).
- **Minimum-size clamping, opposite-edge anchoring & snap cooperation**:
  - Replace hardcoded `24px` height minimum in `computeEdgeResize` with dynamic content-aware `minWidth` / `minHeight` computed at minimum readable fitted font/line-height (plus padding/borders) from `text-box-autofit.ts`.
  - Apply grid or edge resize snapping (`snapValue` / `snapResizeRect`) to the raw candidate edge first; reject or clamp any snapped dimension that violates `[minWidth, maxWidth]` or `[minHeight, maxHeight]`.
  - Derive `offsetX` / `offsetY` strictly from the *final clamped* `width` / `height` (`offsetX = origin.offsetX - (finalWidth - origin.width)` for `w`/`nw`/`sw`, `offsetY = origin.offsetY - (finalHeight - origin.height)` for `n`/`ne`/`nw`, or half-delta in `centerMode`) so opposite right/bottom edges stay locked when hitting min-size limits.
  - Continue committing once on `pointerup` via `updateGeometry` / `updateSize` for single-step undo/redo.
- **Rich text / multi-size children scaling**:
  - Today `OS2CanvasText` / `EditableText` render plain text strings (`richtext` settings use `<textarea>`), with no mixed-size spans yet.
  - Setting `--text-fit-scale` on the fitted text root (and proportionally scaling any descendant elements carrying explicit inline `fontSize` via `calc(<authoredPx> * var(--text-fit-scale, 1))` or `em`-relative inheritance) ensures future rich-text / nested spans shrink uniformly without losing relative hierarchy.

## Test Runner & Module Paths

- **Existing test runner (zero new packages)**:
  `node --experimental-strip-types --import ./scripts/test-loader.mjs --test tests/text-box-autofit.test.ts`
- **Planned autofit module**: `src/storefront-core/text-box-autofit.ts`
- **Planned React hook**: `src/storefront-core/use-text-box-autofit.ts`
- **Planned unit tests**: `tests/text-box-autofit.test.ts`

## Chunk 2 Exported Signatures (`src/storefront-core/text-box-autofit.ts`)

- `TEXT_AUTOFIT_CONFIG: Readonly<TextAutofitConfig>` (`MIN_LINE_HEIGHT: 0.9`, `MIN_FONT_SIZE_PX: 8`, `MAX_BINARY_SEARCH_ITERATIONS: 12`, `FIT_TOLERANCE_PX: 0.5`, `DEFAULT_LINE_HEIGHT: 1.4`, `DEFAULT_FONT_SIZE_PX: 16`)
- `solveTextAutofit(params: SolveTextAutofitParams, measureFits: MeasureFitsFn): TextAutofitResult`
- `fitTextElementToBox(boxEl: AutofitBoxElement, contentEl: AutofitContentElement, authored: AuthoredTextStyle, config?: Partial<TextAutofitConfig>): TextAutofitResult`
- `measureMinimumRequiredHeight(_boxEl: AutofitBoxElement, contentEl: AutofitContentElement, authored: AuthoredTextStyle, config?: Partial<TextAutofitConfig>): number`
- `measureMinimumRequiredWidth(_boxEl: AutofitBoxElement, contentEl: AutofitContentElement, authored: AuthoredTextStyle, config?: Partial<TextAutofitConfig>): number`
- `clampResizedRectToMinSize(startRect: AutofitRect, candidateRect: AutofitRect, activeEdges: ResizeActiveEdges, minWidth: number, minHeight: number): AutofitRect`
- `createRafFitScheduler(env?: RafSchedulerEnvironment): RafFitScheduler`
- Exported types: `TextAutofitConfig`, `SolveTextAutofitParams`, `TextAutofitResult`, `MeasureFitsFn`, `AuthoredTextStyle`, `AutofitBoxElement`, `AutofitStyleDeclaration`, `AutofitStyledElement`, `AutofitContentElement`, `AutofitRect`, `ResizeActiveEdges`, `RafSchedulerEnvironment`, `RafFitScheduler`

## Resize Hook Integration Summary

- **8 Resize Handles (`src/builder/canvas-node.tsx` + `src/builder/utils/snapping.ts`)**: `CanvasNode` routes all 8 handles (`n, s, e, w, ne, nw, se, sw`) through `snapResizeRect` (grid snapping with opposite-edge anchoring) and `clampResizedRectToMinSize` using dynamic `measureMinSize(candidateWidth)` bounds. Top/left handles (`n, ne, nw, w, sw`) derive `offsetX`/`offsetY` from the final clamped rect so opposite edges stay locked at the floor. Fixed-height horizontal drags (`e`/`w`) binary-search the minimum width that fits inside the fixed height. Pointer moves are `rAF`-throttled, calling `onResizeFrame` each frame and committing once on `pointerup` via `updateGeometry` / `updateSize` for single-step Undo/Redo.
- **Builder Text Editor (`src/builder/editable-text.tsx` + `src/storefront-core/use-text-box-autofit.ts`)**: `EditableText` passes `cornerMode="free"`, `measureMinSize`, and `onResizeFrame` into `CanvasNode` and mounts `useTextBoxAutofit` against an `overflow: hidden; box-sizing: border-box` box wrapper and the visible text tag. Authored `fontSize` and `lineHeight` stay immutable in `useBuilderStore` and are reported unchanged to `setNodeRuntimeMetrics`; autofit writes fitted `lineHeight`, `fontSize`, and `--text-fit-scale` strictly to live DOM styles (restoring/removing overrides whenever `scale === 1` and line-height is unshrunk) via `ResizeObserver`, `document.fonts`, inline edit/paste handlers, and a `rAF` scheduler.
- **Live Storefront Parity (`src/storefront-core/os2/canvas-primitives.tsx` + `src/storefront-core/layout-utils.ts`)**: `LiveCanvasText` wraps text inside `<span ref={contentRef}>` with matching wrapping rules (`overflow-wrap: break-word`, `word-break: break-word`, `pre-wrap`) inside the explicit-size `overflow: hidden; box-sizing: border-box` box element and consumes the same `useTextBoxAutofit` hook. `resolveAuthored` reads computed authored typography from the untouched outer `<Tag>` (honoring desktop styles, `useScaledTextStyle`, and `MobileLayoutStyles` media queries) and re-fits on Desktop <-> Mobile viewport switches.

## Tweakable Constants

Defined in `src/storefront-core/text-box-autofit.ts` (`TEXT_AUTOFIT_CONFIG`):

| Constant | Default | Controls |
| --- | --- | --- |
| `MIN_LINE_HEIGHT` | `0.9` | Stage-1 line-height compression floor before font-size shrinking begins. |
| `MIN_FONT_SIZE_PX` | `8` | Stage-2 minimum readable font-size floor (px) and minimum-box clamp floor. |
| `MAX_BINARY_SEARCH_ITERATIONS` | `12` | Precision / iteration cap for Stage-1 (`lineHeight`) and Stage-2 (`fontSizePx`) binary searches. |
| `FIT_TOLERANCE_PX` | `0.5` | Sub-pixel slack (px) when comparing `scrollWidth`/`scrollHeight` against `clientWidth`/`clientHeight`. |
| `DEFAULT_LINE_HEIGHT` | `1.4` | Fallback unitless line-height used when authored `lineHeight` is `"normal"` or unspecified. |
| `DEFAULT_FONT_SIZE_PX` | `16` | Fallback authored font-size (px) when neither explicit nor computed font-size is available. |

Related resize/snap constants:
- `src/builder/canvas-node.tsx`: `DRAG_THRESHOLD_PX = 4` (move activation threshold), default `minWidth = 60`, `24` (fallback minimum height px for empty/non-text nodes).
- `src/builder/utils/snapping.ts`: `SNAP_THRESHOLD = 6` (drag-move magnetic snap threshold).

## Manual Browser Checks

1. **Top vs bottom handle clamp**: Shrink a text box using `s` until text reaches `MIN_FONT_SIZE_PX` (`8px`) and stops shrinking; repeat using `n` (and `nw`/`ne`) and confirm the bottom edge stays strictly anchored without shifting downward when hitting the floor.
2. **Narrow width wrap**: Drag `e` and `w` narrower on a fixed-height text box; confirm text wraps, tightens `lineHeight` first, then shrinks `fontSize`, and stops narrowing at the fixed-height floor with the opposite horizontal edge locked (on `w`).
3. **Grow-back restoration**: After aggressive shrinking, drag the box larger in steps; confirm `fontSize` restores to authored size first, then `lineHeight` relaxes back to authored line-height with zero drift across repeated shrink -> grow -> shrink cycles, while the inspector/toolbar always displays the authored values.
4. **Long unbreakable word**: Enter a long unbreakable token (e.g. `Supercalifragilisticexpialidocious`), shrink width and height, and verify clean wrapping/shrinking inside the box with `overflow: hidden` preventing spillover on both builder canvas and live storefront.
5. **Rich text mixed sizes**: With nested spans carrying distinct font sizes inside a constrained text box, shrink and expand the box and verify proportional scaling via `--text-fit-scale` / `data-authored-font-size` and exact restoration when grown back.
6. **Empty text**: Clear all text in a constrained box; verify no errors, authored font-size/line-height remain intact, and the box still respects the fallback `24px` min-height / `minWidth` bounds.
7. **Undo/Redo**: Resize a text box smaller so autofit shrinks the text, press Undo (`Cmd/Ctrl+Z`) and Redo (`Cmd/Ctrl+Shift+Z`); verify a single history step restores both previous geometry and exact refitted typography.
8. **Desktop vs Mobile preview**: Switch between Desktop and Mobile previews in the builder (and resize the live storefront across `768px`); verify per-breakpoint box sizes and authored typography refit immediately with matching wrapping and clipping.
