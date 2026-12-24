"use client";

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useStore } from "zustand";
import {
  AlertTriangleIcon,
  ChevronRightIcon,
  Loader2Icon,
  RefreshCwIcon,
  RocketIcon,
} from "@/src/components/icons";
import ConfirmationModal from "@/src/components/confirmation-modal";
import {
  createCustomThemePageAction,
  deleteCustomThemePageAction,
  publishThemeAction,
  resetStoreThemePageToDefaultsAction,
  rollbackThemeVersionAction,
  saveStoreThemeDraftAction,
  updateCustomThemePageAction,
} from "@/src/actions/theme-library.actions";
import { StorefrontRoutingProvider } from "@/src/context/storefront-routing-context";
import { useToast } from "@/src/context/toast-context";
import { catalogProductToDetailProduct } from "@/src/storefront-core/dynamic-sources";
import { mapCategory, mapProduct } from "@/src/storefront-core/catalog";
import {
  buildCheckoutThemeTokens,
  getRelativeLuminance,
} from "@/src/lib/checkout/theme-tokens";
import { RIFF_BRAND_ASSETS } from "@/src/lib/brand/logo";
import {
  BUILDER_CANVAS_SCALE,
  BUILDER_CANVAS_WIDTH,
  DESIGN_WIDTH,
  MOBILE_DESIGN_WIDTH,
} from "@/src/storefront-core/design-constants";
import { OS2ThemeRenderer } from "@/src/storefront-core/os2/theme-renderer";
import {
  sanitizeBuilderUrl,
  type OS2EditableImageTarget,
  type OS2EditorContextValue,
  type OS2SelectionTarget,
} from "@/src/storefront-core/os2/editor-context";
import { PREVIEW_SAMPLE_PRODUCTS } from "@/src/storefront-core/preview-sample-catalog";
import {
  STOREFRONT_FONTS,
  buildGoogleFontsHref,
  buildStorefrontThemeTokens,
  collectStorefrontFontValues,
  getTemplateManifest,
  loadOS2ThemeBundle,
} from "@/src/templates/registry";
import type {
  OS2PageTemplateJson,
  OS2RouteEntity,
  OS2Scope,
  TemplateOS2Bundle,
} from "@/src/templates/os2.types";
import type {
  StorefrontStoreData,
  TemplateManifestV2,
} from "@/src/templates/template.types";
import { useBuilderStore } from "@/src/builder/store/use-builder-store";
import EditableText from "@/src/builder/editable-text";
import EditableIcon from "@/src/builder/editable-icon";
import EditableButton from "@/src/builder/utils/editable-button";
import SnapLinesOverlay, {
  type SnapOverlayHandle,
} from "@/src/builder/utils/snap-lines-overlay";
import {
  captureZoomAnchorFromRect,
  computeAnchoredScrollPosition,
  type ZoomAnchorPoint,
} from "@/src/builder/utils/canvas-coordinates";
import InspectorPanel from "@/src/builder/panels/inspector-panel";
import FloatingQuickBar from "@/src/builder/floating-quick-bar";
import { useBuilderShortcuts } from "@/src/builder/use-builder-shortcuts";
import { packFlatSlicesIntoOS2Containers } from "./os2-store-bridge";
import {
  buildPersistedOS2Fingerprint,
  DEBOUNCE_MS,
  EMPTY_OS2_CONTAINER,
  emptySubscribe,
  getDesktopPanelViewportServerSnapshot,
  getDesktopPanelViewportSnapshot,
  getMobileViewportServerSnapshot,
  getMobileViewportSnapshot,
  hasPersistedOS2StateChanged,
  subscribeDesktopPanelViewport,
  subscribeMobileViewport,
  toBuilderStoreInfo,
  TOOL_RAIL_ITEMS,
  ZOOM_PRESETS,
  type AutosaveStatus,
  type BuilderToolId,
  type MobileSheetTab,
  type OS2ThemeEditorProps,
} from "./os2-editor-constants";
import OS2DesktopLeftRail from "./os2-desktop-left-rail";
import {
  AutosaveIndicator,
  OS2CreateCustomPageModal,
  OS2ProUpgradeModal,
} from "./os2-editor-modals";
import OS2MobileActionsModal from "./os2-mobile-actions-modal";
import OS2MobilePageSwitcher from "./os2-mobile-page-switcher";
import OS2MobileThumbDock from "./os2-mobile-thumb-dock";
import OS2MobileToolSheet from "./os2-mobile-tool-sheet";
import OS2SectionPickerModal from "./os2-section-picker-modal";
import OS2StudioTopBar from "./os2-studio-top-bar";
import OS2ToolBody from "./os2-tool-body";

export type { OS2ThemeEditorProps };

// Batched stylesheet for the curated font catalog so every font picker option
// previews accurately in its real typeface and canvas switches are instant.
const BUILDER_CATALOG_FONTS_HREF = buildGoogleFontsHref(
  STOREFRONT_FONTS.map((font) => font.id),
);

export default function OS2ThemeEditor({
  storeThemeId,
  themeName,
  themeStatus,
  templateSlug,
  isProTemplate,
  hasProAccess,
  storeSlug,
  storeData,
  catalog,
  initialSettingsData,
  initialNavigation,
  initialHeaderGroup,
  initialFooterGroup,
  initialPages,
}: OS2ThemeEditorProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const manifest = getTemplateManifest(templateSlug) as TemplateManifestV2;

  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const isMobileViewport = useSyncExternalStore(
    subscribeMobileViewport,
    getMobileViewportSnapshot,
    getMobileViewportServerSnapshot,
  );
  const isDesktopPanelViewport = useSyncExternalStore(
    subscribeDesktopPanelViewport,
    getDesktopPanelViewportSnapshot,
    getDesktopPanelViewportServerSnapshot,
  );
  const [isHydrated, setIsHydrated] = useState(false);
  const [bundle, setBundle] = useState<TemplateOS2Bundle | null>(null);
  const [deviceOverride, setDeviceOverride] = useState<
    "desktop" | "mobile" | null
  >(null);
  const device: "desktop" | "mobile" =
    deviceOverride ?? (mounted && isMobileViewport ? "mobile" : "desktop");
  const [activeTool, setActiveTool] = useState<BuilderToolId | null>(
    "sections",
  );
  const [isInspectorOpen, setIsInspectorOpen] = useState<boolean>(true);
  const [isPageMenuOpen, setIsPageMenuOpen] = useState(false);
  const [isZoomMenuOpen, setIsZoomMenuOpen] = useState(false);
  const [isOverflowMenuOpen, setIsOverflowMenuOpen] = useState(false);
  const [zoom, setZoom] = useState<number | "fit">("fit");
  const [fitZoom, setFitZoom] = useState<number>(100);
  const [mobileSheet, setMobileSheet] = useState<MobileSheetTab | null>(null);
  const [mobileSheetExpanded, setMobileSheetExpanded] = useState(false);
  const [mobileStructureTab, setMobileStructureTab] = useState<
    "sections" | "elements" | "text"
  >("sections");

  const [autosaveStatus, setAutosaveStatus] = useState<AutosaveStatus>("idle");
  const [hoveredTargetState, setHoveredTargetState] =
    useState<OS2SelectionTarget | null>(null);
  const [activeImageTarget, setActiveImageTarget] =
    useState<OS2EditableImageTarget | null>(null);
  const [focusedFieldRequest, setFocusedFieldRequest] = useState<{
    key: string;
    nonce: number;
  } | null>(null);
  const [insertTarget, setInsertTarget] = useState<{
    scope: OS2Scope;
    insertAfterIndex?: number;
  } | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [publishConfirmOpen, setPublishConfirmOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [exitingWithSave, setExitingWithSave] = useState(false);
  const [customPageModalOpen, setCustomPageModalOpen] = useState(false);
  const [newPageTitle, setNewPageTitle] = useState("");
  const [newPageSlug, setNewPageSlug] = useState("");
  const [creatingPage, setCreatingPage] = useState(false);

  // ── Unified Builder + OS 2.0 Store Selectors ──
  const os2Mode = useBuilderStore((s) => s.os2Mode);
  const currentStatus = useBuilderStore((s) => s.themeStatus);
  const os2SettingsData = useBuilderStore((s) => s.os2SettingsData);
  const os2HeaderGroup = useBuilderStore((s) => s.os2HeaderGroup);
  const os2FooterGroup = useBuilderStore((s) => s.os2FooterGroup);
  const os2PagesByKey = useBuilderStore((s) => s.os2PagesByKey);
  const activePageKey = useBuilderStore((s) => s.activePageKey);
  const navigation = useBuilderStore((s) => s.navigation);
  const sectionProps = useBuilderStore((s) => s.sectionProps);
  const globalBrand = useBuilderStore((s) => s.globalBrand);
  const fontFamily = useBuilderStore((s) => s.fontFamily);
  const selectedBlockId = useBuilderStore((s) => s.selectedBlockId);
  const selectedSectionId = useBuilderStore((s) => s.selectedSectionId);
  const selectedScope = useBuilderStore((s) => s.selectedScope);
  const selectedOS2Block = useBuilderStore((s) => s.selectedOS2Block);
  const previewDataMode = useBuilderStore((s) => s.previewDataMode);
  const showGrid = useBuilderStore((s) => s.showGrid);
  const snapEnabled = useBuilderStore((s) => s.snapEnabled);
  const gridSize = useBuilderStore((s) => s.gridSize);
  const linksDisabled = useBuilderStore((s) => s.linksDisabled);

  const hydrateOS2Theme = useBuilderStore((s) => s.hydrateOS2Theme);
  const switchOS2Page = useBuilderStore((s) => s.switchOS2Page);
  const setOS2ThemeStatus = useBuilderStore((s) => s.setOS2ThemeStatus);
  const setStoreInfo = useBuilderStore((s) => s.setStoreInfo);
  const setStoreCatalog = useBuilderStore((s) => s.setStoreCatalog);
  const setActiveBreakpoint = useBuilderStore((s) => s.setActiveBreakpoint);
  const setSelectedBlockId = useBuilderStore((s) => s.setSelectedBlockId);
  const setSelectedSectionId = useBuilderStore((s) => s.setSelectedSectionId);
  const setSelectedScope = useBuilderStore((s) => s.setSelectedScope);
  const setSelectedOS2Block = useBuilderStore((s) => s.setSelectedOS2Block);
  const setHoveredSectionId = useBuilderStore((s) => s.setHoveredSectionId);
  const setIsEditingText = useBuilderStore((s) => s.setIsEditingText);
  const setPreviewDataMode = useBuilderStore((s) => s.setPreviewDataMode);
  const setShowGrid = useBuilderStore((s) => s.setShowGrid);
  const setSnapEnabled = useBuilderStore((s) => s.setSnapEnabled);
  const setGridSize = useBuilderStore((s) => s.setGridSize);
  const toggleLinksDisabled = useBuilderStore((s) => s.toggleLinksDisabled);
  const setCanvasVisualScale = useBuilderStore((s) => s.setCanvasVisualScale);
  const addOS2Section = useBuilderStore((s) => s.addOS2Section);
  const moveOS2Section = useBuilderStore((s) => s.moveOS2Section);
  const duplicateOS2Section = useBuilderStore((s) => s.duplicateOS2Section);
  const toggleOS2SectionDisabled = useBuilderStore(
    (s) => s.toggleOS2SectionDisabled,
  );
  const removeOS2Section = useBuilderStore((s) => s.removeOS2Section);
  const moveOS2Block = useBuilderStore((s) => s.moveOS2Block);
  const duplicateOS2Block = useBuilderStore((s) => s.duplicateOS2Block);
  const toggleOS2BlockDisabled = useBuilderStore(
    (s) => s.toggleOS2BlockDisabled,
  );
  const removeOS2Block = useBuilderStore((s) => s.removeOS2Block);
  const updateOS2BlockSetting = useBuilderStore((s) => s.updateOS2BlockSetting);
  const updateOS2BlockStyle = useBuilderStore((s) => s.updateOS2BlockStyle);
  const updateSectionProp = useBuilderStore((s) => s.updateSectionProp);
  const updateNavItem = useBuilderStore((s) => s.updateNavItem);
  const requestOpenIconPicker = useBuilderStore((s) => s.requestOpenIconPicker);
  const addOS2CustomPage = useBuilderStore((s) => s.addOS2CustomPage);
  const updateOS2CustomPageMeta = useBuilderStore(
    (s) => s.updateOS2CustomPageMeta,
  );
  const removeOS2CustomPage = useBuilderStore((s) => s.removeOS2CustomPage);
  const resetOS2ActivePage = useBuilderStore((s) => s.resetOS2ActivePage);

  const {
    undo,
    redo,
    pastStates,
    futureStates,
    clear: clearHistory,
  } = useStore(useBuilderStore.temporal);

  const editorRootRef = useRef<HTMLDivElement>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const canvasFrameRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const snapOverlayRef = useRef<SnapOverlayHandle>(null);
  const pageMenuRef = useRef<HTMLDivElement>(null);
  const zoomMenuRef = useRef<HTMLDivElement>(null);
  const scrollXRatioRef = useRef(0.5);
  const scrollYRatioRef = useRef(0);
  const pendingZoomAnchorRef = useRef<ZoomAnchorPoint | null>(null);
  const zoomingResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const currentZoomRef = useRef<number>(100);
  const visualBaseWidthRef = useRef<number>(BUILDER_CANVAS_WIDTH);
  const logicalCanvasWidthRef = useRef<number>(DESIGN_WIDTH);
  const designToCanvasScaleRef = useRef<number>(BUILDER_CANVAS_SCALE);
  const totalVisualScaleRef = useRef<number>(BUILDER_CANVAS_SCALE);
  const contentHeightRef = useRef<number>(520);
  const maxZoomRef = useRef<number>(150);
  const isMobileViewportRef = useRef<boolean>(false);
  const deviceRef = useRef<"desktop" | "mobile">("desktop");

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasPendingChangeRef = useRef(false);
  const suppressNextChangeRef = useRef(false);
  const hydratedKeyRef = useRef<string | null>(null);
  const isHydratedRef = useRef(false);
  const inFlightSaveRef = useRef<Promise<boolean> | null>(null);
  const busyPageActionRef = useRef<string | null>(null);
  const isPublishedProLocked =
    isProTemplate && !hasProAccess && currentStatus === "PUBLISHED";
  const isPublishedProLockedRef = useRef(isPublishedProLocked);
  useEffect(() => {
    isPublishedProLockedRef.current = isPublishedProLocked;
  }, [isPublishedProLocked]);

  const [contentHeight, setContentHeight] = useState(520);

  // Hydrate unified Zustand store from server OS 2.0 props
  useEffect(() => {
    const hydrateKey = `${storeThemeId}:${templateSlug}`;
    if (hydratedKeyRef.current !== hydrateKey) {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      hasPendingChangeRef.current = false;
      hydratedKeyRef.current = hydrateKey;
      isHydratedRef.current = true;

      hydrateOS2Theme(
        {
          storeThemeId,
          themeName,
          themeStatus,
          templateSlug,
          settingsData: initialSettingsData,
          navigation: initialNavigation,
          headerGroup: initialHeaderGroup,
          footerGroup: initialFooterGroup,
          pages: initialPages,
        },
        manifest,
      );
      setStoreCatalog(catalog ?? null);
      clearHistory();
    }
    const raf = requestAnimationFrame(() => setIsHydrated(true));
    return () => cancelAnimationFrame(raf);
  }, [
    storeThemeId,
    themeName,
    themeStatus,
    templateSlug,
    initialSettingsData,
    initialNavigation,
    initialHeaderGroup,
    initialFooterGroup,
    initialPages,
    manifest,
    catalog,
    hydrateOS2Theme,
    setStoreCatalog,
    clearHistory,
  ]);

  // Keep storeCatalog synchronized if props change without storeThemeId changing

  useEffect(() => {
    setStoreCatalog(catalog ?? null);
  }, [catalog, setStoreCatalog]);

  // Load OS 2.0 React bundle lazily
  useEffect(() => {
    let active = true;
    loadOS2ThemeBundle(manifest.id).then((loaded) => {
      if (active) setBundle(loaded);
    });
    return () => {
      active = false;
    };
  }, [manifest.id]);

  useEffect(() => {
    setActiveBreakpoint(device);
  }, [device, setActiveBreakpoint]);

  // Persist current OS 2.0 theme draft
  const saveNow = useCallback(
    async (silent = true): Promise<boolean> => {
      if (!isHydratedRef.current) return false;
      if (inFlightSaveRef.current) {
        if (!hasPendingChangeRef.current) {
          return inFlightSaveRef.current;
        }
        await inFlightSaveRef.current;
      }

      const runSaveLoop = async (): Promise<boolean> => {
        let allSaved = true;
        do {
          const state = useBuilderStore.getState();
          const packed = packFlatSlicesIntoOS2Containers(state, manifest);
          const activePageState = state.os2PagesByKey[state.activePageKey];
          const mergedPages = Object.values(state.os2PagesByKey).map((p) =>
            p.pageKey === state.activePageKey && activePageState
              ? { ...p, templateJson: packed.activePageTemplate }
              : p,
          );

          hasPendingChangeRef.current = false;
          setAutosaveStatus("saving");
          try {
            const res = await saveStoreThemeDraftAction(storeThemeId, {
              settingsData: packed.settingsData,
              navigation: packed.navigation,
              headerGroup: packed.headerGroup,
              footerGroup: packed.footerGroup,
              pages: mergedPages,
            });
            if (!res.success) {
              hasPendingChangeRef.current = true;
              if ("requiresUpgrade" in res && res.requiresUpgrade) {
                setAutosaveStatus("unsaved");
                if (!silent) {
                  setUpgradeModalOpen(true);
                }
              } else {
                setAutosaveStatus("error");
                if (!silent) {
                  showToast("Save failed", res.message, "error");
                }
              }
              allSaved = false;
              break;
            }
          } catch {
            hasPendingChangeRef.current = true;
            setAutosaveStatus("error");
            if (!silent) {
              showToast(
                "Save failed",
                "Could not save draft right now.",
                "error",
              );
            }
            allSaved = false;
            break;
          }
        } while (hasPendingChangeRef.current);

        if (allSaved && !hasPendingChangeRef.current) {
          setAutosaveStatus("saved");
          if (!silent) {
            showToast(
              "Draft saved",
              "All latest changes were saved.",
              "success",
            );
          }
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
    },
    [manifest, showToast, storeThemeId],
  );

  const flushAutosave = useCallback(
    async (silent = true): Promise<boolean> => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      return saveNow(silent);
    },
    [saveNow],
  );

  const flushIfPending = useCallback(async () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (inFlightSaveRef.current) {
      await inFlightSaveRef.current;
    }
    if (hasPendingChangeRef.current) {
      await saveNow(true);
    }
  }, [saveNow]);

  // 1500ms debounced OS 2.0 autosave listener on persisted slices
  useEffect(() => {
    if (!isHydrated) return;
    let prevFp = buildPersistedOS2Fingerprint();

    const unsubscribe = useBuilderStore.subscribe((nextState, prevState) => {
      if (!hasPersistedOS2StateChanged(nextState, prevState)) return;
      const nextFp = buildPersistedOS2Fingerprint();
      if (nextFp === prevFp) return;
      prevFp = nextFp;

      if (suppressNextChangeRef.current) {
        suppressNextChangeRef.current = false;
        return;
      }

      setAutosaveStatus("unsaved");
      hasPendingChangeRef.current = true;
      if (timerRef.current) clearTimeout(timerRef.current);
      if (isPublishedProLockedRef.current) {
        return;
      }
      timerRef.current = setTimeout(() => {
        void saveNow(true);
      }, DEBOUNCE_MS);
    });

    return () => {
      unsubscribe();
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isHydrated, saveNow]);

  // Protect against accidental browser navigation with unsaved edits
  useEffect(() => {
    if (
      autosaveStatus !== "unsaved" &&
      autosaveStatus !== "saving" &&
      autosaveStatus !== "error"
    ) {
      return;
    }
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [autosaveStatus]);

  const prevAutosaveStatusRef = useRef(autosaveStatus);
  useEffect(() => {
    if (
      autosaveStatus === "error" &&
      prevAutosaveStatusRef.current !== "error"
    ) {
      showToast(
        "Draft not saved",
        "Check your connection and make another edit to retry.",
        "error",
      );
    }
    prevAutosaveStatusRef.current = autosaveStatus;
  }, [autosaveStatus, showToast]);

  // Auto-open right Inspector on desktop when user picks a node/block/section
  const prevSelectionKeyRef = useRef<string | null>(null);
  useEffect(() => {
    const selectionKey =
      selectedBlockId ??
      (selectedOS2Block
        ? `${selectedOS2Block.scope}:${selectedOS2Block.sectionId}:${selectedOS2Block.blockId}`
        : (selectedSectionId ?? null));
    if (
      selectionKey &&
      selectionKey !== prevSelectionKeyRef.current &&
      typeof window !== "undefined" &&
      window.innerWidth >= 1024
    ) {
      const raf = requestAnimationFrame(() => setIsInspectorOpen(true));
      prevSelectionKeyRef.current = selectionKey;
      return () => cancelAnimationFrame(raf);
    }
    prevSelectionKeyRef.current = selectionKey;
  }, [selectedBlockId, selectedOS2Block, selectedSectionId]);

  // Dismiss dropdown menus on outside click or Escape
  useEffect(() => {
    if (!isPageMenuOpen && !isZoomMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        isPageMenuOpen &&
        !isMobileViewport &&
        pageMenuRef.current &&
        !pageMenuRef.current.contains(target)
      ) {
        setIsPageMenuOpen(false);
      }
      if (
        isZoomMenuOpen &&
        zoomMenuRef.current &&
        !zoomMenuRef.current.contains(target)
      ) {
        setIsZoomMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsPageMenuOpen(false);
        setIsZoomMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isPageMenuOpen, isMobileViewport, isZoomMenuOpen]);

  // Canvas Scaling & ResizeObserver
  const visualBaseWidth =
    device === "desktop" ? BUILDER_CANVAS_WIDTH : MOBILE_DESIGN_WIDTH;
  const logicalCanvasWidth =
    device === "desktop" ? DESIGN_WIDTH : MOBILE_DESIGN_WIDTH;
  const designToCanvasScale = device === "desktop" ? BUILDER_CANVAS_SCALE : 1;

  const measureCanvasHeight = useCallback(() => {
    const el = canvasRef.current;
    if (!el) return;
    const nextHeight = Math.max(1, Math.round(el.scrollHeight));
    setContentHeight((prev) =>
      Math.abs(prev - nextHeight) < 2 ? prev : nextHeight,
    );
  }, []);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    let rafId: number | null = null;
    const observer = new ResizeObserver(() => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        measureCanvasHeight();
      });
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [measureCanvasHeight, activePageKey, device]);

  useEffect(() => {
    if (zoom !== "fit") return;
    const el = workspaceRef.current;
    if (!el) return;
    let rafId: number | null = null;
    let lastWidth = -1;

    const updateFitZoom = () => {
      const currentEl = workspaceRef.current;
      if (!currentEl) return;
      const clientWidth = currentEl.clientWidth;
      if (lastWidth !== -1 && Math.abs(clientWidth - lastWidth) < 2) return;
      lastWidth = clientWidth;
      // On phones (< 640px) in mobile preview, 12px total horizontal padding
      // lets standard 390px+ viewports fit the 375px canvas at exact 100%
      // with zero CSS transform layer needed on initial load.
      const padding =
        clientWidth < 640 ? (device === "mobile" ? 12 : 24) : 56;
      const availWidth = Math.max(clientWidth - padding, 220);
      const zoomW = (availWidth / visualBaseWidth) * 100;
      const nextFit = Math.max(25, Math.min(Math.floor(zoomW), 100));
      setFitZoom((prev) => (prev === nextFit ? prev : nextFit));
    };

    const scheduleUpdate = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        updateFitZoom();
      });
    };

    scheduleUpdate();
    const observer = new ResizeObserver(scheduleUpdate);
    observer.observe(el);
    return () => {
      observer.disconnect();
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [zoom, device, visualBaseWidth]);

  // On mobile viewports (especially 3x Retina iPhones), cap canvas zoom at 125%
  // for both mobile and desktop previews so WebKit stays within Jetsam limits.
  const maxZoom = isMobileViewport ? 125 : 150;
  const calculatedZoom = Math.min(maxZoom, zoom === "fit" ? fitZoom : zoom);
  const zoomRatio = calculatedZoom / 100;
  const totalVisualScale = designToCanvasScale * zoomRatio;
  const isCanvasScaled = Math.abs(totalVisualScale - 1) > 0.001;
  const frameBorderRadius = isMobileViewport
    ? isCanvasScaled
      ? "0px"
      : device === "mobile"
        ? "16px"
        : "8px"
    : device === "mobile"
      ? "24px"
      : "8px";

  const setCanvasZoomingActive = useCallback((active: boolean) => {
    const el = canvasRef.current;
    if (zoomingResetTimerRef.current) {
      clearTimeout(zoomingResetTimerRef.current);
      zoomingResetTimerRef.current = null;
    }
    if (active) {
      if (el && el.dataset.canvasZooming !== "true") {
        el.dataset.canvasZooming = "true";
      }
      return;
    }
    zoomingResetTimerRef.current = setTimeout(() => {
      zoomingResetTimerRef.current = null;
      if (canvasRef.current) {
        delete canvasRef.current.dataset.canvasZooming;
      }
    }, 180);
  }, []);

  const markCanvasZooming = useCallback(() => {
    setCanvasZoomingActive(true);
    setCanvasZoomingActive(false);
  }, [setCanvasZoomingActive]);

  useEffect(() => {
    currentZoomRef.current = calculatedZoom;
    visualBaseWidthRef.current = visualBaseWidth;
    logicalCanvasWidthRef.current = logicalCanvasWidth;
    designToCanvasScaleRef.current = designToCanvasScale;
    totalVisualScaleRef.current = totalVisualScale;
    contentHeightRef.current = contentHeight;
    maxZoomRef.current = maxZoom;
    isMobileViewportRef.current = isMobileViewport;
    deviceRef.current = device;
  }, [
    calculatedZoom,
    visualBaseWidth,
    logicalCanvasWidth,
    designToCanvasScale,
    totalVisualScale,
    contentHeight,
    maxZoom,
    isMobileViewport,
    device,
  ]);

  const captureAnchorAtClientPoint = useCallback(
    (clientX: number, clientY: number): ZoomAnchorPoint | null => {
      const canvasEl = canvasRef.current;
      if (!canvasEl) return null;
      return captureZoomAnchorFromRect(
        clientX,
        clientY,
        canvasEl.getBoundingClientRect(),
        logicalCanvasWidthRef.current,
        totalVisualScaleRef.current,
      );
    },
    [],
  );

  const captureViewportCenterAnchor = useCallback((): ZoomAnchorPoint | null => {
    const ws = workspaceRef.current;
    if (!ws) return null;
    const rect = ws.getBoundingClientRect();
    return captureAnchorAtClientPoint(
      rect.left + rect.width / 2,
      rect.top + rect.height / 2,
    );
  }, [captureAnchorAtClientPoint]);

  useEffect(() => {
    return () => {
      if (zoomingResetTimerRef.current) {
        clearTimeout(zoomingResetTimerRef.current);
      }
    };
  }, []);

  // Block native iOS/iPadOS Safari visual-viewport pinch-zoom across the editor
  // session (including portaled modals) without interfering with single-finger
  // scrolling, text editing, modal interaction, or element taps/drags.
  useEffect(() => {
    const preventGesture = (e: Event) => {
      if (e.cancelable) e.preventDefault();
    };
    const preventMultiTouchMove = (e: TouchEvent) => {
      if (e.touches.length >= 2 && e.cancelable) {
        e.preventDefault();
      }
    };

    document.addEventListener("gesturestart", preventGesture, {
      passive: false,
      capture: true,
    });
    document.addEventListener("gesturechange", preventGesture, {
      passive: false,
      capture: true,
    });
    document.addEventListener("gestureend", preventGesture, {
      passive: false,
      capture: true,
    });
    document.addEventListener("touchmove", preventMultiTouchMove, {
      passive: false,
      capture: true,
    });

    return () => {
      document.removeEventListener("gesturestart", preventGesture, true);
      document.removeEventListener("gesturechange", preventGesture, true);
      document.removeEventListener("gestureend", preventGesture, true);
      document.removeEventListener("touchmove", preventMultiTouchMove, true);
    };
  }, []);

  // Pinch-to-zoom & trackpad ctrl+wheel on the canvas workspace.
  // - On touch pinch (mobile/tablet): NEVER mutates #builder-canvas transform
  //   or canvasFrameRef dimensions at 60fps. Tracks the intended zoom % and the
  //   logical canvas anchor beneath the finger midpoint, updates only the
  //   top-bar zoom readout, and commits the final zoom ONCE on finger release.
  //   This prevents WebKit 60fps contentsScale IOSurface churn.
  // - On desktop ctrl+wheel: updates transform smoothly via rAF without
  //   mutating unused CSS vars or forcing synchronous layout reads, then commits
  //   once the gesture settles with cursor-point anchoring.
  useEffect(() => {
    const el = workspaceRef.current;
    if (!el) return;

    const GESTURE_COOLDOWN_MS = 350;
    let pinchStartDist = 0;
    let pinchStartZoom = 100;
    let isTouchPinching = false;
    let lastTouchPinchEndAt = 0;
    let pinchAnchor: ZoomAnchorPoint | null = null;
    let pendingTouchZoom: number | null = null;
    let touchReadoutRafId: number | null = null;

    let isGesturePinching = false;
    let gestureStartZoom = 100;
    let gestureAnchor: ZoomAnchorPoint | null = null;
    let pendingGestureZoom: number | null = null;

    let wheelAnchor: ZoomAnchorPoint | null = null;
    let liveDesktopZoom: number | null = null;
    let pendingDesktopZoom: number | null = null;
    let desktopRafId: number | null = null;
    let wheelCommitTimer: ReturnType<typeof setTimeout> | null = null;

    const updateReadoutText = (text: string) => {
      const readoutNodes = zoomMenuRef.current?.querySelectorAll<HTMLElement>(
        '[data-zoom-readout="true"]',
      );
      if (readoutNodes) {
        readoutNodes.forEach((node) => {
          node.textContent = text;
        });
      }
    };

    const scheduleTouchReadoutFrame = (rawZoom: number) => {
      const clamped = Math.max(
        25,
        Math.min(maxZoomRef.current, Math.round(rawZoom)),
      );
      if (clamped === pendingTouchZoom) return;
      pendingTouchZoom = clamped;
      if (touchReadoutRafId === null) {
        touchReadoutRafId = requestAnimationFrame(() => {
          touchReadoutRafId = null;
          if (pendingTouchZoom !== null) {
            updateReadoutText(`${pendingTouchZoom}%`);
          }
        });
      }
    };

    const commitDeferredZoom = (
      targetZoom: number | null,
      anchor: ZoomAnchorPoint | null,
    ) => {
      if (touchReadoutRafId !== null) {
        cancelAnimationFrame(touchReadoutRafId);
        touchReadoutRafId = null;
      }
      if (targetZoom === null) return;
      const committed = Math.max(
        25,
        Math.min(maxZoomRef.current, Math.round(targetZoom)),
      );
      if (committed === currentZoomRef.current) {
        updateReadoutText(`${committed}%`);
        return;
      }
      pendingZoomAnchorRef.current = anchor;
      currentZoomRef.current = committed;
      updateReadoutText(`${committed}%`);
      markCanvasZooming();
      setZoom((prev) => (prev === committed ? prev : committed));
    };

    const applyDesktopLiveZoomToDom = (nextZoom: number) => {
      const nextRatio = nextZoom / 100;
      const nextScale = designToCanvasScaleRef.current * nextRatio;
      const scaled = Math.abs(nextScale - 1) > 0.001;

      const canvasEl = canvasRef.current;
      if (canvasEl) {
        canvasEl.style.transform = scaled ? `scale(${nextScale})` : "";
      }

      const frameEl = canvasFrameRef.current;
      if (frameEl) {
        frameEl.style.width = `${Math.round(visualBaseWidthRef.current * nextRatio)}px`;
        frameEl.style.height = `${Math.max(1, Math.round(contentHeightRef.current * nextScale))}px`;
      }

      updateReadoutText(`${nextZoom}%`);
    };

    const flushDesktopZoomFrame = () => {
      desktopRafId = null;
      if (pendingDesktopZoom === null) return;
      const next = pendingDesktopZoom;
      pendingDesktopZoom = null;
      liveDesktopZoom = next;
      currentZoomRef.current = next;
      applyDesktopLiveZoomToDom(next);
    };

    const scheduleDesktopLiveZoom = (rawZoom: number) => {
      const clamped = Math.max(
        25,
        Math.min(maxZoomRef.current, Math.round(rawZoom)),
      );
      if (
        clamped ===
        (pendingDesktopZoom ?? liveDesktopZoom ?? currentZoomRef.current)
      ) {
        return;
      }
      pendingDesktopZoom = clamped;
      setCanvasZoomingActive(true);
      if (desktopRafId === null) {
        desktopRafId = requestAnimationFrame(flushDesktopZoomFrame);
      }
    };

    const commitDesktopLiveZoom = (anchor: ZoomAnchorPoint | null) => {
      if (desktopRafId !== null) {
        cancelAnimationFrame(desktopRafId);
        desktopRafId = null;
      }
      if (pendingDesktopZoom !== null) {
        liveDesktopZoom = pendingDesktopZoom;
        pendingDesktopZoom = null;
      }
      if (wheelCommitTimer) {
        clearTimeout(wheelCommitTimer);
        wheelCommitTimer = null;
      }
      setCanvasZoomingActive(false);
      if (liveDesktopZoom === null) return;
      const committed = liveDesktopZoom;
      liveDesktopZoom = null;
      pendingZoomAnchorRef.current = anchor;
      currentZoomRef.current = committed;
      applyDesktopLiveZoomToDom(committed);
      setZoom((prev) => (prev === committed ? prev : committed));
    };

    const getTouchDistance = (touches: TouchList) => {
      const dx = touches[0].clientX - touches[1].clientX;
      const dy = touches[0].clientY - touches[1].clientY;
      return Math.hypot(dx, dy);
    };

    const getTouchMidpoint = (touches: TouchList) => ({
      x: (touches[0].clientX + touches[1].clientX) / 2,
      y: (touches[0].clientY + touches[1].clientY) / 2,
    });

    const beginTouchPinch = (touches: TouchList) => {
      isTouchPinching = true;
      isGesturePinching = false;
      pendingGestureZoom = null;
      gestureAnchor = null;
      pinchStartDist = Math.max(1, getTouchDistance(touches));
      pinchStartZoom = currentZoomRef.current;
      pendingTouchZoom = pinchStartZoom;
      const mid = getTouchMidpoint(touches);
      pinchAnchor = captureAnchorAtClientPoint(mid.x, mid.y);
      updateReadoutText(`${pinchStartZoom}%`);
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length >= 2) {
        beginTouchPinch(e.touches);
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length >= 2) {
        if (e.cancelable) e.preventDefault();
        if (!isTouchPinching || pinchStartDist <= 0) {
          beginTouchPinch(e.touches);
          return;
        }
        const dist = getTouchDistance(e.touches);
        const mid = getTouchMidpoint(e.touches);
        if (pinchAnchor) {
          pinchAnchor = {
            ...pinchAnchor,
            focusX: mid.x,
            focusY: mid.y,
          };
        }
        scheduleTouchReadoutFrame(pinchStartZoom * (dist / pinchStartDist));
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (isTouchPinching && e.touches.length < 2) {
        isTouchPinching = false;
        pinchStartDist = 0;
        lastTouchPinchEndAt = performance.now();
        const target = pendingTouchZoom;
        const anchor = pinchAnchor;
        pendingTouchZoom = null;
        pinchAnchor = null;
        commitDeferredZoom(target, anchor);
      }
    };

    type SafariGestureEvent = Event & {
      scale?: number;
      clientX?: number;
      clientY?: number;
    };

    const isInTouchCooldown = () =>
      isTouchPinching ||
      performance.now() - lastTouchPinchEndAt < GESTURE_COOLDOWN_MS;

    const handleGestureStart = (e: SafariGestureEvent) => {
      if (e.cancelable) e.preventDefault();
      if (isInTouchCooldown()) return;
      isGesturePinching = true;
      gestureStartZoom = liveDesktopZoom ?? currentZoomRef.current;
      pendingGestureZoom = gestureStartZoom;
      gestureAnchor =
        typeof e.clientX === "number" && typeof e.clientY === "number"
          ? captureAnchorAtClientPoint(e.clientX, e.clientY)
          : captureViewportCenterAnchor();
      if (isMobileViewportRef.current) {
        updateReadoutText(`${gestureStartZoom}%`);
      } else {
        setCanvasZoomingActive(true);
      }
    };

    const handleGestureChange = (e: SafariGestureEvent) => {
      if (e.cancelable) e.preventDefault();
      if (isInTouchCooldown() || !isGesturePinching) return;
      const scale = typeof e.scale === "number" && e.scale > 0 ? e.scale : 1;
      if (isMobileViewportRef.current) {
        const clamped = Math.max(
          25,
          Math.min(maxZoomRef.current, Math.round(gestureStartZoom * scale)),
        );
        pendingGestureZoom = clamped;
        scheduleTouchReadoutFrame(clamped);
      } else {
        scheduleDesktopLiveZoom(gestureStartZoom * scale);
      }
    };

    const handleGestureEnd = (e: SafariGestureEvent) => {
      if (e.cancelable) e.preventDefault();
      if (isInTouchCooldown() || !isGesturePinching) {
        isGesturePinching = false;
        pendingGestureZoom = null;
        gestureAnchor = null;
        return;
      }
      isGesturePinching = false;
      const anchor = gestureAnchor;
      gestureAnchor = null;
      if (isMobileViewportRef.current) {
        const target = pendingGestureZoom;
        pendingGestureZoom = null;
        commitDeferredZoom(target, anchor);
      } else {
        pendingGestureZoom = null;
        commitDesktopLiveZoom(anchor);
      }
    };

    const handleWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      if (e.cancelable) e.preventDefault();
      if (!wheelAnchor) {
        wheelAnchor = captureAnchorAtClientPoint(e.clientX, e.clientY);
      }
      const base =
        pendingDesktopZoom ?? liveDesktopZoom ?? currentZoomRef.current;
      const factor = Math.exp(-e.deltaY * 0.006);
      scheduleDesktopLiveZoom(base * factor);
      if (wheelCommitTimer) clearTimeout(wheelCommitTimer);
      wheelCommitTimer = setTimeout(() => {
        wheelCommitTimer = null;
        const anchor = wheelAnchor;
        wheelAnchor = null;
        commitDesktopLiveZoom(anchor);
      }, 120);
    };

    el.addEventListener("touchstart", handleTouchStart, { passive: true });
    el.addEventListener("touchmove", handleTouchMove, { passive: false });
    el.addEventListener("touchend", handleTouchEnd, { passive: true });
    el.addEventListener("touchcancel", handleTouchEnd, { passive: true });
    el.addEventListener("gesturestart", handleGestureStart, { passive: false });
    el.addEventListener("gesturechange", handleGestureChange, {
      passive: false,
    });
    el.addEventListener("gestureend", handleGestureEnd, { passive: false });
    el.addEventListener("wheel", handleWheel, { passive: false });

    return () => {
      el.removeEventListener("touchstart", handleTouchStart);
      el.removeEventListener("touchmove", handleTouchMove);
      el.removeEventListener("touchend", handleTouchEnd);
      el.removeEventListener("touchcancel", handleTouchEnd);
      el.removeEventListener("gesturestart", handleGestureStart);
      el.removeEventListener("gesturechange", handleGestureChange);
      el.removeEventListener("gestureend", handleGestureEnd);
      el.removeEventListener("wheel", handleWheel);
      if (touchReadoutRafId !== null) cancelAnimationFrame(touchReadoutRafId);
      if (desktopRafId !== null) cancelAnimationFrame(desktopRafId);
      if (wheelCommitTimer) clearTimeout(wheelCommitTimer);
    };
  }, [
    captureAnchorAtClientPoint,
    captureViewportCenterAnchor,
    markCanvasZooming,
    setCanvasZoomingActive,
  ]);

  const handleWorkspaceScroll = useCallback(() => {
    const el = workspaceRef.current;
    if (!el) return;
    const maxL = el.scrollWidth - el.clientWidth;
    const maxT = el.scrollHeight - el.clientHeight;
    scrollXRatioRef.current = maxL > 2 ? el.scrollLeft / maxL : 0.5;
    scrollYRatioRef.current = maxT > 2 ? el.scrollTop / maxT : 0;
  }, []);

  useLayoutEffect(() => {
    const el = workspaceRef.current;
    if (!el) return;
    const anchor = pendingZoomAnchorRef.current;
    pendingZoomAnchorRef.current = null;
    const canvasEl = canvasRef.current;
    const maxL = Math.max(0, el.scrollWidth - el.clientWidth);
    const maxT = Math.max(0, el.scrollHeight - el.clientHeight);

    if (anchor && canvasEl) {
      const next = computeAnchoredScrollPosition({
        anchor,
        nextScale: totalVisualScale,
        canvasRect: canvasEl.getBoundingClientRect(),
        currentScrollLeft: el.scrollLeft,
        currentScrollTop: el.scrollTop,
        maxScrollLeft: maxL,
        maxScrollTop: maxT,
      });
      el.scrollLeft = next.scrollLeft;
      el.scrollTop = next.scrollTop;
      scrollXRatioRef.current = maxL > 2 ? next.scrollLeft / maxL : 0.5;
      scrollYRatioRef.current = maxT > 2 ? next.scrollTop / maxT : 0;
      return;
    }

    if (maxL > 0) {
      el.scrollLeft = Math.round(maxL * scrollXRatioRef.current);
    }
  }, [calculatedZoom, zoom, device, visualBaseWidth, totalVisualScale]);

  useEffect(() => {
    setCanvasVisualScale(totalVisualScale);
  }, [totalVisualScale, setCanvasVisualScale]);

  const handleDeviceChange = useCallback(
    (nextDevice: "desktop" | "mobile") => {
      if (nextDevice === device) return;
      pendingZoomAnchorRef.current = null;
      scrollXRatioRef.current = 0.5;
      scrollYRatioRef.current = 0;
      snapOverlayRef.current?.clear();
      setActiveBreakpoint(nextDevice);
      setDeviceOverride(nextDevice);
    },
    [device, setActiveBreakpoint],
  );

  const handleZoomOut = useCallback(() => {
    const nearest =
      [...ZOOM_PRESETS].reverse().find((p) => p < calculatedZoom) ??
      ZOOM_PRESETS[0];
    if (nearest === calculatedZoom) return;
    pendingZoomAnchorRef.current = captureViewportCenterAnchor();
    markCanvasZooming();
    setZoom(nearest);
  }, [calculatedZoom, captureViewportCenterAnchor, markCanvasZooming]);

  const handleZoomIn = useCallback(() => {
    const nearest =
      ZOOM_PRESETS.find((p) => p > calculatedZoom && p <= maxZoom) ?? maxZoom;
    if (nearest === calculatedZoom) return;
    pendingZoomAnchorRef.current = captureViewportCenterAnchor();
    markCanvasZooming();
    setZoom(nearest);
  }, [calculatedZoom, captureViewportCenterAnchor, maxZoom, markCanvasZooming]);

  const handleManualSave = useCallback(() => {
    if (isPublishedProLockedRef.current) {
      setUpgradeModalOpen(true);
      return;
    }
    if (inFlightSaveRef.current && !hasPendingChangeRef.current) return;
    void flushAutosave(false);
  }, [flushAutosave]);

  const handleExitClick = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
        return;
      }
      const hasDirtyState =
        hasPendingChangeRef.current ||
        Boolean(inFlightSaveRef.current) ||
        Boolean(timerRef.current) ||
        autosaveStatus === "unsaved" ||
        autosaveStatus === "saving" ||
        autosaveStatus === "error";
      if (hasDirtyState) {
        e.preventDefault();
        setExitConfirmOpen(true);
      }
    },
    [autosaveStatus],
  );

  useBuilderShortcuts({
    onUndo: () => {
      if (pastStates.length > 0) undo();
    },
    onRedo: () => {
      if (futureStates.length > 0) redo();
    },
    onSave: handleManualSave,
    onZoomIn: handleZoomIn,
    onZoomOut: handleZoomOut,
    onZoomFit: () => setZoom("fit"),
  });

  const openInspector = useCallback(() => {
    if (typeof window !== "undefined" && window.innerWidth >= 1024) {
      setIsInspectorOpen(true);
    } else {
      setMobileSheet("inspector");
    }
  }, []);

  const openMobileSheet = useCallback((next: MobileSheetTab | null) => {
    setMobileSheet(next);
    if (!next) setMobileSheetExpanded(false);
  }, []);

  const handleToggleDesktopTool = (id: BuilderToolId) => {
    setActiveTool((prev) => (prev === id ? null : id));
  };

  // Switch between standard & custom OS 2.0 pages cleanly in-store
  const handleSelectPage = useCallback(
    (nextPageKey: string) => {
      if (nextPageKey === useBuilderStore.getState().activePageKey) {
        setIsPageMenuOpen(false);
        return;
      }
      const shouldSuppress = !hasPendingChangeRef.current;
      if (shouldSuppress) {
        suppressNextChangeRef.current = true;
      }
      try {
        setActiveImageTarget(null);
        snapOverlayRef.current?.clear();
        switchOS2Page(nextPageKey, manifest);
      } finally {
        if (shouldSuppress) {
          suppressNextChangeRef.current = false;
        }
      }
      setIsPageMenuOpen(false);
    },
    [manifest, switchOS2Page],
  );

  const handleNavigateInEditor = useCallback(
    (href: string): boolean => {
      const safe = sanitizeBuilderUrl(href);
      if (!safe) return false;
      let pathOnly = safe.split("#")[0].split("?")[0].trim() || "/";
      if (storeSlug) {
        const rawPrefix = `/${storeSlug}`;
        const encPrefix = `/${encodeURIComponent(storeSlug)}`;
        if (pathOnly === rawPrefix || pathOnly === encPrefix) {
          pathOnly = "/";
        } else if (pathOnly.startsWith(`${rawPrefix}/`)) {
          pathOnly = pathOnly.slice(rawPrefix.length);
        } else if (pathOnly.startsWith(`${encPrefix}/`)) {
          pathOnly = pathOnly.slice(encPrefix.length);
        }
      }
      const normalized = pathOnly.replace(/\/+$/, "") || "/";
      const pagesByKey = useBuilderStore.getState().os2PagesByKey;
      const selectIfPresent = (pageKey: string): boolean => {
        if (!pagesByKey[pageKey]) return false;
        handleSelectPage(pageKey);
        return true;
      };
      if (normalized === "/") {
        return selectIfPresent("home");
      }
      if (normalized === "/about") {
        return selectIfPresent("about");
      }
      if (
        normalized === "/categories" ||
        normalized === "/catalog" ||
        normalized === "/collections" ||
        normalized === "/products" ||
        normalized === "/shop"
      ) {
        return selectIfPresent("categories-index");
      }
      if (
        normalized.startsWith("/categories/") ||
        normalized.startsWith("/collections/") ||
        normalized.startsWith("/category/")
      ) {
        return selectIfPresent("category-detail");
      }
      if (
        normalized.startsWith("/p/") ||
        normalized.startsWith("/product/") ||
        normalized.startsWith("/products/")
      ) {
        return selectIfPresent("product-detail");
      }
      if (normalized.startsWith("/pages/")) {
        const slug = normalized.slice("/pages/".length).split("/")[0];
        return selectIfPresent(`page:${slug}`);
      }
      return false;
    },
    [handleSelectPage, storeSlug],
  );

  const handleInteractiveAnchorNavigation = useCallback(
    (anchor: HTMLAnchorElement) => {
      const rawHref = (anchor.getAttribute("href") || "").trim();
      const safeHref = sanitizeBuilderUrl(rawHref);
      if (!safeHref) return;
      if (safeHref.startsWith("#")) {
        const hashId = safeHref.slice(1);
        if (hashId && canvasRef.current) {
          const escaped =
            typeof CSS !== "undefined" && typeof CSS.escape === "function"
              ? CSS.escape(hashId)
              : hashId.replace(/[^a-zA-Z0-9_-]/g, "");
          const el = canvasRef.current.querySelector<HTMLElement>(
            `#${escaped}`,
          );
          el?.scrollIntoView({ behavior: "smooth", block: "start" });
        }
        return;
      }
      if (
        /^(?:https?:|mailto:|tel:|wa\.me(?:\/|$))/i.test(safeHref) ||
        safeHref.startsWith("//")
      ) {
        showToast("External link", safeHref, "info");
        return;
      }
      const switched = handleNavigateInEditor(safeHref);
      if (!switched) {
        showToast("Link destination", safeHref, "info");
      }
    },
    [handleNavigateInEditor, showToast],
  );

  const handleToggleLinksDisabled = useCallback(() => {
    setActiveImageTarget(null);
    toggleLinksDisabled();
  }, [toggleLinksDisabled]);

  const selectEnclosingOS2Target = useCallback(
    (el: HTMLElement) => {
      const blockEl = el.closest<HTMLElement>("[data-os2-target]");
      if (blockEl) {
        const raw = blockEl.getAttribute("data-os2-target") || "";
        const [scope, sectionId, blockId] = raw.split(":");
        if (
          (scope === "header" || scope === "page" || scope === "footer") &&
          sectionId &&
          blockId
        ) {
          setSelectedOS2Block({
            scope,
            sectionId,
            blockId,
          });
          return;
        }
      }
      const sectionEl = el.closest<HTMLElement>("[data-os2-section]");
      if (sectionEl) {
        const raw = sectionEl.getAttribute("data-os2-section") || "";
        const [scope, sectionId] = raw.split(":");
        if (
          (scope === "header" || scope === "page" || scope === "footer") &&
          sectionId
        ) {
          setSelectedSectionId(sectionId);
          setSelectedScope(scope);
        }
      }
    },
    [setSelectedOS2Block, setSelectedScope, setSelectedSectionId],
  );

  // Publishing, Rollback & Custom Pages
  const handlePublishClick = () => {
    if (isProTemplate && !hasProAccess) {
      setUpgradeModalOpen(true);
      return;
    }
    setPublishConfirmOpen(true);
  };

  const handleConfirmPublish = async () => {
    if (publishing) return;
    setPublishing(true);
    try {
      const saved = await flushAutosave(true);
      if (!saved) {
        showToast(
          "Save before publish failed",
          "Could not persist latest draft changes before publishing.",
          "error",
        );
        return;
      }
      const res = await publishThemeAction(storeThemeId);
      if (!res.success) {
        if ("requiresUpgrade" in res && res.requiresUpgrade) {
          setPublishConfirmOpen(false);
          setUpgradeModalOpen(true);
          return;
        }
        showToast("Publish failed", res.message, "error");
        return;
      }
      setOS2ThemeStatus("PUBLISHED");
      setPublishConfirmOpen(false);
      showToast(
        "Storefront published",
        "Your live store has been updated with a new snapshot.",
        "success",
      );
    } finally {
      setPublishing(false);
    }
  };

  const handleRollback = async (versionId: string) => {
    const res = await rollbackThemeVersionAction(storeThemeId, versionId);
    if (!res.success) {
      if ("requiresUpgrade" in res && res.requiresUpgrade) {
        setUpgradeModalOpen(true);
        return;
      }
      showToast("Rollback failed", res.message, "error");
      return;
    }
    showToast("Version restored", "Reloading studio state…", "success");
    if (typeof window !== "undefined") {
      window.location.reload();
    }
  };

  const handleConfirmReset = async () => {
    if (resetting) return;
    setResetting(true);
    try {
      await flushIfPending();
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      hasPendingChangeRef.current = false;

      const storeSnapshot = useBuilderStore.getState();
      const targetPageKey = storeSnapshot.activePageKey;
      const targetPageTitle =
        storeSnapshot.os2PagesByKey[targetPageKey]?.title ?? "this page";

      const res = await resetStoreThemePageToDefaultsAction(
        storeThemeId,
        targetPageKey,
      );
      if (!res.success) {
        if ("requiresUpgrade" in res && res.requiresUpgrade) {
          setResetConfirmOpen(false);
          setUpgradeModalOpen(true);
          return;
        }
        showToast("Reset failed", res.message, "error");
        return;
      }

      suppressNextChangeRef.current = true;
      try {
        snapOverlayRef.current?.clear();
        resetOS2ActivePage(
          targetPageKey,
          res.data.templateJson as OS2PageTemplateJson,
          manifest,
        );
      } finally {
        suppressNextChangeRef.current = false;
      }
      clearHistory();
      setAutosaveStatus("saved");
      setResetConfirmOpen(false);
      setIsOverflowMenuOpen(false);
      openMobileSheet(null);
      showToast(
        "Page reset",
        `Restored "${targetPageTitle}" to default sections and styles. A backup snapshot was saved in Version History.`,
        "success",
      );
    } finally {
      setResetting(false);
    }
  };

  const handleCreateCustomPage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creatingPage) return;
    setCreatingPage(true);
    try {
      await flushIfPending();
      const res = await createCustomThemePageAction(storeThemeId, {
        title: newPageTitle,
        slug: newPageSlug,
      });
      if (!res.success) {
        if ("requiresUpgrade" in res && res.requiresUpgrade) {
          setCustomPageModalOpen(false);
          setUpgradeModalOpen(true);
          return;
        }
        showToast("Could not create page", res.message, "error");
        return;
      }
      suppressNextChangeRef.current = true;
      try {
        addOS2CustomPage({
          pageKey: res.page.pageKey,
          route: res.page.route,
          title: res.page.title,
          isCustom: true,
          isPublished: res.page.isPublished,
          templateJson: res.page.templateJson as unknown as OS2PageTemplateJson,
        });
      } finally {
        suppressNextChangeRef.current = false;
      }
      setNewPageTitle("");
      setNewPageSlug("");
      setCustomPageModalOpen(false);
      setIsPageMenuOpen(false);
      showToast("Custom page created", res.page.route, "success");
    } finally {
      setCreatingPage(false);
    }
  };

  const handleToggleCustomPagePublished = async (
    pageKey: string,
    nextPublished: boolean,
  ) => {
    if (busyPageActionRef.current) return;
    busyPageActionRef.current = `toggle:${pageKey}`;
    try {
      await flushIfPending();
      const res = await updateCustomThemePageAction(storeThemeId, pageKey, {
        isPublished: nextPublished,
      });
      if (!res.success) {
        if ("requiresUpgrade" in res && res.requiresUpgrade) {
          setUpgradeModalOpen(true);
          return;
        }
        showToast("Update failed", res.message, "error");
        return;
      }
      suppressNextChangeRef.current = true;
      try {
        updateOS2CustomPageMeta(pageKey, { isPublished: nextPublished });
      } finally {
        suppressNextChangeRef.current = false;
      }
      showToast(
        nextPublished ? "Page published" : "Page set to draft",
        undefined,
        "success",
      );
    } finally {
      busyPageActionRef.current = null;
    }
  };

  const handleDeleteCustomPage = async (pageKey: string) => {
    if (busyPageActionRef.current) return;
    busyPageActionRef.current = `delete:${pageKey}`;
    try {
      await flushIfPending();
      const res = await deleteCustomThemePageAction(storeThemeId, pageKey);
      if (!res.success) {
        if ("requiresUpgrade" in res && res.requiresUpgrade) {
          setUpgradeModalOpen(true);
          return;
        }
        showToast("Delete failed", res.message, "error");
        return;
      }
      suppressNextChangeRef.current = true;
      try {
        removeOS2CustomPage(pageKey);
      } finally {
        suppressNextChangeRef.current = false;
      }
      showToast("Page deleted", undefined, "success");
    } finally {
      busyPageActionRef.current = null;
    }
  };

  // Ordered Pages & Route Metadata
  const orderedPages = useMemo(() => {
    const list = Object.values(os2PagesByKey);
    const stdOrder = [
      "home",
      "about",
      "categories-index",
      "category-detail",
      "product-detail",
    ];
    return [...list].sort((a, b) => {
      const ia = stdOrder.indexOf(a.pageKey);
      const ib = stdOrder.indexOf(b.pageKey);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.title.localeCompare(b.title);
    });
  }, [os2PagesByKey]);

  const customPages = useMemo(
    () => orderedPages.filter((p) => p.isCustom),
    [orderedPages],
  );
  const customPageRoutes = useMemo(
    () => customPages.map((p) => ({ label: p.title, href: p.route })),
    [customPages],
  );

  const activePage = os2PagesByKey[activePageKey];
  const activePageIsCustom = activePage?.isCustom;
  const activePageTitle = activePage?.title;
  const activePageTemplate = activePage?.templateJson ?? EMPTY_OS2_CONTAINER;

  // Keep Interactive Mode (linksDisabled === false) strictly in sync with live
  // flat canvas slices (positions, sizes, baseSlots, fontSize, fontFamily, etc.)
  // without re-rendering during Edit Mode drags or creating undo/autosave noise.
  const [interactiveCanvasRev, setInteractiveCanvasRev] = useState(0);
  useEffect(() => {
    if (linksDisabled) return;
    return useBuilderStore.subscribe((nextState, prevState) => {
      if (hasPersistedOS2StateChanged(nextState, prevState)) {
        setInteractiveCanvasRev((v) => v + 1);
      }
    });
  }, [linksDisabled]);

  const renderedContainers = useMemo(() => {
    void interactiveCanvasRev;
    if (linksDisabled || !os2Mode) {
      return {
        headerGroup: os2HeaderGroup,
        pageTemplate: activePageTemplate,
        footerGroup: os2FooterGroup,
      };
    }
    const packed = packFlatSlicesIntoOS2Containers(
      useBuilderStore.getState(),
      manifest,
    );
    return {
      headerGroup: packed.headerGroup,
      pageTemplate: packed.activePageTemplate,
      footerGroup: packed.footerGroup,
    };
  }, [
    linksDisabled,
    os2Mode,
    interactiveCanvasRev,
    os2HeaderGroup,
    activePageTemplate,
    os2FooterGroup,
    manifest,
  ]);

  useEffect(() => {
    const raf = requestAnimationFrame(measureCanvasHeight);
    return () => cancelAnimationFrame(raf);
  }, [measureCanvasHeight, activePageKey, activePageTemplate, device, bundle]);

  const routeEntity: OS2RouteEntity = useMemo(() => {
    if (activePageKey === "product-detail") {
      const first = catalog?.products?.[0];
      if (first) {
        return {
          kind: "product",
          product: catalogProductToDetailProduct(first),
          recommended: (catalog?.products ?? [])
            .slice(1, 5)
            .map(catalogProductToDetailProduct),
        };
      }
      return { kind: "none" };
    }

    if (activePageKey === "category-detail") {
      const firstCat = catalog?.categories?.[0];
      if (firstCat) {
        const uiCat = mapCategory(firstCat);
        const catProducts = (catalog?.products ?? [])
          .filter((p) => p.categoryId === firstCat.id)
          .map(mapProduct);
        return {
          kind: "category",
          category: uiCat,
          products:
            catProducts.length > 0 ? catProducts : PREVIEW_SAMPLE_PRODUCTS,
        };
      }
      return {
        kind: "category",
        category: {
          name: "Featured Collection",
          description: "Preview category items.",
        },
        products: PREVIEW_SAMPLE_PRODUCTS,
      };
    }

    if (activePageIsCustom) {
      return {
        kind: "custom-page",
        title: activePageTitle ?? "Custom Page",
        slug: activePageKey.replace(/^page:/, ""),
      };
    }

    return { kind: "none" };
  }, [activePageKey, activePageIsCustom, activePageTitle, catalog]);

  const mergedSettingsData: Record<string, unknown> = useMemo(
    () => ({
      ...os2SettingsData,
      ...globalBrand,
    }),
    [os2SettingsData, globalBrand],
  );

  const hasCustomStoreLogo =
    typeof storeData.logo === "string" && storeData.logo.trim().length > 0;

  const { cssVars: storefrontCssVars, resolved: resolvedTokens } = useMemo(
    () =>
      buildStorefrontThemeTokens({
        settingsData: mergedSettingsData,
        brandDefaults: manifest.brandDefaults,
        storeLogo: hasCustomStoreLogo
          ? (storeData.logo as string)
          : RIFF_BRAND_ASSETS.logoOrangeSvg,
      }),
    [
      mergedSettingsData,
      manifest.brandDefaults,
      hasCustomStoreLogo,
      storeData.logo,
    ],
  );

  // Default to Riff's logo in the template builder until the store sets its own logo.
  const builderStoreData = useMemo<StorefrontStoreData>(() => {
    if (hasCustomStoreLogo) return storeData;
    const defaultLogo =
      getRelativeLuminance(resolvedTokens.backgroundColor) < 0.2
        ? RIFF_BRAND_ASSETS.logoWhiteSvg
        : RIFF_BRAND_ASSETS.logoOrangeSvg;
    return {
      ...storeData,
      logo: defaultLogo,
    };
  }, [hasCustomStoreLogo, storeData, resolvedTokens.backgroundColor]);

  useEffect(() => {
    setStoreInfo(toBuilderStoreInfo(builderStoreData));
  }, [builderStoreData, setStoreInfo]);

  const checkoutCssVars = useMemo(
    () =>
      buildCheckoutThemeTokens({
        primaryColor: resolvedTokens.primaryColor,
        accentColor: resolvedTokens.secondaryColor,
        borderRadius: resolvedTokens.borderRadiusKey,
      }),
    [
      resolvedTokens.primaryColor,
      resolvedTokens.secondaryColor,
      resolvedTokens.borderRadiusKey,
    ],
  );

  const extraFlatFonts = Object.values(fontFamily).filter(
    (f): f is string => typeof f === "string" && f.length > 0,
  );
  const builderFontsHref =
    BUILDER_CATALOG_FONTS_HREF ??
    buildGoogleFontsHref(
      collectStorefrontFontValues({
        headingFont: resolvedTokens.headingFont,
        bodyFont: resolvedTokens.bodyFont,
        sections: [
          ...Object.values(renderedContainers.headerGroup.sections),
          ...Object.values(renderedContainers.pageTemplate.sections),
          ...Object.values(renderedContainers.footerGroup.sections),
        ],
        extraFonts: [...(manifest.googleFonts ?? []), ...extraFlatFonts],
      }),
    );

  const activeRoute = activePage?.route || "/";
  const cleanPreviewPath = (() => {
    if (activeRoute === "/") return "";
    if (activeRoute === "/categories/[slug]") {
      const firstCatSlug = catalog?.categories?.[0]?.slug;
      return firstCatSlug
        ? `/categories/${encodeURIComponent(firstCatSlug)}`
        : "/categories";
    }
    if (activeRoute === "/product/[id]") {
      const firstProductSlug = catalog?.products?.[0]?.slug;
      return firstProductSlug
        ? `/p/${encodeURIComponent(firstProductSlug)}`
        : "";
    }
    return activeRoute.includes("[") ? "" : activeRoute;
  })();
  const previewHref = storeSlug
    ? `/${encodeURIComponent(storeSlug)}${cleanPreviewPath}?previewThemeId=${encodeURIComponent(storeThemeId)}`
    : null;

  const handleOpenPreview = useCallback(
    async (e: React.MouseEvent<HTMLAnchorElement>, afterClick?: () => void) => {
      if (
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey ||
        e.button !== 0 ||
        !previewHref
      ) {
        afterClick?.();
        return;
      }
      const needsFlush =
        hasPendingChangeRef.current ||
        Boolean(inFlightSaveRef.current) ||
        Boolean(timerRef.current) ||
        autosaveStatus === "unsaved" ||
        autosaveStatus === "saving";
      if (!needsFlush) {
        afterClick?.();
        return;
      }

      e.preventDefault();
      afterClick?.();
      const previewWindow = window.open("about:blank", "_blank");
      const saved = await flushAutosave(true);
      if (!saved) {
        if (previewWindow && !previewWindow.closed) {
          previewWindow.close();
        }
        showToast(
          "Preview unavailable",
          "Could not save your latest changes before opening preview.",
          "error",
        );
        return;
      }
      if (previewWindow && !previewWindow.closed) {
        previewWindow.location.href = previewHref;
      } else {
        window.open(previewHref, "_blank", "noopener,noreferrer");
      }
    },
    [autosaveStatus, flushAutosave, previewHref, showToast],
  );

  const selectedTarget = useMemo<OS2SelectionTarget | null>(() => {
    if (selectedOS2Block) {
      return {
        scope: selectedOS2Block.scope,
        sectionId: selectedOS2Block.sectionId,
        blockId: selectedOS2Block.blockId,
      };
    }
    if (selectedSectionId) {
      const resolvedScope: OS2Scope =
        selectedScope ??
        (os2HeaderGroup.sections[selectedSectionId]
          ? "header"
          : os2FooterGroup.sections[selectedSectionId]
            ? "footer"
            : "page");
      return {
        scope: resolvedScope,
        sectionId: selectedSectionId,
      };
    }
    return null;
  }, [
    selectedOS2Block,
    selectedSectionId,
    selectedScope,
    os2HeaderGroup.sections,
    os2FooterGroup.sections,
  ]);

  // Close floating image editor when a canvas text/button/icon node is selected
  useEffect(() => {
    if (!selectedBlockId) return;
    const raf = requestAnimationFrame(() => setActiveImageTarget(null));
    return () => cancelAnimationFrame(raf);
  }, [selectedBlockId]);

  const handleOpenImageEditor = useCallback(
    (target: OS2EditableImageTarget | null) => {
      setActiveImageTarget(target);
      if (!target) return;
      setSelectedBlockId(null);
      setIsEditingText(false);
      if (target.blockId) {
        setSelectedOS2Block({
          scope: target.scope,
          sectionId: target.sectionId,
          blockId: target.blockId,
        });
      } else if (target.subSectionId) {
        setSelectedSectionId(target.subSectionId);
        setSelectedScope(target.scope);
      } else {
        setSelectedSectionId(target.sectionId);
        setSelectedScope(target.scope);
      }
      openInspector();
      setFocusedFieldRequest({ key: target.settingKey, nonce: Date.now() });
    },
    [
      openInspector,
      setIsEditingText,
      setSelectedBlockId,
      setSelectedOS2Block,
      setSelectedScope,
      setSelectedSectionId,
    ],
  );

  const editorActionsRef = useRef({
    manifest,
    os2HeaderGroup,
    os2FooterGroup,
    activePageTemplate,
    setSelectedSectionId,
    setSelectedBlockId,
    setSelectedOS2Block,
    setSelectedScope,
    setIsEditingText,
    setHoveredTargetState,
    setHoveredSectionId,
    moveOS2Section,
    duplicateOS2Section,
    toggleOS2SectionDisabled,
    removeOS2Section,
    setInsertTarget,
    addOS2Section,
    updateSectionProp,
    moveOS2Block,
    duplicateOS2Block,
    removeOS2Block,
    toggleOS2BlockDisabled,
    updateOS2BlockSetting,
    updateOS2BlockStyle,
    handleNavigateInEditor,
    updateNavItem,
    requestOpenIconPicker,
    handleOpenImageEditor,
  });

  useLayoutEffect(() => {
    editorActionsRef.current = {
      manifest,
      os2HeaderGroup,
      os2FooterGroup,
      activePageTemplate,
      setSelectedSectionId,
      setSelectedBlockId,
      setSelectedOS2Block,
      setSelectedScope,
      setIsEditingText,
      setHoveredTargetState,
      setHoveredSectionId,
      moveOS2Section,
      duplicateOS2Section,
      toggleOS2SectionDisabled,
      removeOS2Section,
      setInsertTarget,
      addOS2Section,
      updateSectionProp,
      moveOS2Block,
      duplicateOS2Block,
      removeOS2Block,
      toggleOS2BlockDisabled,
      updateOS2BlockSetting,
      updateOS2BlockStyle,
      handleNavigateInEditor,
      updateNavItem,
      requestOpenIconPicker,
      handleOpenImageEditor,
    };
  }, [
    manifest,
    os2HeaderGroup,
    os2FooterGroup,
    activePageTemplate,
    setSelectedSectionId,
    setSelectedBlockId,
    setSelectedOS2Block,
    setSelectedScope,
    setIsEditingText,
    setHoveredSectionId,
    moveOS2Section,
    duplicateOS2Section,
    toggleOS2SectionDisabled,
    removeOS2Section,
    addOS2Section,
    updateSectionProp,
    moveOS2Block,
    duplicateOS2Block,
    removeOS2Block,
    toggleOS2BlockDisabled,
    updateOS2BlockSetting,
    updateOS2BlockStyle,
    handleNavigateInEditor,
    updateNavItem,
    requestOpenIconPicker,
    handleOpenImageEditor,
  ]);

  const editorContextValue = useMemo<OS2EditorContextValue>(
    () => ({
      isDesignMode: true,
      linksDisabled,
      activePageKey,
      activeBreakpoint: device,
      previewDataMode,
      activeSectionProps: sectionProps,
      selectedSubSectionId: selectedSectionId,
      onSelectSubSection: (subId) => {
        editorActionsRef.current.setSelectedSectionId(subId);
      },
      canvasVisualScale: totalVisualScale,
      renderCanvasText: EditableText,
      renderCanvasButton: EditableButton,
      renderCanvasIcon: EditableIcon,
      selectedTarget,
      hoveredTarget: hoveredTargetState,
      onSelectTarget: (target) => {
        const a = editorActionsRef.current;
        if (!target) {
          a.setSelectedSectionId(null);
          a.setSelectedBlockId(null);
          a.setSelectedOS2Block(null);
          a.setSelectedScope(null);
          a.setIsEditingText(false);
          return;
        }
        if (target.blockId) {
          a.setSelectedOS2Block({
            scope: target.scope,
            sectionId: target.sectionId,
            blockId: target.blockId,
          });
        } else {
          a.setSelectedSectionId(target.sectionId);
          a.setSelectedScope(target.scope);
        }
      },
      onHoverTarget: (target) => {
        const a = editorActionsRef.current;
        a.setHoveredTargetState(target);
        a.setHoveredSectionId(target && !target.blockId ? target.sectionId : null);
      },
      onMoveSection: (scope, sectionId, dir) => {
        const a = editorActionsRef.current;
        const container =
          scope === "header"
            ? a.os2HeaderGroup
            : scope === "footer"
              ? a.os2FooterGroup
              : a.activePageTemplate;
        const idx = container.order.indexOf(sectionId);
        if (idx !== -1) {
          a.moveOS2Section(scope, idx, idx + dir);
        }
      },
      onReorderSection: (scope, fromIndex, toIndex) => {
        editorActionsRef.current.moveOS2Section(scope, fromIndex, toIndex);
      },
      onDuplicateSection: (scope, sectionId) => {
        const a = editorActionsRef.current;
        a.duplicateOS2Section(scope, sectionId, a.manifest);
      },
      onToggleSectionDisabled: (scope, sectionId) => {
        editorActionsRef.current.toggleOS2SectionDisabled(scope, sectionId);
      },
      onDeleteSection: (scope, sectionId) => {
        editorActionsRef.current.removeOS2Section(scope, sectionId);
      },
      onOpenInsertModal: (scope, insertAfterIndex) => {
        editorActionsRef.current.setInsertTarget({ scope, insertAfterIndex });
      },
      onDropNewSection: (scope, sectionType, insertAfterIndex) => {
        const a = editorActionsRef.current;
        const schema = a.manifest.os2Sections[sectionType];
        if (schema) {
          a.addOS2Section(scope, schema, insertAfterIndex);
        }
      },
      onUpdateSectionSetting: (_scope, sectionId, key, value) => {
        editorActionsRef.current.updateSectionProp(sectionId, key, value);
      },
      onReorderBlock: (scope, sectionId, fromIndex, toIndex) => {
        editorActionsRef.current.moveOS2Block(
          scope,
          sectionId,
          fromIndex,
          toIndex,
        );
      },
      onDuplicateBlock: (scope, sectionId, blockId) => {
        editorActionsRef.current.duplicateOS2Block(scope, sectionId, blockId);
      },
      onDeleteBlock: (scope, sectionId, blockId) => {
        editorActionsRef.current.removeOS2Block(scope, sectionId, blockId);
      },
      onToggleBlockDisabled: (scope, sectionId, blockId) => {
        editorActionsRef.current.toggleOS2BlockDisabled(
          scope,
          sectionId,
          blockId,
        );
      },
      onUpdateBlockSetting: (scope, sectionId, blockId, key, value) => {
        editorActionsRef.current.updateOS2BlockSetting(
          scope,
          sectionId,
          blockId,
          key,
          value,
        );
      },
      onUpdateBlockStyle: (scope, sectionId, blockId, patch) => {
        editorActionsRef.current.updateOS2BlockStyle(
          scope,
          sectionId,
          blockId,
          patch,
        );
      },
      onNavigateInEditor: (href) => {
        if (useBuilderStore.getState().linksDisabled) return;
        editorActionsRef.current.handleNavigateInEditor(href);
      },
      onUpdateNavItem: (idx, patch) => {
        editorActionsRef.current.updateNavItem(idx, patch);
      },
      onRequestOpenIconPicker: (targetKey) => {
        editorActionsRef.current.requestOpenIconPicker(targetKey);
      },
      activeImageTarget,
      onOpenImageEditor: (target) => {
        editorActionsRef.current.handleOpenImageEditor(target);
      },
    }),
    [
      linksDisabled,
      activePageKey,
      device,
      previewDataMode,
      sectionProps,
      selectedSectionId,
      totalVisualScale,
      selectedTarget,
      hoveredTargetState,
      activeImageTarget,
    ],
  );

  const renderToolBody = (tool: BuilderToolId, isMobile: boolean) => (
    <OS2ToolBody
      tool={tool}
      isMobile={isMobile}
      mobileStructureTab={mobileStructureTab}
      activePageKey={activePageKey}
      activePageTitle={activePageTitle}
      manifest={manifest}
      storeThemeId={storeThemeId}
      gridSize={gridSize as 4 | 8 | 16}
      customPages={customPages}
      onChangeMobileStructureTab={setMobileStructureTab}
      onInspectSelection={openInspector}
      onOpenOS2InsertModal={(scope, idx) =>
        setInsertTarget({ scope, insertAfterIndex: idx })
      }
      onSelectPage={handleSelectPage}
      onCloseMobileSheet={() => openMobileSheet(null)}
      onCreateCustomPage={() => setCustomPageModalOpen(true)}
      onToggleCustomPagePublished={handleToggleCustomPagePublished}
      onDeleteCustomPage={handleDeleteCustomPage}
      onRollback={handleRollback}
      onSetGridSize={setGridSize}
      onOpenResetConfirm={() => setResetConfirmOpen(true)}
    />
  );

  const hasSelection = Boolean(
    selectedBlockId || selectedOS2Block || selectedSectionId,
  );
  const inspectorHeaderTitle =
    selectedBlockId || selectedOS2Block
      ? "Element Properties"
      : selectedSectionId
        ? "Section Settings"
        : "Inspector";
  const mobileSheetTitle =
    mobileSheet === "inspector"
      ? inspectorHeaderTitle
      : mobileSheet === "sections"
        ? mobileStructureTab === "elements"
          ? "Page Elements"
          : mobileStructureTab === "text"
            ? "Typography & Copy"
            : "Page Sections"
        : (TOOL_RAIL_ITEMS.find((item) => item.id === mobileSheet)?.title ??
          "Studio Tools");

  return (
    <div
      ref={editorRootRef}
      className="fixed inset-0 z-40 flex flex-col overflow-hidden bg-[var(--dash-canvas)] text-[var(--dash-ink)] font-sans"
      style={{ touchAction: "manipulation" }}
    >
      {builderFontsHref && (
        <link rel="stylesheet" href={builderFontsHref} precedence="default" />
      )}

      {/* ── STUDIO TOP BAR ── */}
      <OS2StudioTopBar
        pageMenuRef={pageMenuRef}
        zoomMenuRef={zoomMenuRef}
        isMobileViewport={isMobileViewport}
        isPageMenuOpen={isPageMenuOpen}
        isZoomMenuOpen={isZoomMenuOpen}
        isOverflowMenuOpen={isOverflowMenuOpen}
        activePageTitle={activePageTitle}
        activePageKey={activePageKey}
        orderedPages={orderedPages}
        currentStatus={currentStatus}
        device={device}
        zoom={zoom}
        calculatedZoom={calculatedZoom}
        maxZoom={maxZoom}
        mounted={mounted}
        canUndo={pastStates.length > 0}
        canRedo={futureStates.length > 0}
        showGrid={showGrid}
        snapEnabled={snapEnabled}
        linksDisabled={linksDisabled}
        autosaveStatus={autosaveStatus}
        isPublishedProLocked={isPublishedProLocked}
        previewHref={previewHref}
        publishing={publishing}
        isProLockedForPublish={isProTemplate && !hasProAccess}
        onExitClick={handleExitClick}
        onTogglePageMenu={() => {
          setIsPageMenuOpen((p) => !p);
          setIsZoomMenuOpen(false);
          setIsOverflowMenuOpen(false);
        }}
        onSelectPage={handleSelectPage}
        onDeleteCustomPage={handleDeleteCustomPage}
        onOpenCreateCustomPage={() => {
          setCustomPageModalOpen(true);
          setIsPageMenuOpen(false);
        }}
        onDeviceChange={handleDeviceChange}
        onZoomOut={handleZoomOut}
        onZoomIn={handleZoomIn}
        onToggleZoomMenu={() => {
          setIsZoomMenuOpen((z) => !z);
          setIsPageMenuOpen(false);
          setIsOverflowMenuOpen(false);
        }}
        onSelectZoom={(nextZoom) => {
          pendingZoomAnchorRef.current =
            nextZoom === "fit" ? null : captureViewportCenterAnchor();
          if (nextZoom === "fit") {
            scrollXRatioRef.current = 0.5;
          }
          markCanvasZooming();
          setZoom(
            nextZoom === "fit" ? "fit" : Math.min(maxZoom, nextZoom),
          );
          setIsZoomMenuOpen(false);
        }}
        onUndo={() => undo()}
        onRedo={() => redo()}
        onToggleGrid={() => setShowGrid(!showGrid)}
        onToggleSnap={() => setSnapEnabled(!snapEnabled)}
        onToggleLinksDisabled={handleToggleLinksDisabled}
        onManualSave={handleManualSave}
        onOpenResetConfirm={() => setResetConfirmOpen(true)}
        onOpenPreview={handleOpenPreview}
        onPublishClick={handlePublishClick}
        onToggleOverflowMenu={() => {
          setIsOverflowMenuOpen((o) => !o);
          setIsPageMenuOpen(false);
          setIsZoomMenuOpen(false);
        }}
      />

      {isPublishedProLocked && (
        <div
          role="status"
          className="flex-none bg-[var(--dash-surface)] border-b border-[var(--dash-border-strong)] border-l-4 border-l-[var(--dash-brand)] px-3 sm:px-4 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 z-30"
        >
          <div className="flex items-start sm:items-center gap-2 min-w-0">
            <AlertTriangleIcon className="w-4 h-4 text-[var(--dash-brand)] shrink-0 mt-0.5 sm:mt-0" />
            <p className="text-[11.5px] sm:text-[12px] text-[var(--dash-ink-secondary)] leading-snug">
              <strong className="font-semibold text-[var(--dash-ink)]">
                Pro plan inactive:
              </strong>{" "}
              Live shoppers see Default Template while your saved Pro theme
              stays safe. Upgrade to save &amp; republish, or switch to a Free
              theme.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/dashboard/store-settings/store-appearance/templates"
              onClick={handleExitClick}
              className="min-h-[36px] sm:min-h-0 sm:h-7 px-3 rounded-full border border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] hover:bg-[var(--dash-surface-inset)] text-[11px] font-medium text-[var(--dash-ink)] inline-flex items-center justify-center whitespace-nowrap"
            >
              Switch theme
            </Link>
            <Link
              href="/dashboard/subscription"
              className="min-h-[36px] sm:min-h-0 sm:h-7 px-3 rounded-full bg-[var(--dash-brand)] hover:bg-[var(--dash-brand-hover)] text-white text-[11px] font-semibold inline-flex items-center justify-center whitespace-nowrap"
            >
              Upgrade plan
            </Link>
          </div>
        </div>
      )}

      {/* ── MAIN WORKBENCH ── */}
      <div className="flex-1 min-h-0 flex relative overflow-hidden">
        {/* Desktop Canva-Inspired Slim Icon Rail + Collapsible Tool Drawer (lg+ only) */}
        {mounted && isDesktopPanelViewport && (
          <OS2DesktopLeftRail
            activeTool={activeTool}
            themeLabel={themeName || manifest.name}
            onToggleTool={handleToggleDesktopTool}
            onCollapseDrawer={() => setActiveTool(null)}
            renderToolBody={renderToolBody}
          />
        )}

        {/* Center Dot-Grid Precision Canvas */}
        <div className="flex-1 min-w-0 min-h-0 relative z-0 flex flex-col">
          <div className="pointer-events-none absolute top-2.5 sm:top-3 inset-x-0 z-[60] flex justify-center px-3">
            <FloatingQuickBar
              onOpenInspector={openInspector}
              onOpenImageEditor={handleOpenImageEditor}
            />
          </div>

          <main
            ref={workspaceRef}
            data-builder-workspace="true"
            onScroll={handleWorkspaceScroll}
            onClick={() => {
              setSelectedBlockId(null);
              setSelectedSectionId(null);
              setSelectedOS2Block(null);
              setSelectedScope(null);
              setIsEditingText(false);
              setActiveImageTarget(null);
            }}
            className="flex-1 min-w-0 min-h-0 overflow-auto overscroll-none relative bg-[var(--dash-canvas)]"
            style={{
              touchAction: "pan-x pan-y",
              backgroundImage:
                "radial-gradient(var(--dash-border-strong) 1px, transparent 1px)",
              backgroundSize: "20px 20px",
            }}
          >
            <div
              className={`min-h-full min-w-full w-max flex items-start ${
                zoom === "fit"
                  ? device === "mobile"
                    ? "px-1.5 py-4 sm:px-7 sm:py-10"
                    : "px-3 py-5 sm:px-7 sm:py-10"
                  : isMobileViewport
                    ? "px-3 py-5 sm:px-7 sm:py-10"
                    : "px-6 py-8 sm:px-20 sm:py-16"
              }`}
            >
              <div
                ref={canvasFrameRef}
                className={`relative mx-auto shrink-0 bg-white border border-[var(--dash-border-strong)] overflow-clip ${
                  isMobileViewport
                    ? "shadow-none"
                    : "shadow-[0_4px_16px_-4px_rgba(15,14,13,0.10)]"
                }`}
                style={{
                  width: `${Math.round(visualBaseWidth * zoomRatio)}px`,
                  height: `${Math.max(1, Math.round(contentHeight * totalVisualScale))}px`,
                  borderRadius: frameBorderRadius,
                }}
              >
                <div
                  id="builder-canvas"
                  ref={canvasRef}
                  data-links-disabled={linksDisabled ? "true" : "false"}
                  onDragStartCapture={(e) => {
                    if (!linksDisabled) return;
                    const target = e.target as HTMLElement | null;
                    if (!target || target.closest('[data-builder-ui="true"]')) {
                      return;
                    }
                    if (
                      target.closest("a[href], area[href]") &&
                      !target.closest('[draggable="true"]')
                    ) {
                      e.preventDefault();
                    }
                  }}
                  onClickCapture={(e) => {
                    const target = e.target as HTMLElement | null;
                    if (!target || target.closest('[data-builder-ui="true"]')) {
                      return;
                    }

                    const anchor = target.closest<HTMLAnchorElement>(
                      "a[href], area[href]",
                    );

                    if (linksDisabled) {
                      const isEditableTarget = Boolean(
                        target.closest(
                          '[data-layout-node], [data-canvas-node-id], [data-os2-inline-edit="true"], [data-os2-image-trigger="true"], [data-os2-editable-image="true"], [contenteditable="true"]',
                        ),
                      );
                      if (isEditableTarget) {
                        if (anchor) e.preventDefault();
                        return;
                      }
                      const interactiveEl = target.closest<HTMLElement>(
                        'a[href], area[href], button, [role="button"], input[type="submit"], input[type="button"]',
                      );
                      if (interactiveEl) {
                        e.preventDefault();
                        e.stopPropagation();
                        selectEnclosingOS2Target(interactiveEl);
                      }
                      return;
                    }

                    // Interactive / Follow Links Mode: keep navigation inside builder
                    if (!anchor) return;
                    e.preventDefault();
                    e.stopPropagation();
                    handleInteractiveAnchorNavigation(anchor);
                  }}
                  onAuxClickCapture={(e) => {
                    const target = e.target as HTMLElement | null;
                    if (!target || target.closest('[data-builder-ui="true"]')) {
                      return;
                    }
                    if (target.closest("a[href], area[href]")) {
                      e.preventDefault();
                      e.stopPropagation();
                    }
                  }}
                  onKeyDownCapture={(e) => {
                    const target = e.target as HTMLElement | null;
                    if (
                      !target ||
                      target.closest('[data-builder-ui="true"]') ||
                      target.closest('[contenteditable="true"]')
                    ) {
                      return;
                    }
                    if (e.key !== "Enter" && e.key !== " ") return;
                    const anchor = target.closest<HTMLAnchorElement>(
                      "a[href], area[href]",
                    );
                    if (anchor) {
                      e.preventDefault();
                      e.stopPropagation();
                      if (!linksDisabled && e.key === "Enter") {
                        handleInteractiveAnchorNavigation(anchor);
                      }
                      return;
                    }
                    if (
                      linksDisabled &&
                      !target.closest(
                        '[data-layout-node], [data-canvas-node-id], [data-os2-inline-edit="true"], [data-os2-image-trigger="true"], [data-os2-editable-image="true"]',
                      ) &&
                      target.closest(
                        'button, [role="button"], input[type="submit"], input[type="button"]',
                      )
                    ) {
                      e.preventDefault();
                      e.stopPropagation();
                    }
                  }}
                  onSubmitCapture={(e) => {
                    const target = e.target as HTMLElement | null;
                    if (!target || target.closest('[data-builder-ui="true"]')) {
                      return;
                    }
                    e.preventDefault();
                    if (linksDisabled) {
                      e.stopPropagation();
                    }
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (e.target === e.currentTarget) {
                      setSelectedBlockId(null);
                      setSelectedSectionId(null);
                      setSelectedOS2Block(null);
                      setSelectedScope(null);
                      setIsEditingText(false);
                      setActiveImageTarget(null);
                    }
                  }}
                  className="template-light relative origin-top-left overflow-x-clip bg-[var(--color-bg-primary)] text-[var(--color-text-primary)] antialiased @container"
                  style={
                    {
                      ...storefrontCssVars,
                      ...checkoutCssVars,
                      width: `${logicalCanvasWidth}px`,
                      ...(isCanvasScaled
                        ? { transform: `scale(${totalVisualScale})` }
                        : {}),
                      "--preview-banner-height": "0px",
                      fontFamily: resolvedTokens.bodyFont,
                    } as React.CSSProperties
                  }
                >
                  <SnapLinesOverlay ref={snapOverlayRef} />

                  {!bundle || !activePage ? (
                    <div className="min-h-[520px] flex flex-col items-center justify-center gap-2.5 text-[var(--dash-ink-tertiary)]">
                      <Loader2Icon className="w-5 h-5 animate-spin text-[var(--dash-brand)]" />
                      <span className="text-[12px] font-medium">
                        Loading template canvas…
                      </span>
                    </div>
                  ) : (
                    <StorefrontRoutingProvider
                      storeSlug={storeSlug}
                      basePath={`/${storeSlug}`}
                    >
                      <OS2ThemeRenderer
                        bundle={bundle}
                        manifest={manifest}
                        templateId={manifest.id}
                        storeData={builderStoreData}
                        catalog={catalog}
                        storeSlug={storeSlug}
                        navigation={navigation}
                        settingsData={mergedSettingsData}
                        headerGroup={renderedContainers.headerGroup}
                        pageTemplate={renderedContainers.pageTemplate}
                        footerGroup={renderedContainers.footerGroup}
                        routeEntity={routeEntity}
                        isPreview={true}
                        editorContext={editorContextValue}
                      />
                    </StorefrontRoutingProvider>
                  )}
                </div>
              </div>
            </div>
          </main>
        </div>

        {/* Right Collapsible Property Inspector (Desktop lg+ only) */}
        {mounted && isDesktopPanelViewport && (
          <aside
            aria-hidden={!isInspectorOpen}
            className={`hidden lg:flex shrink-0 bg-[var(--dash-surface)] flex-col min-h-0 overflow-hidden transition-[width] duration-200 ease-out ${
              isInspectorOpen
                ? "w-[300px] border-l border-[var(--dash-border-strong)]"
                : "w-0 border-l-0 pointer-events-none"
            }`}
          >
            <div className="w-[300px] h-full flex flex-col min-h-0">
              <div className="h-10 px-3 border-b border-[var(--dash-border)] flex items-center justify-between gap-2 shrink-0 bg-[var(--dash-surface)]">
                <span className="text-[12px] font-semibold text-[var(--dash-ink)] truncate">
                  {inspectorHeaderTitle}
                </span>
                <button
                  type="button"
                  onClick={() => setIsInspectorOpen(false)}
                  aria-label="Collapse inspector panel"
                  title="Collapse inspector panel"
                  className="w-7 h-7 rounded-[7px] inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
                >
                  <ChevronRightIcon className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto">
                <InspectorPanel
                  activePage={activePageKey}
                  catalog={catalog}
                  customPageRoutes={customPageRoutes}
                  focusedField={focusedFieldRequest}
                  onCollapse={() => setIsInspectorOpen(false)}
                />
              </div>
            </div>
          </aside>
        )}

        {/* Solid Mobile Slide-Up Bottom Sheet / Tablet Side Drawer */}
        <OS2MobileToolSheet
          mobileSheet={mobileSheet}
          mobileSheetTitle={mobileSheetTitle}
          mobileSheetExpanded={mobileSheetExpanded}
          isMobileViewport={isMobileViewport}
          activePageKey={activePageKey}
          catalog={catalog}
          customPageRoutes={customPageRoutes}
          focusedField={focusedFieldRequest}
          onToggleExpand={() => setMobileSheetExpanded((v) => !v)}
          onClose={() => openMobileSheet(null)}
          renderToolBody={renderToolBody}
        />
      </div>

      {/* ── SOLID MOBILE & TABLET 5-TAB THUMB DOCK ── */}
      <OS2MobileThumbDock
        mobileSheet={mobileSheet}
        hasSelection={hasSelection}
        isInsertOpen={insertTarget !== null}
        onOpenMobileSheet={openMobileSheet}
        onOpenInsertModal={() => setInsertTarget({ scope: "page" })}
      />

      {/* Mobile Slide-Up Studio Actions Modal */}
      <OS2MobileActionsModal
        isOpen={isOverflowMenuOpen}
        onClose={() => setIsOverflowMenuOpen(false)}
        autosaveBadge={
          <AutosaveIndicator
            status={autosaveStatus}
            isLocked={isPublishedProLocked}
          />
        }
        isSaving={autosaveStatus === "saving"}
        isPublishedProLocked={isPublishedProLocked}
        onManualSave={handleManualSave}
        publishing={publishing}
        isProLockedForPublish={isProTemplate && !hasProAccess}
        currentStatus={currentStatus}
        onPublish={handlePublishClick}
        device={device}
        onDeviceChange={handleDeviceChange}
        canUndo={mounted && pastStates.length > 0}
        canRedo={mounted && futureStates.length > 0}
        onUndo={() => undo()}
        onRedo={() => redo()}
        previewHref={previewHref}
        onOpenPreview={handleOpenPreview}
        onOpenPagesAndHistory={() => openMobileSheet("settings")}
        showGrid={showGrid}
        onToggleGrid={() => setShowGrid(!showGrid)}
        snapEnabled={snapEnabled}
        onToggleSnap={() => setSnapEnabled(!snapEnabled)}
        linksDisabled={linksDisabled}
        onToggleLinksDisabled={handleToggleLinksDisabled}
        previewDataMode={previewDataMode}
        onPreviewDataModeChange={setPreviewDataMode}
        onResetPage={() => setResetConfirmOpen(true)}
      />

      {/* Mobile Slide-Up Miniature-Page Switcher Modal */}
      <OS2MobilePageSwitcher
        isOpen={isPageMenuOpen && isMobileViewport}
        pages={orderedPages}
        activePageKey={activePageKey}
        manifest={manifest}
        storeName={
          typeof storeData.store_name === "string" &&
          storeData.store_name.trim()
            ? storeData.store_name
            : themeName || manifest.name
        }
        storefrontCssVars={storefrontCssVars}
        onSelectPage={handleSelectPage}
        onDeleteCustomPage={(pageKey) => void handleDeleteCustomPage(pageKey)}
        onCreateCustomPage={() => {
          setIsPageMenuOpen(false);
          setCustomPageModalOpen(true);
        }}
        onClose={() => setIsPageMenuOpen(false)}
      />

      {/* Add Section Modal */}
      {insertTarget && (
        <OS2SectionPickerModal
          manifest={manifest}
          scope={insertTarget.scope}
          insertAfterIndex={insertTarget.insertAfterIndex}
          onClose={() => setInsertTarget(null)}
        />
      )}

      {/* Create Custom Page Modal */}
      <OS2CreateCustomPageModal
        isOpen={customPageModalOpen}
        newPageTitle={newPageTitle}
        newPageSlug={newPageSlug}
        creatingPage={creatingPage}
        onTitleChange={(val) => {
          setNewPageTitle(val);
          if (
            !newPageSlug ||
            newPageSlug ===
              newPageTitle
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/^-|-$/g, "")
          ) {
            setNewPageSlug(
              val
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/^-+|-+$/g, "")
                .slice(0, 64),
            );
          }
        }}
        onSlugChange={(val) =>
          setNewPageSlug(val.toLowerCase().replace(/[^a-z0-9-]/g, ""))
        }
        onSubmit={handleCreateCustomPage}
        onClose={() => setCustomPageModalOpen(false)}
      />

      {/* Publish Confirmation Modal */}
      <ConfirmationModal
        isOpen={publishConfirmOpen}
        onClose={() => {
          if (!publishing) setPublishConfirmOpen(false);
        }}
        onConfirm={handleConfirmPublish}
        title="Publish your storefront?"
        description="Your current draft becomes the live store. Visitors will see these changes immediately, and a new version snapshot is created so you can restore it later."
        confirmText={currentStatus === "PUBLISHED" ? "Republish" : "Publish"}
        cancelText="Not yet"
        confirmVariant="brand"
        isLoading={publishing}
        icon={<RocketIcon className="w-5 h-5" />}
      />

      {/* Reset Active Page to Factory Defaults Confirmation Modal */}
      <ConfirmationModal
        isOpen={resetConfirmOpen}
        onClose={() => {
          if (!resetting) setResetConfirmOpen(false);
        }}
        onConfirm={handleConfirmReset}
        title={`Reset ${activePageTitle ?? "this page"} to defaults?`}
        description={`This restores the sections, text, media, and styling on ${activePageTitle ?? "this page"} back to the template's factory defaults. Other pages, header, footer, navigation, and brand settings remain unchanged, and a backup snapshot is saved in Version History.`}
        confirmText="Reset page"
        cancelText="Cancel"
        confirmVariant="danger"
        isLoading={resetting}
        icon={<RefreshCwIcon className="w-5 h-5" />}
      />

      {/* Unsaved Changes Navigation Confirmation Modal */}
      <ConfirmationModal
        isOpen={exitConfirmOpen}
        onClose={() => {
          if (!exitingWithSave) setExitConfirmOpen(false);
        }}
        onConfirm={async () => {
          if (isPublishedProLocked) {
            if (timerRef.current) {
              clearTimeout(timerRef.current);
              timerRef.current = null;
            }
            hasPendingChangeRef.current = false;
            setAutosaveStatus("idle");
            setExitConfirmOpen(false);
            router.push("/dashboard/store-settings/store-appearance/templates");
            return;
          }
          setExitingWithSave(true);
          const saved = await flushAutosave(false);
          setExitingWithSave(false);
          if (saved) {
            setExitConfirmOpen(false);
            router.push("/dashboard/store-settings/store-appearance/templates");
          }
        }}
        title="Leave with unsaved changes?"
        description={
          isPublishedProLocked
            ? "Your Pro plan is inactive, so changes to this published Pro theme cannot be saved until you upgrade. Discard your edits and return to Themes?"
            : "You have unsaved section edits in your draft. Save before leaving so nothing is lost."
        }
        confirmText={isPublishedProLocked ? "Discard & exit" : "Save & exit"}
        cancelText="Keep editing"
        confirmVariant={isPublishedProLocked ? "danger" : "brand"}
        isLoading={exitingWithSave}
        icon={<AlertTriangleIcon className="w-5 h-5" />}
      >
        {!isPublishedProLocked && (
          <div className="mt-3">
            <button
              type="button"
              disabled={exitingWithSave}
              onClick={() => {
                if (timerRef.current) {
                  clearTimeout(timerRef.current);
                  timerRef.current = null;
                }
                hasPendingChangeRef.current = false;
                setAutosaveStatus("idle");
                setExitConfirmOpen(false);
                router.push(
                  "/dashboard/store-settings/store-appearance/templates",
                );
              }}
              className="text-[12px] font-medium text-[var(--dash-danger)] hover:underline cursor-pointer disabled:opacity-50"
            >
              Discard changes &amp; leave anyway
            </button>
          </div>
        )}
      </ConfirmationModal>

      {/* Pro Upgrade Required Modal */}
      <OS2ProUpgradeModal
        isOpen={upgradeModalOpen}
        themeName={themeName}
        isPublishedProLocked={isPublishedProLocked}
        onClose={() => setUpgradeModalOpen(false)}
      />
    </div>
  );
}







