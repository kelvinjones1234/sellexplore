"use client";

import React from "react";
import {
  EditIcon,
  ImageIcon,
  LayersIcon,
  PaletteIcon,
  PlusIcon,
} from "@/src/components/icons";
import type { MobileSheetTab } from "./os2-editor-constants";

export interface OS2MobileThumbDockProps {
  mobileSheet: MobileSheetTab | null;
  hasSelection: boolean;
  isInsertOpen: boolean;
  onOpenMobileSheet: (tab: MobileSheetTab | null) => void;
  onOpenInsertModal: () => void;
}

export default function OS2MobileThumbDock({
  mobileSheet,
  hasSelection,
  isInsertOpen,
  onOpenMobileSheet,
  onOpenInsertModal,
}: OS2MobileThumbDockProps) {
  const items = [
    {
      id: "sections",
      label: "Sections",
      icon: LayersIcon,
      active:
        mobileSheet === "sections" ||
        mobileSheet === "elements" ||
        mobileSheet === "text",
      onClick: () =>
        onOpenMobileSheet(mobileSheet === "sections" ? null : "sections"),
    },
    {
      id: "inspector",
      label: "Edit",
      icon: EditIcon,
      active: mobileSheet === "inspector",
      badge: hasSelection,
      onClick: () =>
        onOpenMobileSheet(mobileSheet === "inspector" ? null : "inspector"),
    },
    {
      id: "add",
      label: "Add",
      icon: PlusIcon,
      active: isInsertOpen,
      accent: true,
      onClick: () => {
        onOpenMobileSheet(null);
        onOpenInsertModal();
      },
    },
    {
      id: "media",
      label: "Media",
      icon: ImageIcon,
      active: mobileSheet === "media",
      onClick: () =>
        onOpenMobileSheet(mobileSheet === "media" ? null : "media"),
    },
    {
      id: "theme",
      label: "Theme",
      icon: PaletteIcon,
      active: mobileSheet === "theme",
      onClick: () =>
        onOpenMobileSheet(mobileSheet === "theme" ? null : "theme"),
    },
  ] as const;

  return (
    <nav
      aria-label="Builder tools"
      className="lg:hidden flex-none shrink-0 bg-[var(--dash-surface)] border-t border-[var(--dash-border-strong)] pb-[env(safe-area-inset-bottom)] z-40"
    >
      <div className="grid grid-cols-5">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className={`relative min-h-[54px] py-1.5 flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium active:scale-[0.96] transition-[color,transform] duration-150 ${
                item.active
                  ? "text-[var(--dash-brand)] font-semibold"
                  : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
              }`}
            >
              {item.active && (
                <span className="absolute top-0 w-7 h-[2.5px] rounded-b-full bg-[var(--dash-brand)]" />
              )}
              <span
                className={`relative w-10 h-6 rounded-full inline-flex items-center justify-center transition-colors ${
                  "accent" in item && item.accent
                    ? "bg-[var(--dash-brand)] text-white"
                    : "text-current"
                }`}
              >
                <Icon className="w-[16px] h-[16px]" />
              </span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
