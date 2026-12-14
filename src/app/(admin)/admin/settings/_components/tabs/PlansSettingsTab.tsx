"use client";

import React, { useId, useMemo, useState } from "react";
import { useToast } from "@/src/context/toast-context";
import FloatingLabelInput from "@/src/components/floating-label-input";
import { CheckCircle2Icon, CrownIcon, Loader2Icon } from "@/src/components/icons";
import { updatePlanConfigAction } from "../../actions";
import { formatKobo, type PlanConfigDTO } from "@/src/lib/platform-settings-shared";
import type { AdminSettingsFieldErrors } from "@/src/lib/validations/admin-settings";
import { SettingsCard } from "../SettingsCard";
import { ToggleRow } from "../ToggleRow";

export interface PlansSettingsTabProps {
  plans: PlanConfigDTO[];
  onPlanChange: (next: PlanConfigDTO) => void;
}

interface PlanFormState {
  displayName: string;
  monthlyNairaStr: string;
  quarterlyNairaStr: string;
  maxProductsStr: string;
  maxWholesaleClonesStr: string;
  gracePeriodDaysStr: string;
  allowCustomDomain: boolean;
  allowAnalytics: boolean;
  isActive: boolean;
}

function toFormState(plan: PlanConfigDTO): PlanFormState {
  return {
    displayName: plan.displayName,
    monthlyNairaStr: (plan.monthlyPriceKobo / 100).toString(),
    quarterlyNairaStr: (plan.quarterlyPriceKobo / 100).toString(),
    maxProductsStr: plan.maxProducts === null ? "" : String(plan.maxProducts),
    maxWholesaleClonesStr:
      plan.maxWholesaleClones === null ? "" : String(plan.maxWholesaleClones),
    gracePeriodDaysStr: String(plan.gracePeriodDays),
    allowCustomDomain: plan.allowCustomDomain,
    allowAnalytics: plan.allowAnalytics,
    isActive: plan.isActive,
  };
}

function parseKobo(raw: string): number {
  const trimmed = raw.trim();
  if (trimmed === "") return NaN;
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n < 0) return NaN;
  return Math.round(n * 100);
}

function parseNullableInt(raw: string): number | null | typeof INVALID_NUM {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const n = Number(trimmed);
  if (!Number.isInteger(n)) return INVALID_NUM;
  return n;
}

const INVALID_NUM = Symbol("INVALID_NUM");

function PlanTierCard({
  plan,
  onPlanChange,
}: {
  plan: PlanConfigDTO;
  onPlanChange: (next: PlanConfigDTO) => void;
}) {
  const { showToast } = useToast();
  const baseId = useId();
  const isFree = plan.tier === "FREE";

  const [form, setForm] = useState<PlanFormState>(() => toFormState(plan));
  const [fieldErrors, setFieldErrors] = useState<AdminSettingsFieldErrors>({});
  const [isSaving, setIsSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  const monthlyKobo = isFree ? 0 : parseKobo(form.monthlyNairaStr);
  const quarterlyKobo = isFree ? 0 : parseKobo(form.quarterlyNairaStr);
  const maxProducts = parseNullableInt(form.maxProductsStr);
  const maxWholesaleClones = parseNullableInt(form.maxWholesaleClonesStr);
  const graceDays =
    form.gracePeriodDaysStr.trim() === "" ? NaN : Number(form.gracePeriodDaysStr);

  const isDirty = useMemo(() => {
    return (
      form.displayName.trim() !== plan.displayName ||
      monthlyKobo !== plan.monthlyPriceKobo ||
      quarterlyKobo !== plan.quarterlyPriceKobo ||
      maxProducts !== plan.maxProducts ||
      maxWholesaleClones !== plan.maxWholesaleClones ||
      graceDays !== plan.gracePeriodDays ||
      form.allowCustomDomain !== plan.allowCustomDomain ||
      form.allowAnalytics !== plan.allowAnalytics ||
      form.isActive !== plan.isActive
    );
  }, [
    form.displayName,
    form.allowCustomDomain,
    form.allowAnalytics,
    form.isActive,
    monthlyKobo,
    quarterlyKobo,
    maxProducts,
    maxWholesaleClones,
    graceDays,
    plan,
  ]);

  const quarterlySavingsPct = useMemo(() => {
    if (
      !Number.isFinite(monthlyKobo) ||
      !Number.isFinite(quarterlyKobo) ||
      monthlyKobo <= 0 ||
      quarterlyKobo <= 0
    ) {
      return 0;
    }
    const threeMonths = monthlyKobo * 3;
    if (quarterlyKobo >= threeMonths) return 0;
    return Math.round(((threeMonths - quarterlyKobo) / threeMonths) * 100);
  }, [monthlyKobo, quarterlyKobo]);

  const handleSave = async () => {
    const localErrors: AdminSettingsFieldErrors = {};
    if (!Number.isInteger(monthlyKobo)) {
      localErrors.monthlyPriceKobo = ["Enter a valid Naira amount."];
    }
    if (!Number.isInteger(quarterlyKobo)) {
      localErrors.quarterlyPriceKobo = ["Enter a valid Naira amount."];
    }
    if (maxProducts === INVALID_NUM) {
      localErrors.maxProducts = ["Enter a whole number or leave blank for unlimited."];
    }
    if (maxWholesaleClones === INVALID_NUM) {
      localErrors.maxWholesaleClones = [
        "Enter a whole number or leave blank for unlimited.",
      ];
    }
    if (!Number.isInteger(graceDays)) {
      localErrors.gracePeriodDays = ["Enter a whole number of days (0–90)."];
    }

    if (
      Object.keys(localErrors).length > 0 ||
      maxProducts === INVALID_NUM ||
      maxWholesaleClones === INVALID_NUM
    ) {
      setFieldErrors(localErrors);
      showToast(
        "Invalid plan fields",
        `Please fix validation errors on ${plan.tier}.`,
        "error",
      );
      return;
    }

    setIsSaving(true);
    setFieldErrors({});
    setJustSaved(false);
    try {
      const res = await updatePlanConfigAction({
        tier: plan.tier,
        displayName: form.displayName,
        monthlyPriceKobo: monthlyKobo,
        quarterlyPriceKobo: quarterlyKobo,
        maxProducts,
        maxWholesaleClones,
        allowCustomDomain: form.allowCustomDomain,
        allowAnalytics: form.allowAnalytics,
        gracePeriodDays: graceDays,
        isActive: isFree ? true : form.isActive,
      });

      if (!res.ok) {
        setFieldErrors(res.fieldErrors ?? {});
        showToast("Could not update plan", res.error, "error");
        return;
      }

      setForm(toFormState(res.data.plan));
      onPlanChange(res.data.plan);
      setJustSaved(true);
      if (res.data.changed) {
        showToast(
          `${res.data.plan.displayName} plan updated`,
          "Plan pricing and limits saved.",
          "success",
        );
      } else {
        showToast(
          "No changes",
          `No changes on ${res.data.plan.displayName}.`,
          "info",
        );
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleDiscard = () => {
    setForm(toFormState(plan));
    setFieldErrors({});
  };

  return (
    <SettingsCard
      icon={<CrownIcon className="w-4 h-4" strokeWidth={1.75} />}
      title={`${plan.displayName} (${plan.tier})`}
      description={`${formatKobo(
        Number.isFinite(monthlyKobo) ? monthlyKobo : plan.monthlyPriceKobo,
      )}/mo · ${formatKobo(
        Number.isFinite(quarterlyKobo) ? quarterlyKobo : plan.quarterlyPriceKobo,
      )}/qtr`}
      action={
        <div className="flex items-center gap-2">
          {quarterlySavingsPct > 0 && (
            <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium bg-[var(--color-terracotta-blush)] text-[var(--color-hero-dark-orange)] tabular-nums">
              Save {quarterlySavingsPct}% qtr
            </span>
          )}
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium tabular-nums ${
              form.isActive
                ? "bg-[var(--dash-success-soft)] text-[var(--dash-success)]"
                : "bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-tertiary)]"
            }`}
          >
            {form.isActive ? "Active" : "Inactive"}
          </span>
        </div>
      }
      footer={
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <div className="min-w-0">
            {justSaved && !isDirty ? (
              <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--dash-success)]">
                <CheckCircle2Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                Saved
              </span>
            ) : isDirty ? (
              <span className="text-[12px] font-medium text-[var(--dash-brand)]">
                Unsaved edits on {plan.tier}
              </span>
            ) : plan.updatedAt ? (
              <span className="dash-caption tabular-nums">
                Updated {plan.updatedAt.slice(0, 10)}
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-2 justify-end shrink-0">
            {isDirty && (
              <button
                type="button"
                onClick={handleDiscard}
                disabled={isSaving}
                className="dash-btn-secondary min-h-[44px] px-4"
              >
                Discard
              </button>
            )}
            <button
              type="button"
              onClick={handleSave}
              disabled={!isDirty || isSaving}
              className="dash-btn-primary min-h-[44px] px-5 inline-flex items-center justify-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {isSaving && (
                <Loader2Icon
                  className="w-4 h-4 animate-spin shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              )}
              <span>{isSaving ? "Saving..." : `Save ${plan.tier}`}</span>
            </button>
          </div>
        </div>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
        <div className="md:col-span-7 space-y-4 min-w-0">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="min-w-0">
              <FloatingLabelInput
                id={`${baseId}-display`}
                type="text"
                placeholder="Display Name"
                value={form.displayName}
                onChange={(e) => {
                  setJustSaved(false);
                  setForm((prev) => ({ ...prev, displayName: e.target.value }));
                }}
                error={fieldErrors.displayName?.[0]}
                className="text-[16px] sm:text-[14px]"
              />
            </div>

            <div className="min-w-0">
              <FloatingLabelInput
                id={`${baseId}-mo`}
                type="number"
                inputMode="decimal"
                min="0"
                disabled={isFree}
                placeholder="Monthly Price (₦)"
                value={isFree ? "0" : form.monthlyNairaStr}
                onChange={(e) => {
                  setJustSaved(false);
                  setForm((prev) => ({ ...prev, monthlyNairaStr: e.target.value }));
                }}
                error={fieldErrors.monthlyPriceKobo?.[0]}
                className="text-[16px] sm:text-[14px] tabular-nums"
              />
            </div>

            <div className="min-w-0">
              <FloatingLabelInput
                id={`${baseId}-qtr`}
                type="number"
                inputMode="decimal"
                min="0"
                disabled={isFree}
                placeholder="Quarterly Price (₦)"
                value={isFree ? "0" : form.quarterlyNairaStr}
                onChange={(e) => {
                  setJustSaved(false);
                  setForm((prev) => ({ ...prev, quarterlyNairaStr: e.target.value }));
                }}
                error={fieldErrors.quarterlyPriceKobo?.[0]}
                className="text-[16px] sm:text-[14px] tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="min-w-0">
              <FloatingLabelInput
                id={`${baseId}-prod`}
                type="number"
                inputMode="numeric"
                min="1"
                placeholder="Max Products"
                value={form.maxProductsStr}
                onChange={(e) => {
                  setJustSaved(false);
                  setForm((prev) => ({ ...prev, maxProductsStr: e.target.value }));
                }}
                error={fieldErrors.maxProducts?.[0]}
                className="text-[16px] sm:text-[14px] tabular-nums"
              />
            </div>

            <div className="min-w-0">
              <FloatingLabelInput
                id={`${baseId}-clone`}
                type="number"
                inputMode="numeric"
                min="0"
                placeholder="Max Clones"
                value={form.maxWholesaleClonesStr}
                onChange={(e) => {
                  setJustSaved(false);
                  setForm((prev) => ({
                    ...prev,
                    maxWholesaleClonesStr: e.target.value,
                  }));
                }}
                error={fieldErrors.maxWholesaleClones?.[0]}
                className="text-[16px] sm:text-[14px] tabular-nums"
              />
            </div>

            <div className="min-w-0">
              <FloatingLabelInput
                id={`${baseId}-grace`}
                type="number"
                inputMode="numeric"
                min="0"
                max="90"
                placeholder="Grace Period (days)"
                value={form.gracePeriodDaysStr}
                onChange={(e) => {
                  setJustSaved(false);
                  setForm((prev) => ({ ...prev, gracePeriodDaysStr: e.target.value }));
                }}
                error={fieldErrors.gracePeriodDays?.[0]}
                className="text-[16px] sm:text-[14px] tabular-nums"
              />
            </div>
          </div>

          <p className="dash-caption">
            Leave Max Products or Max Clones blank for unlimited capacity.
          </p>
        </div>

        <div className="md:col-span-5 rounded-[14px] bg-[var(--dash-surface-subtle)] px-4 py-1 divide-y divide-[var(--dash-border)] min-w-0">
          <ToggleRow
            label="Custom Domain"
            description="Allow storefront custom domain binding."
            checked={form.allowCustomDomain}
            onChange={(next) => {
              setJustSaved(false);
              setForm((prev) => ({ ...prev, allowCustomDomain: next }));
            }}
          />
          <ToggleRow
            label="Vendor Analytics"
            description="Unlock conversion & funnel analytics."
            checked={form.allowAnalytics}
            onChange={(next) => {
              setJustSaved(false);
              setForm((prev) => ({ ...prev, allowAnalytics: next }));
            }}
          />
          <ToggleRow
            label="Tier Active"
            description={
              isFree
                ? "Default tier cannot be deactivated."
                : "Available for merchant upgrades."
            }
            checked={isFree ? true : form.isActive}
            disabled={isFree}
            onChange={(next) => {
              setJustSaved(false);
              setForm((prev) => ({ ...prev, isActive: next }));
            }}
          />
        </div>
      </div>
    </SettingsCard>
  );
}

export function PlansSettingsTab({
  plans,
  onPlanChange,
}: PlansSettingsTabProps) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {plans.map((plan) => (
          <div
            key={`summary-${plan.tier}`}
            className="rounded-[16px] bg-[var(--dash-surface)] p-4 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="dash-item-title">{plan.displayName}</span>
              <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[10.5px] font-semibold tracking-[0.04em] bg-[var(--color-warm-sand)] text-[var(--color-hero-dark-orange)] tabular-nums">
                {plan.tier}
              </span>
            </div>
            <p className="text-[16px] font-semibold text-[var(--dash-ink)] tabular-nums">
              {formatKobo(plan.monthlyPriceKobo)}
              <span className="text-[12px] font-normal text-[var(--dash-ink-tertiary)]">
                /mo
              </span>
            </p>
            <p className="dash-caption tabular-nums">
              Products: {plan.maxProducts ?? "∞"} · Clones:{" "}
              {plan.maxWholesaleClones ?? "∞"}
            </p>
          </div>
        ))}
      </div>

      <div className="space-y-4">
        {plans.map((plan) => (
          <PlanTierCard
            key={plan.tier}
            plan={plan}
            onPlanChange={onPlanChange}
          />
        ))}
      </div>
    </div>
  );
}

export default PlansSettingsTab;
