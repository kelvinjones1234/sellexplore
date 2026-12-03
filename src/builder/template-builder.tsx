"use client";

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

const emptySubscribe = () => () => {};
const ZOOM_PRESETS = [25, 50, 75, 100, 125, 150];
import Link from "next/link";
import { useStore } from "zustand";
import {
  ArrowLeftIcon,
  CaseSensitiveIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  EditIcon,
  ExploreGridIcon,
  ExternalLinkIcon,
  ImageIcon,
  LayersIcon,
  Loader2Icon,
  LockIcon,
  MinusIcon,
  MonitorIcon,
  MoveIcon,
  PaletteIcon,
  PlusIcon,
  RedoIcon,
  RefreshCwIcon,
  SaveIcon,
  SettingsIcon,
  SmartphoneIcon,
  SquareDashedIcon,
  UndoIcon,
  XIcon,
} from "@/src/components/icons";
import { PAGE_REGISTRY, getPageById } from "./page-registry";
import { getPreviewProductPath } from "@/src/lib/site";
import { useBuilderStore } from "@/src/builder/store/use-builder-store";
import { useToast } from "@/src/context/toast-context";
import {
  buildGoogleFontsHref,
  DEFAULT_TEMPLATE_ID,
  deriveGoogleFontsFromBrand,
  getAllTemplateManifests,
  getTemplateManifest,
  isOS2Manifest,
} from "@/src/templates/registry";
import { useCanvasTemplate } from "@/src/templates/use-canvas-template";
import type {
  GlobalBrandDefaults,
  StandardPageKey,
} from "@/src/templates/template.types";
import type { StoreCatalogData } from "@/src/actions/store-catalog.actions";
import {
  getStoreDesignAction,
  resetLegacyTemplateDraftAction,
  switchStoreTemplateDraftAction,
} from "@/src/actions/template.actions";
import ConfirmationModal from "@/src/components/confirmation-modal";
import { portLayoutToTargetTheme } from "@/src/lib/ast-portability";
import {
  BUILDER_CANVAS_SCALE,
  BUILDER_CANVAS_WIDTH,
  DESIGN_WIDTH,
  MOBILE_DESIGN_WIDTH,
} from "@/src/storefront-core/design-constants";
import {
  resolveBorderRadius,
  resolveNavbarHeight,
} from "@/src/storefront-core/layout-utils";
import PublishButton from "./publish-button";
import BrandSettings from "./utils/brand-settings";
import SnapLinesOverlay from "./utils/snap-lines-overlay";
import SectionsLayersPanel from "./panels/sections-layers-panel";
import ElementsPanel from "./panels/elements-panel";
import TextPanel from "./panels/text-panel";
import MediaPanel from "./panels/media-panel";
import PagesPanel from "./panels/pages-panel";
import InspectorPanel from "./panels/inspector-panel";
import FloatingQuickBar from "./floating-quick-bar";
import { useAutosave, type AutosaveStatus } from "./use-autosave";
import { useBuilderShortcuts } from "./use-builder-shortcuts";

type BuilderToolId =
  | "sections"
  | "elements"
  | "text"
  | "media"
  | "theme"
  | "settings";
type MobileSheetTab = BuilderToolId | "inspector";

const TOOL_RAIL_ITEMS: {
  id: BuilderToolId;
  label: string;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: "sections",
    label: "Sections",
    title: "Page Sections",
    icon: LayersIcon,
  },
  {
    id: "elements",
    label: "Elements",
    title: "Page Elements",
    icon: ExploreGridIcon,
  },
  {
    id: "text",
    label: "Text",
    title: "Typography & Copy",
    icon: CaseSensitiveIcon,
  },
  {
    id: "media",
    label: "Media",
    title: "Media & Backgrounds",
    icon: ImageIcon,
  },
  {
    id: "theme",
    label: "Theme",
    title: "Brand & Theme",
    icon: PaletteIcon,
  },
  {
    id: "settings",
    label: "Settings",
    title: "Pages, View & Settings",
    icon: SettingsIcon,
  },
];

const AUTOSAVE_COPY: Record<AutosaveStatus, string> = {
  idle: "Draft",
  saving: "Saving…",
  saved: "Saved",
  unsaved: "Unsaved",
  error: "Save error",
};

const AUTOSAVE_DOT_COLOR: Record<AutosaveStatus, string> = {
  idle: "var(--dash-ink-tertiary)",
  saving: "var(--dash-brand)",
  saved: "#16794F",
  unsaved: "var(--dash-brand)",
  error: "var(--dash-danger)",
};

interface TemplatebuilderProps {
  storeId: string;
  templateId?: string;
  templateName?: string;
  availableTemplateSlugs?: string[];
  lockedTemplateSlugs?: string[];
  activeBrandDefaults?: GlobalBrandDefaults;
  storeSlug?: string;
  storeInfo?: {
    storeName?: string;
    description?: string;
    contactEmail?: string;
    phone?: string;
    address?: string;
    logo?: string;
    socialLinks?: Record<string, string>;
  };
  initialCatalog?: StoreCatalogData | null;
  previewProductSlug?: string;
  initialData: {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    theme: any;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    layout: any;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    navigation?: any;
  };
}

export default function Templatebuilder({
  storeId,
  templateId,
  templateName,
  availableTemplateSlugs,
  lockedTemplateSlugs,
  activeBrandDefaults,
  storeSlug,
  storeInfo,
  initialCatalog,
  previewProductSlug,
  initialData,
}: TemplatebuilderProps) {
  const { showToast } = useToast();

  const [isHydrated, setIsHydrated] = useState(false);
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [activeTool, setActiveTool] = useState<BuilderToolId | null>("sections");
  const [isInspectorOpen, setIsInspectorOpen] = useState<boolean>(true);
  const [activeTemplate, setActiveTemplate] = useState<string>(
    templateId || DEFAULT_TEMPLATE_ID,
  );
  const [activePage, setActivePage] = useState<string>("home");
  const [isPageMenuOpen, setIsPageMenuOpen] = useState(false);
  const [isZoomMenuOpen, setIsZoomMenuOpen] = useState(false);
  const [mobileSheet, setMobileSheet] = useState<MobileSheetTab | null>(null);
  const [mobileSheetExpanded, setMobileSheetExpanded] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [prevMobileSheet, setPrevMobileSheet] = useState<MobileSheetTab | null>(
    null,
  );
  if (prevMobileSheet !== mobileSheet) {
    setPrevMobileSheet(mobileSheet);
    if (!mobileSheet) setMobileSheetExpanded(false);
  }

  const setInitialState = useBuilderStore((s) => s.setInitialState);
  const setActiveTemplateId = useBuilderStore((s) => s.setActiveTemplateId);
  const setActiveBrandDefaults = useBuilderStore(
    (s) => s.setActiveBrandDefaults,
  );
  const setStoreInfo = useBuilderStore((s) => s.setStoreInfo);
  const setStoreCatalog = useBuilderStore((s) => s.setStoreCatalog);
  const setActiveBreakpoint = useBuilderStore((s) => s.setActiveBreakpoint);
  const selectedBlockId = useBuilderStore((s) => s.selectedBlockId);
  const selectedSectionId = useBuilderStore((s) => s.selectedSectionId);
  const setSelectedBlockId = useBuilderStore((s) => s.setSelectedBlockId);
  const setSelectedSectionId = useBuilderStore((s) => s.setSelectedSectionId);
  const setIsEditingText = useBuilderStore((s) => s.setIsEditingText);
  const globalBrand = useBuilderStore((s) => s.globalBrand);

  const previewDataMode = useBuilderStore((s) => s.previewDataMode);
  const setPreviewDataMode = useBuilderStore((s) => s.setPreviewDataMode);
  const showGrid = useBuilderStore((s) => s.showGrid);
  const setShowGrid = useBuilderStore((s) => s.setShowGrid);
  const snapEnabled = useBuilderStore((s) => s.snapEnabled);
  const setSnapEnabled = useBuilderStore((s) => s.setSnapEnabled);
  const gridSize = useBuilderStore((s) => s.gridSize);
  const setGridSize = useBuilderStore((s) => s.setGridSize);
  const setCanvasVisualScale = useBuilderStore((s) => s.setCanvasVisualScale);

  const prevSelectionKeyRef = useRef<string | null>(null);
  useEffect(() => {
    const selectionKey = selectedBlockId ?? selectedSectionId ?? null;
    if (
      selectionKey &&
      selectionKey !== prevSelectionKeyRef.current &&
      typeof window !== "undefined" &&
      window.innerWidth >= 1024
    ) {
      setIsInspectorOpen(true);
    }
    prevSelectionKeyRef.current = selectionKey;
  }, [selectedBlockId, selectedSectionId]);

  const openInspector = useCallback(() => {
    if (typeof window !== "undefined" && window.innerWidth >= 1024) {
      setIsInspectorOpen(true);
    } else {
      setMobileSheet("inspector");
    }
  }, []);

  const handleToggleDesktopTool = (id: BuilderToolId) => {
    setActiveTool((prev) => (prev === id ? null : id));
  };

  const { undo, redo, pastStates, futureStates, clear: clearHistory } = useStore(
    useBuilderStore.temporal,
  );

  const workspaceRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const pageMenuRef = useRef<HTMLDivElement>(null);
  const zoomMenuRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState<number | "fit">("fit");
  const [calculatedZoom, setCalculatedZoom] = useState<number>(100);

  useEffect(() => {
    if (!isPageMenuOpen && !isZoomMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        isPageMenuOpen &&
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
  }, [isPageMenuOpen, isZoomMenuOpen]);

  useEffect(() => {
    if (typeof window === "undefined" || window.innerWidth >= 768) return;
    const raf = requestAnimationFrame(() => setDevice("mobile"));
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    if (storeInfo) setStoreInfo(storeInfo);
  }, [storeInfo, setStoreInfo]);

  useEffect(() => {
    setStoreCatalog(initialCatalog ?? null);
  }, [initialCatalog, setStoreCatalog]);

  useEffect(() => {
    setActiveBreakpoint(device);
  }, [device, setActiveBreakpoint]);

  const {
    status: autosaveStatus,
    flush: flushAutosave,
    flushIfPending,
    hasPendingChanges,
  } = useAutosave({
    storeId,
    templateId: activeTemplate,
    activePage,
    enabled: isHydrated,
  });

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

  const visualBaseWidth =
    device === "desktop" ? BUILDER_CANVAS_WIDTH : MOBILE_DESIGN_WIDTH;
  const logicalCanvasWidth =
    device === "desktop" ? DESIGN_WIDTH : MOBILE_DESIGN_WIDTH;
  const designToCanvasScale =
    device === "desktop" ? BUILDER_CANVAS_SCALE : 1;
  const baseHeight = device === "desktop" ? 1800 : 812;
  const [contentHeight, setContentHeight] = useState(baseHeight);
  const [prevBaseHeight, setPrevBaseHeight] = useState(baseHeight);
  if (prevBaseHeight !== baseHeight) {
    setPrevBaseHeight(baseHeight);
    setContentHeight(baseHeight);
  }

  useEffect(() => {
    if (!canvasRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setContentHeight(
          Math.max(600 / designToCanvasScale, entry.target.scrollHeight),
        );
      }
    });
    observer.observe(canvasRef.current);
    return () => observer.disconnect();
  }, [designToCanvasScale, activePage, device]);

  useEffect(() => {
    const handleResize = () => {
      if (!workspaceRef.current) return;
      const { clientWidth } = workspaceRef.current;
      const padding = clientWidth < 640 ? 24 : 56;
      const availWidth = Math.max(clientWidth - padding, 220);
      if (zoom === "fit") {
        const zoomW = (availWidth / visualBaseWidth) * 100;
        setCalculatedZoom(Math.max(25, Math.min(Math.floor(zoomW), 100)));
      } else {
        setCalculatedZoom(zoom);
      }
    };
    handleResize();
    const observer = new ResizeObserver(handleResize);
    if (workspaceRef.current) observer.observe(workspaceRef.current);
    return () => observer.disconnect();
  }, [zoom, device, visualBaseWidth]);

  const zoomRatio = calculatedZoom / 100;
  const totalVisualScale = designToCanvasScale * zoomRatio;
  const scrollXRatioRef = useRef(0.5);

  const handleWorkspaceScroll = useCallback(() => {
    const el = workspaceRef.current;
    if (!el) return;
    const maxL = el.scrollWidth - el.clientWidth;
    scrollXRatioRef.current = maxL > 2 ? el.scrollLeft / maxL : 0.5;
  }, []);

  useLayoutEffect(() => {
    const el = workspaceRef.current;
    if (!el) return;
    const maxL = el.scrollWidth - el.clientWidth;
    if (maxL > 0) {
      el.scrollLeft = Math.round(maxL * scrollXRatioRef.current);
    }
  }, [calculatedZoom, zoom, device, visualBaseWidth]);

  useEffect(() => {
    setCanvasVisualScale(totalVisualScale);
  }, [totalVisualScale, setCanvasVisualScale]);

  const activeManifest = getTemplateManifest(activeTemplate);
  const activeThemeName = templateName || activeManifest.name;
  const builderFontsHref = buildGoogleFontsHref(
    deriveGoogleFontsFromBrand(globalBrand, activeManifest.googleFonts ?? []),
  );

  useEffect(() => {
    setActiveTemplateId(activeTemplate);
    setActiveBrandDefaults(
      activeBrandDefaults ?? getTemplateManifest(activeTemplate).brandDefaults,
    );
  }, [
    activeTemplate,
    activeBrandDefaults,
    setActiveTemplateId,
    setActiveBrandDefaults,
  ]);

  const didHydrateRef = useRef(false);
  useEffect(() => {
    if (!didHydrateRef.current) {
      didHydrateRef.current = true;
      setActiveTemplateId(activeTemplate);
      const layoutToLoad = initialData?.layout || {};
      const themeToLoad = initialData?.theme || null;
      const navigationToLoad = initialData?.navigation || null;
      setInitialState(layoutToLoad, themeToLoad, navigationToLoad);
      clearHistory();
    }
    const raf = requestAnimationFrame(() => setIsHydrated(true));
    return () => cancelAnimationFrame(raf);
  }, [
    activeTemplate,
    initialData,
    setActiveTemplateId,
    setInitialState,
    clearHistory,
  ]);

  const firstPageLoadRef = useRef(true);
  useEffect(() => {
    if (!isHydrated) return;
    if (firstPageLoadRef.current) {
      firstPageLoadRef.current = false;
      return;
    }
    const page = getPageById(activePage);
    let cancelled = false;
    flushIfPending();
    getStoreDesignAction(storeId, page.path)
      .then((data) => {
        if (cancelled) return;
        setInitialState(data?.layout || null, data?.theme, data?.navigation);
        clearHistory();
      })
      .catch((error) => {
        console.error("Failed to load page layout:", error);
      });
    return () => {
      cancelled = true;
    };
  }, [activePage, isHydrated, storeId, setInitialState, clearHistory, flushIfPending]);

  const handleZoomOut = useCallback(() => {
    if (zoom === "fit") {
      const nearest =
        [...ZOOM_PRESETS].reverse().find((p) => p < calculatedZoom) || 25;
      setZoom(nearest);
    } else {
      const currentIndex = ZOOM_PRESETS.indexOf(zoom);
      if (currentIndex > 0) setZoom(ZOOM_PRESETS[currentIndex - 1]);
    }
  }, [zoom, calculatedZoom]);

  const handleZoomIn = useCallback(() => {
    if (zoom === "fit") {
      const nearest = ZOOM_PRESETS.find((p) => p > calculatedZoom) || 150;
      setZoom(nearest);
    } else {
      const currentIndex = ZOOM_PRESETS.indexOf(zoom);
      if (currentIndex < ZOOM_PRESETS.length - 1) {
        setZoom(ZOOM_PRESETS[currentIndex + 1]);
      }
    }
  }, [zoom, calculatedZoom]);

  const handleManualSave = useCallback(() => {
    flushAutosave()
      .then((ok) => {
        if (ok) {
          showToast("Draft saved", "All latest changes were saved.", "success");
        } else {
          showToast("Save failed", "Could not save draft right now.", "error");
        }
      })
      .catch(() => {
        showToast("Save failed", "Could not save draft right now.", "error");
      });
  }, [flushAutosave, showToast]);

  const handleConfirmReset = async () => {
    setResetting(true);
    try {
      const page = getPageById(activePage);
      const res = await resetLegacyTemplateDraftAction(
        activeTemplate,
        page.path,
        page.name,
      );
      if (!res.success) {
        showToast("Reset failed", res.message, "error");
        return;
      }

      const targetManifest = getTemplateManifest(activeTemplate);
      setInitialState(
        { pageSections: structuredClone(targetManifest.defaultSections) },
        null,
        null,
      );
      clearHistory();
      setResetConfirmOpen(false);
      setMobileSheet(null);
      showToast(
        "Page reset",
        `Restored ${page.name} to default sections and styles.`,
        "success",
      );
    } finally {
      setResetting(false);
    }
  };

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

  const handleSwitchTemplate = async (tplId: string) => {
    if (tplId === activeTemplate) return;
    if (lockedTemplateSlugs?.includes(tplId)) {
      showToast(
        "Pro theme locked",
        "Upgrade to an active Grow or Pro plan to use this theme.",
        "error",
      );
      return;
    }

    const targetTemplate = getTemplateManifest(tplId);
    const state = useBuilderStore.getState();

    const currentLayout = {
      content: state.content,
      mobileContent: state.mobileContent,
      textColor: state.textColor,
      fontFamily: state.fontFamily,
      fontSize: state.fontSize,
      textAlign: state.textAlign,
      textTransform: state.textTransform,
      textFormats: state.textFormats,
      lineHeight: state.lineHeight,
      letterSpacing: state.letterSpacing,
      buttonBackgrounds: state.buttonBackgrounds,
      buttonBorderColors: state.buttonBorderColors,
      buttonBorderWidths: state.buttonBorderWidths,
      buttonRadii: state.buttonRadii,
      buttonLinks: state.buttonLinks,
      iconProps: state.iconProps,
      sectionProps: state.sectionProps,
      pageSections: state.pageSections,
      positions: state.positions,
      sizes: state.sizes,
      elementBounds: state.elementBounds,
    };

    const { portedLayout, portedBrand } = portLayoutToTargetTheme({
      currentLayout,
      currentBrand: state.globalBrand,
      targetTemplate,
    });

    const switchResult = await switchStoreTemplateDraftAction(tplId);
    if (!switchResult.success) {
      showToast(
        switchResult.requiresUpgrade ? "Pro theme locked" : "Switch incomplete",
        switchResult.message || "Could not switch storefront theme.",
        "error",
      );
      return;
    }

    setActiveBrandDefaults(targetTemplate.brandDefaults);
    state.setActiveTemplateId(tplId);
    state.setInitialState(portedLayout, portedBrand, state.navigation);
    setActiveTemplate(tplId);

    showToast(
      "Theme applied",
      `Switched to "${targetTemplate.name}". Brand identity and content preserved.`,
      "success",
    );
  };

  const { canvasBundle, loading: canvasLoading } =
    useCanvasTemplate(activeTemplate);
  const ActiveLayout = canvasBundle?.layout;
  const ActivePageContent =
    canvasBundle?.pages?.[activePage as StandardPageKey];
  const currentPageMeta = getPageById(activePage);
  const themeChoices = getAllTemplateManifests()
    .filter(
      (tpl) =>
        !isOS2Manifest(tpl) &&
        (!availableTemplateSlugs || availableTemplateSlugs.includes(tpl.id)),
    )
    .map((tpl) => ({
      slug: tpl.id,
      name: tpl.name,
      description: tpl.description,
      brandDefaults: tpl.brandDefaults,
      isPro:
        tpl.accessTier === "pro" || Boolean(lockedTemplateSlugs?.includes(tpl.id)),
      locked: Boolean(lockedTemplateSlugs?.includes(tpl.id)),
    }));

  const previewHref = (() => {
    if (!storeSlug) return null;
    const catSlug = initialCatalog?.categories?.[0]?.slug;
    if (activePage === "home") return `/${storeSlug}?preview=1`;
    if (activePage === "about") return `/${storeSlug}/about?preview=1`;
    if (activePage === "categories-index")
      return `/${storeSlug}/categories?preview=1`;
    if (activePage === "category-detail") {
      return catSlug
        ? `/${storeSlug}/categories/${catSlug}?preview=1`
        : `/${storeSlug}/categories?preview=1`;
    }
    if (activePage === "product-detail") {
      return previewProductSlug
        ? getPreviewProductPath(storeSlug, previewProductSlug)
        : `/${storeSlug}?preview=1`;
    }
    return `/${storeSlug}?preview=1`;
  })();

  const handleOpenPreview = useCallback(
    async (e: React.MouseEvent<HTMLAnchorElement>) => {
      if (
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey ||
        e.button !== 0 ||
        !previewHref
      ) {
        return;
      }
      const needsFlush =
        hasPendingChanges() ||
        autosaveStatus === "unsaved" ||
        autosaveStatus === "saving";
      if (!needsFlush) return;

      e.preventDefault();
      const previewWindow = window.open("about:blank", "_blank");
      const saved = await flushAutosave();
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
    [autosaveStatus, flushAutosave, hasPendingChanges, previewHref, showToast],
  );

  const renderThemeCards = () => (
    <div className="space-y-3">
      <div>
        <p className="dash-overline">Storefront theme</p>
        <p className="text-[11px] text-[var(--dash-ink-tertiary)] mt-1">
          Switch theme presets while keeping your store content and products.
        </p>
      </div>
      <div className="space-y-2">
        {themeChoices.map((tpl) => {
          const isActive = tpl.slug === activeTemplate;
          return (
            <button
              key={tpl.slug}
              type="button"
              onClick={() => handleSwitchTemplate(tpl.slug)}
              className={`w-full text-left p-3 rounded-xl border active:scale-[0.98] transition-[border-color,background-color,color,transform] duration-150 ${
                isActive
                  ? "border-[var(--dash-brand)] ring-1 ring-[var(--dash-brand)] bg-[var(--dash-surface)]"
                  : "border-[var(--dash-border-strong)] bg-[var(--dash-surface)] hover:border-[var(--dash-brand)]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`text-[12px] truncate ${
                    isActive
                      ? "text-[var(--dash-ink)] font-semibold"
                      : "text-[var(--dash-ink)] font-medium"
                  }`}
                >
                  {tpl.name}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {tpl.locked ? (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] bg-[#332F2D] text-white text-[10px] font-semibold uppercase tracking-wide">
                      <LockIcon className="w-2.5 h-2.5" />
                      <span>Pro</span>
                    </span>
                  ) : isActive ? (
                    <span className="w-5 h-5 rounded-full bg-[var(--dash-brand)] text-white flex items-center justify-center">
                      <CheckIcon className="w-3 h-3" />
                    </span>
                  ) : null}
                </div>
              </div>
              <p className="text-[11px] text-[var(--dash-ink-tertiary)] mt-1 line-clamp-2">
                {tpl.description}
              </p>
              <div className="flex items-center gap-1.5 mt-2">
                {[
                  tpl.brandDefaults.primaryColor,
                  tpl.brandDefaults.secondaryColor,
                  tpl.brandDefaults.backgroundColor,
                  tpl.brandDefaults.textColor,
                ].map((hex, idx) => (
                  <span
                    key={`${tpl.slug}-swatch-${idx}`}
                    className="w-3.5 h-3.5 rounded-full border border-[var(--dash-border-strong)]"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );

  const renderToolBody = (tool: BuilderToolId, isMobile: boolean) => {
    switch (tool) {
      case "sections":
        return (
          <div className="p-4">
            <SectionsLayersPanel
              activePage={activePage}
              onInspectSelection={openInspector}
            />
          </div>
        );
      case "elements":
        return (
          <div className="p-4">
            <ElementsPanel
              activePage={activePage}
              onInspectSelection={openInspector}
            />
          </div>
        );
      case "text":
        return (
          <div className="p-4">
            <TextPanel
              activePage={activePage}
              onInspectSelection={openInspector}
            />
          </div>
        );
      case "media":
        return (
          <div className="p-4">
            <MediaPanel activePage={activePage} />
          </div>
        );
      case "theme":
        return (
          <div className="p-4 space-y-6">
            <BrandSettings />
            <div className="pt-4 border-t border-[var(--dash-border)]">
              {renderThemeCards()}
            </div>
          </div>
        );
      case "settings":
        return (
          <div className="p-4 space-y-6">
            <PagesPanel
              activePage={activePage}
              setActivePage={setActivePage}
              onAfterSelectPage={
                isMobile ? () => setMobileSheet(null) : undefined
              }
            />

            <div className="pt-4 border-t border-[var(--dash-border)] space-y-4">
              <p className="dash-overline">Canvas &amp; Precision</p>

              {/* Viewport Switcher (Tablet & Desktop only) */}
              <div className="hidden md:block space-y-1.5">
                <span className="text-[11px] font-medium text-[var(--dash-ink-tertiary)]">
                  Viewport Preview
                </span>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--dash-surface-inset)] border border-[var(--dash-border-strong)]">
                  <button
                    type="button"
                    onClick={() => setDevice("mobile")}
                    className={`h-8 rounded-lg inline-flex items-center justify-center gap-1.5 text-[11.5px] font-medium active:scale-[0.96] transition-[background-color,color,transform] duration-150 ${
                      device === "mobile"
                        ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                        : "text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)]"
                    }`}
                  >
                    <SmartphoneIcon className="w-3.5 h-3.5" />
                    <span>Mobile (375px)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDevice("desktop")}
                    className={`h-8 rounded-lg inline-flex items-center justify-center gap-1.5 text-[11.5px] font-medium active:scale-[0.96] transition-[background-color,color,transform] duration-150 ${
                      device === "desktop"
                        ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                        : "text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)]"
                    }`}
                  >
                    <MonitorIcon className="w-3.5 h-3.5" />
                    <span>Desktop</span>
                  </button>
                </div>
              </div>

              {/* Zoom Presets */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-[var(--dash-ink-tertiary)]">
                    Zoom Level
                  </span>
                  <span className="text-[11px] font-medium tabular-nums text-[var(--dash-ink-secondary)]">
                    {zoom === "fit" ? `Fit (${calculatedZoom}%)` : `${zoom}%`}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {(["fit", 50, 75, 100, 125] as const).map((preset) => {
                    const active = zoom === preset;
                    return (
                      <button
                        key={String(preset)}
                        type="button"
                        onClick={() => setZoom(preset)}
                        className={`h-10 lg:h-8 rounded-lg border text-[11.5px] lg:text-[11px] font-medium tabular-nums active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 ${
                          active
                            ? "border-[var(--dash-brand)] bg-[var(--dash-brand)] text-white"
                            : "border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] hover:border-[var(--dash-brand)] hover:text-[var(--dash-ink)]"
                        }`}
                      >
                        {preset === "fit" ? "Fit" : `${preset}%`}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Catalog Data Mode */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-medium text-[var(--dash-ink-tertiary)]">
                  Catalog Preview Data
                </span>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--dash-surface-inset)] border border-[var(--dash-border-strong)]">
                  {(
                    [
                      { id: "live", label: "Live Store" },
                      { id: "sample", label: "Sample Data" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPreviewDataMode(opt.id)}
                      className={`h-10 lg:h-8 rounded-lg text-[12px] lg:text-[11.5px] font-medium active:scale-[0.96] transition-[background-color,color,transform] duration-150 ${
                        previewDataMode === opt.id
                          ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                          : "text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Column Grid, Snap & Step */}
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setShowGrid(!showGrid)}
                  className="w-full h-10 lg:h-9 flex items-center justify-between px-3 rounded-xl border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] hover:border-[var(--dash-brand)] text-[12px] font-medium text-[var(--dash-ink)] active:scale-[0.98] transition-[border-color,transform] duration-150"
                >
                  <span className="inline-flex items-center gap-2">
                    <SquareDashedIcon className="w-4 h-4 text-[var(--dash-ink-tertiary)]" />
                    <span>Column Layout Grid</span>
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10.5px] font-semibold ${
                      showGrid
                        ? "bg-[var(--dash-brand)] text-white"
                        : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-tertiary)]"
                    }`}
                  >
                    {showGrid ? "Visible" : "Hidden"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setSnapEnabled(!snapEnabled)}
                  className="w-full h-10 lg:h-9 flex items-center justify-between px-3 rounded-xl border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] hover:border-[var(--dash-brand)] text-[12px] font-medium text-[var(--dash-ink)] active:scale-[0.98] transition-[border-color,transform] duration-150"
                >
                  <span className="inline-flex items-center gap-2">
                    <MoveIcon className="w-4 h-4 text-[var(--dash-ink-tertiary)]" />
                    <span>Magnetic Snapping</span>
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10.5px] font-semibold ${
                      snapEnabled
                        ? "bg-[var(--dash-brand)] text-white"
                        : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-tertiary)]"
                    }`}
                  >
                    {snapEnabled ? "On" : "Off"}
                  </span>
                </button>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <span className="text-[11px] font-medium text-[var(--dash-ink-tertiary)]">
                    Snap Grid Step
                  </span>
                  <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[var(--dash-surface-inset)] border border-[var(--dash-border-strong)]">
                    {([4, 8, 16] as const).map((step) => (
                      <button
                        key={step}
                        type="button"
                        onClick={() => setGridSize(step)}
                        className={`h-8 lg:h-6 px-2.5 lg:px-2 rounded-md text-[11px] font-medium tabular-nums transition-colors duration-150 ${
                          gridSize === step
                            ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                            : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                        }`}
                      >
                        {step}px
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Draft Status, Save & Storefront Preview */}
              <div className="p-3.5 rounded-xl border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <AutosaveIndicator status={autosaveStatus} />
                  <button
                    type="button"
                    onClick={handleManualSave}
                    className="h-10 lg:h-8 px-3 rounded-lg bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] text-[12px] font-medium text-[var(--dash-ink)] inline-flex items-center gap-1.5 active:scale-[0.96] transition-transform"
                  >
                    <SaveIcon className="w-3.5 h-3.5" />
                    <span>Save draft now</span>
                  </button>
                </div>

                {previewHref && (
                  <Link
                    href={previewHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => {
                      void handleOpenPreview(e);
                    }}
                    className="w-full h-11 lg:h-9 px-3 rounded-xl border border-[var(--dash-border)] bg-[var(--dash-surface)] text-[12.5px] lg:text-[12px] font-medium text-[var(--dash-ink)] hover:border-[var(--dash-border-strong)] inline-flex items-center justify-center gap-2 active:scale-[0.98] transition-[border-color,transform] duration-150"
                  >
                    <ExternalLinkIcon className="w-3.5 h-3.5 text-[var(--dash-ink-tertiary)]" />
                    <span>Open Storefront Preview</span>
                  </Link>
                )}
              </div>

              <div className="pt-3 border-t border-[var(--dash-border)] space-y-2">
                <p className="dash-overline">Reset active page</p>
                <p className="text-[11px] text-[var(--dash-ink-tertiary)] leading-snug">
                  Restore default sections, copy, and styles for{" "}
                  <span className="font-medium text-[var(--dash-ink-secondary)]">
                    {currentPageMeta.name}
                  </span>{" "}
                  while keeping other pages and theme settings intact.
                </p>
                <button
                  type="button"
                  onClick={() => setResetConfirmOpen(true)}
                  className="w-full h-10 lg:h-8 px-3 rounded-xl border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] hover:bg-[var(--dash-danger)] hover:border-[var(--dash-danger)] hover:text-white text-[12px] font-medium text-[var(--dash-danger)] inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition-[background-color,color,border-color,transform] duration-150 cursor-pointer"
                >
                  <RefreshCwIcon className="w-3.5 h-3.5" />
                  <span>Reset page to defaults</span>
                </button>
              </div>
            </div>
          </div>
        );
    }
  };

  const hasSelection = Boolean(selectedBlockId || selectedSectionId);
  const activeToolMeta = activeTool
    ? TOOL_RAIL_ITEMS.find((item) => item.id === activeTool)
    : null;
  const inspectorHeaderTitle = selectedBlockId
    ? "Element Properties"
    : selectedSectionId
      ? "Section Settings"
      : "Inspector";
  const mobileSheetTitle =
    mobileSheet === "inspector"
      ? inspectorHeaderTitle
      : (TOOL_RAIL_ITEMS.find((item) => item.id === mobileSheet)?.title ??
        "Studio Tools");

  return (
    <div className="fixed inset-0 z-40 flex flex-col overflow-hidden bg-[var(--dash-canvas)] text-[var(--dash-ink)] font-sans">
      {builderFontsHref && (
        <link rel="stylesheet" href={builderFontsHref} precedence="default" />
      )}
      {/* ── COMPACT CANVA-INSPIRED TOP BAR ── */}
      <header className="flex-none h-12 bg-[var(--dash-surface)] border-b border-[var(--dash-border-strong)] flex items-center justify-between gap-1 sm:gap-2 px-2 sm:px-3.5 z-40">
        {/* Left: Exit + Page Selector */}
        <div className="flex items-center gap-1 sm:gap-2 min-w-0 shrink">
          <Link
            href="/dashboard/store-settings/store-appearance/templates"
            title="Back to templates"
            aria-label="Back to templates"
            className="relative after:content-[''] after:absolute after:-inset-1 w-8 h-8 sm:after:inset-0 sm:w-auto sm:h-8 sm:px-2.5 rounded-full inline-flex items-center justify-center sm:justify-start gap-1.5 text-[11.5px] font-medium text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 shrink-0"
          >
            <ArrowLeftIcon className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Exit</span>
          </Link>

          <div className="hidden sm:block h-4 w-px bg-[var(--dash-border-strong)] shrink-0" />

          {/* Page dropdown */}
          <div ref={pageMenuRef} className="relative min-w-0 max-w-full">
            <button
              type="button"
              onClick={() => {
                setIsPageMenuOpen((p) => !p);
                setIsZoomMenuOpen(false);
              }}
              className="relative after:content-[''] after:absolute after:-inset-y-0.5 after:inset-x-0 h-8 max-w-full px-2 sm:px-2.5 rounded-full border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] hover:border-[var(--dash-ink)] inline-flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-[11.5px] font-medium text-[var(--dash-ink)] active:scale-[0.96] transition-[border-color,transform] duration-150"
            >
              <span
                title={AUTOSAVE_COPY[autosaveStatus]}
                className={`xl:hidden w-1.5 h-1.5 rounded-full shrink-0 ${
                  autosaveStatus === "saving" || autosaveStatus === "unsaved"
                    ? "animate-pulse"
                    : ""
                }`}
                style={{ backgroundColor: AUTOSAVE_DOT_COLOR[autosaveStatus] }}
              />
              <span className="truncate max-w-[54px] min-[400px]:max-w-[82px] sm:max-w-[130px]">
                {currentPageMeta.name}
              </span>
              <ChevronDownIcon className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[var(--dash-ink-tertiary)] shrink-0" />
            </button>

            {isPageMenuOpen && (
              <div className="absolute left-0 top-full mt-1.5 w-60 max-w-[calc(100vw-20px)] p-1.5 rounded-2xl bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] shadow-xl z-50 space-y-0.5">
                {PAGE_REGISTRY.map((page) => {
                  const active = page.id === activePage;
                  return (
                    <button
                      key={page.id}
                      type="button"
                      onClick={() => {
                        setActivePage(page.id);
                        setIsPageMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 sm:py-1.5 rounded-xl text-[12px] text-left transition-colors duration-150 ${
                        active
                          ? "bg-[var(--dash-surface-inset)] text-[var(--dash-ink)] font-semibold"
                          : "text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] hover:text-[var(--dash-ink)]"
                      }`}
                    >
                      <span>{page.name}</span>
                      <span className="text-[10px] font-mono text-[var(--dash-ink-tertiary)]">
                        {page.path}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {activeThemeName && (
            <span className="hidden xl:inline-flex items-center px-2.5 py-0.5 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border-strong)] text-[10.5px] font-medium text-[var(--dash-ink-secondary)] truncate max-w-[160px]">
              {activeThemeName}
            </span>
          )}
        </div>

        {/* Center: Breakpoint (md+) + Zoom (all viewports) + Precision Toggles */}
        <div className="flex items-center gap-1 md:gap-1.5 shrink-0">
          {/* Breakpoint switcher */}
          <div className="hidden md:flex items-center h-8 p-0.5 rounded-full bg-[var(--dash-surface-inset)] border border-[var(--dash-border-strong)]">
            <button
              type="button"
              title="Desktop viewport (1920px)"
              onClick={() => setDevice("desktop")}
              className={`h-7 px-2.5 rounded-full inline-flex items-center gap-1 text-[11px] font-medium transition-colors duration-150 ${
                device === "desktop"
                  ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                  : "text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)]"
              }`}
            >
              <MonitorIcon className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Desktop</span>
            </button>
            <button
              type="button"
              title="Mobile viewport (375px)"
              onClick={() => setDevice("mobile")}
              className={`h-7 px-2.5 rounded-full inline-flex items-center gap-1 text-[11px] font-medium transition-colors duration-150 ${
                device === "mobile"
                  ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                  : "text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)]"
              }`}
            >
              <SmartphoneIcon className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Mobile</span>
            </button>
          </div>

          <div
            className="hidden md:block w-px h-4 bg-[var(--dash-border-strong)] shrink-0"
            aria-hidden="true"
          />

          {/* Zoom Controls (Visible on mobile & desktop) */}
          <div
            ref={zoomMenuRef}
            className="flex items-center h-8 rounded-full bg-[var(--dash-surface-inset)] border border-[var(--dash-border-strong)] px-0.5 sm:px-1 relative"
          >
            <button
              type="button"
              onClick={handleZoomOut}
              title="Zoom out"
              aria-label="Zoom out"
              className="w-6 h-6 flex items-center justify-center rounded-full text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface)] transition-colors cursor-pointer"
            >
              <MinusIcon className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => {
                setIsZoomMenuOpen((z) => !z);
                setIsPageMenuOpen(false);
              }}
              aria-label="Choose zoom level"
              className="px-1 sm:px-1.5 text-[10.5px] sm:text-[11px] font-medium tabular-nums text-[var(--dash-ink)] whitespace-nowrap cursor-pointer"
            >
              <span className="sm:hidden">
                {zoom === "fit" ? `Fit ${calculatedZoom}%` : `${zoom}%`}
              </span>
              <span className="hidden sm:inline">
                {zoom === "fit" ? `Fit (${calculatedZoom}%)` : `${zoom}%`}
              </span>
            </button>
            <button
              type="button"
              onClick={handleZoomIn}
              title="Zoom in"
              aria-label="Zoom in"
              className="w-6 h-6 flex items-center justify-center rounded-full text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface)] transition-colors cursor-pointer"
            >
              <PlusIcon className="w-3 h-3" />
            </button>

            {isZoomMenuOpen && (
              <div className="absolute left-1/2 -translate-x-1/2 top-full mt-1.5 w-32 max-w-[calc(100vw-16px)] p-1 rounded-2xl bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] shadow-xl z-50 space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setZoom("fit");
                    setIsZoomMenuOpen(false);
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-xl text-[11.5px] text-left transition-colors ${
                    zoom === "fit"
                      ? "bg-[var(--dash-surface-inset)] text-[var(--dash-ink)] font-semibold"
                      : "text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] hover:text-[var(--dash-ink)]"
                  }`}
                >
                  Fit to screen
                </button>
                {ZOOM_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setZoom(preset);
                      setIsZoomMenuOpen(false);
                    }}
                    className={`w-full px-2.5 py-1.5 rounded-xl text-[11.5px] text-left tabular-nums transition-colors ${
                      zoom === preset
                        ? "bg-[var(--dash-surface-inset)] text-[var(--dash-ink)] font-semibold"
                        : "text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] hover:text-[var(--dash-ink)]"
                    }`}
                  >
                    {preset}%
                  </button>
                ))}
              </div>
            )}
          </div>

          <div
            className="hidden lg:block w-px h-4 bg-[var(--dash-border-strong)] shrink-0"
            aria-hidden="true"
          />

          {/* Precision Grid & Snap */}
          <div className="hidden lg:flex items-center gap-1">
            <button
              type="button"
              onClick={() => setShowGrid(!showGrid)}
              title="Toggle column grid (G)"
              className={`h-8 px-2.5 rounded-full border inline-flex items-center gap-1 text-[11px] font-medium active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 ${
                showGrid
                  ? "bg-[var(--dash-brand)] text-white border-[var(--dash-brand)]"
                  : "bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)]"
              }`}
            >
              <SquareDashedIcon className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Grid</span>
            </button>

            <button
              type="button"
              onClick={() => setSnapEnabled(!snapEnabled)}
              title="Toggle magnetic snapping"
              className={`h-8 px-2.5 rounded-full border inline-flex items-center gap-1 text-[11px] font-medium active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 ${
                snapEnabled
                  ? "bg-[var(--dash-brand)] text-white border-[var(--dash-brand)]"
                  : "bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)]"
              }`}
            >
              <MoveIcon className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Snap</span>
            </button>
          </div>

          <div
            className="hidden xl:block w-px h-4 bg-[var(--dash-border-strong)] shrink-0"
            aria-hidden="true"
          />

          {/* Live / Sample Catalog Data */}
          <div
            className="hidden xl:flex items-center h-8 p-0.5 rounded-full bg-[var(--dash-surface-inset)] border border-[var(--dash-border-strong)]"
            title="Switch between your live store products and sample preview items"
          >
            {(["live", "sample"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setPreviewDataMode(mode)}
                className={`h-7 px-2.5 rounded-full text-[11px] font-medium capitalize transition-colors duration-150 ${
                  previewDataMode === mode
                    ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                    : "text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)]"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        {/* Right: Undo/Redo Pill, Reset, Preview, Inspector Toggle, Publish */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <div className="hidden xl:block mr-0.5">
            <AutosaveIndicator status={autosaveStatus} />
          </div>

          {/* Grouped Undo / Redo Pill */}
          <div className="hidden sm:inline-flex items-center h-8 p-0.5 rounded-full bg-[var(--dash-surface-inset)] border border-[var(--dash-border-strong)]">
            <button
              type="button"
              disabled={!mounted || pastStates.length === 0}
              onClick={() => undo()}
              title="Undo (Cmd/Ctrl + Z)"
              aria-label="Undo"
              className="relative after:content-[''] after:absolute after:-inset-y-0.5 after:inset-x-0 w-7 h-7 rounded-full flex items-center justify-center text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface)] hover:text-[var(--dash-ink)] disabled:opacity-35 disabled:pointer-events-none active:scale-[0.96] transition-[background-color,color,transform] duration-150"
            >
              <UndoIcon className="w-3.5 h-3.5" />
            </button>
            <span
              className="w-px h-3.5 bg-[var(--dash-border-strong)]"
              aria-hidden="true"
            />
            <button
              type="button"
              disabled={!mounted || futureStates.length === 0}
              onClick={() => redo()}
              title="Redo (Cmd/Ctrl + Shift + Z)"
              aria-label="Redo"
              className="relative after:content-[''] after:absolute after:-inset-y-0.5 after:inset-x-0 w-7 h-7 rounded-full flex items-center justify-center text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface)] hover:text-[var(--dash-ink)] disabled:opacity-35 disabled:pointer-events-none active:scale-[0.96] transition-[background-color,color,transform] duration-150"
            >
              <RedoIcon className="w-3.5 h-3.5" />
            </button>
          </div>

          <div
            className="hidden sm:block w-px h-4 bg-[var(--dash-border-strong)] shrink-0"
            aria-hidden="true"
          />

          <button
            type="button"
            onClick={() => setResetConfirmOpen(true)}
            title={`Reset ${currentPageMeta.name} to default sections and styles`}
            aria-label={`Reset ${currentPageMeta.name} to defaults`}
            className="hidden lg:inline-flex h-8 px-2.5 rounded-full border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] hover:bg-[var(--dash-surface-subtle)] hover:border-[var(--dash-danger)] hover:text-[var(--dash-danger)] items-center gap-1.5 text-[11.5px] font-medium text-[var(--dash-ink-secondary)] active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 cursor-pointer"
          >
            <RefreshCwIcon className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Reset</span>
          </button>

          {previewHref && (
            <Link
              href={previewHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                void handleOpenPreview(e);
              }}
              aria-label="Preview live storefront draft"
              title="Preview live storefront draft in new tab"
              className="hidden sm:inline-flex h-8 px-2.5 rounded-full border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] hover:border-[var(--dash-ink)] items-center gap-1.5 text-[11.5px] font-medium text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150"
            >
              <ExternalLinkIcon className="w-3.5 h-3.5" />
              <span>Preview</span>
            </Link>
          )}

          {/* Desktop Inspector Collapse/Expand Toggle */}
          <button
            type="button"
            onClick={() => setIsInspectorOpen((v) => !v)}
            aria-label="Toggle inspector"
            aria-expanded={isInspectorOpen}
            title={isInspectorOpen ? "Hide property inspector" : "Show property inspector"}
            className={`relative hidden lg:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-full border text-[11.5px] font-medium active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 ${
              isInspectorOpen
                ? "bg-[var(--dash-surface-inset)] text-[var(--dash-brand)] border-[var(--dash-brand)]"
                : "bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)]"
            }`}
          >
            <EditIcon className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Inspect</span>
            {!isInspectorOpen && hasSelection && (
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--dash-brand)] shrink-0" />
            )}
          </button>

          <PublishButton
            storeId={storeId}
            templateId={activeTemplate}
            activePage={activePage}
            onBeforePublish={flushAutosave}
          />
        </div>
      </header>

      {/* ── MAIN WORKBENCH ── */}
      <div className="flex-1 min-h-0 flex relative overflow-hidden">
        {/* Desktop Canva-Inspired Slim Icon Rail + Collapsible Tool Drawer */}
        <div className="hidden lg:flex shrink-0 min-h-0">
          <nav
            aria-label="Desktop studio tools"
            className="w-[68px] shrink-0 bg-[var(--dash-surface)] border-r border-[var(--dash-border-strong)] py-2.5 px-1.5 flex flex-col items-center gap-1 overflow-y-auto"
          >
            {TOOL_RAIL_ITEMS.map(({ id, label, title, icon: Icon }) => {
              const active = activeTool === id;
              return (
                <button
                  key={id}
                  type="button"
                  title={title}
                  onClick={() => handleToggleDesktopTool(id)}
                  className={`relative w-[54px] h-[52px] rounded-xl flex flex-col items-center justify-center gap-1 text-[10px] font-medium active:scale-[0.96] transition-[background-color,color,transform] duration-150 ${
                    active
                      ? "bg-[var(--dash-surface)] text-[var(--dash-brand)]"
                      : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)]"
                  }`}
                >
                  {active && (
                    <span className="absolute left-0 top-2.5 bottom-2.5 w-[2.5px] rounded-r-full bg-[var(--dash-brand)]" />
                  )}
                  <Icon className="w-[18px] h-[18px]" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          <aside
            aria-hidden={!activeTool}
            className={`shrink-0 bg-[var(--dash-surface)] flex flex-col min-h-0 overflow-hidden transition-[width] duration-200 ease-out ${
              activeTool
                ? "w-[304px] border-r border-[var(--dash-border-strong)]"
                : "w-0 border-r-0 pointer-events-none"
            }`}
          >
            {activeToolMeta && (
              <div className="w-[304px] h-full flex flex-col min-h-0">
                <div className="h-11 px-4 border-b border-[var(--dash-border)] flex items-center justify-between gap-2 shrink-0">
                  <span className="text-[12.5px] font-semibold text-[var(--dash-ink)] truncate">
                    {activeToolMeta.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTool(null)}
                    aria-label="Collapse tool drawer"
                    title="Collapse tool drawer"
                    className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
                  >
                    <ChevronLeftIcon className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex-1 min-h-0 overflow-y-auto">
                  {renderToolBody(activeTool!, false)}
                </div>
              </div>
            )}
          </aside>
        </div>

        {/* Center Dot-Grid Precision Canvas */}
        <div className="flex-1 min-w-0 min-h-0 relative flex flex-col">
          <div className="pointer-events-none absolute top-2.5 sm:top-3 inset-x-0 z-[60] flex justify-center px-3">
            <FloatingQuickBar onOpenInspector={openInspector} />
          </div>

          <main
            ref={workspaceRef}
            onScroll={handleWorkspaceScroll}
            onClick={() => {
              setSelectedBlockId(null);
              setSelectedSectionId(null);
              setIsEditingText(false);
            }}
            className="flex-1 min-w-0 min-h-0 overflow-auto relative bg-[var(--dash-canvas)]"
            style={{
              backgroundImage:
                "radial-gradient(var(--dash-border-strong) 1px, transparent 1px)",
              backgroundSize: "20px 20px",
            }}
          >
            <div
              className={`min-h-full min-w-full w-max flex items-start ${
                zoom === "fit"
                  ? "px-3 py-5 sm:px-7 sm:py-10"
                  : "px-16 py-14 sm:px-32 sm:py-24"
              }`}
            >
              <div
                className="relative mx-auto shrink-0 bg-white border border-[var(--dash-border-strong)] shadow-[0_18px_48px_-14px_rgba(15,14,13,0.16)] overflow-hidden"
                style={{
                  width: `${visualBaseWidth * zoomRatio}px`,
                  height: `${contentHeight * totalVisualScale}px`,
                  borderRadius: device === "mobile" ? "24px" : "8px",
                }}
              >
                <div
                  id="builder-canvas"
                  ref={canvasRef}
                  onClickCapture={(e) => {
                    const target = e.target as HTMLElement | null;
                    if (!target || target.closest('[data-builder-ui="true"]')) {
                      return;
                    }
                    if (target.closest("a[href], area[href]")) {
                      e.preventDefault();
                    }
                  }}
                  onAuxClickCapture={(e) => {
                    const target = e.target as HTMLElement | null;
                    if (!target || target.closest('[data-builder-ui="true"]')) {
                      return;
                    }
                    if (target.closest("a[href], area[href]")) {
                      e.preventDefault();
                    }
                  }}
                  onKeyDownCapture={(e) => {
                    if (e.key !== "Enter") return;
                    const target = e.target as HTMLElement | null;
                    if (!target || target.closest('[data-builder-ui="true"]')) {
                      return;
                    }
                    if (target.closest("a[href], area[href]")) {
                      e.preventDefault();
                    }
                  }}
                  onSubmitCapture={(e) => {
                    const target = e.target as HTMLElement | null;
                    if (!target || target.closest('[data-builder-ui="true"]')) {
                      return;
                    }
                    e.preventDefault();
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (e.target === e.currentTarget) {
                      setSelectedBlockId(null);
                      setSelectedSectionId(null);
                      setIsEditingText(false);
                    }
                  }}
                  className="relative origin-top-left bg-[var(--color-bg-primary)] text-[var(--color-text-primary)] @container"
                  style={
                    {
                      width: `${logicalCanvasWidth}px`,
                      minHeight: `${baseHeight}px`,
                      transform: `scale(${totalVisualScale})`,
                      "--canvas-scale": String(totalVisualScale),
                      "--brand-primary": globalBrand.primaryColor,
                      "--brand-secondary": globalBrand.secondaryColor,
                      "--brand-bg": globalBrand.backgroundColor,
                      "--brand-text": globalBrand.textColor,
                      "--brand-radius": resolveBorderRadius(
                        globalBrand.borderRadius,
                      ),
                      "--color-brand-primary": globalBrand.primaryColor,
                      "--color-brand-secondary": globalBrand.secondaryColor,
                      "--color-bg-primary": globalBrand.backgroundColor,
                      "--color-text-primary": globalBrand.textColor,
                      "--font-heading": globalBrand.headingFont,
                      "--font-body": globalBrand.bodyFont,
                      "--radius-storefront": resolveBorderRadius(
                        globalBrand.borderRadius,
                      ),
                      "--navbar-height": resolveNavbarHeight(
                        globalBrand.navbarHeight,
                      ),
                      fontFamily: globalBrand.bodyFont,
                    } as React.CSSProperties
                  }
                >
                  <SnapLinesOverlay />

                  {canvasLoading ? (
                    <div className="min-h-[520px] flex flex-col items-center justify-center gap-2.5 text-[var(--dash-ink-tertiary)]">
                      <Loader2Icon className="w-5 h-5 animate-spin text-[var(--dash-brand)]" />
                      <span className="text-[12px] font-medium">Loading template canvas…</span>
                    </div>
                  ) : ActiveLayout ? (
                    <ActiveLayout>
                      {ActivePageContent ? <ActivePageContent /> : null}
                    </ActiveLayout>
                  ) : (
                    ActivePageContent && <ActivePageContent />
                  )}
                </div>
              </div>
            </div>
          </main>
        </div>

        {/* Right Collapsible Property Inspector (Desktop) */}
        <aside
          aria-hidden={!isInspectorOpen}
          className={`hidden lg:flex shrink-0 bg-[var(--dash-surface)] flex-col min-h-0 overflow-hidden transition-[width] duration-200 ease-out ${
            isInspectorOpen
              ? "w-[304px] border-l border-[var(--dash-border-strong)]"
              : "w-0 border-l-0 pointer-events-none"
          }`}
        >
          <div className="w-[304px] h-full flex flex-col min-h-0">
            <div className="h-11 px-4 border-b border-[var(--dash-border)] flex items-center justify-between gap-2 shrink-0">
              <span className="text-[12.5px] font-semibold text-[var(--dash-ink)] truncate">
                {inspectorHeaderTitle}
              </span>
              <button
                type="button"
                onClick={() => setIsInspectorOpen(false)}
                aria-label="Collapse inspector panel"
                title="Collapse inspector panel"
                className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
              >
                <ChevronRightIcon className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto">
              <InspectorPanel
                activePage={activePage}
                onCollapse={() => setIsInspectorOpen(false)}
              />
            </div>
          </div>
        </aside>

        {/* Mobile Slide-Up Bottom Sheet / Tablet Side Drawer */}
        {mobileSheet && (
          <div className="lg:hidden fixed inset-0 z-[65] flex flex-col justify-end md:flex-row md:justify-end">
            <div
              aria-hidden="true"
              onClick={() => setMobileSheet(null)}
              className="fixed inset-0 bg-[#0F0E0D] opacity-55"
            />
            <div
              className={`relative z-10 w-full md:w-[360px] bg-[var(--dash-surface)] border-t border-[var(--dash-border-strong)] md:border-t-0 md:border-l md:border-[var(--dash-border-strong)] shadow-[0_-12px_32px_rgba(15,14,13,0.18)] flex flex-col rounded-t-[18px] md:rounded-none pb-[env(safe-area-inset-bottom)] transition-[height] duration-200 ease-out ${
                mobileSheetExpanded ? "h-[85dvh]" : "h-[52dvh]"
              } md:h-full`}
            >
              <button
                type="button"
                aria-label={
                  mobileSheetExpanded ? "Collapse panel" : "Expand panel"
                }
                onClick={() => setMobileSheetExpanded((v) => !v)}
                className="md:hidden flex justify-center pt-3 pb-1.5 w-full"
              >
                <span className="w-10 h-1 rounded-full bg-[var(--dash-border-strong)]" />
              </button>

              <div className="flex items-center justify-between gap-2 px-4 py-2 border-b border-[var(--dash-border)] shrink-0">
                <span className="text-[13px] font-semibold text-[var(--dash-ink)] truncate">
                  {mobileSheetTitle}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setMobileSheetExpanded((v) => !v)}
                    className="md:hidden h-8 px-3 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border-strong)] text-[11.5px] font-medium text-[var(--dash-ink-secondary)] active:scale-[0.96] transition-transform"
                  >
                    {mobileSheetExpanded ? "Compact" : "Expand"}
                  </button>
                  <button
                    type="button"
                    aria-label="Close panel"
                    onClick={() => setMobileSheet(null)}
                    className="w-10 h-10 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96] transition-[background-color,color,transform]"
                  >
                    <XIcon className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto">
                {mobileSheet === "inspector" ? (
                  <InspectorPanel
                    activePage={activePage}
                    onCollapse={() => setMobileSheet(null)}
                  />
                ) : (
                  renderToolBody(mobileSheet, true)
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── NATIVE MOBILE & TABLET MODULAR 6-TOOL DOCK ── */}
      <nav
        aria-label="Builder tools"
        className="lg:hidden flex-none shrink-0 bg-[var(--dash-surface)] border-t border-[var(--dash-border-strong)] shadow-[0_-4px_16px_rgba(15,14,13,0.06)] pb-[env(safe-area-inset-bottom)] z-40"
      >
        <div className="grid grid-cols-6 gap-1 px-1.5 py-1.5">
          {TOOL_RAIL_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = mobileSheet === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() =>
                  setMobileSheet((prev) => (prev === id ? null : id))
                }
                className={`relative min-h-[52px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] active:scale-[0.96] transition-[background-color,color,transform] duration-150 ${
                  active
                    ? "bg-[var(--dash-surface)] text-[var(--dash-brand)] font-semibold"
                    : "bg-[var(--dash-surface)] text-[var(--dash-ink-tertiary)] font-medium hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)]"
                }`}
              >
                {active && (
                  <span className="absolute top-0 w-6 h-[2.5px] rounded-b-full bg-[var(--dash-brand)]" />
                )}
                <Icon className="w-[18px] h-[18px]" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <ConfirmationModal
        isOpen={resetConfirmOpen}
        onClose={() => {
          if (!resetting) setResetConfirmOpen(false);
        }}
        onConfirm={handleConfirmReset}
        title={`Reset ${currentPageMeta.name} to defaults?`}
        description={`This restores ${currentPageMeta.name}'s layout, copy, and section settings back to the template's factory defaults while leaving other pages, navigation, and brand settings untouched.`}
        confirmText="Reset page"
        cancelText="Cancel"
        confirmVariant="danger"
        isLoading={resetting}
        icon={<RefreshCwIcon className="w-5 h-5" />}
      />
    </div>
  );
}

function AutosaveIndicator({ status }: { status: AutosaveStatus }) {
  const pulse = status === "saving" || status === "unsaved";

  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--dash-ink-tertiary)]">
      <span
        className={`w-1.5 h-1.5 rounded-full inline-block ${pulse ? "animate-pulse" : ""}`}
        style={{ backgroundColor: AUTOSAVE_DOT_COLOR[status] }}
      />
      <span>{AUTOSAVE_COPY[status]}</span>
    </span>
  );
}
