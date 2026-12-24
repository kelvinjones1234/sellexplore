# Text Selection Box Corner Scaling

Tracks implementation of proportional corner-handle (`nw`, `ne`, `sw`, `se`) text & box scaling while preserving side handles (`e`, `w`) for width reflow and top/bottom (`n`, `s`) for height/auto-fit.

## Progress

- [x] **Chunk 1 — Pure Corner-Scale Math, Unit Tests & Builder Wiring**
  - [x] `docs/text-corner-scaling.md` — plan & file map
  - [x] `src/storefront-core/text-corner-scale.ts` — pure `computeCornerScaledTextRect` + rich-text child scale helpers
  - [x] `src/builder/utils/selection-resize.ts` — `computeTextCornerScaleFrame`, `resolveCornerScaleStartRect`, `buildAtomicGeometryPatch`
  - [x] `src/builder/store/use-builder-store.ts` — atomic `updateGeometry` typography commit (1 Undo/Redo entry, Desktop/Mobile isolated)
  - [x] `src/builder/store/node-runtime-registry.ts` — transient `liveFontSize` metric for real-time toolbar/inspector sync
  - [x] `src/builder/canvas-node.tsx` — `cornerMode="text-scale"` corner drag pipeline, snap integration, solid `tabular-nums` HUD readout, single history commit
  - [x] `src/builder/editable-text.tsx` — `getCornerScaleSnapshot`, live authored `fontSize`/unitless `lineHeight` ceiling for `useTextBoxAutofit`, rich-text child scaling
  - [x] `src/builder/quick-bar/element-quick-bar.tsx`, `src/builder/panels/inspector-panel.tsx`, `src/builder/panels/text-panel.tsx` — real-time `liveFontSize` display
  - [x] `tests/text-corner-scaling.test.ts` — unit tests (4 corners, anchor lock, clamp sync, snap, zero drift, rich-text spans, single-entry undo/redo)
- [x] **Chunk 2 — Live Storefront Parity, Edge Cases & Polish**
  - [x] Audited auto-fit harmony, 4-corner anchor lock, side vs corner separation, live storefront overlay parity, and guardrail grep (0 `any`/`backdrop-blur`/alpha washes/`transition-all`)
  - [x] Aligned toolbar/inspector font-size steppers to `[8, 160]` (`element-quick-bar.tsx`, `inspector-panel.tsx`, `text-panel.tsx`) and added auto-fit harmony, side/top-bottom separation, and storefront parity tests (`tests/text-corner-scaling.test.ts`)
  - [x] Verified 57/57 unit tests, `npx tsc --noEmit`, `npm run lint`, and `npm run build`

## Contracts

- **Frame math**: Every frame computes from `startRect` + `startFontSizePx` + `(pointerNow - pointerStart)` (zero incremental accumulation).
- **Clamp lock**: `nextFontSizePx = clamp(round1(startFontSizePx * rawScale), 8, 160)`; `effectiveScale = nextFontSizePx / startFontSizePx`; box `width`/`height` lock to `effectiveScale`.
- **Anchors**: `nw` locks bottom-right, `ne` locks bottom-left, `sw` locks top-right, `se` locks top-left.
- **Snapping**: `snapResizeRect` snaps dragged edges first, derives one uniform `snappedScale`, and routes back through `computeCornerScaledTextRect`.
- **History & Breakpoints**: Single `updateGeometry` commit on `pointerup` = 1 `zundo` entry scoped to `activeBreakpoint`.
- **UI**: Solid surfaces only on HUD/toolbar badges (zero `backdrop-blur`, zero alpha washes, zero `transition-all`, `tabular-nums`).

## Verification Command

```bash
node --experimental-strip-types --import ./scripts/test-loader.mjs --test tests/text-corner-scaling.test.ts tests/selection-box-resize.test.ts tests/text-box-autofit.test.ts tests/snap-guides-precision.test.ts
```

## Manual Browser Checks

1. **All 4 corners outward & inward**: Drag `nw`, `ne`, `sw`, and `se` outward/inward on a text element; confirm font size and box dimensions scale smoothly in lockstep, the opposite corner stays pinned to the exact pixel, and the HUD badge + toolbar/inspector font size (`tabular-nums`) update live without auto-fit shrinking the enlarged text back.
2. **Min/Max clamp stop**: Drag a corner handle far inward (`8px`) and far outward (`160px`); confirm both text and box stop together at the exact min/max bounds with zero box pull-away and zero opposite-corner drift.
3. **Side & top/bottom separation**: Drag `e`/`w` handles and confirm text wraps/reflows without changing `fontSize`; drag `n`/`s` handles and confirm height auto-fit and minimum-size clamping remain intact.
4. **Undo/Redo single-step**: Complete one corner-scale drag, press `Cmd/Ctrl+Z`, and confirm a single Undo step reverts both box rect and `fontSize` together; press `Cmd/Ctrl+Shift+Z` to confirm Redo restores both.
5. **Save & live storefront parity**: Save the theme (testing independent Desktop and Mobile overrides), open the public storefront, and confirm the corner-scaled `fontSize`, unitless `lineHeight`, and box dimensions render identically to the builder.

## Fixed-Slot Wrapper (Zero Sibling Reflow & Zero Post-Drag Jump)

- **Root Cause**: Scaling `fontSize`/`lineHeight` inside a decoupled text node resized its invisible flow placeholder (`slotContent` / `DecoupledNode` placeholder) inside parent `flex-col` / `justify-center` / `items-center` containers. That expanded the outer wrapper in CSS flow—pushing neighboring elements away and shifting the flex origin—so anchoring the resized element widened the gap between adjacent elements (or jumped on `pointerup`).
- **Fix**:
  1. Added optional breakpoint-scoped `baseSlots?: Record<string, { desktop?: { width: number; height: number }; mobile?: { width: number; height: number } }>` to `OS2CanvasLayoutOverlay` (`os2.types.ts`), sanitized in `os2-normalizer.ts`, bridged via `CANVAS_OVERLAY_KEYS` (`os2-store-bridge.ts`), and stored/reset atomically in `use-builder-store.ts` & `buildAtomicGeometryPatch` (`selection-resize.ts`).
  2. On an element's first resize or move on a given breakpoint, `CanvasNode` snapshots its untouched outer flow dimensions into `baseSlots[id][breakpoint]` (same single Undo/Redo entry) and locks the outer wrapper strictly to `width: baseSlot.width; height: baseSlot.height; position: relative; flexShrink: 0` while omitting the expanding placeholder. The inner box stays `position: absolute; top: 0; left: 0; transform: translate(x, y)` on an immovable origin with simplified opposite-corner math and zero sibling reflow.
  3. Mirrored the exact fixed-slot outer wrapper in `DecoupledNode`, `LiveCanvasText`, `LiveCanvasButton`, and `StorefrontIcon` (with graceful fallback when legacy saved layouts lack `baseSlots`), cleared `baseSlots[id][breakpoint]` on geometry reset, and updated `hero-section.tsx` overflow rules to avoid clipping expanded elements while preventing horizontal mobile overflow (`overflow-x-clip`).
