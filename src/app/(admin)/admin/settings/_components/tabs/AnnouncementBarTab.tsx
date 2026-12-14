"use client";

import React, { useId, useMemo, useState } from "react";
import { useToast } from "@/src/context/toast-context";
import FloatingLabelInput from "@/src/components/floating-label-input";
import {
  AlertTriangleIcon,
  BellIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  EyeIcon,
  EyeOffIcon,
  LinkIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  Trash2Icon,
} from "@/src/components/icons";
import TopAnnouncementBar from "@/src/app/(public)/components/top-announcement-bar";
import { updateAnnouncementBarAction } from "../../actions";
import {
  MAX_ANNOUNCEMENT_BAR_INTERVAL_SEC,
  MAX_ANNOUNCEMENT_BAR_ITEMS,
  MIN_ANNOUNCEMENT_BAR_INTERVAL_SEC,
  type AnnouncementBarItemDTO,
  type PlatformSettingsDTO,
} from "@/src/lib/platform-settings-shared";
import {
  announcementBarSettingsSchema,
  toFieldErrors,
  type AdminSettingsFieldErrors,
} from "@/src/lib/validations/admin-settings";
import { SettingsCard } from "../SettingsCard";
import { StickySaveBar } from "../StickySaveBar";
import { ToggleRow } from "../ToggleRow";

export interface AnnouncementBarTabProps {
  settings: PlatformSettingsDTO;
  onSettingsChange: (next: PlatformSettingsDTO) => void;
}

interface AnnouncementBarFormItem {
  id: string;
  text: string;
  subtext: string;
  href: string;
  isActive: boolean;
}

interface AnnouncementBarFormState {
  announcementBarEnabled: boolean;
  intervalSecStr: string;
  items: AnnouncementBarFormItem[];
}

const INTERVAL_PRESETS_SEC = [5, 10, 30, 60, 120] as const;

function normNullable(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

function createItemId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `ann-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `ann-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function toFormState(settings: PlatformSettingsDTO): AnnouncementBarFormState {
  return {
    announcementBarEnabled: settings.announcementBarEnabled,
    intervalSecStr: String(settings.announcementBarIntervalSec),
    items: settings.announcementBarItems.map((item) => ({
      id: item.id,
      text: item.text,
      subtext: item.subtext ?? "",
      href: item.href ?? "",
      isActive: item.isActive,
    })),
  };
}

function toComparableItems(
  items: AnnouncementBarFormItem[],
): AnnouncementBarItemDTO[] {
  return items.map((item) => ({
    id: item.id,
    text: item.text.trim(),
    subtext: normNullable(item.subtext),
    href: normNullable(item.href),
    isActive: item.isActive,
  }));
}

function parseIntField(raw: string): number {
  const trimmed = raw.trim();
  if (trimmed === "") return NaN;
  const n = Number(trimmed);
  return Number.isInteger(n) ? n : NaN;
}

export function AnnouncementBarTab({
  settings,
  onSettingsChange,
}: AnnouncementBarTabProps) {
  const { showToast } = useToast();
  const baseId = useId();

  const [form, setForm] = useState<AnnouncementBarFormState>(() =>
    toFormState(settings),
  );
  const [fieldErrors, setFieldErrors] = useState<AdminSettingsFieldErrors>({});
  const [isSaving, setIsSaving] = useState(false);

  const [previewIndex, setPreviewIndex] = useState(0);
  const [previewPaused, setPreviewPaused] = useState(false);

  const comparableItems = useMemo(
    () => toComparableItems(form.items),
    [form.items],
  );

  const activePreviewItems = useMemo(
    () =>
      comparableItems.filter(
        (item) => item.isActive && item.text.trim().length > 0,
      ),
    [comparableItems],
  );

  const parsedInterval = parseIntField(form.intervalSecStr);
  const effectiveIntervalSec =
    Number.isInteger(parsedInterval) &&
    parsedInterval >= MIN_ANNOUNCEMENT_BAR_INTERVAL_SEC &&
    parsedInterval <= MAX_ANNOUNCEMENT_BAR_INTERVAL_SEC
      ? parsedInterval
      : settings.announcementBarIntervalSec;

  const changedCount = useMemo(() => {
    let count = 0;
    if (form.announcementBarEnabled !== settings.announcementBarEnabled) {
      count += 1;
    }
    if (parsedInterval !== settings.announcementBarIntervalSec) {
      count += 1;
    }
    if (
      JSON.stringify(comparableItems) !==
      JSON.stringify(settings.announcementBarItems)
    ) {
      count += 1;
    }
    return count;
  }, [
    form.announcementBarEnabled,
    parsedInterval,
    comparableItems,
    settings,
  ]);

  const isDirty = changedCount > 0;
  const safePreviewIndex =
    activePreviewItems.length > 0
      ? ((previewIndex % activePreviewItems.length) +
          activePreviewItems.length) %
        activePreviewItems.length
      : 0;

  const handleDiscard = () => {
    setForm(toFormState(settings));
    setFieldErrors({});
    setPreviewIndex(0);
  };

  const handleAddItem = () => {
    if (form.items.length >= MAX_ANNOUNCEMENT_BAR_ITEMS) return;
    setFieldErrors({});
    setForm((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id: createItemId(),
          text: "",
          subtext: "",
          href: "",
          isActive: true,
        },
      ],
    }));
  };

  const handleUpdateItem = (
    id: string,
    patch: Partial<AnnouncementBarFormItem>,
  ) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    }));
  };

  const handleMoveItem = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= form.items.length) return;
    setFieldErrors({});
    setForm((prev) => {
      const next = [...prev.items];
      const [moved] = next.splice(index, 1);
      next.splice(targetIdx, 0, moved);
      return { ...prev, items: next };
    });
  };

  const handleRemoveItem = (id: string) => {
    setFieldErrors({});
    setForm((prev) => ({
      ...prev,
      items: prev.items.filter((item) => item.id !== id),
    }));
  };

  const handleSave = async () => {
    const payload = {
      announcementBarEnabled: form.announcementBarEnabled,
      announcementBarIntervalSec: parsedInterval,
      announcementBarItems: comparableItems,
    };

    const clientCheck = announcementBarSettingsSchema.safeParse(payload);
    if (!clientCheck.success) {
      setFieldErrors(toFieldErrors(clientCheck.error));
      showToast(
        "Invalid announcement settings",
        "Please fix the highlighted fields before saving.",
        "error",
      );
      return;
    }

    setIsSaving(true);
    setFieldErrors({});
    try {
      const res = await updateAnnouncementBarAction(payload);
      if (!res.ok) {
        setFieldErrors(res.fieldErrors ?? {});
        showToast("Could not save announcement bar", res.error, "error");
        return;
      }

      setForm(toFormState(res.data.settings));
      onSettingsChange(res.data.settings);
      if (res.data.changed) {
        showToast(
          "Announcement bar updated",
          "Public pages now reflect your updated announcements.",
          "success",
        );
      } else {
        showToast(
          "No changes",
          "Announcement bar settings are already up to date.",
          "info",
        );
      }
    } finally {
      setIsSaving(false);
    }
  };

  const canAddMore = form.items.length < MAX_ANNOUNCEMENT_BAR_ITEMS;
  const showEmptyActiveWarning =
    form.announcementBarEnabled && activePreviewItems.length === 0;

  return (
    <div className="space-y-4">
      <SettingsCard
        icon={<BellIcon className="w-4 h-4" strokeWidth={1.75} />}
        title="Top Announcement Bar"
        description="Control the black utility bar displayed at the top of public pages and configure smooth message rotation."
      >
        <div className="space-y-5">
          {/* Focal Point: Live Preview Stage */}
          <div className="rounded-[14px] overflow-hidden border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)]">
            {form.announcementBarEnabled && activePreviewItems.length > 0 ? (
              <TopAnnouncementBar
                enabled={form.announcementBarEnabled}
                intervalSec={effectiveIntervalSec}
                items={comparableItems}
                previewMode
                controlledIndex={safePreviewIndex}
                paused={previewPaused}
                onIndexChange={setPreviewIndex}
              />
            ) : (
              <div className="h-9 sm:h-10 bg-[#181716] text-white/65 px-3 flex items-center justify-center text-[11px] sm:text-[12px] tracking-[-0.017em]">
                {!form.announcementBarEnabled
                  ? "Announcement bar is turned off on public pages"
                  : "Add and activate at least one message to show the bar"}
              </div>
            )}

            <div className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 bg-[var(--dash-surface-subtle)] border-t border-[var(--dash-border)]">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  aria-hidden="true"
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    form.announcementBarEnabled && activePreviewItems.length > 0
                      ? "bg-[var(--dash-success)]"
                      : "bg-[var(--dash-ink-muted)]"
                  }`}
                />
                <span className="text-[12px] font-medium text-[var(--dash-ink-secondary)] tabular-nums truncate">
                  {activePreviewItems.length === 0
                    ? "0 active messages"
                    : activePreviewItems.length === 1
                      ? "1 active message · static display"
                      : `${activePreviewItems.length} active · cycles every ${effectiveIntervalSec}s`}
                </span>
              </div>

              {activePreviewItems.length > 1 && form.announcementBarEnabled && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[11.5px] font-medium text-[var(--dash-ink-tertiary)] tabular-nums mr-1">
                    {safePreviewIndex + 1} / {activePreviewItems.length}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewIndex(
                        (safePreviewIndex - 1 + activePreviewItems.length) %
                          activePreviewItems.length,
                      )
                    }
                    aria-label="Previous preview message"
                    className="w-8 h-8 rounded-[8px] border border-[var(--dash-border)] bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-[color,transform] duration-150 inline-flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeftIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewPaused((p) => !p)}
                    aria-label={
                      previewPaused
                        ? "Resume preview rotation"
                        : "Pause preview rotation"
                    }
                    className="w-8 h-8 rounded-[8px] border border-[var(--dash-border)] bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-[color,transform] duration-150 inline-flex items-center justify-center cursor-pointer"
                  >
                    {previewPaused ? (
                      <PlayIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                    ) : (
                      <PauseIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewIndex(
                        (safePreviewIndex + 1) % activePreviewItems.length,
                      )
                    }
                    aria-label="Next preview message"
                    className="w-8 h-8 rounded-[8px] border border-[var(--dash-border)] bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-[color,transform] duration-150 inline-flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRightIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="divide-y divide-[var(--dash-border)]">
            <ToggleRow
              id={`${baseId}-enabled`}
              icon={<BellIcon className="w-4 h-4" strokeWidth={1.75} />}
              label="Show Top Announcement Bar"
              description="Displays the top black banner across public Explore, landing, and discovery pages."
              checked={form.announcementBarEnabled}
              onChange={(next) =>
                setForm((prev) => ({ ...prev, announcementBarEnabled: next }))
              }
              badge={
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                    form.announcementBarEnabled
                      ? "bg-[var(--dash-success-soft)] text-[var(--dash-success)]"
                      : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-tertiary)]"
                  }`}
                >
                  {form.announcementBarEnabled ? "Visible" : "Hidden"}
                </span>
              }
            />

            <div className="pt-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="dash-item-title">Rotation Speed</p>
                  <p className="dash-body-sm mt-0.5">
                    How long each announcement stays on screen before transitioning
                    ({MIN_ANNOUNCEMENT_BAR_INTERVAL_SEC}–
                    {MAX_ANNOUNCEMENT_BAR_INTERVAL_SEC} seconds). Pauses
                    automatically when visitors hover or focus.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_180px] gap-3 items-start">
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  {INTERVAL_PRESETS_SEC.map((preset) => {
                    const isSelected = parsedInterval === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            intervalSecStr: String(preset),
                          }))
                        }
                        className={`min-h-[40px] px-3.5 rounded-full text-[13px] font-medium tabular-nums active:scale-[0.96] transition-[background-color,color,transform] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] ${
                          isSelected
                            ? "bg-[var(--color-hero-dark-orange)] text-white"
                            : "bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[var(--dash-ink-secondary)] hover:bg-[var(--color-warm-sand)]/60 hover:text-[var(--color-hero-dark-orange)]"
                        }`}
                      >
                        {preset}s
                      </button>
                    );
                  })}
                </div>

                <FloatingLabelInput
                  id={`${baseId}-interval`}
                  type="number"
                  inputMode="numeric"
                  min={MIN_ANNOUNCEMENT_BAR_INTERVAL_SEC}
                  max={MAX_ANNOUNCEMENT_BAR_INTERVAL_SEC}
                  icon={<ClockIcon strokeWidth={1.75} />}
                  placeholder="Interval (seconds)"
                  value={form.intervalSecStr}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      intervalSecStr: e.target.value,
                    }))
                  }
                  error={fieldErrors.announcementBarIntervalSec?.[0]}
                  className="text-[16px] sm:text-[14px] tabular-nums"
                />
              </div>
            </div>
          </div>
        </div>
      </SettingsCard>

      <SettingsCard
        icon={<LinkIcon className="w-4 h-4" strokeWidth={1.75} />}
        title="Announcement Messages"
        description={`Add up to ${MAX_ANNOUNCEMENT_BAR_ITEMS} announcements. Active messages rotate in the order listed below.`}
        action={
          <button
            type="button"
            disabled={!canAddMore}
            onClick={handleAddItem}
            className="dash-btn-primary inline-flex items-center gap-1.5 min-h-[40px] px-4 text-[13px] disabled:opacity-50"
          >
            <PlusIcon className="w-4 h-4" strokeWidth={1.75} />
            <span>Add message</span>
          </button>
        }
      >
        <div className="space-y-3">
          {showEmptyActiveWarning && (
            <div
              role="status"
              className="rounded-[12px] bg-[var(--dash-warning-soft)] text-[var(--dash-warning)] px-3.5 py-2.5 text-[12.5px] flex items-start gap-2.5"
            >
              <AlertTriangleIcon
                className="w-4 h-4 shrink-0 mt-0.5"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <p className="min-w-0">
                The announcement bar is enabled, but no messages are currently
                active. Public visitors will not see the bar until at least one
                message is active.
              </p>
            </div>
          )}

          {fieldErrors.announcementBarItems?.[0] && (
            <p className="text-[11px] leading-[1.3] tracking-[-0.01em] text-[var(--dash-danger)]">
              {fieldErrors.announcementBarItems[0]}
            </p>
          )}

          {form.items.length === 0 ? (
            <div className="rounded-[12px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] p-8 text-center space-y-3">
              <div className="w-10 h-10 rounded-full bg-[var(--dash-surface)] border border-[var(--dash-border)] flex items-center justify-center mx-auto text-[var(--dash-ink-tertiary)]">
                <BellIcon className="w-5 h-5" strokeWidth={1.6} />
              </div>
              <div className="space-y-1">
                <p className="dash-item-title">No announcement messages yet</p>
                <p className="dash-body-sm">
                  Create one or more messages to highlight promotions, launches,
                  or storefront tips.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddItem}
                className="dash-btn-secondary inline-flex items-center gap-1.5 min-h-[40px] px-4 text-[13px]"
              >
                <PlusIcon className="w-4 h-4" strokeWidth={1.75} />
                <span>Add your first announcement</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {form.items.map((item, idx) => {
                const textError =
                  fieldErrors[`announcementBarItems.${idx}.text`]?.[0];
                const subtextError =
                  fieldErrors[`announcementBarItems.${idx}.subtext`]?.[0];
                const hrefError =
                  fieldErrors[`announcementBarItems.${idx}.href`]?.[0];

                return (
                  <div
                    key={item.id}
                    className="rounded-[12px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] p-3.5 sm:p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-[11.5px] font-medium text-[var(--dash-ink-tertiary)] tabular-nums">
                          #{idx + 1}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                            item.isActive
                              ? "bg-[var(--dash-success-soft)] text-[var(--dash-success)]"
                              : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-tertiary)]"
                          }`}
                        >
                          {item.isActive ? "Active" : "Paused"}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveItem(idx, -1)}
                          aria-label={`Move announcement ${idx + 1} up`}
                          className="w-9 h-9 rounded-[8px] border border-[var(--dash-border)] bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] disabled:opacity-35 active:scale-[0.96] transition-[color,transform] duration-150 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                        >
                          <ChevronDownIcon className="w-4 h-4 rotate-180" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === form.items.length - 1}
                          onClick={() => handleMoveItem(idx, 1)}
                          aria-label={`Move announcement ${idx + 1} down`}
                          className="w-9 h-9 rounded-[8px] border border-[var(--dash-border)] bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] disabled:opacity-35 active:scale-[0.96] transition-[color,transform] duration-150 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                        >
                          <ChevronDownIcon className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateItem(item.id, {
                              isActive: !item.isActive,
                            })
                          }
                          aria-label={
                            item.isActive
                              ? `Pause announcement ${idx + 1}`
                              : `Activate announcement ${idx + 1}`
                          }
                          className="h-9 px-3 rounded-[8px] border border-[var(--dash-border)] bg-[var(--dash-surface)] text-[12px] font-medium text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-[color,transform] duration-150 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          {item.isActive ? (
                            <>
                              <EyeOffIcon className="w-3.5 h-3.5" />
                              <span>Pause</span>
                            </>
                          ) : (
                            <>
                              <EyeIcon className="w-3.5 h-3.5" />
                              <span>Activate</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(item.id)}
                          aria-label={`Delete announcement ${idx + 1}`}
                          className="w-9 h-9 rounded-[8px] border border-[var(--dash-danger-border)] bg-[var(--dash-surface)] text-[var(--dash-danger)] hover:bg-[var(--dash-danger-soft)] active:scale-[0.96] transition-[background-color,transform] duration-150 inline-flex items-center justify-center cursor-pointer"
                        >
                          <Trash2Icon className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div>
                      <FloatingLabelInput
                        id={`${baseId}-item-text-${item.id}`}
                        type="text"
                        maxLength={90}
                        placeholder="Primary announcement text (e.g. Launch your free store)"
                        value={item.text}
                        onChange={(e) =>
                          handleUpdateItem(item.id, { text: e.target.value })
                        }
                        error={textError}
                        className="text-[16px] sm:text-[14px]"
                      />
                      <div className="mt-1 flex items-center justify-end">
                        <span className="dash-caption tabular-nums">
                          {item.text.trim().length} / 90
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <FloatingLabelInput
                        id={`${baseId}-item-subtext-${item.id}`}
                        type="text"
                        maxLength={60}
                        placeholder="Supporting text on desktop (optional, e.g. Live in 5 minutes)"
                        value={item.subtext}
                        onChange={(e) =>
                          handleUpdateItem(item.id, {
                            subtext: e.target.value,
                          })
                        }
                        error={subtextError}
                        className="text-[16px] sm:text-[14px]"
                      />

                      <FloatingLabelInput
                        id={`${baseId}-item-href-${item.id}`}
                        type="text"
                        icon={<LinkIcon strokeWidth={1.75} />}
                        placeholder="Link (/signup or https://... — optional)"
                        value={item.href}
                        onChange={(e) =>
                          handleUpdateItem(item.id, { href: e.target.value })
                        }
                        error={hrefError}
                        className="text-[16px] sm:text-[14px]"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </SettingsCard>

      <StickySaveBar
        isDirty={isDirty}
        changeCount={changedCount}
        isSaving={isSaving}
        onDiscard={handleDiscard}
        onSave={handleSave}
      />
    </div>
  );
}

export default AnnouncementBarTab;
