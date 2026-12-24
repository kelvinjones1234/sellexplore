import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { temporal } from "zundo";
import {
  DEFAULT_TEMPLATE_ID,
  getTemplateManifest,
} from "@/src/templates/manifests";
import {
  buildDefaultBlockInstance,
  buildDefaultSectionInstance,
  createOS2InstanceId,
  type OS2BlockInstance,
  type OS2BlockSchema,
  type OS2BlockStyle,
  type OS2PageTemplateJson,
  type OS2Scope,
  type OS2SectionGroupJson,
  type OS2SectionSchema,
  type OS2ThemePreset,
} from "@/src/templates/os2.types";
import type { TemplateManifestV2 } from "@/src/templates/template.types";
import {
  cloneOS2SectionWithNewId,
  createEmptyFlatSlices,
  GLOBAL_BRAND_KEYS,
  packFlatSlicesIntoOS2Containers,
  projectOS2PageIntoFlatSlices,
  type OS2EditorPageState,
  type OS2NavItem,
  type OS2SelectedBlockTarget,
} from "@/src/builder/os2/os2-store-bridge";
import type { StoreCatalogData } from "@/src/actions/store-catalog.actions";
import {
  isLinkSettingKey,
  sanitizeBuilderUrl,
} from "@/src/storefront-core/os2/editor-context";
import {
  buildAtomicGeometryPatch,
  normalizeBaseSlot,
  type GeometryBaseSlotState,
} from "@/src/builder/utils/selection-resize";

export type Breakpoint = "desktop" | "mobile";
export type Alignment = "left" | "center" | "right" | "justify";

export interface NavItem {
  id?: string;
  label: string;
  href: string;
  disabled?: boolean;
}

export const DEFAULT_NAV_ITEMS: NavItem[] = [
  { id: "nav-home", label: "Home", href: "/" },
  { id: "nav-categories", label: "Categories", href: "/categories" },
  { id: "nav-about", label: "About", href: "/about" },
];

/** Ensure every nav item has a stable id so reordered lists keep correct
 *  React keys. Existing ids are preserved; missing ones get a fresh uuid. */
const withNavIds = (items: NavItem[]): NavItem[] =>
  items.map((item) => (item.id ? item : { ...item, id: crypto.randomUUID() }));

/** Seller-entered store details used to auto-fill canvas content (e.g. the
 *  footer's brand name, description, email, phone, address). Read-only in the
 *  builder — edited in dashboard store settings. */
export interface StoreInfo {
  storeName: string;
  description: string;
  contactEmail: string;
  phone: string;
  address: string;
  logo: string;
  socialLinks?: Record<string, string>;
}

export const DEFAULT_STORE_INFO: StoreInfo = {
  storeName: "",
  description: "",
  contactEmail: "",
  phone: "",
  address: "",
  logo: "",
  socialLinks: {},
};

const DEFAULT_MANIFEST = getTemplateManifest(DEFAULT_TEMPLATE_ID);
const DEFAULT_BRAND = DEFAULT_MANIFEST.brandDefaults;

/**
 * The default ordered list of sections for each page. Consumers render
 * sections in this order (or the seller's saved pageSections order) by
 * looking each id up in their section registry.
 */
const DEFAULT_PAGE_SECTIONS: Record<string, string[]> = {
  ...DEFAULT_MANIFEST.defaultSections,
};

export interface SizeState {
  width?: number;
  height?: number;
  fontScale: number;
}
export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface SnapLine {
  axis: "x" | "y";
  position: number;
  isMeasurement?: boolean;
  gap?: number;
  startX?: number;
  startY?: number;
  endX?: number;
  endY?: number;
}

const DEFAULT_SIZE: SizeState = { fontScale: 1 };

export type TextTransform = "none" | "uppercase" | "lowercase" | "capitalize";

export interface IconStyleConfig {
  name?: string;
  color?: string;
  size?: Partial<Record<Breakpoint, number>>;
  backgroundColor?: string;
  borderWidth?: string;
  borderColor?: string;
  borderRadius?: string;
  padding?: number;
  rotation?: number;
  opacity?: number;
  position?: "left" | "right";
}

interface BuilderState {
  navigation: NavItem[];
  setNavigation: (items: NavItem[]) => void;
  updateNavItem: (index: number, patch: Partial<NavItem>) => void;
  addNavItem: () => void;
  removeNavItem: (index: number) => void;
  moveNavItem: (from: number, to: number) => void;

  // Read-only store details (from dashboard store settings) used to auto-fill
  // canvas content like the footer brand/contact columns.
  storeInfo: StoreInfo;
  setStoreInfo: (info: Partial<StoreInfo>) => void;

  activeTemplateId: string;
  setActiveTemplateId: (templateId: string) => void;

  // Ordered, per-page section lists (e.g. home -> ["hero-1", "items-group", ...])
  pageSections: Record<string, string[]>;
  setPageSections: (pageId: string, sections: string[]) => void;
  addSection: (pageId: string, sectionId: string) => void;
  removeSection: (pageId: string, sectionId: string) => void;
  moveSection: (pageId: string, from: number, to: number) => void;

  globalBrand: {
    primaryColor: string;
    secondaryColor: string;
    backgroundColor: string;
    textColor: string;
    headingFont: string;
    bodyFont: string;
    borderRadius?: "sharp" | "soft" | "pill";
    navbarHeight?: string;
  };
  activeBrandDefaults: BuilderState["globalBrand"];
  setActiveBrandDefaults: (
    defaults: Partial<BuilderState["globalBrand"]>,
  ) => void;

  updateGlobalBrand: (
    key: keyof BuilderState["globalBrand"],
    value: string,
  ) => void;
  resetGlobalBrand: () => void;

  buttonBorderWidths: Record<string, string>;
  buttonBorderColors: Record<string, string>;

  updateButtonBorderWidth: (id: string, width: string) => void;
  updateButtonBorderColor: (id: string, color: string) => void;

  fontFamily: Record<string, string>;
  textTransform: Record<string, Partial<Record<Breakpoint, TextTransform>>>;
  fontSize: Record<string, Partial<Record<Breakpoint, number>>>;

  buttonBackgrounds: Record<string, string>;
  buttonRadii: Record<string, string>;
  buttonLinks: Record<string, string>;
  iconProps: Record<string, IconStyleConfig>;

  updateButtonBackground: (id: string, color: string) => void;
  updateButtonRadius: (id: string, radius: string) => void;
  updateButtonLink: (id: string, url: string) => void;
  updateIconProp: (id: string, patch: Partial<IconStyleConfig>) => void;
  updateIconSize: (id: string, breakpoint: Breakpoint, size: number) => void;
  resetIconProps: (id: string) => void;
  // New Actions
  updateFontFamily: (id: string, family: string) => void;
  updateTextTransform: (
    id: string,
    breakpoint: Breakpoint,
    transform: TextTransform,
  ) => void;
  updateFontSize: (id: string, breakpoint: Breakpoint, size: number) => void;

  content: Record<string, string>;
  mobileContent: Record<string, string>;
  sizes: Record<string, Partial<Record<Breakpoint, SizeState>>>;
  positions: Record<
    string,
    Partial<Record<Breakpoint, { x: number; y: number }>>
  >;
  baseSlots: Record<string, Partial<Record<Breakpoint, GeometryBaseSlotState>>>;

  textAlign: Record<string, Partial<Record<Breakpoint, Alignment>>>;
  textFormats: Record<string, string[]>;
  lineHeight: Record<string, Partial<Record<Breakpoint, number>>>;
  letterSpacing: Record<string, Partial<Record<Breakpoint, number>>>;

  // --- NEW: Color, Layering, and Visibility ---
  textColor: Record<string, string>;
  zIndex: Record<string, number>;
  isHidden: Record<string, boolean>;

  elementBounds: Record<string, Partial<Record<Breakpoint, BoundingBox>>>;
  activeSnapLines: SnapLine[];
  selectedBlockId: string | null;
  hoveredBlockId: string | null;
  isEditingText: boolean;
  activeBreakpoint: Breakpoint;

  // --- Studio Runtime State (transient, excluded from undo & autosave) ---
  storeCatalog: StoreCatalogData | null;
  setStoreCatalog: (catalog: StoreCatalogData | null) => void;
  previewDataMode: "live" | "sample";
  setPreviewDataMode: (mode: "live" | "sample") => void;
  hoveredSectionId: string | null;
  setHoveredSectionId: (id: string | null) => void;
  setHoveredBlockId: (id: string | null) => void;
  showGrid: boolean;
  setShowGrid: (val: boolean) => void;
  snapEnabled: boolean;
  setSnapEnabled: (val: boolean) => void;
  gridSize: 4 | 8 | 16;
  setGridSize: (size: 4 | 8 | 16) => void;
  linksDisabled: boolean;
  setLinksDisabled: (val: boolean) => void;
  toggleLinksDisabled: () => void;
  canvasVisualScale: number;
  setCanvasVisualScale: (scale: number) => void;
  pendingIconPickerId: string | null;
  requestOpenIconPicker: (id: string | null) => void;

  // --- Section Sidebar Controls ---
  selectedSectionId: string | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  sectionProps: Record<string, Record<string, any>>;
  setSelectedSectionId: (id: string | null) => void;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  updateSectionProp: (sectionId: string, propKey: string, value: any) => void;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  updateSectionProps: (sectionId: string, patch: Record<string, any>) => void;
  applySectionPropsToTargets: (
    sectionIds: string[],
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    patch: Record<string, any>,
  ) => void;
  toggleSectionHidden: (sectionId: string) => void;
  resetSectionProps: (sectionId: string) => void;
  setInitialState: (layout: unknown, theme: unknown, navigation?: unknown) => void;
  // Actions
  updateContent: (id: string, value: string, breakpoint?: Breakpoint) => void;
  clearMobileContent: (id: string) => void;
  getContent: (
    id: string,
    defaultText: string,
    breakpoint?: Breakpoint,
  ) => string;
  updateSize: (
    id: string,
    breakpoint: Breakpoint,
    size: Partial<SizeState>,
    baseSlot?: GeometryBaseSlotState,
  ) => void;
  updateGeometry: (
    id: string,
    breakpoint: Breakpoint,
    size: Partial<SizeState>,
    pos?: { x?: number; y?: number },
    typography?: { fontSize?: number; lineHeight?: number },
    baseSlot?: GeometryBaseSlotState,
  ) => void;
  resetSize: (id: string, breakpoint: Breakpoint) => void;
  getSize: (id: string, breakpoint: Breakpoint) => SizeState | undefined;
  updatePosition: (
    id: string,
    breakpoint: Breakpoint,
    pos: { x?: number; y?: number },
    baseSlot?: GeometryBaseSlotState,
  ) => void;
  resetPosition: (id: string, breakpoint: Breakpoint) => void;
  getPosition: (
    id: string,
    breakpoint: Breakpoint,
  ) => { x: number; y: number } | undefined;

  updateTextAlign: (
    id: string,
    breakpoint: Breakpoint,
    align: Alignment,
  ) => void;
  setTextFormat: (id: string, format: string, enabled: boolean) => void;
  updateLineHeight: (id: string, breakpoint: Breakpoint, val: number) => void;
  updateLetterSpacing: (
    id: string,
    breakpoint: Breakpoint,
    val: number,
  ) => void;

  updateTextColor: (id: string, color: string) => void;
  updateZIndex: (id: string, delta: number) => void;
  setZIndex: (id: string, value: number) => void;
  deleteElement: (id: string) => void;
  restoreElement: (id: string) => void;
  restoreAllElements: () => void;
  resetElementGeometry: (id: string, breakpoint: Breakpoint) => void;
  resetElementStyles: (id: string) => void;

  updateElementBounds: (
    id: string,
    breakpoint: Breakpoint,
    bounds: BoundingBox,
  ) => void;
  setActiveSnapLines: (lines: SnapLine[]) => void;
  setSelectedBlockId: (id: string | null) => void;
  setIsEditingText: (val: boolean) => void;
  setActiveBreakpoint: (bp: Breakpoint) => void;

  // --- Unified OS 2.0 Store State & Actions ---
  os2Mode: boolean;
  os2SettingsData: Record<string, unknown>;
  os2HeaderGroup: OS2SectionGroupJson;
  os2FooterGroup: OS2SectionGroupJson;
  os2PagesByKey: Record<string, OS2EditorPageState>;
  activePageKey: string;
  storeThemeId: string | null;
  themeName: string;
  themeStatus: "PUBLISHED" | "DRAFT" | "ARCHIVED";
  selectedScope: OS2Scope | null;
  selectedOS2Block: OS2SelectedBlockTarget | null;

  hydrateOS2Theme: (
    initial: {
      storeThemeId: string;
      themeName: string;
      themeStatus: "PUBLISHED" | "DRAFT" | "ARCHIVED";
      templateSlug: string;
      settingsData: Record<string, unknown>;
      navigation: OS2NavItem[];
      headerGroup: OS2SectionGroupJson;
      footerGroup: OS2SectionGroupJson;
      pages: OS2EditorPageState[];
    },
    manifest: TemplateManifestV2,
  ) => void;
  switchOS2Page: (pageKey: string, manifest?: TemplateManifestV2) => void;
  setOS2ThemeStatus: (status: "PUBLISHED" | "DRAFT" | "ARCHIVED") => void;
  setSelectedScope: (scope: OS2Scope | null) => void;
  setSelectedOS2Block: (target: OS2SelectedBlockTarget | null) => void;
  updateOS2ThemeSetting: (key: string, value: unknown) => void;
  applyOS2ThemePreset: (preset: OS2ThemePreset) => void;
  addOS2Section: (
    scope: OS2Scope,
    schema: OS2SectionSchema,
    insertAfterIndex?: number,
  ) => string;
  duplicateOS2Section: (
    scope: OS2Scope,
    sectionId: string,
    manifest: TemplateManifestV2,
  ) => string | null;
  removeOS2Section: (scope: OS2Scope, sectionId: string) => void;
  moveOS2Section: (scope: OS2Scope, fromIndex: number, toIndex: number) => void;
  toggleOS2SectionDisabled: (scope: OS2Scope, sectionId: string) => void;
  addOS2Block: (
    scope: OS2Scope,
    sectionId: string,
    blockSchema: OS2BlockSchema,
  ) => string | null;
  duplicateOS2Block: (
    scope: OS2Scope,
    sectionId: string,
    blockId: string,
  ) => string | null;
  removeOS2Block: (scope: OS2Scope, sectionId: string, blockId: string) => void;
  moveOS2Block: (
    scope: OS2Scope,
    sectionId: string,
    fromIndex: number,
    toIndex: number,
  ) => void;
  toggleOS2BlockDisabled: (
    scope: OS2Scope,
    sectionId: string,
    blockId: string,
  ) => void;
  updateOS2BlockSetting: (
    scope: OS2Scope,
    sectionId: string,
    blockId: string,
    key: string,
    value: unknown,
  ) => void;
  updateOS2BlockStyle: (
    scope: OS2Scope,
    sectionId: string,
    blockId: string,
    patch: Partial<OS2BlockStyle>,
  ) => void;
  resetOS2BlockStyle: (
    scope: OS2Scope,
    sectionId: string,
    blockId: string,
  ) => void;
  addOS2CustomPage: (page: OS2EditorPageState) => void;
  updateOS2CustomPageMeta: (
    pageKey: string,
    patch: Partial<Pick<OS2EditorPageState, "title" | "isPublished">>,
  ) => void;
  removeOS2CustomPage: (pageKey: string, manifest?: TemplateManifestV2) => void;
  resetOS2ActivePage: (
    pageKey: string,
    templateJson: OS2PageTemplateJson,
    manifest?: TemplateManifestV2,
  ) => void;
}

const EMPTY_OS2_CONTAINER: OS2SectionGroupJson = { sections: {}, order: [] };

function updateContainerForScope(
  state: Pick<
    BuilderState,
    "os2HeaderGroup" | "os2FooterGroup" | "os2PagesByKey" | "activePageKey"
  >,
  scope: OS2Scope,
  updater: (container: OS2PageTemplateJson) => OS2PageTemplateJson,
): Partial<BuilderState> {
  if (scope === "header") {
    return { os2HeaderGroup: updater(state.os2HeaderGroup) };
  }
  if (scope === "footer") {
    return { os2FooterGroup: updater(state.os2FooterGroup) };
  }
  const activePage = state.os2PagesByKey[state.activePageKey];
  if (!activePage) return {};
  return {
    os2PagesByKey: {
      ...state.os2PagesByKey,
      [state.activePageKey]: {
        ...activePage,
        templateJson: updater(activePage.templateJson),
      },
    },
  };
}

function resolveScopeOfSection(
  state: Pick<
    BuilderState,
    "os2HeaderGroup" | "os2FooterGroup" | "os2PagesByKey" | "activePageKey"
  >,
  sectionId: string,
): OS2Scope | null {
  if (state.os2HeaderGroup.sections[sectionId]) return "header";
  if (state.os2FooterGroup.sections[sectionId]) return "footer";
  if (state.os2PagesByKey[state.activePageKey]?.templateJson.sections[sectionId]) {
    return "page";
  }
  return null;
}

function applyPatchToRecord(
  current: Record<string, unknown> | undefined,
  patch: Record<string, unknown>,
): Record<string, unknown> {
  const next = { ...(current || {}) };
  for (const [key, val] of Object.entries(patch)) {
    if (val === undefined) {
      delete next[key];
    } else if (typeof val === "string" && isLinkSettingKey(key)) {
      next[key] = sanitizeBuilderUrl(val);
    } else {
      next[key] = val;
    }
  }
  return next;
}

function applySectionPropsBatch(
  state: BuilderState,
  sectionIds: string[],
  patch: Record<string, unknown>,
): Partial<BuilderState> {
  if (sectionIds.length === 0) return {};

  const nextSectionProps = { ...state.sectionProps };
  for (const secId of sectionIds) {
    nextSectionProps[secId] = applyPatchToRecord(nextSectionProps[secId], patch);
  }

  if (!state.os2Mode) {
    return { sectionProps: nextSectionProps };
  }

  const byScope = new Map<OS2Scope, string[]>();
  for (const secId of sectionIds) {
    const scope = resolveScopeOfSection(state, secId);
    if (!scope) continue;
    const list = byScope.get(scope);
    if (list) list.push(secId);
    else byScope.set(scope, [secId]);
  }

  let nextState: Partial<BuilderState> = { sectionProps: nextSectionProps };
  const hasHiddenKey = Object.prototype.hasOwnProperty.call(patch, "hidden");
  const { hidden: hiddenVal, ...settingsPatch } = patch;
  const hasSettingsPatch = Object.keys(settingsPatch).length > 0;

  for (const [scope, scopedIds] of byScope.entries()) {
    const mergedState = { ...state, ...nextState };
    const scopeUpdate = updateContainerForScope(
      mergedState,
      scope,
      (container) => {
        const nextSections = { ...container.sections };
        for (const secId of scopedIds) {
          const inst = nextSections[secId];
          if (!inst) continue;
          nextSections[secId] = {
            ...inst,
            ...(hasHiddenKey ? { disabled: Boolean(hiddenVal) } : {}),
            ...(hasSettingsPatch
              ? { settings: applyPatchToRecord(inst.settings, settingsPatch) }
              : {}),
          };
        }
        return { ...container, sections: nextSections };
      },
    );
    nextState = { ...nextState, ...scopeUpdate };
  }

  return nextState;
}

function createUniqueOS2SectionId(
  preferredPrefix: string,
  container: OS2PageTemplateJson,
): string {
  const clean = preferredPrefix.replace(/[^a-z0-9-_]/gi, "-").toLowerCase();
  let candidate = createOS2InstanceId(clean);
  while (container.sections[candidate]) {
    candidate = createOS2InstanceId(clean);
  }
  return candidate;
}

export const useBuilderStore = create<BuilderState>()(
  temporal(
    devtools((set, get) => ({
      navigation: DEFAULT_NAV_ITEMS,
      setNavigation: (items) =>
        set({ navigation: withNavIds(items) }, false, "setNavigation"),
      updateNavItem: (index, patch) =>
        set(
          (state) => {
            const safePatch =
              typeof patch.href === "string"
                ? { ...patch, href: sanitizeBuilderUrl(patch.href) || "/" }
                : patch;
            return {
              navigation: state.navigation.map((item, i) =>
                i === index ? { ...item, ...safePatch } : item,
              ),
            };
          },
          false,
          "updateNavItem",
        ),
      addNavItem: () =>
        set(
          (state) => ({
            navigation: [
              ...state.navigation,
              { id: crypto.randomUUID(), label: "New Link", href: "/" },
            ],
          }),
          false,
          "addNavItem",
        ),
      removeNavItem: (index) =>
        set(
          (state) => ({
            navigation: state.navigation.filter((_, i) => i !== index),
          }),
          false,
          "removeNavItem",
        ),
      moveNavItem: (from, to) =>
        set(
          (state) => {
            const next = [...state.navigation];
            const [moved] = next.splice(from, 1);
            if (!moved) return {};
            next.splice(to, 0, moved);
            return { navigation: next };
          },
          false,
          "moveNavItem",
        ),
      storeInfo: DEFAULT_STORE_INFO,
      activeTemplateId: DEFAULT_TEMPLATE_ID,
      setActiveTemplateId: (templateId) =>
        set({ activeTemplateId: templateId }, false, "setActiveTemplateId"),
      setStoreInfo: (info) =>
        set(
          (state) => ({ storeInfo: { ...state.storeInfo, ...info } }),
          false,
          "setStoreInfo",
        ),
      pageSections: DEFAULT_PAGE_SECTIONS,
      setPageSections: (pageId, sections) =>
        set(
          (state) => ({
            pageSections: { ...state.pageSections, [pageId]: sections },
          }),
          false,
          "setPageSections",
        ),
      addSection: (pageId, sectionId) =>
        set(
          (state) => {
            const current = state.pageSections[pageId] || [];
            if (current.includes(sectionId)) return {};
            return {
              pageSections: {
                ...state.pageSections,
                [pageId]: [...current, sectionId],
              },
            };
          },
          false,
          "addSection",
        ),
      removeSection: (pageId, sectionId) =>
        set(
          (state) => {
            if (state.os2Mode) {
              const targetKey = state.os2PagesByKey[pageId]
                ? pageId
                : state.activePageKey;
              const page = state.os2PagesByKey[targetKey];
              if (!page || page.templateJson.order.length <= 1) return {};
              const nextSections = { ...page.templateJson.sections };
              delete nextSections[sectionId];
              const nextOrder = page.templateJson.order.filter(
                (id) => id !== sectionId,
              );
              return {
                pageSections: { ...state.pageSections, [targetKey]: nextOrder },
                selectedSectionId:
                  state.selectedSectionId === sectionId
                    ? null
                    : state.selectedSectionId,
                os2PagesByKey: {
                  ...state.os2PagesByKey,
                  [targetKey]: {
                    ...page,
                    templateJson: { sections: nextSections, order: nextOrder },
                  },
                },
              };
            }
            const current = state.pageSections[pageId] || [];
            if (current.length <= 1) return {};
            return {
              pageSections: {
                ...state.pageSections,
                [pageId]: current.filter((id) => id !== sectionId),
              },
            };
          },
          false,
          "removeSection",
        ),
      moveSection: (pageId, from, to) =>
        set(
          (state) => {
            if (state.os2Mode) {
              const targetKey = state.os2PagesByKey[pageId]
                ? pageId
                : state.activePageKey;
              const page = state.os2PagesByKey[targetKey];
              if (!page) return {};
              const nextOrder = [...page.templateJson.order];
              const [moved] = nextOrder.splice(from, 1);
              if (!moved) return {};
              nextOrder.splice(to, 0, moved);
              return {
                pageSections: { ...state.pageSections, [targetKey]: nextOrder },
                os2PagesByKey: {
                  ...state.os2PagesByKey,
                  [targetKey]: {
                    ...page,
                    templateJson: { ...page.templateJson, order: nextOrder },
                  },
                },
              };
            }
            const current = state.pageSections[pageId] || [];
            const next = [...current];
            const [moved] = next.splice(from, 1);
            if (!moved) return {};
            next.splice(to, 0, moved);
            return {
              pageSections: { ...state.pageSections, [pageId]: next },
            };
          },
          false,
          "moveSection",
        ),
      content: {
        "hero-1-headline": "Elevate Your Lifestyle",
        "hero-1-subheading":
          "Experience the perfect blend of style and quality.",
        "hero-1-button-1": "Shop Collection",
        "hero-1-button-2": "Learn More",
      },
      buttonBorderWidths: {},
      buttonBorderColors: {},
      buttonBackgrounds: {},
      buttonRadii: {},
      buttonLinks: {},
      iconProps: {},
      fontFamily: {},
      textTransform: {},
      fontSize: {},
      mobileContent: {},
      sizes: {},
      positions: {},
      baseSlots: {},
      textAlign: {},
      textFormats: {},
      lineHeight: {},
      letterSpacing: {},
      textColor: {},
      zIndex: {},
      isHidden: {},
      elementBounds: {},
      activeSnapLines: [],
      selectedBlockId: null,
      hoveredBlockId: null,
      isEditingText: false,
      activeBreakpoint: "desktop",

      // --- Studio Runtime State ---
      storeCatalog: null,
      setStoreCatalog: (catalog) =>
        set({ storeCatalog: catalog }, false, "setStoreCatalog"),
      previewDataMode: "live",
      setPreviewDataMode: (mode) =>
        set({ previewDataMode: mode }, false, "setPreviewDataMode"),
      hoveredSectionId: null,
      setHoveredSectionId: (id) =>
        set({ hoveredSectionId: id }, false, "setHoveredSectionId"),
      setHoveredBlockId: (id) =>
        set({ hoveredBlockId: id }, false, "setHoveredBlockId"),
      showGrid: false,
      setShowGrid: (val) => set({ showGrid: val }, false, "setShowGrid"),
      snapEnabled: true,
      setSnapEnabled: (val) =>
        set({ snapEnabled: val }, false, "setSnapEnabled"),
      gridSize: 8,
      setGridSize: (size) => set({ gridSize: size }, false, "setGridSize"),
      linksDisabled: true,
      setLinksDisabled: (val) =>
        set(
          (state) => {
            if (state.linksDisabled === val) return {};
            return {
              linksDisabled: val,
              ...(val
                ? {}
                : {
                    selectedBlockId: null,
                    selectedSectionId: null,
                    selectedScope: null,
                    selectedOS2Block: null,
                    hoveredBlockId: null,
                    hoveredSectionId: null,
                    activeSnapLines: [],
                    isEditingText: false,
                  }),
            };
          },
          false,
          "setLinksDisabled",
        ),
      toggleLinksDisabled: () =>
        set(
          (state) => {
            const next = !state.linksDisabled;
            return {
              linksDisabled: next,
              ...(next
                ? {}
                : {
                    selectedBlockId: null,
                    selectedSectionId: null,
                    selectedScope: null,
                    selectedOS2Block: null,
                    hoveredBlockId: null,
                    hoveredSectionId: null,
                    activeSnapLines: [],
                    isEditingText: false,
                  }),
            };
          },
          false,
          "toggleLinksDisabled",
        ),
      canvasVisualScale: 1,
      setCanvasVisualScale: (scale) =>
        set({ canvasVisualScale: scale }, false, "setCanvasVisualScale"),
      pendingIconPickerId: null,
      requestOpenIconPicker: (id) =>
        set({ pendingIconPickerId: id }, false, "requestOpenIconPicker"),

      // --- Section Initial State ---
      selectedSectionId: null,
      sectionProps: {
        "hero-1": {
          overlayStyle: "frosted-glass",
          position: "start",
          backgroundImage:
            "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&q=80&w=1600",
        },
        "footer-1": {
          navLinks: DEFAULT_NAV_ITEMS.map((item) => ({
            label: item.label,
            url: item.href,
          })),
        },
      },

      updateButtonBorderWidth: (id, width) =>
        set(
          (state) => ({
            buttonBorderWidths: { ...state.buttonBorderWidths, [id]: width },
          }),
          false,
          "updateButtonBorderWidth",
        ),

      updateButtonBorderColor: (id, color) =>
        set(
          (state) => ({
            buttonBorderColors: { ...state.buttonBorderColors, [id]: color },
          }),
          false,
          "updateButtonBorderColor",
        ),

      updateButtonBackground: (id, color) =>
        set(
          (state) => ({
            buttonBackgrounds: { ...state.buttonBackgrounds, [id]: color },
          }),
          false,
          "updateButtonBackground",
        ),

      updateButtonRadius: (id, radius) =>
        set(
          (state) => ({
            buttonRadii: { ...state.buttonRadii, [id]: radius },
          }),
          false,
          "updateButtonRadius",
        ),

      updateButtonLink: (id, url) =>
        set(
          (state) => ({
            buttonLinks: {
              ...state.buttonLinks,
              [id]: sanitizeBuilderUrl(url),
            },
          }),
          false,
          "updateButtonLink",
        ),

      updateIconProp: (id, patch) =>
        set(
          (state) => {
            const prev = state.iconProps[id] || {};
            const nextSize = patch.size
              ? { ...(prev.size || {}), ...patch.size }
              : prev.size;
            return {
              iconProps: {
                ...state.iconProps,
                [id]: {
                  ...prev,
                  ...patch,
                  ...(nextSize ? { size: nextSize } : {}),
                },
              },
            };
          },
          false,
          "updateIconProp",
        ),

      updateIconSize: (id, breakpoint, size) =>
        set(
          (state) => {
            const prev = state.iconProps[id] || {};
            const nextIconProps = {
              ...state.iconProps,
              [id]: {
                ...prev,
                size: { ...(prev.size || {}), [breakpoint]: size },
              },
            };
            const existingBpSize = state.sizes[id]?.[breakpoint];
            if (
              existingBpSize &&
              (existingBpSize.width != null || existingBpSize.height != null)
            ) {
              const nextSizes = { ...state.sizes };
              const bpMap = { ...nextSizes[id] };
              const { width: _w, height: _h, ...restSize } = existingBpSize;
              void _w;
              void _h;
              bpMap[breakpoint] = restSize;
              nextSizes[id] = bpMap;
              return { iconProps: nextIconProps, sizes: nextSizes };
            }
            return { iconProps: nextIconProps };
          },
          false,
          "updateIconSize",
        ),

      resetIconProps: (id) =>
        set(
          (state) => {
            if (!(id in state.iconProps)) return {};
            const next = { ...state.iconProps };
            delete next[id];
            return { iconProps: next };
          },
          false,
          "resetIconProps",
        ),

      updateFontFamily: (id, family) =>
        set(
          (state) => ({ fontFamily: { ...state.fontFamily, [id]: family } }),
          false,
          "updateFontFamily",
        ),

      updateTextTransform: (id, breakpoint, transform) =>
        set(
          (state) => ({
            textTransform: {
              ...state.textTransform,
              [id]: { ...state.textTransform[id], [breakpoint]: transform },
            },
          }),
          false,
          "updateTextTransform",
        ),

      updateFontSize: (id, breakpoint, size) =>
        set(
          (state) => ({
            fontSize: {
              ...state.fontSize,
              [id]: { ...state.fontSize[id], [breakpoint]: size },
            },
          }),
          false,
          "updateFontSize",
        ),

      updateContent: (id, value, breakpoint = "desktop") =>
        set(
          (state) =>
            breakpoint === "mobile"
              ? { mobileContent: { ...state.mobileContent, [id]: value } }
              : { content: { ...state.content, [id]: value } },
          false,
          "updateContent",
        ),
      clearMobileContent: (id) =>
        set(
          (state) => {
            if (!(id in state.mobileContent)) return {};
            const next = { ...state.mobileContent };
            delete next[id];
            return { mobileContent: next };
          },
          false,
          "clearMobileContent",
        ),
      getContent: (id, defaultText, breakpoint = "desktop") => {
        const state = get();
        if (breakpoint === "mobile" && id in state.mobileContent)
          return state.mobileContent[id];
        return state.content[id] ?? defaultText;
      },
      updateSize: (id, breakpoint, size, baseSlot) =>
        set(
          (state) => {
            const prev = state.sizes[id]?.[breakpoint] ?? DEFAULT_SIZE;
            const normalizedSlot = normalizeBaseSlot(baseSlot);
            const nextBaseSlots =
              normalizedSlot && !state.baseSlots[id]?.[breakpoint]
                ? {
                    baseSlots: {
                      ...state.baseSlots,
                      [id]: {
                        ...state.baseSlots[id],
                        [breakpoint]: normalizedSlot,
                      },
                    },
                  }
                : {};
            return {
              sizes: {
                ...state.sizes,
                [id]: {
                  ...state.sizes[id],
                  [breakpoint]: { ...prev, ...size },
                },
              },
              ...nextBaseSlots,
            };
          },
          false,
          "updateSize",
        ),
      updateGeometry: (id, breakpoint, size, pos, typography, baseSlot) =>
        set(
          (state) =>
            buildAtomicGeometryPatch(
              state,
              id,
              breakpoint,
              size,
              pos,
              typography,
              baseSlot,
            ),
          false,
          "updateGeometry",
        ),
      resetSize: (id, breakpoint) =>
        set(
          (state) => {
            const pos = state.positions[id]?.[breakpoint];
            const hasPos = pos != null && (pos.x !== 0 || pos.y !== 0);
            const nextBaseSlots = { ...state.baseSlots };
            if (!hasPos && nextBaseSlots[id]?.[breakpoint]) {
              const bpSlots = { ...nextBaseSlots[id] };
              delete bpSlots[breakpoint];
              if (Object.keys(bpSlots).length === 0) delete nextBaseSlots[id];
              else nextBaseSlots[id] = bpSlots;
            }
            return {
              sizes: {
                ...state.sizes,
                [id]: { ...state.sizes[id], [breakpoint]: { ...DEFAULT_SIZE } },
              },
              baseSlots: nextBaseSlots,
            };
          },
          false,
          "resetSize",
        ),
      getSize: (id, breakpoint) => get().sizes[id]?.[breakpoint],

      updatePosition: (id, breakpoint, pos, baseSlot) =>
        set(
          (state) => {
            const prev = state.positions[id]?.[breakpoint] ?? { x: 0, y: 0 };
            const normalizedSlot = normalizeBaseSlot(baseSlot);
            const nextBaseSlots =
              normalizedSlot && !state.baseSlots[id]?.[breakpoint]
                ? {
                    baseSlots: {
                      ...state.baseSlots,
                      [id]: {
                        ...state.baseSlots[id],
                        [breakpoint]: normalizedSlot,
                      },
                    },
                  }
                : {};
            return {
              positions: {
                ...state.positions,
                [id]: {
                  ...state.positions[id],
                  [breakpoint]: { ...prev, ...pos },
                },
              },
              ...nextBaseSlots,
            };
          },
          false,
          "updatePosition",
        ),

      resetPosition: (id, breakpoint) =>
        set(
          (state) => {
            const sz = state.sizes[id]?.[breakpoint];
            const hasSize =
              sz != null &&
              (sz.width != null || sz.height != null || sz.fontScale !== 1);
            const nextBaseSlots = { ...state.baseSlots };
            if (!hasSize && nextBaseSlots[id]?.[breakpoint]) {
              const bpSlots = { ...nextBaseSlots[id] };
              delete bpSlots[breakpoint];
              if (Object.keys(bpSlots).length === 0) delete nextBaseSlots[id];
              else nextBaseSlots[id] = bpSlots;
            }
            return {
              positions: {
                ...state.positions,
                [id]: { ...state.positions[id], [breakpoint]: { x: 0, y: 0 } },
              },
              baseSlots: nextBaseSlots,
            };
          },
          false,
          "resetPosition",
        ),
      getPosition: (id, breakpoint) =>
        get().positions[id]?.[breakpoint] ?? { x: 0, y: 0 },

      updateTextAlign: (id, breakpoint, align) =>
        set(
          (state) => ({
            textAlign: {
              ...state.textAlign,
              [id]: { ...state.textAlign[id], [breakpoint]: align },
            },
          }),
          false,
          "updateTextAlign",
        ),
      setTextFormat: (id, format, enabled) =>
        set(
          (state) => {
            // The requested `enabled` derives from the *effective* rendered
            // state (a default-bold heading has no stored formats yet), so it
            // must always be written explicitly — no early return. Writing an
            // empty array pins the node as "explicitly not bold".
            const currentFormats = state.textFormats[id] || [];
            const nextFormats = enabled
              ? currentFormats.includes(format)
                ? currentFormats
                : [...currentFormats, format]
              : currentFormats.filter((f) => f !== format);
            return {
              textFormats: {
                ...state.textFormats,
                [id]: nextFormats,
              },
            };
          },
          false,
          "setTextFormat",
        ),
      updateLineHeight: (id, breakpoint, val) =>
        set(
          (state) => ({
            lineHeight: {
              ...state.lineHeight,
              [id]: { ...state.lineHeight[id], [breakpoint]: val },
            },
          }),
          false,
          "updateLineHeight",
        ),
      updateLetterSpacing: (id, breakpoint, val) =>
        set(
          (state) => ({
            letterSpacing: {
              ...state.letterSpacing,
              [id]: { ...state.letterSpacing[id], [breakpoint]: val },
            },
          }),
          false,
          "updateLetterSpacing",
        ),

      updateTextColor: (id, color) =>
        set(
          (state) => ({ textColor: { ...state.textColor, [id]: color } }),
          false,
          "updateTextColor",
        ),
      updateZIndex: (id, delta) =>
        set(
          (state) => {
            const current = state.zIndex[id] ?? 10;
            return {
              zIndex: { ...state.zIndex, [id]: Math.max(0, current + delta) },
            };
          },
          false,
          "updateZIndex",
        ),
      setZIndex: (id, value) =>
        set(
          (state) => ({
            zIndex: { ...state.zIndex, [id]: Math.max(0, Math.round(value)) },
          }),
          false,
          "setZIndex",
        ),
      deleteElement: (id) =>
        set(
          (state) => ({
            isHidden: { ...state.isHidden, [id]: true },
            selectedBlockId: null,
            isEditingText: false,
          }),
          false,
          "deleteElement",
        ),
      restoreElement: (id) =>
        set(
          (state) => {
            const next = { ...state.isHidden };
            delete next[id];
            return { isHidden: next };
          },
          false,
          "restoreElement",
        ),
      restoreAllElements: () =>
        set({ isHidden: {} }, false, "restoreAllElements"),
      resetElementGeometry: (id, breakpoint) =>
        set(
          (state) => {
            const nextPos = { ...state.positions };
            if (nextPos[id]) {
              const bpPos = { ...nextPos[id] };
              delete bpPos[breakpoint];
              if (Object.keys(bpPos).length === 0) delete nextPos[id];
              else nextPos[id] = bpPos;
            }
            const nextSize = { ...state.sizes };
            if (nextSize[id]) {
              const bpSize = { ...nextSize[id] };
              delete bpSize[breakpoint];
              if (Object.keys(bpSize).length === 0) delete nextSize[id];
              else nextSize[id] = bpSize;
            }
            const nextBaseSlots = { ...state.baseSlots };
            if (nextBaseSlots[id]) {
              const bpSlots = { ...nextBaseSlots[id] };
              delete bpSlots[breakpoint];
              if (Object.keys(bpSlots).length === 0) delete nextBaseSlots[id];
              else nextBaseSlots[id] = bpSlots;
            }
            return {
              positions: nextPos,
              sizes: nextSize,
              baseSlots: nextBaseSlots,
            };
          },
          false,
          "resetElementGeometry",
        ),
      resetElementStyles: (id) =>
        set(
          (state) => {
            const omit = <T extends Record<string, unknown>>(obj: T): T => {
              if (!(id in obj)) return obj;
              const copy = { ...obj };
              delete copy[id];
              return copy;
            };
            return {
              textColor: omit(state.textColor),
              fontFamily: omit(state.fontFamily),
              fontSize: omit(state.fontSize),
              textFormats: omit(state.textFormats),
              textTransform: omit(state.textTransform),
              textAlign: omit(state.textAlign),
              lineHeight: omit(state.lineHeight),
              letterSpacing: omit(state.letterSpacing),
              buttonBackgrounds: omit(state.buttonBackgrounds),
              buttonBorderColors: omit(state.buttonBorderColors),
              buttonBorderWidths: omit(state.buttonBorderWidths),
              buttonRadii: omit(state.buttonRadii),
              iconProps: omit(state.iconProps),
            };
          },
          false,
          "resetElementStyles",
        ),

      updateElementBounds: (id, breakpoint, bounds) =>
        set(
          (state) => {
            const prev = state.elementBounds[id]?.[breakpoint];
            if (
              prev &&
              Math.abs(prev.x - bounds.x) < 0.05 &&
              Math.abs(prev.y - bounds.y) < 0.05 &&
              Math.abs(prev.width - bounds.width) < 0.05 &&
              Math.abs(prev.height - bounds.height) < 0.05
            ) {
              return {};
            }
            return {
              elementBounds: {
                ...state.elementBounds,
                [id]: { ...state.elementBounds[id], [breakpoint]: bounds },
              },
            };
          },
          false,
          "updateElementBounds",
        ),
      setActiveSnapLines: (lines) =>
        set({ activeSnapLines: lines }, false, "setActiveSnapLines"),
      setSelectedBlockId: (id) =>
        set(
          {
            selectedBlockId: id,
            ...(id ? { selectedOS2Block: null } : {}),
          },
          false,
          "setSelectedBlockId",
        ),
      setIsEditingText: (val) =>
        set({ isEditingText: val }, false, "setIsEditingText"),
      setActiveBreakpoint: (bp) =>
        set({ activeBreakpoint: bp }, false, "setActiveBreakpoint"),

// --- Section Actions ---
  setSelectedSectionId: (id) =>
    set(
      (state) => ({
        selectedSectionId: id,
        ...(id
          ? {
              selectedOS2Block: null,
              selectedScope:
                state.os2Mode ? resolveScopeOfSection(state, id) : state.selectedScope,
            }
          : {}),
      }),
      false,
      "setSelectedSectionId",
    ),

  updateSectionProp: (sectionId, propKey, value) =>
    set(
      (state) =>
        applySectionPropsBatch(state, [sectionId], {
          [propKey]: value,
        }),
      false,
      "updateSectionProp",
    ),
  updateSectionProps: (sectionId, patch) =>
    set(
      (state) => applySectionPropsBatch(state, [sectionId], patch),
      false,
      "updateSectionProps",
    ),
  applySectionPropsToTargets: (sectionIds, patch) =>
    set(
      (state) => applySectionPropsBatch(state, sectionIds, patch),
      false,
      "applySectionPropsToTargets",
    ),
  toggleSectionHidden: (sectionId) =>
    set(
      (state) => {
        const current = state.sectionProps[sectionId] || {};
        const nextHidden = !current.hidden;
        const nextSectionProps = {
          ...state.sectionProps,
          [sectionId]: {
            ...current,
            hidden: nextHidden,
          },
        };
        if (!state.os2Mode) {
          return { sectionProps: nextSectionProps };
        }
        const scope = resolveScopeOfSection(state, sectionId);
        if (!scope) return { sectionProps: nextSectionProps };
        return {
          sectionProps: nextSectionProps,
          ...updateContainerForScope(state, scope, (container) => {
            const inst = container.sections[sectionId];
            if (!inst) return container;
            return {
              ...container,
              sections: {
                ...container.sections,
                [sectionId]: { ...inst, disabled: nextHidden },
              },
            };
          }),
        };
      },
      false,
      "toggleSectionHidden",
    ),
  resetSectionProps: (sectionId) =>
    set(
      (state) => {
        const next = { ...state.sectionProps };
        delete next[sectionId];
        if (!state.os2Mode) return { sectionProps: next };
        const scope = resolveScopeOfSection(state, sectionId);
        if (!scope) return { sectionProps: next };
        return {
          sectionProps: next,
          ...updateContainerForScope(state, scope, (container) => {
            const inst = container.sections[sectionId];
            if (!inst) return container;
            return {
              ...container,
              sections: {
                ...container.sections,
                [sectionId]: { ...inst, settings: {}, disabled: false },
              },
            };
          }),
        };
      },
      false,
      "resetSectionProps",
    ),

  // Initialize from server payload (hydration)
  initialize: (initialData: Partial<BuilderState>) => {
    set({
      content: initialData.content || {},
      mobileContent: initialData.mobileContent || {},
      positions: initialData.positions || {},
      sizes: initialData.sizes || {},
      baseSlots: initialData.baseSlots || {},
      elementBounds: initialData.elementBounds || {},
      textColor: initialData.textColor || {},
      fontFamily: initialData.fontFamily || {},
      textFormats: initialData.textFormats || {},
      textAlign: initialData.textAlign || {},
      fontSize: initialData.fontSize || {},
      lineHeight: initialData.lineHeight || {},
      letterSpacing: initialData.letterSpacing || {},
      textTransform: initialData.textTransform || {},
      buttonBackgrounds: initialData.buttonBackgrounds || {},
      buttonBorderColors: initialData.buttonBorderColors || {},
      buttonBorderWidths: initialData.buttonBorderWidths || {},
      buttonRadii: initialData.buttonRadii || {},
      buttonLinks: initialData.buttonLinks || {},
      iconProps: initialData.iconProps || {},
      zIndex: initialData.zIndex || {},
      isHidden: initialData.isHidden || {},
      sectionProps: initialData.sectionProps || {},
      pageSections: initialData.pageSections || DEFAULT_PAGE_SECTIONS,
    });
  },

  // Get layout payload for saving to database
  getLayoutPayload: () => {
    const state = get();
    return {
      content: state.content,
      mobileContent: state.mobileContent,
      positions: state.positions,
      sizes: state.sizes,
      baseSlots: state.baseSlots,
      elementBounds: state.elementBounds,
      textColor: state.textColor,
      fontFamily: state.fontFamily,
      textFormats: state.textFormats,
      textAlign: state.textAlign,
      fontSize: state.fontSize,
      lineHeight: state.lineHeight,
      letterSpacing: state.letterSpacing,
      textTransform: state.textTransform,
      buttonBackgrounds: state.buttonBackgrounds,
      buttonBorderColors: state.buttonBorderColors,
      buttonBorderWidths: state.buttonBorderWidths,
      buttonRadii: state.buttonRadii,
      buttonLinks: state.buttonLinks,
      iconProps: state.iconProps,
      zIndex: state.zIndex,
      isHidden: state.isHidden,
      sectionProps: state.sectionProps,
      pageSections: state.pageSections,
    };
  },

  setInitialState: (layout, theme, navigation) =>
        set(
          (state) => {
            const layoutObj =
              layout && typeof layout === "object" && !Array.isArray(layout)
                ? (layout as Record<string, unknown>)
                : null;
            const themeObj =
              theme && typeof theme === "object" && !Array.isArray(theme)
                ? (theme as Partial<BuilderState["globalBrand"]>)
                : null;

            // 1. Merge the database theme with default theme
            const mergedBrand = themeObj
              ? { ...state.globalBrand, ...themeObj }
              : state.globalBrand;

            // 2. Hydrate the store-wide navigation (falls back to defaults)
            const mergedNav = withNavIds(
              Array.isArray(navigation) && navigation.length > 0
                ? (navigation as NavItem[])
                : state.navigation,
            );

            // 3. Merge per-page section orders (falls back to active template defaults
            // for pages a seller never customized)
            const activeTemplateDefaults = getTemplateManifest(
              state.activeTemplateId,
            ).defaultSections;
            const savedPageSections = layoutObj?.pageSections;
            const mergedPageSections = {
              ...(Object.keys(activeTemplateDefaults).length > 0
                ? activeTemplateDefaults
                : DEFAULT_PAGE_SECTIONS),
              ...(savedPageSections &&
              typeof savedPageSections === "object" &&
              !Array.isArray(savedPageSections)
                ? (savedPageSections as Record<string, string[]>)
                : {}),
            };

            // 4. Every page owns its own content/styling slices. Start from a
            // clean slate for the page being loaded so switching pages never
            // inherits the previous page's content (which used to leak into the
            // new page's saved layout). Canvases render their own defaults via
            // EditableText `defaultText` / prop fallbacks when these are empty.
            const cleanPage: Record<string, unknown> = {
              content: {},
              mobileContent: {},
              sectionProps: {},
              textColor: {},
              fontFamily: {},
              textFormats: {},
              textTransform: {},
              fontSize: {},
              lineHeight: {},
              letterSpacing: {},
              textAlign: {},
              buttonBackgrounds: {},
              buttonBorderColors: {},
              buttonBorderWidths: {},
              buttonRadii: {},
              buttonLinks: {},
              iconProps: {},
              sizes: {},
              positions: {},
              baseSlots: {},
              zIndex: {},
              isHidden: {},
              elementBounds: {},
              pageSections: mergedPageSections,
            };

            // 5. If the layout is empty/null, this page simply has no saved
            // customization yet — return the clean page + theme/navigation.
            if (!layoutObj || Object.keys(layoutObj).length === 0) {
              return {
                ...cleanPage,
                globalBrand: mergedBrand,
                navigation: mergedNav,
                selectedBlockId: null,
                selectedSectionId: null,
                isEditingText: false,
              };
            }

            // 6. Otherwise overwrite with the saved DB layout, keeping the
            // theme/navigation we just merged. Unknown top-level keys in the
            // layout are spread as-is for forward compatibility. Positions,
            // sizes, and elementBounds are persisted per-page exactly as they
            // were dragged in the canvas so a refresh restores the same
            // absolute placement.
            const hydrated: Record<string, unknown> = {
              ...cleanPage,
              ...layoutObj,
            };

            // 7. Defensive re-merge of the geometry slices: even if a saved
            // layout is missing one of these keys entirely (older drafts), the
            // hydrated store must still own a usable empty map, never the
            // previous page's data.
            for (const key of [
              "content",
              "mobileContent",
              "sectionProps",
              "textColor",
              "fontFamily",
              "textFormats",
              "textTransform",
              "fontSize",
              "lineHeight",
              "letterSpacing",
              "textAlign",
              "buttonBackgrounds",
              "buttonBorderColors",
              "buttonBorderWidths",
              "buttonRadii",
              "buttonLinks",
              "iconProps",
              "sizes",
              "positions",
              "baseSlots",
              "zIndex",
              "isHidden",
              "elementBounds",
            ] as const) {
              if (typeof hydrated[key] !== "object" || hydrated[key] === null) {
                hydrated[key] = cleanPage[key];
              }
            }

            return {
              ...hydrated,
              globalBrand: mergedBrand,
              navigation: mergedNav,
              pageSections: mergedPageSections,
              selectedBlockId: null,
              selectedSectionId: null,
              isEditingText: false,
            };
          },
          false,
          "setInitialState",
        ),

      globalBrand: {
        primaryColor: DEFAULT_BRAND.primaryColor,
        secondaryColor: DEFAULT_BRAND.secondaryColor,
        backgroundColor: DEFAULT_BRAND.backgroundColor,
        textColor: DEFAULT_BRAND.textColor,
        headingFont: DEFAULT_BRAND.headingFont,
        bodyFont: DEFAULT_BRAND.bodyFont,
        borderRadius: "soft",
        navbarHeight: "64px",
      },
      activeBrandDefaults: {
        primaryColor: DEFAULT_BRAND.primaryColor,
        secondaryColor: DEFAULT_BRAND.secondaryColor,
        backgroundColor: DEFAULT_BRAND.backgroundColor,
        textColor: DEFAULT_BRAND.textColor,
        headingFont: DEFAULT_BRAND.headingFont,
        bodyFont: DEFAULT_BRAND.bodyFont,
        borderRadius: "soft",
        navbarHeight: "64px",
      },
      setActiveBrandDefaults: (defaults) =>
        set(
          (state) => ({
            activeBrandDefaults: {
              ...state.activeBrandDefaults,
              ...defaults,
            },
          }),
          false,
          "setActiveBrandDefaults",
        ),

      updateGlobalBrand: (key, value) =>
        set(
          (state) => ({
            globalBrand: { ...state.globalBrand, [key]: value },
            ...(state.os2Mode
              ? {
                  os2SettingsData: {
                    ...state.os2SettingsData,
                    [key]: value,
                  },
                }
              : {}),
          }),
          false,
          "updateGlobalBrand",
        ),
      resetGlobalBrand: () =>
        set(
          (state) => {
            if (!state.os2Mode) {
              return { globalBrand: { ...state.activeBrandDefaults } };
            }
            const nextSettings = { ...state.os2SettingsData };
            for (const brandKey of GLOBAL_BRAND_KEYS) {
              const defVal = state.activeBrandDefaults[brandKey];
              if (defVal !== undefined) nextSettings[brandKey] = defVal;
            }
            return {
              globalBrand: { ...state.activeBrandDefaults },
              os2SettingsData: nextSettings,
            };
          },
          false,
          "resetGlobalBrand",
        ),

      // --- Unified OS 2.0 State & Actions ---
      os2Mode: false,
      os2SettingsData: {},
      os2HeaderGroup: EMPTY_OS2_CONTAINER,
      os2FooterGroup: EMPTY_OS2_CONTAINER,
      os2PagesByKey: {},
      activePageKey: "home",
      storeThemeId: null,
      themeName: "",
      themeStatus: "DRAFT",
      selectedScope: null,
      selectedOS2Block: null,

      setOS2ThemeStatus: (status) =>
        set({ themeStatus: status }, false, "setOS2ThemeStatus"),
      setSelectedScope: (scope) =>
        set({ selectedScope: scope }, false, "setSelectedScope"),
      setSelectedOS2Block: (target) =>
        set(
          {
            selectedOS2Block: target,
            ...(target
              ? {
                  selectedBlockId: null,
                  selectedSectionId: null,
                  selectedScope: target.scope,
                  isEditingText: false,
                }
              : {}),
          },
          false,
          "setSelectedOS2Block",
        ),

      hydrateOS2Theme: (initial, manifest) => {
        const mergedBrand: BuilderState["globalBrand"] = {
          ...manifest.brandDefaults,
        };
        for (const bk of GLOBAL_BRAND_KEYS) {
          const val = initial.settingsData[bk];
          if (typeof val === "string" && val.length > 0) {
            (mergedBrand as Record<string, string>)[bk] = val;
          }
        }

        const pagesByKey: Record<string, OS2EditorPageState> = {};
        for (const p of initial.pages) {
          pagesByKey[p.pageKey] = p;
        }
        const initialPageKey = pagesByKey.home
          ? "home"
          : (initial.pages[0]?.pageKey ?? "home");
        const initialPage = pagesByKey[initialPageKey]?.templateJson ?? {
          sections: {},
          order: [],
        };
        const projected = projectOS2PageIntoFlatSlices(
          initial.headerGroup,
          initialPage,
          initial.footerGroup,
          initialPageKey,
        );

        set(
          {
            os2Mode: true,
            activeTemplateId: initial.templateSlug,
            activeBrandDefaults: { ...manifest.brandDefaults },
            globalBrand: mergedBrand,
            navigation: withNavIds(initial.navigation),
            os2SettingsData: { ...initial.settingsData, ...mergedBrand },
            os2HeaderGroup: initial.headerGroup,
            os2FooterGroup: initial.footerGroup,
            os2PagesByKey: pagesByKey,
            activePageKey: initialPageKey,
            storeThemeId: initial.storeThemeId,
            themeName: initial.themeName,
            themeStatus: initial.themeStatus,
            selectedBlockId: null,
            selectedSectionId: null,
            selectedScope: null,
            selectedOS2Block: null,
            hoveredBlockId: null,
            hoveredSectionId: null,
            isEditingText: false,
            ...projected,
          },
          false,
          "hydrateOS2Theme",
        );
        useBuilderStore.temporal.getState().clear();
      },

      switchOS2Page: (nextPageKey, manifestOverride) =>
        set(
          (state) => {
            if (!state.os2Mode || nextPageKey === state.activePageKey) {
              return {};
            }
            const nextPage = state.os2PagesByKey[nextPageKey];
            if (!nextPage) return {};

            const packed = packFlatSlicesIntoOS2Containers(
              state,
              manifestOverride,
            );
            const currentActivePage = state.os2PagesByKey[state.activePageKey];
            const updatedPagesByKey: Record<string, OS2EditorPageState> = {
              ...state.os2PagesByKey,
              ...(currentActivePage
                ? {
                    [state.activePageKey]: {
                      ...currentActivePage,
                      templateJson: packed.activePageTemplate,
                    },
                  }
                : {}),
            };

            const nextProjected = projectOS2PageIntoFlatSlices(
              packed.headerGroup,
              nextPage.templateJson,
              packed.footerGroup,
              nextPageKey,
            );

            return {
              os2HeaderGroup: packed.headerGroup,
              os2FooterGroup: packed.footerGroup,
              os2PagesByKey: updatedPagesByKey,
              os2SettingsData: packed.settingsData,
              activePageKey: nextPageKey,
              selectedBlockId: null,
              selectedSectionId: null,
              selectedScope: null,
              selectedOS2Block: null,
              isEditingText: false,
              ...nextProjected,
            };
          },
          false,
          "switchOS2Page",
        ),

      updateOS2ThemeSetting: (key, value) =>
        set(
          (state) => {
            const nextSettings = { ...state.os2SettingsData, [key]: value };
            const isBrandKey = (GLOBAL_BRAND_KEYS as readonly string[]).includes(
              key,
            );
            return {
              os2SettingsData: nextSettings,
              ...(isBrandKey && typeof value === "string"
                ? {
                    globalBrand: { ...state.globalBrand, [key]: value },
                  }
                : {}),
            };
          },
          false,
          "updateOS2ThemeSetting",
        ),

      applyOS2ThemePreset: (preset) =>
        set(
          (state) => {
            const nextSettings = {
              ...state.os2SettingsData,
              ...preset.settingsData,
            };
            const nextBrand = { ...state.globalBrand };
            for (const bk of GLOBAL_BRAND_KEYS) {
              const val = nextSettings[bk];
              if (typeof val === "string" && val.length > 0) {
                (nextBrand as Record<string, string>)[bk] = val;
              }
            }
            return {
              os2SettingsData: nextSettings,
              globalBrand: nextBrand,
            };
          },
          false,
          "applyOS2ThemePreset",
        ),

      addOS2Section: (scope, schema, insertAfterIndex) => {
        const state = get();
        const currentContainer =
          scope === "header"
            ? state.os2HeaderGroup
            : scope === "footer"
              ? state.os2FooterGroup
              : state.os2PagesByKey[state.activePageKey]?.templateJson ??
                EMPTY_OS2_CONTAINER;

        const instance = buildDefaultSectionInstance(schema);
        const preferredPrefix =
          schema.type === "hero-banner"
            ? "hero"
            : schema.type === "featured-products"
              ? "featured"
              : schema.type === "categories-rail"
                ? "categories"
                : schema.type === "items-group"
                  ? "items-group"
                  : schema.type;
        const sectionId = createUniqueOS2SectionId(
          preferredPrefix,
          currentContainer,
        );

        const nextOrder = [...currentContainer.order];
        if (
          typeof insertAfterIndex === "number" &&
          insertAfterIndex >= -1 &&
          insertAfterIndex < nextOrder.length
        ) {
          nextOrder.splice(insertAfterIndex + 1, 0, sectionId);
        } else {
          nextOrder.push(sectionId);
        }

        const nextContainer: OS2PageTemplateJson = {
          sections: { ...currentContainer.sections, [sectionId]: instance },
          order: nextOrder,
        };

        const scopePatch = updateContainerForScope(state, scope, () => nextContainer);
        set(
          {
            ...scopePatch,
            sectionProps: {
              ...state.sectionProps,
              [sectionId]: { ...instance.settings },
            },
            ...(scope === "page"
              ? {
                  pageSections: {
                    ...state.pageSections,
                    [state.activePageKey]: nextOrder,
                  },
                }
              : {}),
            selectedSectionId: sectionId,
            selectedScope: scope,
            selectedBlockId: null,
            selectedOS2Block: null,
            isEditingText: false,
          },
          false,
          "addOS2Section",
        );
        return sectionId;
      },

      duplicateOS2Section: (scope, sectionId, manifest) => {
        const state = get();
        const packed = packFlatSlicesIntoOS2Containers(state, manifest);
        const container =
          scope === "header"
            ? packed.headerGroup
            : scope === "footer"
              ? packed.footerGroup
              : packed.activePageTemplate;

        const source = container.sections[sectionId];
        if (!source) return null;

        const newId = createUniqueOS2SectionId(
          sectionId.replace(/_[a-z0-9]+$/i, ""),
          container,
        );
        const cloned = cloneOS2SectionWithNewId(source, sectionId, newId);
        const idx = container.order.indexOf(sectionId);
        const nextOrder = [...container.order];
        if (idx >= 0) nextOrder.splice(idx + 1, 0, newId);
        else nextOrder.push(newId);

        const nextContainer: OS2PageTemplateJson = {
          sections: { ...container.sections, [newId]: cloned },
          order: nextOrder,
        };

        const nextHeader =
          scope === "header" ? nextContainer : packed.headerGroup;
        const nextFooter =
          scope === "footer" ? nextContainer : packed.footerGroup;
        const nextPageTemplate =
          scope === "page" ? nextContainer : packed.activePageTemplate;

        const currentActivePage = state.os2PagesByKey[state.activePageKey];
        const nextPagesByKey =
          scope === "page" && currentActivePage
            ? {
                ...state.os2PagesByKey,
                [state.activePageKey]: {
                  ...currentActivePage,
                  templateJson: nextPageTemplate,
                },
              }
            : state.os2PagesByKey;

        const projected = projectOS2PageIntoFlatSlices(
          nextHeader,
          nextPageTemplate,
          nextFooter,
          state.activePageKey,
        );

        set(
          {
            os2HeaderGroup: nextHeader,
            os2FooterGroup: nextFooter,
            os2PagesByKey: nextPagesByKey,
            ...projected,
            selectedSectionId: newId,
            selectedScope: scope,
            selectedBlockId: null,
            selectedOS2Block: null,
            isEditingText: false,
          },
          false,
          "duplicateOS2Section",
        );
        return newId;
      },

      removeOS2Section: (scope, sectionId) =>
        set(
          (state) => {
            const container =
              scope === "header"
                ? state.os2HeaderGroup
                : scope === "footer"
                  ? state.os2FooterGroup
                  : state.os2PagesByKey[state.activePageKey]?.templateJson ??
                    EMPTY_OS2_CONTAINER;

            if (scope === "page" && container.order.length <= 1) return {};
            const nextSections = { ...container.sections };
            delete nextSections[sectionId];
            const nextOrder = container.order.filter((id) => id !== sectionId);
            const scopePatch = updateContainerForScope(state, scope, () => ({
              sections: nextSections,
              order: nextOrder,
            }));

            return {
              ...scopePatch,
              ...(scope === "page"
                ? {
                    pageSections: {
                      ...state.pageSections,
                      [state.activePageKey]: nextOrder,
                    },
                  }
                : {}),
              ...(state.selectedSectionId === sectionId
                ? { selectedSectionId: null, selectedScope: null }
                : {}),
              ...(state.selectedOS2Block?.sectionId === sectionId
                ? { selectedOS2Block: null }
                : {}),
            };
          },
          false,
          "removeOS2Section",
        ),

      moveOS2Section: (scope, fromIndex, toIndex) =>
        set(
          (state) => {
            let nextOrderOut: string[] | null = null;
            const scopePatch = updateContainerForScope(
              state,
              scope,
              (container) => {
                if (
                  fromIndex < 0 ||
                  toIndex < 0 ||
                  fromIndex >= container.order.length ||
                  toIndex >= container.order.length
                ) {
                  return container;
                }
                const order = [...container.order];
                const [moved] = order.splice(fromIndex, 1);
                if (!moved) return container;
                order.splice(toIndex, 0, moved);
                nextOrderOut = order;
                return { ...container, order };
              },
            );
            return {
              ...scopePatch,
              ...(scope === "page" && nextOrderOut
                ? {
                    pageSections: {
                      ...state.pageSections,
                      [state.activePageKey]: nextOrderOut,
                    },
                  }
                : {}),
            };
          },
          false,
          "moveOS2Section",
        ),

      toggleOS2SectionDisabled: (scope, sectionId) =>
        set(
          (state) => {
            let nextDisabled = false;
            const scopePatch = updateContainerForScope(
              state,
              scope,
              (container) => {
                const target = container.sections[sectionId];
                if (!target) return container;
                nextDisabled = !target.disabled;
                return {
                  ...container,
                  sections: {
                    ...container.sections,
                    [sectionId]: { ...target, disabled: nextDisabled },
                  },
                };
              },
            );
            return {
              ...scopePatch,
              sectionProps: {
                ...state.sectionProps,
                [sectionId]: {
                  ...(state.sectionProps[sectionId] || {}),
                  hidden: nextDisabled,
                },
              },
            };
          },
          false,
          "toggleOS2SectionDisabled",
        ),

      addOS2Block: (scope, sectionId, blockSchema) => {
        const block = buildDefaultBlockInstance(blockSchema);
        const blockId = createOS2InstanceId(blockSchema.type);
        set(
          (state) => ({
            ...updateContainerForScope(state, scope, (container) => {
              const target = container.sections[sectionId];
              if (!target) return container;
              return {
                ...container,
                sections: {
                  ...container.sections,
                  [sectionId]: {
                    ...target,
                    blocks: { ...(target.blocks ?? {}), [blockId]: block },
                    blockOrder: [...(target.blockOrder ?? []), blockId],
                  },
                },
              };
            }),
            selectedOS2Block: { scope, sectionId, blockId },
            selectedBlockId: null,
            selectedSectionId: null,
            selectedScope: scope,
            isEditingText: false,
          }),
          false,
          "addOS2Block",
        );
        return blockId;
      },

      duplicateOS2Block: (scope, sectionId, blockId) => {
        const state = get();
        const container =
          scope === "header"
            ? state.os2HeaderGroup
            : scope === "footer"
              ? state.os2FooterGroup
              : state.os2PagesByKey[state.activePageKey]?.templateJson;
        const target = container?.sections[sectionId];
        const sourceBlock = target?.blocks?.[blockId];
        if (!target || !sourceBlock) return null;

        const newBlockId = createOS2InstanceId(sourceBlock.type);
        const clonedBlock = JSON.parse(
          JSON.stringify(sourceBlock),
        ) as OS2BlockInstance;
        const existingOrder = target.blockOrder ?? [];
        const idx = existingOrder.indexOf(blockId);
        const nextOrder = [...existingOrder];
        if (idx >= 0) nextOrder.splice(idx + 1, 0, newBlockId);
        else nextOrder.push(newBlockId);

        set(
          (s) => ({
            ...updateContainerForScope(s, scope, (c) => {
              const sec = c.sections[sectionId];
              if (!sec) return c;
              return {
                ...c,
                sections: {
                  ...c.sections,
                  [sectionId]: {
                    ...sec,
                    blocks: { ...(sec.blocks ?? {}), [newBlockId]: clonedBlock },
                    blockOrder: nextOrder,
                  },
                },
              };
            }),
            selectedOS2Block: { scope, sectionId, blockId: newBlockId },
            selectedBlockId: null,
            selectedSectionId: null,
            selectedScope: scope,
          }),
          false,
          "duplicateOS2Block",
        );
        return newBlockId;
      },

      removeOS2Block: (scope, sectionId, blockId) =>
        set(
          (state) => ({
            ...updateContainerForScope(state, scope, (container) => {
              const target = container.sections[sectionId];
              if (!target || !target.blocks) return container;
              const nextBlocks = { ...target.blocks };
              delete nextBlocks[blockId];
              return {
                ...container,
                sections: {
                  ...container.sections,
                  [sectionId]: {
                    ...target,
                    blocks: nextBlocks,
                    blockOrder: (target.blockOrder ?? []).filter(
                      (id) => id !== blockId,
                    ),
                  },
                },
              };
            }),
            ...(state.selectedOS2Block?.sectionId === sectionId &&
            state.selectedOS2Block?.blockId === blockId
              ? { selectedOS2Block: null }
              : {}),
          }),
          false,
          "removeOS2Block",
        ),

      moveOS2Block: (scope, sectionId, fromIndex, toIndex) =>
        set(
          (state) =>
            updateContainerForScope(state, scope, (container) => {
              const target = container.sections[sectionId];
              if (!target) return container;
              const order = [...(target.blockOrder ?? [])];
              if (
                fromIndex < 0 ||
                toIndex < 0 ||
                fromIndex >= order.length ||
                toIndex >= order.length
              ) {
                return container;
              }
              const [moved] = order.splice(fromIndex, 1);
              order.splice(toIndex, 0, moved);
              return {
                ...container,
                sections: {
                  ...container.sections,
                  [sectionId]: { ...target, blockOrder: order },
                },
              };
            }),
          false,
          "moveOS2Block",
        ),

      toggleOS2BlockDisabled: (scope, sectionId, blockId) =>
        set(
          (state) =>
            updateContainerForScope(state, scope, (container) => {
              const target = container.sections[sectionId];
              const block = target?.blocks?.[blockId];
              if (!target || !block) return container;
              return {
                ...container,
                sections: {
                  ...container.sections,
                  [sectionId]: {
                    ...target,
                    blocks: {
                      ...target.blocks,
                      [blockId]: { ...block, disabled: !block.disabled },
                    },
                  },
                },
              };
            }),
          false,
          "toggleOS2BlockDisabled",
        ),

      updateOS2BlockSetting: (scope, sectionId, blockId, key, value) =>
        set(
          (state) => {
            const safeValue =
              typeof value === "string" && isLinkSettingKey(key)
                ? sanitizeBuilderUrl(value)
                : value;
            return updateContainerForScope(state, scope, (container) => {
              const target = container.sections[sectionId];
              const block = target?.blocks?.[blockId];
              if (!target || !block) return container;
              return {
                ...container,
                sections: {
                  ...container.sections,
                  [sectionId]: {
                    ...target,
                    blocks: {
                      ...target.blocks,
                      [blockId]: {
                        ...block,
                        settings: { ...block.settings, [key]: safeValue },
                      },
                    },
                  },
                },
              };
            });
          },
          false,
          "updateOS2BlockSetting",
        ),

      updateOS2BlockStyle: (scope, sectionId, blockId, patch) =>
        set(
          (state) =>
            updateContainerForScope(state, scope, (container) => {
              const target = container.sections[sectionId];
              const block = target?.blocks?.[blockId];
              if (!target || !block) return container;
              const nextStyle: OS2BlockStyle = { ...(block.style ?? {}) };
              for (const [k, v] of Object.entries(patch)) {
                if (v === undefined || v === "") {
                  delete (nextStyle as Record<string, unknown>)[k];
                } else {
                  (nextStyle as Record<string, unknown>)[k] = v;
                }
              }
              return {
                ...container,
                sections: {
                  ...container.sections,
                  [sectionId]: {
                    ...target,
                    blocks: {
                      ...target.blocks,
                      [blockId]: {
                        ...block,
                        style:
                          Object.keys(nextStyle).length > 0 ? nextStyle : undefined,
                      },
                    },
                  },
                },
              };
            }),
          false,
          "updateOS2BlockStyle",
        ),

      resetOS2BlockStyle: (scope, sectionId, blockId) =>
        set(
          (state) =>
            updateContainerForScope(state, scope, (container) => {
              const target = container.sections[sectionId];
              const block = target?.blocks?.[blockId];
              if (!target || !block || !block.style) return container;
              const { style: _removed, ...rest } = block;
              void _removed;
              return {
                ...container,
                sections: {
                  ...container.sections,
                  [sectionId]: {
                    ...target,
                    blocks: {
                      ...target.blocks,
                      [blockId]: rest,
                    },
                  },
                },
              };
            }),
          false,
          "resetOS2BlockStyle",
        ),

      addOS2CustomPage: (page) =>
        set(
          (state) => {
            const packed = packFlatSlicesIntoOS2Containers(state);
            const activePage = state.os2PagesByKey[state.activePageKey];
            const nextPagesByKey = {
              ...state.os2PagesByKey,
              ...(activePage
                ? {
                    [state.activePageKey]: {
                      ...activePage,
                      templateJson: packed.activePageTemplate,
                    },
                  }
                : {}),
              [page.pageKey]: page,
            };
            const projected = projectOS2PageIntoFlatSlices(
              packed.headerGroup,
              page.templateJson,
              packed.footerGroup,
              page.pageKey,
            );
            return {
              os2HeaderGroup: packed.headerGroup,
              os2FooterGroup: packed.footerGroup,
              os2PagesByKey: nextPagesByKey,
              activePageKey: page.pageKey,
              selectedBlockId: null,
              selectedSectionId: null,
              selectedScope: null,
              selectedOS2Block: null,
              isEditingText: false,
              ...projected,
            };
          },
          false,
          "addOS2CustomPage",
        ),

      updateOS2CustomPageMeta: (pageKey, patch) =>
        set(
          (state) => {
            const page = state.os2PagesByKey[pageKey];
            if (!page) return {};
            return {
              os2PagesByKey: {
                ...state.os2PagesByKey,
                [pageKey]: { ...page, ...patch },
              },
            };
          },
          false,
          "updateOS2CustomPageMeta",
        ),

      removeOS2CustomPage: (pageKey, manifestOverride) =>
        set(
          (state) => {
            const nextPages = { ...state.os2PagesByKey };
            delete nextPages[pageKey];
            if (state.activePageKey !== pageKey) {
              return { os2PagesByKey: nextPages };
            }
            const fallbackKey = nextPages.home
              ? "home"
              : (Object.keys(nextPages)[0] ?? "home");
            const fallbackTemplate = nextPages[fallbackKey]?.templateJson ?? {
              sections: {},
              order: [],
            };
            const packed = packFlatSlicesIntoOS2Containers(
              state,
              manifestOverride,
            );
            const projected =
              nextPages[fallbackKey] != null
                ? projectOS2PageIntoFlatSlices(
                    packed.headerGroup,
                    fallbackTemplate,
                    packed.footerGroup,
                    fallbackKey,
                  )
                : createEmptyFlatSlices(fallbackKey, []);
            return {
              os2PagesByKey: nextPages,
              activePageKey: fallbackKey,
              selectedBlockId: null,
              selectedSectionId: null,
              selectedScope: null,
              selectedOS2Block: null,
              isEditingText: false,
              ...projected,
            };
          },
          false,
          "removeOS2CustomPage",
        ),

      resetOS2ActivePage: (pageKey, templateJson, manifestOverride) =>
        set(
          (state) => {
            const targetPage = state.os2PagesByKey[pageKey];
            if (!targetPage) return {};

            const packed = packFlatSlicesIntoOS2Containers(
              state,
              manifestOverride,
            );
            const nextPages = {
              ...state.os2PagesByKey,
              [pageKey]: { ...targetPage, templateJson },
            };

            if (pageKey !== state.activePageKey) {
              return {
                os2HeaderGroup: packed.headerGroup,
                os2FooterGroup: packed.footerGroup,
                os2PagesByKey: nextPages,
              };
            }

            const projected = projectOS2PageIntoFlatSlices(
              packed.headerGroup,
              templateJson,
              packed.footerGroup,
              pageKey,
            );

            return {
              os2HeaderGroup: packed.headerGroup,
              os2FooterGroup: packed.footerGroup,
              os2PagesByKey: nextPages,
              selectedBlockId: null,
              selectedSectionId: null,
              selectedScope: null,
              selectedOS2Block: null,
              hoveredBlockId: null,
              hoveredSectionId: null,
              isEditingText: false,
              ...projected,
            };
          },
          false,
          "resetOS2ActivePage",
        ),
    }), { enabled: process.env.NODE_ENV === "development" }),
    {
      partialize: (state) => {
        // Transient UI state is excluded so interactions (selection, drag
        // snap lines, breakpoint toggles, runtime catalog) don't create undo steps.
        const {
          elementBounds,
          activeSnapLines,
          selectedBlockId,
          selectedSectionId,
          hoveredBlockId,
          hoveredSectionId,
          isEditingText,
          activeBreakpoint,
          storeCatalog,
          previewDataMode,
          showGrid,
          snapEnabled,
          gridSize,
          linksDisabled,
          canvasVisualScale,
          storeInfo,
          activeTemplateId,
          activeBrandDefaults,
          storeThemeId,
          themeName,
          themeStatus,
          selectedScope,
          selectedOS2Block,
          pendingIconPickerId,
          ...rest
        } = state;
        return rest;
      },
      equality: (pastState, currentState) => {
        // Fast path: an unchanged slice keeps its reference, so if every key
        // points to the same value as before, nothing meaningful changed and
        // we skip the (expensive) JSON.stringify. Fall back to a deep compare
        // only when a slice was actually replaced.
        if (pastState === currentState) return true;
        const pastKeys = Object.keys(pastState);
        if (pastKeys.length !== Object.keys(currentState).length) {
          return JSON.stringify(pastState) === JSON.stringify(currentState);
        }
        let identical = true;
        for (const key of pastKeys) {
          if (pastState[key as keyof typeof pastState] !== currentState[key as keyof typeof pastState]) {
            identical = false;
            break;
          }
        }
        if (identical) return true;
        return JSON.stringify(pastState) === JSON.stringify(currentState);
      },
      limit: 50,
    },
  ),
);
