"use client";

import React, { useId, useMemo, useState } from "react";
import { useToast } from "@/src/context/toast-context";
import FloatingLabelInput from "@/src/components/floating-label-input";
import {
  AlertCircleIcon,
  LockIcon,
  MailIcon,
  ShieldIcon,
} from "@/src/components/icons";
import { updateModerationTrustAction } from "../../actions";
import type { PlatformSettingsDTO } from "@/src/lib/platform-settings-shared";
import {
  MAX_BANNED_KEYWORDS,
  MAX_RESERVED_SLUGS,
  toKebabSlug,
  type AdminSettingsFieldErrors,
} from "@/src/lib/validations/admin-settings";
import { SettingsCard } from "../SettingsCard";
import { StickySaveBar } from "../StickySaveBar";
import { TagChipInput } from "../TagChipInput";

export interface ModerationTrustTabProps {
  settings: PlatformSettingsDTO;
  onSettingsChange: (next: PlatformSettingsDTO) => void;
}

const LOCKED_RESERVED_SLUGS = ["admin", "api", "explore", "login", "signup"] as const;
const LOCKED_SET = new Set<string>(LOCKED_RESERVED_SLUGS);

interface ModerationFormState {
  thresholdStr: string;
  reportEmail: string;
  reservedSlugs: string[];
  bannedKeywords: string[];
}

function stripLockedSlugs(slugs: readonly string[]): string[] {
  return [...new Set(slugs.map(toKebabSlug).filter((s) => s && !LOCKED_SET.has(s)))].sort();
}

function normalizeKeyword(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").toLowerCase();
}

function toFormState(settings: PlatformSettingsDTO): ModerationFormState {
  return {
    thresholdStr: String(settings.autoFlagReportThreshold),
    reportEmail: settings.reportNotificationEmail ?? "",
    reservedSlugs: stripLockedSlugs(settings.reservedSlugs),
    bannedKeywords: [...settings.bannedKeywords].sort(),
  };
}

function arraysEqual(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

export function ModerationTrustTab({
  settings,
  onSettingsChange,
}: ModerationTrustTabProps) {
  const { showToast } = useToast();
  const baseId = useId();
  const [form, setForm] = useState<ModerationFormState>(() => toFormState(settings));
  const [fieldErrors, setFieldErrors] = useState<AdminSettingsFieldErrors>({});
  const [isSaving, setIsSaving] = useState(false);

  const thresholdNum =
    form.thresholdStr.trim() === "" ? NaN : Number(form.thresholdStr.trim());
  const normalizedEmail = form.reportEmail.trim() || null;

  const changedCount = useMemo(() => {
    const baselineSlugs = stripLockedSlugs(settings.reservedSlugs);
    const baselineKeywords = [...settings.bannedKeywords].sort();
    const currentSlugs = [...form.reservedSlugs].sort();
    const currentKeywords = [...form.bannedKeywords].sort();

    let count = 0;
    if (thresholdNum !== settings.autoFlagReportThreshold) count += 1;
    if (normalizedEmail !== settings.reportNotificationEmail) count += 1;
    if (!arraysEqual(currentSlugs, baselineSlugs)) count += 1;
    if (!arraysEqual(currentKeywords, baselineKeywords)) count += 1;
    return count;
  }, [thresholdNum, normalizedEmail, form.reservedSlugs, form.bannedKeywords, settings]);

  const isDirty = changedCount > 0;

  const handleDiscard = () => {
    setForm(toFormState(settings));
    setFieldErrors({});
  };

  const handleSave = async () => {
    if (!Number.isInteger(thresholdNum)) {
      setFieldErrors({
        autoFlagReportThreshold: ["Enter a whole number between 1 and 20."],
      });
      showToast(
        "Invalid threshold",
        "Please enter a valid auto-flag threshold.",
        "error",
      );
      return;
    }

    setIsSaving(true);
    setFieldErrors({});
    try {
      const res = await updateModerationTrustAction({
        autoFlagReportThreshold: thresholdNum,
        reportNotificationEmail: normalizedEmail,
        reservedSlugs: form.reservedSlugs,
        bannedKeywords: form.bannedKeywords,
      });

      if (!res.ok) {
        setFieldErrors(res.fieldErrors ?? {});
        showToast("Could not save settings", res.error, "error");
        return;
      }

      setForm(toFormState(res.data.settings));
      onSettingsChange(res.data.settings);
      if (res.data.changed) {
        showToast(
          "Moderation settings saved",
          "Trust thresholds, reserved slugs, and keywords updated.",
          "success",
        );
      } else {
        showToast(
          "No changes",
          "Moderation & Trust settings are already up to date.",
          "info",
        );
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <SettingsCard
        icon={<ShieldIcon className="w-4 h-4" strokeWidth={1.75} />}
        title="Anti-Scam Thresholds"
        description="Automated report thresholds and trust & safety alert routing."
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="min-w-0">
            <FloatingLabelInput
              id={`${baseId}-threshold`}
              type="number"
              inputMode="numeric"
              min="1"
              max="20"
              placeholder="Auto-flag After N Reports"
              value={form.thresholdStr}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, thresholdStr: e.target.value }))
              }
              error={fieldErrors.autoFlagReportThreshold?.[0]}
              className="text-[16px] sm:text-[14px] tabular-nums"
            />
            <p className="dash-caption mt-1.5 tabular-nums">
              Allowed range: 1 – 20 reports.
            </p>
          </div>

          <div className="min-w-0">
            <FloatingLabelInput
              id={`${baseId}-alert-email`}
              type="email"
              icon={<MailIcon strokeWidth={1.75} />}
              placeholder="Buyer Report Alert Email"
              value={form.reportEmail}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, reportEmail: e.target.value }))
              }
              error={fieldErrors.reportNotificationEmail?.[0]}
              className="text-[16px] sm:text-[14px]"
            />
            <p className="dash-caption mt-1.5">
              Receives automated escalation alerts when a store crosses the threshold.
            </p>
          </div>
        </div>
      </SettingsCard>

      <SettingsCard
        icon={<LockIcon className="w-4 h-4" strokeWidth={1.75} />}
        title="Reserved Store Slugs"
        description="Block merchants from registering system routes or protected handles."
      >
        <TagChipInput
          label="Reserved slugs"
          description="Entries are normalized to lowercase kebab-case and deduplicated. Core platform routes are locked."
          values={form.reservedSlugs}
          lockedValues={LOCKED_RESERVED_SLUGS}
          normalize={toKebabSlug}
          maxItems={MAX_RESERVED_SLUGS}
          placeholder="Add reserved slug (e.g. billing)"
          onChange={(next) => setForm((prev) => ({ ...prev, reservedSlugs: next }))}
          error={fieldErrors.reservedSlugs?.[0]}
        />
      </SettingsCard>

      <SettingsCard
        icon={<AlertCircleIcon className="w-4 h-4" strokeWidth={1.75} />}
        title="Banned Product Keywords"
        description="Keywords flagged or blocked during product creation and moderation."
      >
        <TagChipInput
          label="Banned keywords"
          description="Matched case-insensitively across product listings."
          values={form.bannedKeywords}
          normalize={normalizeKeyword}
          maxItems={MAX_BANNED_KEYWORDS}
          placeholder="Add banned keyword"
          onChange={(next) => setForm((prev) => ({ ...prev, bannedKeywords: next }))}
          error={fieldErrors.bannedKeywords?.[0]}
        />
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

export default ModerationTrustTab;
