"use client";

import { create } from "zustand";
import { temporal } from "zundo";
import type { OS2SelectionTarget } from "@/src/storefront-core/os2/editor-context";
import {
  buildDefaultBlockInstance,
  buildDefaultSectionInstance,
  createOS2InstanceId,
  type OS2BlockSchema,
  type OS2BlockStyle,
  type OS2PageTemplateJson,
  type OS2Scope,
  type OS2SectionGroupJson,
  type OS2SectionInstance,
  type OS2SectionSchema,
} from "@/src/templates/os2.types";

export interface OS2EditorPageState {
  pageKey: string;
  route: string;
  title: string;
  isCustom: boolean;
  isPublished: boolean;
  templateJson: OS2PageTemplateJson;
}

export interface OS2NavItem {
  label: string;
  href: string;
}

interface OS2Snapshot {
  settingsData: Record<string, unknown>;
  navigation: OS2NavItem[];
  headerGroup: OS2SectionGroupJson;
  footerGroup: OS2SectionGroupJson;
  pagesByKey: Record<string, OS2EditorPageState>;
}

interface OS2EditorState extends OS2Snapshot {
  storeThemeId: string;
  themeName: string;
  themeStatus: "PUBLISHED" | "DRAFT" | "ARCHIVED";
  templateSlug: string;
  activePageKey: string;
  viewport: "desktop" | "mobile";
  zoom: number;
  elementSelectorMode: boolean;
  selectedTarget: OS2SelectionTarget | null;
  hoveredTarget: OS2SelectionTarget | null;
  isDirty: boolean;

  hydrate: (initial: {
    storeThemeId: string;
    themeName: string;
    themeStatus: "PUBLISHED" | "DRAFT" | "ARCHIVED";
    templateSlug: string;
    settingsData: Record<string, unknown>;
    navigation: OS2NavItem[];
    headerGroup: OS2SectionGroupJson;
    footerGroup: OS2SectionGroupJson;
    pagesByKey: Record<string, OS2EditorPageState>;
    activePageKey?: string;
  }) => void;

  setThemeStatus: (status: "PUBLISHED" | "DRAFT" | "ARCHIVED") => void;
  setActivePageKey: (pageKey: string) => void;
  setViewport: (viewport: "desktop" | "mobile") => void;
  setZoom: (zoom: number) => void;
  setElementSelectorMode: (enabled: boolean) => void;
  setSelectedTarget: (target: OS2SelectionTarget | null) => void;
  setHoveredTarget: (target: OS2SelectionTarget | null) => void;
  markSaved: () => void;

  updateThemeSetting: (key: string, value: unknown) => void;
  applyThemePreset: (presetSettings: Record<string, unknown>) => void;
  setNavigation: (items: OS2NavItem[]) => void;

  addSection: (
    scope: OS2Scope,
    schema: OS2SectionSchema,
    insertAfterIndex?: number,
  ) => string;
  duplicateSection: (scope: OS2Scope, sectionId: string) => string | null;
  removeSection: (scope: OS2Scope, sectionId: string) => void;
  moveSection: (scope: OS2Scope, fromIndex: number, toIndex: number) => void;
  toggleSectionDisabled: (scope: OS2Scope, sectionId: string) => void;
  updateSectionSetting: (
    scope: OS2Scope,
    sectionId: string,
    key: string,
    value: unknown,
  ) => void;

  addBlock: (
    scope: OS2Scope,
    sectionId: string,
    blockSchema: OS2BlockSchema,
  ) => string | null;
  duplicateBlock: (
    scope: OS2Scope,
    sectionId: string,
    blockId: string,
  ) => string | null;
  removeBlock: (scope: OS2Scope, sectionId: string, blockId: string) => void;
  moveBlock: (
    scope: OS2Scope,
    sectionId: string,
    fromIndex: number,
    toIndex: number,
  ) => void;
  toggleBlockDisabled: (
    scope: OS2Scope,
    sectionId: string,
    blockId: string,
  ) => void;
  updateBlockSetting: (
    scope: OS2Scope,
    sectionId: string,
    blockId: string,
    key: string,
    value: unknown,
  ) => void;
  updateBlockStyle: (
    scope: OS2Scope,
    sectionId: string,
    blockId: string,
    patch: Partial<OS2BlockStyle>,
  ) => void;
  resetBlockStyle: (scope: OS2Scope, sectionId: string, blockId: string) => void;

  addCustomPage: (page: OS2EditorPageState) => void;
  updateCustomPageMeta: (
    pageKey: string,
    patch: { title?: string; isPublished?: boolean },
  ) => void;
  removeCustomPage: (pageKey: string) => void;
}

function getContainerFromState(
  state: OS2EditorState,
  scope: OS2Scope,
): { sections: Record<string, OS2SectionInstance>; order: string[] } {
  if (scope === "header") return state.headerGroup;
  if (scope === "footer") return state.footerGroup;
  return (
    state.pagesByKey[state.activePageKey]?.templateJson ?? {
      sections: {},
      order: [],
    }
  );
}

function withUpdatedContainer(
  state: OS2EditorState,
  scope: OS2Scope,
  next: { sections: Record<string, OS2SectionInstance>; order: string[] },
): Partial<OS2EditorState> {
  if (scope === "header") {
    return { headerGroup: next, isDirty: true };
  }
  if (scope === "footer") {
    return { footerGroup: next, isDirty: true };
  }
  const active = state.pagesByKey[state.activePageKey];
  if (!active) return {};
  return {
    pagesByKey: {
      ...state.pagesByKey,
      [state.activePageKey]: {
        ...active,
        templateJson: next,
      },
    },
    isDirty: true,
  };
}

export const useOS2EditorStore = create<OS2EditorState>()(
  temporal(
    (set, get) => ({
      storeThemeId: "",
      themeName: "",
      themeStatus: "DRAFT",
      templateSlug: "atelier-dawn",
      activePageKey: "home",
      viewport: "desktop",
      zoom: 100,
      elementSelectorMode: false,
      selectedTarget: null,
      hoveredTarget: null,
      isDirty: false,
      settingsData: {},
      navigation: [],
      headerGroup: { sections: {}, order: [] },
      footerGroup: { sections: {}, order: [] },
      pagesByKey: {},

      hydrate: (initial) =>
        set({
          storeThemeId: initial.storeThemeId,
          themeName: initial.themeName,
          themeStatus: initial.themeStatus,
          templateSlug: initial.templateSlug,
          settingsData: initial.settingsData,
          navigation: initial.navigation,
          headerGroup: initial.headerGroup,
          footerGroup: initial.footerGroup,
          pagesByKey: initial.pagesByKey,
          activePageKey: initial.activePageKey || "home",
          zoom: 100,
          elementSelectorMode: false,
          selectedTarget: null,
          hoveredTarget: null,
          isDirty: false,
        }),

      setThemeStatus: (themeStatus) => set({ themeStatus }),
      setActivePageKey: (activePageKey) =>
        set({ activePageKey, selectedTarget: null, hoveredTarget: null }),
      setViewport: (viewport) => set({ viewport }),
      setZoom: (zoom) =>
        set({ zoom: Math.min(125, Math.max(50, Math.round(zoom))) }),
      setElementSelectorMode: (elementSelectorMode) =>
        set({ elementSelectorMode }),
      setSelectedTarget: (selectedTarget) => set({ selectedTarget }),
      setHoveredTarget: (hoveredTarget) => set({ hoveredTarget }),
      markSaved: () => set({ isDirty: false }),

      updateThemeSetting: (key, value) =>
        set((state) => ({
          settingsData: { ...state.settingsData, [key]: value },
          isDirty: true,
        })),

      applyThemePreset: (presetSettings) =>
        set((state) => ({
          settingsData: { ...state.settingsData, ...presetSettings },
          isDirty: true,
        })),

      setNavigation: (navigation) => set({ navigation, isDirty: true }),

      addSection: (scope, schema, insertAfterIndex) => {
        const state = get();
        const current = getContainerFromState(state, scope);
        const instanceId = createOS2InstanceId(schema.type);
        const instance = buildDefaultSectionInstance(schema, 0);
        const nextOrder = [...current.order];
        if (
          typeof insertAfterIndex === "number" &&
          insertAfterIndex >= 0 &&
          insertAfterIndex < nextOrder.length
        ) {
          nextOrder.splice(insertAfterIndex + 1, 0, instanceId);
        } else {
          nextOrder.push(instanceId);
        }
        set({
          ...withUpdatedContainer(state, scope, {
            sections: { ...current.sections, [instanceId]: instance },
            order: nextOrder,
          }),
          selectedTarget: { scope, sectionId: instanceId },
        });
        return instanceId;
      },

      duplicateSection: (scope, sectionId) => {
        const state = get();
        const current = getContainerFromState(state, scope);
        const source = current.sections[sectionId];
        if (!source) return null;

        const nextId = createOS2InstanceId(source.type);
        const nextBlocks: OS2SectionInstance["blocks"] = source.blocks
          ? {}
          : undefined;
        const nextBlockOrder: string[] | undefined = source.blocks
          ? []
          : undefined;

        if (source.blocks && nextBlocks && nextBlockOrder) {
          const sourceOrder =
            source.blockOrder ?? Object.keys(source.blocks);
          for (const oldBlockId of sourceOrder) {
            const oldBlock = source.blocks[oldBlockId];
            if (!oldBlock) continue;
            const newBlockId = createOS2InstanceId(oldBlock.type);
            nextBlocks[newBlockId] = {
              type: oldBlock.type,
              ...(oldBlock.disabled ? { disabled: true } : {}),
              settings: { ...oldBlock.settings },
              ...(oldBlock.style ? { style: { ...oldBlock.style } } : {}),
            };
            nextBlockOrder.push(newBlockId);
          }
        }

        const cloned: OS2SectionInstance = {
          type: source.type,
          ...(source.disabled ? { disabled: true } : {}),
          settings: { ...source.settings },
          ...(nextBlocks ? { blocks: nextBlocks, blockOrder: nextBlockOrder } : {}),
        };

        const nextOrder = [...current.order];
        const sourceIdx = nextOrder.indexOf(sectionId);
        if (sourceIdx >= 0) {
          nextOrder.splice(sourceIdx + 1, 0, nextId);
        } else {
          nextOrder.push(nextId);
        }

        set({
          ...withUpdatedContainer(state, scope, {
            sections: { ...current.sections, [nextId]: cloned },
            order: nextOrder,
          }),
          selectedTarget: { scope, sectionId: nextId },
        });
        return nextId;
      },

      removeSection: (scope, sectionId) =>
        set((state) => {
          const current = getContainerFromState(state, scope);
          const nextSections = { ...current.sections };
          delete nextSections[sectionId];
          const nextOrder = current.order.filter((id) => id !== sectionId);
          const clearSelection =
            state.selectedTarget?.scope === scope &&
            state.selectedTarget?.sectionId === sectionId;
          return {
            ...withUpdatedContainer(state, scope, {
              sections: nextSections,
              order: nextOrder,
            }),
            ...(clearSelection ? { selectedTarget: null } : {}),
          };
        }),

      moveSection: (scope, fromIndex, toIndex) =>
        set((state) => {
          const current = getContainerFromState(state, scope);
          if (
            fromIndex < 0 ||
            toIndex < 0 ||
            fromIndex >= current.order.length ||
            toIndex >= current.order.length ||
            fromIndex === toIndex
          ) {
            return {};
          }
          const nextOrder = [...current.order];
          const [moved] = nextOrder.splice(fromIndex, 1);
          nextOrder.splice(toIndex, 0, moved);
          return withUpdatedContainer(state, scope, {
            sections: current.sections,
            order: nextOrder,
          });
        }),

      toggleSectionDisabled: (scope, sectionId) =>
        set((state) => {
          const current = getContainerFromState(state, scope);
          const existing = current.sections[sectionId];
          if (!existing) return {};
          return withUpdatedContainer(state, scope, {
            sections: {
              ...current.sections,
              [sectionId]: {
                ...existing,
                disabled: !existing.disabled,
              },
            },
            order: current.order,
          });
        }),

      updateSectionSetting: (scope, sectionId, key, value) =>
        set((state) => {
          const current = getContainerFromState(state, scope);
          const existing = current.sections[sectionId];
          if (!existing) return {};
          return withUpdatedContainer(state, scope, {
            sections: {
              ...current.sections,
              [sectionId]: {
                ...existing,
                settings: { ...existing.settings, [key]: value },
              },
            },
            order: current.order,
          });
        }),

      addBlock: (scope, sectionId, blockSchema) => {
        const state = get();
        const current = getContainerFromState(state, scope);
        const section = current.sections[sectionId];
        if (!section) return null;
        const blocks = section.blocks ?? {};
        const blockOrder = section.blockOrder ?? Object.keys(blocks);
        const blockId = createOS2InstanceId(blockSchema.type);
        const blockInstance = buildDefaultBlockInstance(blockSchema);

        set({
          ...withUpdatedContainer(state, scope, {
            sections: {
              ...current.sections,
              [sectionId]: {
                ...section,
                blocks: { ...blocks, [blockId]: blockInstance },
                blockOrder: [...blockOrder, blockId],
              },
            },
            order: current.order,
          }),
          selectedTarget: { scope, sectionId, blockId },
        });
        return blockId;
      },

      duplicateBlock: (scope, sectionId, blockId) => {
        const state = get();
        const current = getContainerFromState(state, scope);
        const section = current.sections[sectionId];
        const sourceBlock = section?.blocks?.[blockId];
        if (!section || !sourceBlock) return null;

        const nextBlockId = createOS2InstanceId(sourceBlock.type);
        const blocks = section.blocks ?? {};
        const order = [...(section.blockOrder ?? Object.keys(blocks))];
        const idx = order.indexOf(blockId);
        if (idx >= 0) {
          order.splice(idx + 1, 0, nextBlockId);
        } else {
          order.push(nextBlockId);
        }

        set({
          ...withUpdatedContainer(state, scope, {
            sections: {
              ...current.sections,
              [sectionId]: {
                ...section,
                blocks: {
                  ...blocks,
                  [nextBlockId]: {
                    type: sourceBlock.type,
                    ...(sourceBlock.disabled ? { disabled: true } : {}),
                    settings: { ...sourceBlock.settings },
                    ...(sourceBlock.style
                      ? { style: { ...sourceBlock.style } }
                      : {}),
                  },
                },
                blockOrder: order,
              },
            },
            order: current.order,
          }),
          selectedTarget: { scope, sectionId, blockId: nextBlockId },
        });
        return nextBlockId;
      },

      removeBlock: (scope, sectionId, blockId) =>
        set((state) => {
          const current = getContainerFromState(state, scope);
          const section = current.sections[sectionId];
          if (!section) return {};
          const nextBlocks = { ...(section.blocks ?? {}) };
          delete nextBlocks[blockId];
          const nextOrder = (section.blockOrder ?? []).filter(
            (id) => id !== blockId,
          );
          const clearSelection =
            state.selectedTarget?.scope === scope &&
            state.selectedTarget?.sectionId === sectionId &&
            state.selectedTarget?.blockId === blockId;
          return {
            ...withUpdatedContainer(state, scope, {
              sections: {
                ...current.sections,
                [sectionId]: {
                  ...section,
                  blocks: nextBlocks,
                  blockOrder: nextOrder,
                },
              },
              order: current.order,
            }),
            ...(clearSelection
              ? { selectedTarget: { scope, sectionId } }
              : {}),
          };
        }),

      moveBlock: (scope, sectionId, fromIndex, toIndex) =>
        set((state) => {
          const current = getContainerFromState(state, scope);
          const section = current.sections[sectionId];
          if (!section) return {};
          const order = [...(section.blockOrder ?? Object.keys(section.blocks ?? {}))];
          if (
            fromIndex < 0 ||
            toIndex < 0 ||
            fromIndex >= order.length ||
            toIndex >= order.length ||
            fromIndex === toIndex
          ) {
            return {};
          }
          const [moved] = order.splice(fromIndex, 1);
          order.splice(toIndex, 0, moved);
          return withUpdatedContainer(state, scope, {
            sections: {
              ...current.sections,
              [sectionId]: {
                ...section,
                blockOrder: order,
              },
            },
            order: current.order,
          });
        }),

      toggleBlockDisabled: (scope, sectionId, blockId) =>
        set((state) => {
          const current = getContainerFromState(state, scope);
          const section = current.sections[sectionId];
          const block = section?.blocks?.[blockId];
          if (!section || !block) return {};
          return withUpdatedContainer(state, scope, {
            sections: {
              ...current.sections,
              [sectionId]: {
                ...section,
                blocks: {
                  ...section.blocks,
                  [blockId]: { ...block, disabled: !block.disabled },
                },
              },
            },
            order: current.order,
          });
        }),

      updateBlockSetting: (scope, sectionId, blockId, key, value) =>
        set((state) => {
          const current = getContainerFromState(state, scope);
          const section = current.sections[sectionId];
          const block = section?.blocks?.[blockId];
          if (!section || !block) return {};
          return withUpdatedContainer(state, scope, {
            sections: {
              ...current.sections,
              [sectionId]: {
                ...section,
                blocks: {
                  ...section.blocks,
                  [blockId]: {
                    ...block,
                    settings: { ...block.settings, [key]: value },
                  },
                },
              },
            },
            order: current.order,
          });
        }),

      updateBlockStyle: (scope, sectionId, blockId, patch) =>
        set((state) => {
          const current = getContainerFromState(state, scope);
          const section = current.sections[sectionId];
          const block = section?.blocks?.[blockId];
          if (!section || !block) return {};
          const mergedStyle: OS2BlockStyle = { ...(block.style ?? {}) };
          for (const [key, val] of Object.entries(patch)) {
            if (val === undefined || val === "") {
              delete mergedStyle[key as keyof OS2BlockStyle];
            } else {
              (mergedStyle as Record<string, unknown>)[key] = val;
            }
          }
          const hasKeys = Object.keys(mergedStyle).length > 0;
          const nextBlock = { ...block };
          if (hasKeys) {
            nextBlock.style = mergedStyle;
          } else {
            delete nextBlock.style;
          }
          return withUpdatedContainer(state, scope, {
            sections: {
              ...current.sections,
              [sectionId]: {
                ...section,
                blocks: {
                  ...section.blocks,
                  [blockId]: nextBlock,
                },
              },
            },
            order: current.order,
          });
        }),

      resetBlockStyle: (scope, sectionId, blockId) =>
        set((state) => {
          const current = getContainerFromState(state, scope);
          const section = current.sections[sectionId];
          const block = section?.blocks?.[blockId];
          if (!section || !block) return {};
          const nextBlock = { ...block };
          delete nextBlock.style;
          return withUpdatedContainer(state, scope, {
            sections: {
              ...current.sections,
              [sectionId]: {
                ...section,
                blocks: {
                  ...section.blocks,
                  [blockId]: nextBlock,
                },
              },
            },
            order: current.order,
          });
        }),

      addCustomPage: (page) =>
        set((state) => ({
          pagesByKey: { ...state.pagesByKey, [page.pageKey]: page },
          activePageKey: page.pageKey,
          selectedTarget: null,
        })),

      updateCustomPageMeta: (pageKey, patch) =>
        set((state) => {
          const existing = state.pagesByKey[pageKey];
          if (!existing) return {};
          return {
            pagesByKey: {
              ...state.pagesByKey,
              [pageKey]: { ...existing, ...patch },
            },
          };
        }),

      removeCustomPage: (pageKey) =>
        set((state) => {
          const next = { ...state.pagesByKey };
          delete next[pageKey];
          return {
            pagesByKey: next,
            activePageKey: state.activePageKey === pageKey ? "home" : state.activePageKey,
            selectedTarget: null,
          };
        }),
    }),
    {
      partialize: (state): OS2Snapshot => ({
        settingsData: state.settingsData,
        navigation: state.navigation,
        headerGroup: state.headerGroup,
        footerGroup: state.footerGroup,
        pagesByKey: state.pagesByKey,
      }),
      limit: 40,
    },
  ),
);
