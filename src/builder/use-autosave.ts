"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useBuilderStore } from "./store/use-builder-store";
import { saveTemplateDraftAction } from "@/src/actions/template.actions";
import { getPageById } from "./page-registry";
import { sanitizePayload } from "./utils/sanitize";
import { DEFAULT_TEMPLATE_ID } from "@/src/templates/registry";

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
  const enabledRef = useRef(enabled);
  const activePageRef = useRef(activePage);
  // Captured when a change is scheduled so a debounced save still targets the
  // page whose edits it carries, even if the seller switches pages mid-debounce.
  const scheduledPagePathRef = useRef<string | null>(null);
  const scheduledPageNameRef = useRef<string | null>(null);
  // Tracks whether any unsaved change is currently pending (timer armed).
  const hasPendingChangeRef = useRef(false);
  const inFlightSaveRef = useRef<Promise<boolean> | null>(null);

  useEffect(() => {
    storeIdRef.current = storeId;
    templateIdRef.current = templateId;
    enabledRef.current = enabled;
    activePageRef.current = activePage;
  }, [storeId, templateId, enabled, activePage]);

  const buildPayload = () => {
    const rawState = useBuilderStore.getState();
    const cleanState = JSON.parse(JSON.stringify(rawState));

    const themePayload = cleanState.globalBrand;
    const navigationPayload = cleanState.navigation;

    delete cleanState.selectedBlockId;
    delete cleanState.selectedSectionId;
    delete cleanState.hoveredBlockId;
    delete cleanState.hoveredSectionId;
    delete cleanState.isEditingText;
    delete cleanState.activeSnapLines;
    delete cleanState.showGrid;
    delete cleanState.snapEnabled;
    delete cleanState.gridSize;
    delete cleanState.canvasVisualScale;
    delete cleanState.previewDataMode;
    delete cleanState.storeCatalog;
    delete cleanState.storeInfo;
    delete cleanState.activeTemplateId;
    delete cleanState.globalBrand;
    delete cleanState.navigation;

    const sanitizedLayout = sanitizePayload(cleanState);
    const sanitizedTheme = sanitizePayload(themePayload);
    const sanitizedNavigation = sanitizePayload(navigationPayload);

    return {
      layout: JSON.stringify(sanitizedLayout || {}),
      theme: JSON.stringify(sanitizedTheme || {}),
      navigation: JSON.stringify(sanitizedNavigation || []),
    };
  };

  const saveNow = useCallback(async (): Promise<boolean> => {
    if (!enabledRef.current || !storeIdRef.current) return false;
    while (inFlightSaveRef.current) {
      await inFlightSaveRef.current;
    }

    const runSaveLoop = async (): Promise<boolean> => {
      let allSaved = true;
      do {
        const payload = buildPayload();
        setStatus("saving");

        // The builder store is one global snapshot that holds every page's content
        // (home, categories, about, product detail). Each page is persisted under
        // its OWN route so edits made on one page never overwrite the saved layout
        // of another (e.g. editing Categories must not clobber Home's draft). The
        // storefront then resolves the correct per-page layout by route. We save
        // only the currently-active page to keep page customizations independent.
        const activePageInfo = getPageById(activePageRef.current);
        const route = scheduledPagePathRef.current ?? activePageInfo.path;
        const pageName = scheduledPageNameRef.current ?? activePageInfo.name;
        // Only one page's content is in the store at a time; once the pending
        // change for that page is persisted, drop the captured target so a later
        // flush() (e.g. publish) always targets the currently-active page.
        scheduledPagePathRef.current = null;
        scheduledPageNameRef.current = null;
        hasPendingChangeRef.current = false;

        try {
          const result = await saveTemplateDraftAction(
            templateIdRef.current || DEFAULT_TEMPLATE_ID,
            route,
            pageName,
            payload.layout,
            payload.theme,
            payload.navigation,
          );

          if (!result.success) {
            scheduledPagePathRef.current = scheduledPagePathRef.current ?? route;
            scheduledPageNameRef.current =
              scheduledPageNameRef.current ?? pageName;
            hasPendingChangeRef.current = true;
            setStatus("error");
            allSaved = false;
            break;
          }
        } catch {
          scheduledPagePathRef.current = scheduledPagePathRef.current ?? route;
          scheduledPageNameRef.current =
            scheduledPageNameRef.current ?? pageName;
          hasPendingChangeRef.current = true;
          setStatus("error");
          allSaved = false;
          break;
        }
      } while (hasPendingChangeRef.current);

      if (allSaved && !hasPendingChangeRef.current) {
        setStatus("saved");
        setLastSavedAt(Date.now());
      }
      return allSaved;
    };

    const promise = runSaveLoop();
    inFlightSaveRef.current = promise;
    try {
      return await promise;
    } finally {
      if (inFlightSaveRef.current === promise) {
        inFlightSaveRef.current = null;
      }
    }
  }, []);

  const flush = useCallback(async (): Promise<boolean> => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    return saveNow();
  }, [saveNow]);

  // Flush only when there is an actual pending change. Used when switching
  // pages so page A's edits are persisted to page A's route before the store
  // is reset with page B's content (avoids a stray save of A's content to B's
  // route, and avoids needless writes when the page was never edited).
  const flushIfPending = useCallback(async () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    while (inFlightSaveRef.current) {
      await inFlightSaveRef.current;
    }
    if (hasPendingChangeRef.current) {
      await saveNow();
    }
  }, [saveNow]);

  const hasPendingChanges = useCallback(
    () =>
      hasPendingChangeRef.current ||
      Boolean(inFlightSaveRef.current) ||
      Boolean(timerRef.current),
    [],
  );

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
        iconProps: s.iconProps,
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
      // Capture the page whose content changed NOW so the pending save writes
      // to the right route even if the seller switches pages mid-debounce.
      const activePageInfo = getPageById(activePageRef.current);
      scheduledPagePathRef.current = activePageInfo.path;
      scheduledPageNameRef.current = activePageInfo.name;
      hasPendingChangeRef.current = true;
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

  return { status, lastSavedAt, flush, flushIfPending, hasPendingChanges };
}