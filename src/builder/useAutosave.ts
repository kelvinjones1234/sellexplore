"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useBuilderStore } from "./store/useBuilderStore";
import { saveTemplateDraftAction } from "@/src/actions/template.actions";
import { getPageById } from "./pageRegistry";
import { sanitizePayload } from "./utils/Sanitize";

export type AutosaveStatus = "idle" | "saving" | "saved" | "unsaved" | "error";

const DEBOUNCE_MS = 1500;

interface UseAutosaveOptions {
  storeId: string;
  templateId?: string;
  activePage: string;
  enabled: boolean;
}

/**
 * Debounced draft autosave for the builder. Any persisted builder state
 * change schedules a saveTemplateDraftAction call after a quiet period. Selection
 * and viewport-only changes (selectedSectionId, activeBreakpoint, bounds,
 * snap lines) are excluded from the fingerprint so clicking around the canvas
 * never triggers a write. Exposes `flush()` for PublishButton to force-save
 * the latest state before publishing.
 */
export function useAutosave({
  storeId,
  templateId,
  activePage,
  enabled,
}: UseAutosaveOptions) {
  const [status, setStatus] = useState<AutosaveStatus>("idle");
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const storeIdRef = useRef(storeId);
  const templateIdRef = useRef(templateId);
  const activePageRef = useRef(activePage);
  const enabledRef = useRef(enabled);

  storeIdRef.current = storeId;
  templateIdRef.current = templateId;
  activePageRef.current = activePage;
  enabledRef.current = enabled;

  const buildPayload = () => {
    const rawState = useBuilderStore.getState();
    const cleanState = JSON.parse(JSON.stringify(rawState));

    const themePayload = cleanState.globalBrand;
    const navigationPayload = cleanState.navigation;

    delete cleanState.selectedBlockId;
    delete cleanState.selectedSectionId;
    delete cleanState.isEditingText;
    delete cleanState.activeSnapLines;
    delete cleanState.globalBrand;
    delete cleanState.navigation;

    const sanitizedLayout = sanitizePayload(cleanState);
    const sanitizedTheme = sanitizePayload(themePayload);
    const sanitizedNavigation = sanitizePayload(navigationPayload);

    const pageInfo = getPageById(activePageRef.current);

    return {
      pageInfo,
      layout: JSON.stringify(sanitizedLayout || {}),
      theme: JSON.stringify(sanitizedTheme || {}),
      navigation: JSON.stringify(sanitizedNavigation || []),
    };
  };

  const saveNow = useCallback(async () => {
    if (!enabledRef.current || !storeIdRef.current) return;
    const payload = buildPayload();
    setStatus("saving");
    const result = await saveTemplateDraftAction(
      templateIdRef.current || "default-template",
      payload.pageInfo.path,
      payload.pageInfo.name,
      payload.layout,
      payload.theme,
      payload.navigation,
    );
    if (result.success) {
      setStatus("saved");
      setLastSavedAt(Date.now());
    } else {
      setStatus("error");
    }
  }, []);

  const flush = useCallback(async () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    await saveNow();
  }, [saveNow]);

  useEffect(() => {
    if (!enabled) return;

    // Fingerprint only the persisted fields. Selection/viewport-only state
    // changes (selectedSectionId, activeBreakpoint, elementBounds, snap
    // lines, isEditingText) are intentionally excluded.
    const fingerprint = () => {
      const s = useBuilderStore.getState();
      return JSON.stringify({
        content: s.content,
        mobileContent: s.mobileContent,
        sectionProps: s.sectionProps,
        pageSections: s.pageSections,
        globalBrand: s.globalBrand,
        navigation: s.navigation,
        fontFamily: s.fontFamily,
        textTransform: s.textTransform,
        fontSize: s.fontSize,
        textColor: s.textColor,
        textFormats: s.textFormats,
        lineHeight: s.lineHeight,
        letterSpacing: s.letterSpacing,
        buttonBackgrounds: s.buttonBackgrounds,
        buttonBorderWidths: s.buttonBorderWidths,
        buttonBorderColors: s.buttonBorderColors,
        buttonRadii: s.buttonRadii,
        buttonLinks: s.buttonLinks,
        sizes: s.sizes,
        positions: s.positions,
        textAlign: s.textAlign,
        zIndex: s.zIndex,
        isHidden: s.isHidden,
      });
    };

    let prev = fingerprint();

    const unsubscribe = useBuilderStore.subscribe(() => {
      const next = fingerprint();
      if (next === prev) return;
      prev = next;

      setStatus("unsaved");
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        saveNow();
      }, DEBOUNCE_MS);
    });

    return () => {
      unsubscribe();
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [enabled, saveNow]);

  return { status, lastSavedAt, flush };
}