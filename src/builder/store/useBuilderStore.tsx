import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { temporal } from "zundo";
import { DEFAULT_HOME_SECTIONS } from "@/src/templates/default-template/config";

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
}

export const DEFAULT_STORE_INFO: StoreInfo = {
  storeName: "",
  description: "",
  contactEmail: "",
  phone: "",
  address: "",
  logo: "",
};

/**
 * The default ordered list of sections for each page. Consumers render
 * sections in this order (or the seller's saved pageSections order) by
 * looking each id up in their section registry.
 */
export { DEFAULT_HOME_SECTIONS };

const DEFAULT_PAGE_SECTIONS: Record<string, string[]> = {
  home: DEFAULT_HOME_SECTIONS,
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
  };

  updateGlobalBrand: (
    key: keyof BuilderState["globalBrand"],
    value: string,
  ) => void;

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

  updateButtonBackground: (id: string, color: string) => void;
  updateButtonRadius: (id: string, radius: string) => void;
  updateButtonLink: (id: string, url: string) => void;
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
  isEditingText: boolean;
  activeBreakpoint: Breakpoint;

  // --- Section Sidebar Controls ---
  selectedSectionId: string | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  sectionProps: Record<string, Record<string, any>>;
  setSelectedSectionId: (id: string | null) => void;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  updateSectionProp: (sectionId: string, propKey: string, value: any) => void;
  setInitialState: (layout: any, theme: any, navigation?: any) => void;
  // Actions
  updateContent: (id: string, value: string, breakpoint?: Breakpoint) => void;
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
  deleteElement: (id: string) => void;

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
      isEditingText: false,
      activeBreakpoint: "desktop",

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
      zIndex: state.zIndex,
      isHidden: state.isHidden,
      sectionProps: state.sectionProps,
      pageSections: state.pageSections,
    };
  },

  setInitialState: (layout, theme, navigation) =>
        set(
          (state) => {
            // 1. Merge the database theme with default theme
            const mergedBrand = theme
              ? { ...state.globalBrand, ...theme }
              : state.globalBrand;

            // 2. Hydrate the store-wide navigation (falls back to defaults)
            const mergedNav = withNavIds(
              navigation && Array.isArray(navigation) && navigation.length > 0
                ? navigation
                : state.navigation,
            );

            // 3. Merge per-page section orders (falls back to defaults for
            // pages a seller never customized)
            const savedPageSections = layout?.pageSections || {};
            const mergedPageSections = {
              ...DEFAULT_PAGE_SECTIONS,
              ...(savedPageSections && typeof savedPageSections === "object"
                ? savedPageSections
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
              sizes: {},
              positions: {},
              zIndex: {},
              isHidden: {},
              elementBounds: {},
              pageSections: mergedPageSections,
            };

            // 5. If the layout is empty/null, this page simply has no saved
            // customization yet — return the clean page + theme/navigation.
            if (!layout || Object.keys(layout).length === 0) {
              return {
                ...cleanPage,
                globalBrand: mergedBrand,
                navigation: mergedNav,
              };
            }

            // 6. Otherwise overwrite with the saved DB layout, keeping the
            // theme/navigation we just merged. Unknown top-level keys in the
            // layout are spread as-is for forward compatibility. Positions,
            // sizes, and elementBounds are persisted per-page exactly as they
            // were dragged in the canvas so a refresh restores the same
            // absolute placement.
            const hydrated = { ...cleanPage, ...layout };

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
            };
          },
          false,
          "setInitialState",
        ),

      globalBrand: {
        primaryColor: "#f97316", // Default Orange
        secondaryColor: "#3b82f6", // Default Blue
        backgroundColor: "#ffffff", // Default White
        textColor: "#1f2937", // Default Slate-800
        headingFont: "'Playfair Display', serif",
        bodyFont: "Inter, sans-serif",
      },

      updateGlobalBrand: (key, value) =>
        set(
          (state) => ({
            globalBrand: { ...state.globalBrand, [key]: value },
          }),
          false,
          "updateGlobalBrand",
        ),
    })),
    {
      partialize: (state) => {
        // Transient UI state is excluded so interactions (selection, drag
        // snap lines, breakpoint toggles) don't create undo steps.
        const {
          elementBounds,
          activeSnapLines,
          selectedBlockId,
          selectedSectionId,
          isEditingText,
          activeBreakpoint,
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
      limit: 10,
    },
  ),
);
