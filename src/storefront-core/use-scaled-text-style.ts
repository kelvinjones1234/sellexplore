"use client";

import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  LayoutBreakpoint,
  LayoutShape,
  resolveContent,
  resolveFontScale,
} from "./layout-utils";

// Subscribes to a viewport media query without synchronously setting state
// inside an effect (the react-hooks/set-state-in-effect-safe pattern).
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (callback: () => void) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", callback);
      return () => mq.removeEventListener("change", callback);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}

// Mirrors the canvas's EditableText computation: effectiveFontSize =
// activeCustomFontSize ?? (measuredBase × fontScale). The storefront must
// produce the same result — a scaled heading must wrap on the same lines as
// the canvas. `transform: scale()` is not equivalent: it renders glyphs
// larger while the layout box stays at the unscaled size, so line-breaks
// diverge. This hook measures the element's own computed font-size (the
// class-driven base, already breakpoint-aware via container queries) and
// returns a style whose font-size is base × fontScale.
//
// Breakpoint: the storefront sections are full-width containers clamped to
// the 1200px design frame, so the container-query `md` breakpoint (768)
// activates at viewport < 768px — the same window MobileLayoutStyles uses.
export function useScaledTextStyle<T extends HTMLElement = HTMLElement>(
  layout: LayoutShape | null | undefined,
  id: string,
  baseStyle: React.CSSProperties,
  breakpointOverride?: LayoutBreakpoint,
): { ref: React.RefCallback<T>; style: React.CSSProperties } {
  const currentRef = useRef<T | null>(null);
  const [fontSize, setFontSize] = useState<string | undefined>(undefined);
  const appliedRef = useRef(1);

  const isMobile = useMediaQuery("(max-width: 767.98px)");
  const breakpoint: LayoutBreakpoint =
    breakpointOverride ?? (isMobile ? "mobile" : "desktop");
  const fontScale = resolveFontScale(layout, id, breakpoint) ?? 1;

  // The base font-size is class-driven and breakpoint-aware (container
  // queries), so it can only be read from the mounted element. Measure inside
  // a ResizeObserver callback — like the canvas's EditableText probe — rather
  // than synchronously in the effect, and re-measure whenever the container
  // resizes (viewport changes drive the container breakpoints).
  useLayoutEffect(() => {
    const el = currentRef.current;
    if (!el) return;

    const measure = () => {
      if (!el.isConnected) return;

      // Mirrors EditableText: an explicit custom font-size wins over fontScale.
      if (baseStyle.fontSize != null) {
        appliedRef.current = 1;
        setFontSize(undefined);
        return;
      }

      if (fontScale === 1) {
        appliedRef.current = 1;
        setFontSize(undefined);
        return;
      }

      const computed = parseFloat(getComputedStyle(el).fontSize);
      if (!Number.isFinite(computed)) return;

      const base = computed / appliedRef.current;
      appliedRef.current = fontScale;
      const next = `${base * fontScale}px`;
      setFontSize((prev) => (prev === next ? prev : next));
    };

    const ro = new ResizeObserver(measure);
    if (el.parentElement) ro.observe(el.parentElement);

    return () => ro.disconnect();
  }, [fontScale, id, baseStyle.fontSize]);

  const ref = useCallback((el: T | null) => {
    currentRef.current = el;
  }, []);

  return {
    ref,
    style:
      fontScale === 1 || baseStyle.fontSize != null
        ? baseStyle
        : { ...baseStyle, fontSize },
  };
}

/**
 * Resolves text content with automatic mobileContent override at < 768px
 * while staying SSR-safe via useSyncExternalStore.
 */
export function useResolvedContent(
  layout: LayoutShape | null | undefined,
  id: string,
  fallback: string,
  breakpointOverride?: LayoutBreakpoint,
): string {
  const isMobile = useMediaQuery("(max-width: 767.98px)");
  const resolvedIsMobile =
    breakpointOverride != null ? breakpointOverride === "mobile" : isMobile;
  return resolveContent(layout, id, fallback, resolvedIsMobile);
}
