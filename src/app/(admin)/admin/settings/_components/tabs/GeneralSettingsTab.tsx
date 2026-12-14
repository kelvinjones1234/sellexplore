"use client";

import React, { useId, useMemo, useState } from "react";
import { useToast } from "@/src/context/toast-context";
import FloatingLabelInput from "@/src/components/floating-label-input";
import FloatingLabelTextarea from "@/src/components/floating-label-textarea";
import {
  AlertTriangleIcon,
  FileTextIcon,
  GlobeIcon,
  LinkIcon,
  MailIcon,
  MessageCircleIcon,
  UsersIcon,
} from "@/src/components/icons";
import {
  toggleKillSwitchAction,
  updateGeneralSettingsAction,
} from "../../actions";
import type { PlatformSettingsDTO } from "@/src/lib/platform-settings-shared";
import type { AdminSettingsFieldErrors } from "@/src/lib/validations/admin-settings";
import { DangerConfirmModal } from "../DangerConfirmModal";
import { SettingsCard } from "../SettingsCard";
import { StickySaveBar } from "../StickySaveBar";
import { ToggleRow } from "../ToggleRow";

export interface GeneralSettingsTabProps {
  settings: PlatformSettingsDTO;
  onSettingsChange: (next: PlatformSettingsDTO) => void;
}

interface GeneralFormState {
  platformName: string;
  supportEmail: string;
  supportWhatsapp: string;
  termsUrl: string;
  privacyUrl: string;
  maintenanceMessage: string;
}

interface PendingKillSwitch {
  key: "pauseNewSignups" | "maintenanceMode";
  active: boolean;
  title: string;
  description: string;
  confirmLabel: string;
}

function toFormState(settings: PlatformSettingsDTO): GeneralFormState {
  return {
    platformName: settings.platformName,
    supportEmail: settings.supportEmail ?? "",
    supportWhatsapp: settings.supportWhatsapp ?? "",
    termsUrl: settings.termsUrl ?? "",
    privacyUrl: settings.privacyUrl ?? "",
    maintenanceMessage: settings.maintenanceMessage ?? "",
  };
}

function normNullable(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

export function GeneralSettingsTab({
  settings,
  onSettingsChange,
}: GeneralSettingsTabProps) {
  const { showToast } = useToast();
  const baseId = useId();
  const [form, setForm] = useState<GeneralFormState>(() => toFormState(settings));
  const [fieldErrors, setFieldErrors] = useState<AdminSettingsFieldErrors>({});
  const [isSaving, setIsSaving] = useState(false);

  const [pendingSwitch, setPendingSwitch] = useState<PendingKillSwitch | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [isTogglingSwitch, setIsTogglingSwitch] = useState(false);

  const changedCount = useMemo(() => {
    let count = 0;
    if (form.platformName.trim() !== settings.platformName) count += 1;
    if (normNullable(form.supportEmail) !== settings.supportEmail) count += 1;
    if (normNullable(form.supportWhatsapp) !== settings.supportWhatsapp) count += 1;
    if (normNullable(form.termsUrl) !== settings.termsUrl) count += 1;
    if (normNullable(form.privacyUrl) !== settings.privacyUrl) count += 1;
    if (normNullable(form.maintenanceMessage) !== settings.maintenanceMessage) count += 1;
    return count;
  }, [form, settings]);

  const isDirty = changedCount > 0;

  const handleDiscard = () => {
    setForm(toFormState(settings));
    setFieldErrors({});
  };

  const handleSave = async () => {
    setIsSaving(true);
    setFieldErrors({});
    try {
      const res = await updateGeneralSettingsAction({
        platformName: form.platformName,
        supportEmail: normNullable(form.supportEmail),
        supportWhatsapp: normNullable(form.supportWhatsapp),
        termsUrl: normNullable(form.termsUrl),
        privacyUrl: normNullable(form.privacyUrl),
        maintenanceMessage: normNullable(form.maintenanceMessage),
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
          "General settings saved",
          "Platform identity and legal links updated.",
          "success",
        );
      } else {
        showToast(
          "No changes",
          "General settings are already up to date.",
          "info",
        );
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleRequestAllowSignups = (nextAllow: boolean) => {
    setModalError(null);
    setPendingSwitch({
      key: "pauseNewSignups",
      active: !nextAllow,
      title: nextAllow ? "Re-open new store signups?" : "Pause all new signups?",
      description: nextAllow
        ? "New merchants will immediately be able to register accounts and create storefronts."
        : "Blocks all new merchant registrations on /signup and /api/auth/register until re-enabled.",
      confirmLabel: nextAllow ? "Open signups" : "Pause signups",
    });
  };

  const handleRequestMaintenance = (nextMaintenance: boolean) => {
    setModalError(null);
    setPendingSwitch({
      key: "maintenanceMode",
      active: nextMaintenance,
      title: nextMaintenance
        ? "Enable platform maintenance mode?"
        : "Disable maintenance mode?",
      description: nextMaintenance
        ? "Public storefronts and onboarding routes will display the maintenance notice. Admin console stays accessible."
        : "Restores normal public access to storefronts and platform discovery.",
      confirmLabel: nextMaintenance ? "Enable maintenance" : "Restore platform",
    });
  };

  const handleConfirmSwitch = async (payload: {
    reason: string;
    confirmationText: string;
  }) => {
    if (!pendingSwitch) return;
    setIsTogglingSwitch(true);
    setModalError(null);
    try {
      const res = await toggleKillSwitchAction({
        key: pendingSwitch.key,
        active: pendingSwitch.active,
        reason: payload.reason,
        confirmationText: payload.confirmationText,
      });

      if (!res.ok) {
        setModalError(res.error);
        return;
      }

      onSettingsChange(res.data.settings);
      setPendingSwitch(null);
      showToast(
        "Kill switch updated",
        "Kill switch state updated and logged.",
        "success",
      );
    } finally {
      setIsTogglingSwitch(false);
    }
  };

  const messageLen = form.maintenanceMessage.trim().length;
  const previewNotice =
    normNullable(form.maintenanceMessage) ??
    "We are performing scheduled upgrades and will be back shortly.";

  return (
    <div className="space-y-4">
      <SettingsCard
        icon={<GlobeIcon className="w-4 h-4" strokeWidth={1.75} />}
        title="Brand & Support Channels"
        description="Public platform identity and merchant support contact points."
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="min-w-0">
            <FloatingLabelInput
              id={`${baseId}-name`}
              type="text"
              placeholder="Platform Name"
              value={form.platformName}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, platformName: e.target.value }))
              }
              error={fieldErrors.platformName?.[0]}
              className="text-[16px] sm:text-[14px]"
            />
          </div>

          <div className="min-w-0">
            <FloatingLabelInput
              id={`${baseId}-email`}
              type="email"
              icon={<MailIcon strokeWidth={1.75} />}
              placeholder="Support Email"
              value={form.supportEmail}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, supportEmail: e.target.value }))
              }
              error={fieldErrors.supportEmail?.[0]}
              className="text-[16px] sm:text-[14px]"
            />
          </div>

          <div className="min-w-0 sm:col-span-2">
            <FloatingLabelInput
              id={`${baseId}-wa`}
              type="tel"
              icon={<MessageCircleIcon strokeWidth={1.75} />}
              placeholder="Support WhatsApp (+2348012345678)"
              value={form.supportWhatsapp}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, supportWhatsapp: e.target.value }))
              }
              error={fieldErrors.supportWhatsapp?.[0]}
              className="text-[16px] sm:text-[14px] tabular-nums"
            />
            <p className="dash-caption mt-1.5">
              Use international format starting with 234... (e.g. +2348012345678).
            </p>
          </div>
        </div>
      </SettingsCard>

      <SettingsCard
        icon={<FileTextIcon className="w-4 h-4" strokeWidth={1.75} />}
        title="Legal Links & Maintenance Notice"
        description="Policy URLs and the message visitors see when maintenance mode is active."
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="min-w-0">
              <FloatingLabelInput
                id={`${baseId}-terms`}
                type="text"
                icon={<LinkIcon strokeWidth={1.75} />}
                placeholder="Terms URL (/terms or https://...)"
                value={form.termsUrl}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, termsUrl: e.target.value }))
                }
                error={fieldErrors.termsUrl?.[0]}
                className="text-[16px] sm:text-[14px]"
              />
            </div>

            <div className="min-w-0">
              <FloatingLabelInput
                id={`${baseId}-privacy`}
                type="text"
                icon={<LinkIcon strokeWidth={1.75} />}
                placeholder="Privacy URL (/privacy or https://...)"
                value={form.privacyUrl}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, privacyUrl: e.target.value }))
                }
                error={fieldErrors.privacyUrl?.[0]}
                className="text-[16px] sm:text-[14px]"
              />
            </div>
          </div>

          <div className="min-w-0">
            <FloatingLabelTextarea
              id={`${baseId}-maint-msg`}
              rows={3}
              placeholder="Maintenance Message"
              value={form.maintenanceMessage}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, maintenanceMessage: e.target.value }))
              }
              error={fieldErrors.maintenanceMessage?.[0]}
              className="text-[16px] sm:text-[14px]"
            />
            <div className="mt-1 flex items-center justify-end">
              <span className="dash-caption tabular-nums">{messageLen} / 280</span>
            </div>
          </div>

          <div className="rounded-[12px] bg-[var(--color-warm-sand)] p-4 space-y-1">
            <p className="dash-overline text-[var(--color-hero-dark-orange)]">
              Visitor banner preview
            </p>
            <p className="text-[13px] text-[var(--color-slate-ink)]">
              <span className="font-semibold text-[var(--color-hero-dark-orange)]">
                {form.platformName.trim() || "Riff"}:
              </span>{" "}
              {previewNotice}
            </p>
          </div>
        </div>
      </SettingsCard>

      <StickySaveBar
        isDirty={isDirty}
        changeCount={changedCount}
        isSaving={isSaving}
        onDiscard={handleDiscard}
        onSave={handleSave}
      />

      <SettingsCard
        variant="danger"
        title="Danger Zone — Platform Kill Switches"
        description="Emergency switches take effect immediately across auth and storefront surfaces. Reason and CONFIRM required."
      >
        <div className="divide-y divide-[var(--dash-border)]">
          <ToggleRow
            icon={<UsersIcon className="w-4 h-4" strokeWidth={1.75} />}
            label="Allow New Signups"
            description="When disabled, new merchant account creation is blocked across signup endpoints."
            checked={settings.allowNewSignups}
            onChange={handleRequestAllowSignups}
            disabled={isTogglingSwitch}
            badge={
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                  settings.allowNewSignups
                    ? "bg-[var(--dash-success-soft)] text-[var(--dash-success)]"
                    : "bg-[var(--dash-danger-soft)] text-[var(--dash-danger)]"
                }`}
              >
                {settings.allowNewSignups ? "Open" : "Paused"}
              </span>
            }
          />

          <ToggleRow
            icon={<AlertTriangleIcon className="w-4 h-4" strokeWidth={1.75} />}
            label="Maintenance Mode"
            description="Places public storefronts and marketplace routes into maintenance mode while keeping /admin online."
            checked={settings.maintenanceMode}
            onChange={handleRequestMaintenance}
            disabled={isTogglingSwitch}
            danger
            badge={
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                  settings.maintenanceMode
                    ? "bg-[var(--dash-danger-soft)] text-[var(--dash-danger)]"
                    : "bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-tertiary)]"
                }`}
              >
                {settings.maintenanceMode ? "Active" : "Off"}
              </span>
            }
          />
        </div>
      </SettingsCard>

      <DangerConfirmModal
        open={pendingSwitch !== null}
        title={pendingSwitch?.title ?? ""}
        description={pendingSwitch?.description ?? ""}
        confirmLabel={pendingSwitch?.confirmLabel}
        isSubmitting={isTogglingSwitch}
        error={modalError}
        onCancel={() => {
          if (!isTogglingSwitch) {
            setPendingSwitch(null);
            setModalError(null);
          }
        }}
        onConfirm={handleConfirmSwitch}
      />
    </div>
  );
}

export default GeneralSettingsTab;
