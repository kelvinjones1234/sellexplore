"use client";

import React, { useId, useMemo, useState } from "react";
import FloatingLabelInput from "@/src/components/floating-label-input";
import {
  CreditCardIcon,
  LockIcon,
  MessageCircleIcon,
  PercentIcon,
  ShieldCheckIcon,
} from "@/src/components/icons";
import {
  toggleKillSwitchAction,
  updatePaymentsSettingsAction,
} from "../../actions";
import type { PaymentEnvHealth, PaystackMode } from "@/src/lib/platform-settings";
import { formatKobo, type PlatformSettingsDTO } from "@/src/lib/platform-settings-shared";
import type { AdminSettingsFieldErrors } from "@/src/lib/validations/admin-settings";
import { DangerConfirmModal } from "../DangerConfirmModal";
import { SettingsCard } from "../SettingsCard";
import { StickySaveBar } from "../StickySaveBar";
import { ToggleRow } from "../ToggleRow";

export interface PaymentsSettingsTabProps {
  settings: PlatformSettingsDTO;
  envHealth: PaymentEnvHealth | null;
  onSettingsChange: (next: PlatformSettingsDTO) => void;
  onNotify: (tone: "success" | "error" | "info", message: string) => void;
}

interface PaymentsFormState {
  feePercentStr: string;
  feeCapNairaStr: string;
  minPayoutNairaStr: string;
  enableWhatsappCheckout: boolean;
}

const SIMULATOR_PRESETS = [
  { label: "₦5,000", kobo: 500_000 },
  { label: "₦50,000", kobo: 5_000_000 },
  { label: "₦250,000", kobo: 25_000_000 },
] as const;

function toFormState(settings: PlatformSettingsDTO): PaymentsFormState {
  return {
    feePercentStr: (settings.platformFeeBps / 100).toString(),
    feeCapNairaStr: (settings.platformFeeCapKobo / 100).toString(),
    minPayoutNairaStr: (settings.minPayoutKobo / 100).toString(),
    enableWhatsappCheckout: settings.enableWhatsappCheckout,
  };
}

function parseScaledInt(raw: string): number {
  const trimmed = raw.trim();
  if (trimmed === "") return NaN;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0) return NaN;
  return Math.round(num * 100);
}

function HealthBadge({
  tone,
  label,
}: {
  tone: "success" | "warning" | "danger";
  label: string;
}) {
  const toneClasses: Record<"success" | "warning" | "danger", string> = {
    success:
      "bg-[var(--dash-success-soft)] text-[var(--dash-success)] border-[var(--dash-success-border)]",
    warning: "bg-[var(--dash-warning-soft)] text-[var(--dash-warning)] border-[#e7d3a3]",
    danger:
      "bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border-[var(--dash-danger-border)]",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11.5px] font-medium border shrink-0 ${toneClasses[tone]}`}
    >
      {label}
    </span>
  );
}

function paystackBadgeProps(mode: PaystackMode): {
  tone: "success" | "warning" | "danger";
  label: string;
} {
  if (mode === "live") return { tone: "success", label: "Live" };
  if (mode === "test") return { tone: "warning", label: "Test" };
  return { tone: "danger", label: "Missing" };
}

export function PaymentsSettingsTab({
  settings,
  envHealth,
  onSettingsChange,
  onNotify,
}: PaymentsSettingsTabProps) {
  const baseId = useId();
  const [form, setForm] = useState<PaymentsFormState>(() => toFormState(settings));
  const [sampleOrderKobo, setSampleOrderKobo] = useState<number>(5_000_000);
  const [fieldErrors, setFieldErrors] = useState<AdminSettingsFieldErrors>({});
  const [isSaving, setIsSaving] = useState(false);

  const [pendingPaystackNext, setPendingPaystackNext] = useState<boolean | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [isTogglingPaystack, setIsTogglingPaystack] = useState(false);

  const parsedBps = parseScaledInt(form.feePercentStr);
  const parsedCapKobo = parseScaledInt(form.feeCapNairaStr);
  const parsedMinPayoutKobo = parseScaledInt(form.minPayoutNairaStr);

  const changedCount = useMemo(() => {
    let count = 0;
    if (parsedBps !== settings.platformFeeBps) count += 1;
    if (parsedCapKobo !== settings.platformFeeCapKobo) count += 1;
    if (parsedMinPayoutKobo !== settings.minPayoutKobo) count += 1;
    if (form.enableWhatsappCheckout !== settings.enableWhatsappCheckout) count += 1;
    return count;
  }, [
    parsedBps,
    parsedCapKobo,
    parsedMinPayoutKobo,
    form.enableWhatsappCheckout,
    settings,
  ]);

  const isDirty = changedCount > 0;

  const preview = useMemo(() => {
    const bps = Number.isFinite(parsedBps) ? Math.min(Math.max(parsedBps, 0), 1000) : 0;
    const capKobo = Number.isFinite(parsedCapKobo) ? Math.max(parsedCapKobo, 0) : 0;
    const rawFeeKobo = Math.round((sampleOrderKobo * bps) / 10_000);
    const effectiveFeeKobo =
      capKobo > 0 ? Math.min(rawFeeKobo, capKobo) : rawFeeKobo;
    const sellerNetKobo = sampleOrderKobo - effectiveFeeKobo;
    const capApplied = capKobo > 0 && rawFeeKobo > capKobo;
    return { bps, capKobo, effectiveFeeKobo, sellerNetKobo, capApplied };
  }, [parsedBps, parsedCapKobo, sampleOrderKobo]);

  const handleDiscard = () => {
    setForm(toFormState(settings));
    setFieldErrors({});
  };

  const handleSave = async () => {
    const localErrors: AdminSettingsFieldErrors = {};
    if (!Number.isInteger(parsedBps)) {
      localErrors.platformFeeBps = ["Enter a valid fee percentage (0 to 10%)."];
    }
    if (!Number.isInteger(parsedCapKobo)) {
      localErrors.platformFeeCapKobo = ["Enter a valid Naira cap (0 or greater)."];
    }
    if (!Number.isInteger(parsedMinPayoutKobo)) {
      localErrors.minPayoutKobo = ["Enter a valid minimum payout amount."];
    }
    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      onNotify("error", "Please fix the highlighted payment fields.");
      return;
    }

    setIsSaving(true);
    setFieldErrors({});
    try {
      const res = await updatePaymentsSettingsAction({
        platformFeeBps: parsedBps,
        platformFeeCapKobo: parsedCapKobo,
        minPayoutKobo: parsedMinPayoutKobo,
        enableWhatsappCheckout: form.enableWhatsappCheckout,
      });

      if (!res.ok) {
        setFieldErrors(res.fieldErrors ?? {});
        onNotify("error", res.error);
        return;
      }

      setForm(toFormState(res.data.settings));
      onSettingsChange(res.data.settings);
      onNotify(
        "success",
        res.data.changed ? "Payment settings saved." : "No changes to save.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmPaystack = async (payload: {
    reason: string;
    confirmationText: string;
  }) => {
    if (pendingPaystackNext === null) return;
    setIsTogglingPaystack(true);
    setModalError(null);
    try {
      const res = await toggleKillSwitchAction({
        key: "disablePaystackCheckout",
        active: !pendingPaystackNext,
        reason: payload.reason,
        confirmationText: payload.confirmationText,
      });

      if (!res.ok) {
        setModalError(res.error);
        return;
      }

      onSettingsChange(res.data.settings);
      setPendingPaystackNext(null);
      onNotify(
        "success",
        res.data.settings.enablePaystackCheckout
          ? "Paystack online checkout enabled."
          : "Paystack online checkout disabled.",
      );
    } finally {
      setIsTogglingPaystack(false);
    }
  };

  const paystackBadge = envHealth
    ? paystackBadgeProps(envHealth.paystackMode)
    : { tone: "danger" as const, label: "Unavailable" };

  return (
    <div className="space-y-4">
      <SettingsCard
        icon={<ShieldCheckIcon className="w-4 h-4" strokeWidth={1.75} />}
        title="Environment Health"
        description="Live server verification of payment and messaging credentials."
        footer={
          <p className="dash-caption flex items-start sm:items-center gap-1.5">
            <LockIcon className="w-3.5 h-3.5 shrink-0 mt-0.5 sm:mt-0" strokeWidth={1.75} aria-hidden="true" />
            <span>
              API keys and secrets live strictly in Vercel Environment Variables and are
              never stored in the database or sent to the browser.
            </span>
          </p>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          <div className="rounded-[12px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] p-3.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="dash-item-title">Paystack Key</p>
              <p className="dash-caption mt-0.5 truncate">
                {envHealth?.paystackConfigured && !envHealth.paystackKeyFormatValid
                  ? "Unrecognized prefix"
                  : "Checkout gateway"}
              </p>
            </div>
            <HealthBadge tone={paystackBadge.tone} label={paystackBadge.label} />
          </div>

          <div className="rounded-[12px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] p-3.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="dash-item-title">Webhook Secret</p>
              <p className="dash-caption mt-0.5 truncate">Paystack signatures</p>
            </div>
            <HealthBadge
              tone={envHealth?.webhookSecretConfigured ? "success" : "danger"}
              label={envHealth?.webhookSecretConfigured ? "Configured" : "Missing"}
            />
          </div>

          <div className="rounded-[12px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] p-3.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="dash-item-title">WhatsApp Cloud</p>
              <p className="dash-caption mt-0.5 truncate">Order alerts</p>
            </div>
            <HealthBadge
              tone={envHealth?.whatsappConfigured ? "success" : "warning"}
              label={envHealth?.whatsappConfigured ? "Configured" : "Missing"}
            />
          </div>

          <div className="rounded-[12px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] p-3.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="dash-item-title">Bachs Billing</p>
              <p className="dash-caption mt-0.5 truncate">Plan subscriptions</p>
            </div>
            <HealthBadge
              tone={envHealth?.bachsConfigured ? "success" : "warning"}
              label={envHealth?.bachsConfigured ? "Configured" : "Missing"}
            />
          </div>
        </div>
      </SettingsCard>

      <SettingsCard
        icon={<PercentIcon className="w-4 h-4" strokeWidth={1.75} />}
        title="Platform Fees & Payout Thresholds"
        description="Stored internally as integer basis points and kobo."
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="min-w-0">
            <FloatingLabelInput
              id={`${baseId}-fee`}
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              max="10"
              placeholder="Platform Fee (%)"
              value={form.feePercentStr}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, feePercentStr: e.target.value }))
              }
              error={fieldErrors.platformFeeBps?.[0]}
              className="text-[16px] sm:text-[14px] tabular-nums"
            />
            <p className="dash-caption mt-1.5 tabular-nums">
              0% – 10% ({Number.isFinite(parsedBps) ? parsedBps : 0} bps)
            </p>
          </div>

          <div className="min-w-0">
            <FloatingLabelInput
              id={`${baseId}-cap`}
              type="number"
              inputMode="decimal"
              step="1"
              min="0"
              placeholder="Fee Cap (₦)"
              value={form.feeCapNairaStr}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, feeCapNairaStr: e.target.value }))
              }
              error={fieldErrors.platformFeeCapKobo?.[0]}
              className="text-[16px] sm:text-[14px] tabular-nums"
            />
            <p className="dash-caption mt-1.5 tabular-nums">
              0 = uncapped ({Number.isFinite(parsedCapKobo) ? parsedCapKobo.toLocaleString("en-US") : 0} kobo)
            </p>
          </div>

          <div className="min-w-0">
            <FloatingLabelInput
              id={`${baseId}-min`}
              type="number"
              inputMode="decimal"
              step="1"
              min="1000"
              placeholder="Minimum Payout (₦)"
              value={form.minPayoutNairaStr}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, minPayoutNairaStr: e.target.value }))
              }
              error={fieldErrors.minPayoutKobo?.[0]}
              className="text-[16px] sm:text-[14px] tabular-nums"
            />
            <p className="dash-caption mt-1.5 tabular-nums">
              Minimum ₦1,000 ({Number.isFinite(parsedMinPayoutKobo) ? parsedMinPayoutKobo.toLocaleString("en-US") : 0} kobo)
            </p>
          </div>
        </div>

        {/* Interactive Fee Simulator */}
        <div className="mt-4 rounded-[12px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <p className="dash-overline">Live Fee Simulator</p>
              <p className="text-[12.5px] text-[var(--dash-ink-secondary)] mt-0.5">
                Preview split math across order sizes.
              </p>
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {SIMULATOR_PRESETS.map((preset) => {
                const selected = sampleOrderKobo === preset.kobo;
                return (
                  <button
                    key={preset.kobo}
                    type="button"
                    onClick={() => setSampleOrderKobo(preset.kobo)}
                    className={`min-h-[36px] px-3 rounded-full text-[12px] font-medium border tabular-nums shrink-0 active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 cursor-pointer ${
                      selected
                        ? "bg-[var(--dash-brand)] text-white border-[var(--dash-brand)]"
                        : "bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)] hover:text-[var(--dash-ink)]"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="rounded-[10px] bg-[var(--dash-surface)] border border-[var(--dash-border)] p-3">
              <p className="dash-caption">Order total</p>
              <p className="text-[15px] font-semibold text-[var(--dash-ink)] tabular-nums mt-0.5">
                {formatKobo(sampleOrderKobo)}
              </p>
            </div>
            <div className="rounded-[10px] bg-[var(--dash-surface)] border border-[var(--dash-border)] p-3">
              <p className="dash-caption">
                Platform fee ({preview.bps} bps{preview.capApplied ? " · capped" : ""})
              </p>
              <p className="text-[15px] font-semibold text-[var(--dash-brand)] tabular-nums mt-0.5">
                {formatKobo(preview.effectiveFeeKobo)}
              </p>
            </div>
            <div className="rounded-[10px] bg-[var(--dash-surface)] border border-[var(--dash-border)] p-3">
              <p className="dash-caption">Seller receives</p>
              <p className="text-[15px] font-semibold text-[var(--dash-success)] tabular-nums mt-0.5">
                {formatKobo(preview.sellerNetKobo)}
              </p>
            </div>
          </div>
        </div>
      </SettingsCard>

      <SettingsCard
        icon={<CreditCardIcon className="w-4 h-4" strokeWidth={1.75} />}
        title="Checkout Channels"
        description="Control buyer payment options globally across all storefronts."
      >
        <div className="divide-y divide-[var(--dash-border)]">
          <ToggleRow
            icon={<MessageCircleIcon className="w-4 h-4" strokeWidth={1.75} />}
            label="WhatsApp Checkout"
            description="Allows buyers to place orders directly via merchant WhatsApp links."
            checked={form.enableWhatsappCheckout}
            onChange={(next) =>
              setForm((prev) => ({ ...prev, enableWhatsappCheckout: next }))
            }
          />

          <ToggleRow
            icon={<CreditCardIcon className="w-4 h-4" strokeWidth={1.75} />}
            label="Paystack Online Checkout"
            description="Disabling this immediately halts card and transfer checkout across all stores."
            checked={settings.enablePaystackCheckout}
            onChange={(next) => {
              setModalError(null);
              setPendingPaystackNext(next);
            }}
            disabled={isTogglingPaystack}
            danger={!settings.enablePaystackCheckout}
            badge={
              <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border border-[var(--dash-danger-border)]">
                Kill switch
              </span>
            }
          />
        </div>
      </SettingsCard>

      <StickySaveBar
        isDirty={isDirty}
        changeCount={changedCount}
        isSaving={isSaving}
        onDiscard={handleDiscard}
        onSave={handleSave}
      />

      <DangerConfirmModal
        open={pendingPaystackNext !== null}
        title={
          pendingPaystackNext
            ? "Re-enable Paystack online checkout?"
            : "Disable Paystack online checkout?"
        }
        description={
          pendingPaystackNext
            ? "Buyers will be able to initiate online Paystack payments on storefront checkouts again."
            : "Immediately blocks new Paystack payment sessions across every storefront checkout."
        }
        confirmLabel={pendingPaystackNext ? "Enable Paystack" : "Disable Paystack"}
        isSubmitting={isTogglingPaystack}
        error={modalError}
        onCancel={() => {
          if (!isTogglingPaystack) {
            setPendingPaystackNext(null);
            setModalError(null);
          }
        }}
        onConfirm={handleConfirmPaystack}
      />
    </div>
  );
}

export default PaymentsSettingsTab;
