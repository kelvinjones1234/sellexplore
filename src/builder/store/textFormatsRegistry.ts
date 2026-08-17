// A tiny non-React registry of the *effective* text formats each canvas node is
// currently rendering. Text nodes carry default weight/style/decoration through
// their component's style (e.g. a default-bold hero headline), which is not
// reflected in `state.textFormats`. Nodes publish their effective formats after
// commit; the text-edit toolbar subscribes via useSyncExternalStore so its
// B/I/U buttons mirror what is actually on the canvas.

import type React from "react";

export type FormatListener = () => void;

const cache = new Map<string, string[]>();
const listeners = new Set<FormatListener>();

function same(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

export function setEffectiveFormats(id: string, formats: string[]): void {
  const prev = cache.get(id);
  if (prev && same(prev, formats)) return;
  cache.set(id, formats);
  for (const l of listeners) l();
}

export function getEffectiveFormats(id: string): string[] {
  return cache.get(id) ?? [];
}

export function subscribeEffectiveFormats(listener: FormatListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// The default formats a node renders when no persisted textFormats exists.
// Headings are bold via the browser's user-agent style; default-bold text and
// buttons declare it through their `style` prop. Mirrors the storefront's
// `resolveTextStyles` defaults so the toolbar matches the storefront too.
export function deriveStyleFormats(
  style: React.CSSProperties | undefined,
  isHeading = false,
): string[] {
  const out: string[] = [];
  const fw = style?.fontWeight;
  if (fw != null) {
    const numeric = typeof fw === "number" ? fw : parseFloat(fw);
    if (fw === "bold" || (Number.isFinite(numeric) && numeric >= 600)) {
      out.push("bold");
    }
  } else if (isHeading) {
    out.push("bold");
  }
  if (style?.fontStyle === "italic") out.push("italic");
  if (
    typeof style?.textDecoration === "string" &&
    style.textDecoration.includes("underline")
  ) {
    out.push("underline");
  }
  return out;
}