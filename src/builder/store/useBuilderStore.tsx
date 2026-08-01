import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { temporal } from "zundo";

export type Breakpoint = "desktop" | "mobile";
export type Alignment = "left" | "center" | "right" | "justify";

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
  blocks: any[];

  globalBrand: {
    primaryColor: string;
    secondaryColor: string;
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

  // --- 🟢 NEW: Section Sidebar Controls ---
  selectedSectionId: string | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  sectionProps: Record<string, Record<string, any>>;
  setSelectedSectionId: (id: string | null) => void;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  updateSectionProp: (sectionId: string, propKey: string, value: any) => void;
  setInitialState: (layout: any, theme: any) => void;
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
  toggleTextFormat: (id: string, format: string) => void;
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
      blocks: [],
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

      // --- 🟢 NEW: Section Initial State ---
      selectedSectionId: null,
      sectionProps: {
        "hero-1": {
          overlayStyle: "frosted-glass",
          position: "start",
          backgroundImage:
            "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&q=80&w=1600",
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
      toggleTextFormat: (id, format) =>
        set(
          (state) => {
            const currentFormats = state.textFormats[id] || [];
            const nextFormats = currentFormats.includes(format)
              ? currentFormats.filter((f) => f !== format)
              : [...currentFormats, format];
            return { textFormats: { ...state.textFormats, [id]: nextFormats } };
          },
          false,
          "toggleTextFormat",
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

      // --- 🟢 NEW: Section Actions ---
      // --- 🟢 NEW: Section Actions ---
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

      // 🟢 NEW: Hydrate from Database (ADD THIS!)
      setInitialState: (layout, theme) =>
        set(
          (state) => {
            // 1. Merge the database theme with default theme
            const mergedBrand = theme
              ? { ...state.globalBrand, ...theme }
              : state.globalBrand;

            // 2. If the layout is completely empty, just return the theme
            if (!layout || Object.keys(layout).length === 0) {
              return { globalBrand: mergedBrand };
            }

            // 3. Otherwise, overwrite the Zustand state with the saved DB layout,
            // ensuring we keep the theme we just merged.
            return {
              ...layout,
              globalBrand: mergedBrand,
            };
          },
          false,
          "setInitialState",
        ),

      globalBrand: {
        primaryColor: "#f97316", // Default Orange
        secondaryColor: "#3b82f6", // Default Blue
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
        // 🟢 FIX: Added selectedSectionId to the ignored list!
        // We don't want to create an Undo step just because the user clicked on a section background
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
        return JSON.stringify(pastState) === JSON.stringify(currentState);
      },
      limit: 10,
    },
  ),
);
