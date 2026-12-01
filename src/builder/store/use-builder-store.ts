import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { temporal } from "zundo";
import {
  DEFAULT_TEMPLATE_ID,
  getTemplateManifest,
} from "@/src/templates/manifests";
import type { StoreCatalogData } from "@/src/actions/store-catalog.actions";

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
  canvasVisualScale: number;
  setCanvasVisualScale: (scale: number) => void;

  // --- Section Sidebar Controls ---
  selectedSectionId: string | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  sectionProps: Record<string, Record<string, any>>;
  setSelectedSectionId: (id: string | null) => void;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  updateSectionProp: (sectionId: string, propKey: string, value: any) => void;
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
  ) => void;
  updateGeometry: (
    id: string,
    breakpoint: Breakpoint,
    size: Partial<SizeState>,
    pos?: { x?: number; y?: number },
  ) => void;
  resetSize: (id: string, breakpoint: Breakpoint) => void;
  getSize: (id: string, breakpoint: Breakpoint) => SizeState | undefined;
  updatePosition: (
    id: string,
    breakpoint: Breakpoint,
    pos: { x?: number; y?: number },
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
}

export const useBuilderStore = create<BuilderState>()(
  temporal(
    devtools((set, get) => ({
      navigation: DEFAULT_NAV_ITEMS,
      setNavigation: (items) =>
        set({ navigation: withNavIds(items) }, false, "setNavigation"),
      updateNavItem: (index, patch) =>
        set(
          (state) => ({
            navigation: state.navigation.map((item, i) =>
              i === index ? { ...item, ...patch } : item,
            ),
          }),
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
      canvasVisualScale: 1,
      setCanvasVisualScale: (scale) =>
        set({ canvasVisualScale: scale }, false, "setCanvasVisualScale"),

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
            buttonLinks: { ...state.buttonLinks, [id]: url },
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
      updateSize: (id, breakpoint, size) =>
        set(
          (state) => {
            const prev = state.sizes[id]?.[breakpoint] ?? DEFAULT_SIZE;
            return {
              sizes: {
                ...state.sizes,
                [id]: {
                  ...state.sizes[id],
                  [breakpoint]: { ...prev, ...size },
                },
              },
            };
          },
          false,
          "updateSize",
        ),
      updateGeometry: (id, breakpoint, size, pos) =>
        set(
          (state) => {
            const prevSize = state.sizes[id]?.[breakpoint] ?? DEFAULT_SIZE;
            const nextSizes = {
              ...state.sizes,
              [id]: {
                ...state.sizes[id],
                [breakpoint]: { ...prevSize, ...size },
              },
            };
            if (!pos) return { sizes: nextSizes };
            const prevPos = state.positions[id]?.[breakpoint] ?? { x: 0, y: 0 };
            return {
              sizes: nextSizes,
              positions: {
                ...state.positions,
                [id]: {
                  ...state.positions[id],
                  [breakpoint]: { ...prevPos, ...pos },
                },
              },
            };
          },
          false,
          "updateGeometry",
        ),
      resetSize: (id, breakpoint) =>
        set(
          (state) => ({
            sizes: {
              ...state.sizes,
              [id]: { ...state.sizes[id], [breakpoint]: { ...DEFAULT_SIZE } },
            },
          }),
          false,
          "resetSize",
        ),
      getSize: (id, breakpoint) =>
        get().sizes[id]?.[breakpoint] ?? get().sizes[id]?.desktop,

      updatePosition: (id, breakpoint, pos) =>
        set(
          (state) => {
            const prev = state.positions[id]?.[breakpoint] ?? { x: 0, y: 0 };
            return {
              positions: {
                ...state.positions,
                [id]: {
                  ...state.positions[id],
                  [breakpoint]: { ...prev, ...pos },
                },
              },
            };
          },
          false,
          "updatePosition",
        ),

      resetPosition: (id, breakpoint) =>
        set(
          (state) => ({
            positions: {
              ...state.positions,
              [id]: { ...state.positions[id], [breakpoint]: { x: 0, y: 0 } },
            },
          }),
          false,
          "resetPosition",
        ),
      getPosition: (id, breakpoint) =>
        get().positions[id]?.[breakpoint] ??
        get().positions[id]?.desktop ?? { x: 0, y: 0 },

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
            return { positions: nextPos, sizes: nextSize };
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
          (state) => ({
            elementBounds: {
              ...state.elementBounds,
              [id]: { ...state.elementBounds[id], [breakpoint]: bounds },
            },
          }),
          false,
          "updateElementBounds",
        ),
      setActiveSnapLines: (lines) =>
        set({ activeSnapLines: lines }, false, "setActiveSnapLines"),
      setSelectedBlockId: (id) =>
        set({ selectedBlockId: id }, false, "setSelectedBlockId"),
      setIsEditingText: (val) =>
        set({ isEditingText: val }, false, "setIsEditingText"),
      setActiveBreakpoint: (bp) =>
        set({ activeBreakpoint: bp }, false, "setActiveBreakpoint"),

// --- Section Actions ---
  setSelectedSectionId: (id) =>
    set({ selectedSectionId: id }, false, "setSelectedSectionId"),

  updateSectionProp: (sectionId, propKey, value) =>
    set(
      (state) => ({
        sectionProps: {
          ...state.sectionProps,
          [sectionId]: {
            ...(state.sectionProps[sectionId] || {}),
            [propKey]: value,
          },
        },
      }),
      false,
      "updateSectionProp",
    ),
  toggleSectionHidden: (sectionId) =>
    set(
      (state) => {
        const current = state.sectionProps[sectionId] || {};
        return {
          sectionProps: {
            ...state.sectionProps,
            [sectionId]: {
              ...current,
              hidden: !current.hidden,
            },
          },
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
        return { sectionProps: next };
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
          }),
          false,
          "updateGlobalBrand",
        ),
      resetGlobalBrand: () =>
        set(
          (state) => ({
            globalBrand: { ...state.activeBrandDefaults },
          }),
          false,
          "resetGlobalBrand",
        ),
    })),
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
          canvasVisualScale,
          storeInfo,
          activeTemplateId,
          activeBrandDefaults,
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
