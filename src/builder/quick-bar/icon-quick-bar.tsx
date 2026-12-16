"use client";

import {
  MinusIcon,
  PlusIcon,
  RefreshCwIcon,
  Trash2Icon,
} from "@/src/components/icons";
import {
  cssColorToHex,
  type EffectiveNodeMetrics,
} from "@/src/builder/store/node-runtime-registry";
import { useBuilderStore } from "@/src/builder/store/use-builder-store";
import ColorPickerPopover from "@/src/builder/utils/color-picker-popover";
import IconPickerPopover from "@/src/builder/utils/icon-picker-popover";
import {
  QuickBarCloseButton,
  QuickBarDivider,
  QuickBarEditButton,
  QuickBarShell,
} from "./quick-bar-shared";

interface IconQuickBarProps {
  selectedBlockId: string;
  metrics: EffectiveNodeMetrics;
  iconPickerOpen: boolean;
  onIconPickerOpenChange: (open: boolean) => void;
  onOpenInspector?: () => void;
}

export default function IconQuickBar({
  selectedBlockId,
  metrics,
  iconPickerOpen,
  onIconPickerOpenChange,
  onOpenInspector,
}: IconQuickBarProps) {
  const activeBreakpoint = useBuilderStore((s) => s.activeBreakpoint);
  const globalBrand = useBuilderStore((s) => s.globalBrand);
  const iconConfig = useBuilderStore((s) => s.iconProps?.[selectedBlockId]);

  const updateIconProp = useBuilderStore((s) => s.updateIconProp);
  const updateIconSize = useBuilderStore((s) => s.updateIconSize);
  const resetElementGeometry = useBuilderStore((s) => s.resetElementGeometry);
  const deleteElement = useBuilderStore((s) => s.deleteElement);
  const setSelectedBlockId = useBuilderStore((s) => s.setSelectedBlockId);

  const activeIconName =
    iconConfig?.name ??
    metrics.iconName ??
    metrics.defaultIconName ??
    "sparkles";
  const currentIconSize =
    iconConfig?.size?.[activeBreakpoint] ??
    iconConfig?.size?.desktop ??
    metrics.iconSize ??
    20;
  const currentIconColor = cssColorToHex(
    iconConfig?.color ?? metrics.color,
    cssColorToHex(globalBrand.textColor, "#0F0E0D"),
  );
  const currentIconBg =
    iconConfig?.backgroundColor ?? metrics.backgroundColor ?? "transparent";
  const currentIconBgHex =
    currentIconBg === "transparent"
      ? "transparent"
      : cssColorToHex(currentIconBg, "#FFFFFF");
  const currentRotation = iconConfig?.rotation ?? metrics.iconRotation ?? 0;

  return (
    <QuickBarShell>
      <span className="hidden sm:inline-block px-1.5 text-[11px] font-medium text-[var(--dash-ink-tertiary)] max-w-[110px] truncate shrink-0">
        {metrics.label || selectedBlockId}
      </span>

      <QuickBarDivider hideOnMobile />

      <IconPickerPopover
        variant="compact"
        label="Change Icon"
        value={activeIconName}
        open={iconPickerOpen}
        onOpenChange={onIconPickerOpenChange}
        onChange={(name) => updateIconProp(selectedBlockId, { name })}
      />

      <QuickBarDivider />

      {/* Icon Size Stepper */}
      <div className="flex items-center gap-0.5 bg-[var(--dash-surface-subtle)] border border-[var(--dash-border-strong)] rounded-[7px] px-1 h-8 sm:h-7 shrink-0">
        <button
          type="button"
          title="Decrease icon size"
          aria-label="Decrease icon size"
          onMouseDown={(e) => {
            e.preventDefault();
            updateIconSize(
              selectedBlockId,
              activeBreakpoint,
              Math.max(12, Math.round(currentIconSize) - 2),
            );
          }}
          className="w-6 h-6 sm:w-5 sm:h-5 flex items-center justify-center rounded text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-transform"
        >
          <MinusIcon className="w-3 h-3" />
        </button>
        <span className="px-1 text-[11px] font-medium tabular-nums text-[var(--dash-ink)]">
          {Math.round(currentIconSize)}
        </span>
        <button
          type="button"
          title="Increase icon size"
          aria-label="Increase icon size"
          onMouseDown={(e) => {
            e.preventDefault();
            updateIconSize(
              selectedBlockId,
              activeBreakpoint,
              Math.min(128, Math.round(currentIconSize) + 2),
            );
          }}
          className="w-6 h-6 sm:w-5 sm:h-5 flex items-center justify-center rounded text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-transform"
        >
          <PlusIcon className="w-3 h-3" />
        </button>
      </div>

      <ColorPickerPopover
        label="Icon color"
        currentColor={currentIconColor}
        onChange={(color) => updateIconProp(selectedBlockId, { color })}
      />

      <ColorPickerPopover
        label="Badge fill"
        currentColor={currentIconBgHex}
        onChange={(backgroundColor) =>
          updateIconProp(selectedBlockId, { backgroundColor })
        }
      />

      <button
        type="button"
        title={`Rotate +45° (currently ${currentRotation}°)`}
        aria-label="Rotate icon 45 degrees"
        onClick={() =>
          updateIconProp(selectedBlockId, {
            rotation: (currentRotation + 45) % 360,
          })
        }
        className="h-8 sm:h-7 px-2 rounded-[7px] inline-flex items-center gap-1 text-[11px] font-medium tabular-nums text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-inset)] hover:text-[var(--dash-ink)] shrink-0 active:scale-[0.96] transition-[background-color,color,transform] duration-150"
      >
        <RefreshCwIcon className="w-3.5 h-3.5" />
        <span className="hidden md:inline">{currentRotation}°</span>
      </button>

      {onOpenInspector && (
        <QuickBarEditButton
          onClick={onOpenInspector}
          title="Open icon inspector"
        />
      )}

      <QuickBarDivider />

      <button
        type="button"
        title="Reset position & size"
        aria-label="Reset position & size"
        onClick={() => resetElementGeometry(selectedBlockId, activeBreakpoint)}
        className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
      >
        <RefreshCwIcon className="w-3.5 h-3.5" />
      </button>

      <span className="ml-0.5 pl-1 border-l border-[var(--dash-border)] inline-flex items-center shrink-0">
        <button
          type="button"
          title="Hide icon"
          aria-label="Hide icon"
          onClick={() => deleteElement(selectedBlockId)}
          className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-danger)] hover:bg-[var(--dash-danger)] hover:text-white active:scale-[0.96] transition-[background-color,color,transform] duration-150"
        >
          <Trash2Icon className="w-3.5 h-3.5" />
        </button>
      </span>

      <QuickBarCloseButton
        title="Close bar"
        onClick={() => {
          setSelectedBlockId(null);
          onIconPickerOpenChange(false);
        }}
      />
    </QuickBarShell>
  );
}
