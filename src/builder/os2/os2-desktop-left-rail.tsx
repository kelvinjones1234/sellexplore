"use client";

import React from "react";
import { ChevronLeftIcon } from "@/src/components/icons";
import { TOOL_RAIL_ITEMS, type BuilderToolId } from "./os2-editor-constants";

export interface OS2DesktopLeftRailProps {
  activeTool: BuilderToolId | null;
  themeLabel: string;
  onToggleTool: (id: BuilderToolId) => void;
  onCollapseDrawer: () => void;
  renderToolBody: (tool: BuilderToolId, isMobile: boolean) => React.ReactNode;
}

export default function OS2DesktopLeftRail({
  activeTool,
  themeLabel,
  onToggleTool,
  onCollapseDrawer,
  renderToolBody,
}: OS2DesktopLeftRailProps) {
  const activeToolMeta = activeTool
    ? TOOL_RAIL_ITEMS.find((item) => item.id === activeTool)
    : null;

  return (
    <div className="hidden lg:flex shrink-0 min-h-0">
      <nav
        aria-label="Desktop studio tools"
        className="w-[62px] shrink-0 bg-[var(--dash-surface)] border-r border-[var(--dash-border-strong)] py-2 px-1.5 flex flex-col items-center gap-1 overflow-y-auto"
      >
        {TOOL_RAIL_ITEMS.map(({ id, label, title, icon: Icon }) => {
          const active = activeTool === id;
          return (
            <button
              key={id}
              type="button"
              title={title}
              onClick={() => onToggleTool(id)}
              className={`relative w-[48px] h-[46px] rounded-[10px] flex flex-col items-center justify-center gap-1 text-[10px] font-medium active:scale-[0.96] transition-[background-color,color,transform] duration-150 ${
                active
                  ? "bg-[var(--dash-surface)] text-[var(--dash-brand)]"
                  : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)]"
              }`}
            >
              {active && (
                <span className="absolute left-0 top-2.5 bottom-2.5 w-[2.5px] rounded-r-full bg-[var(--dash-brand)]" />
              )}
              <Icon className="w-[17px] h-[17px]" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      <aside
        aria-hidden={!activeTool}
        className={`shrink-0 bg-[var(--dash-surface)] flex flex-col min-h-0 overflow-hidden transition-[width] duration-200 ease-out ${
          activeTool
            ? "w-[300px] border-r border-[var(--dash-border-strong)]"
            : "w-0 border-r-0 pointer-events-none"
        }`}
      >
        {activeToolMeta && (
          <div className="w-[300px] h-full flex flex-col min-h-0">
            <div className="h-9 px-3 border-b border-[var(--dash-border)] flex items-center justify-between gap-2 shrink-0 bg-[var(--dash-surface-subtle)]">
              <span className="inline-flex items-center py-0.5 text-[11px] font-medium text-[var(--dash-ink-secondary)] truncate max-w-[200px]">
                {themeLabel}
              </span>
              <button
                type="button"
                onClick={onCollapseDrawer}
                aria-label="Collapse tool drawer"
                title="Collapse tool drawer"
                className="w-7 h-7 rounded-[7px] inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 shrink-0"
              >
                <ChevronLeftIcon className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="h-9 px-3 border-b border-[var(--dash-border)] flex items-center justify-between gap-2 shrink-0 bg-[var(--dash-surface)]">
              <span className="text-[12px] font-semibold text-[var(--dash-ink)] truncate">
                {activeToolMeta.title}
              </span>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto">
              {renderToolBody(activeTool!, false)}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
