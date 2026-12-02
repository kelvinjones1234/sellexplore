"use client";

import { useEffect } from "react";
import { useBuilderStore } from "@/src/builder/store/use-builder-store";

interface UseBuilderShortcutsOptions {
  onUndo: () => void;
  onRedo: () => void;
  onSave: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomFit: () => void;
}

function isTypingTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (el.isContentEditable || el.closest('[contenteditable="true"]')) return true;
  return false;
}

export function useBuilderShortcuts({
  onUndo,
  onRedo,
  onSave,
  onZoomIn,
  onZoomOut,
  onZoomFit,
}: UseBuilderShortcutsOptions) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;

      if (mod && e.key.toLowerCase() === "s") {
        e.preventDefault();
        onSave();
        return;
      }

      if (e.key === "Escape") {
        const state = useBuilderStore.getState();
        if (state.isEditingText) {
          const activeEl = document.activeElement as HTMLElement | null;
          if (
            activeEl &&
            (activeEl.isContentEditable ||
              activeEl.closest('[contenteditable="true"]'))
          ) {
            activeEl.blur();
          }
          state.setIsEditingText(false);
          return;
        }
        if (state.selectedBlockId) {
          state.setSelectedBlockId(null);
          return;
        }
        if (state.selectedOS2Block) {
          state.setSelectedOS2Block(null);
          return;
        }
        if (state.selectedSectionId) {
          state.setSelectedSectionId(null);
        }
        return;
      }

      if (isTypingTarget(e.target)) return;

      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) onRedo();
        else onUndo();
        return;
      }

      if (mod && e.key.toLowerCase() === "y") {
        e.preventDefault();
        onRedo();
        return;
      }

      if (mod && (e.key === "=" || e.key === "+")) {
        e.preventDefault();
        onZoomIn();
        return;
      }

      if (mod && e.key === "-") {
        e.preventDefault();
        onZoomOut();
        return;
      }

      if (mod && e.key === "0") {
        e.preventDefault();
        onZoomFit();
        return;
      }

      if (!mod && !e.altKey && e.key.toLowerCase() === "g") {
        const state = useBuilderStore.getState();
        state.setShowGrid(!state.showGrid);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onUndo, onRedo, onSave, onZoomIn, onZoomOut, onZoomFit]);
}
