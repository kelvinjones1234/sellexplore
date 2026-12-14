"use client";

import React, { useId, useMemo, useState } from "react";
import { useToast } from "@/src/context/toast-context";
import FloatingLabelInput from "@/src/components/floating-label-input";
import { ExploreGridIcon, LayersIcon } from "@/src/components/icons";
import { updateExploreWholesaleAction } from "../../actions";
import { formatKobo, type PlatformSettingsDTO } from "@/src/lib/platform-settings-shared";
import type { AdminSettingsFieldErrors } from "@/src/lib/validations/admin-settings";
import { SettingsCard } from "../SettingsCard";
import { StickySaveBar } from "../StickySaveBar";
import { ToggleRow } from "../ToggleRow";

export interface ExploreWholesaleTabProps {
  settings: PlatformSettingsDTO;
  onSettingsChange: (next: PlatformSettingsDTO) => void;
}

interface ExploreWholesaleFormState {
  hideEmptyStores: boolean;
  minProductsStr: string;
  inactiveDaysStr: string;
  enableWholesaleCloning: boolean;
  maxMarkupPctStr: string;
}

const SAMPLE_WHOLESALE_KOBO = 1_000_000; // ₦10,000

function toFormState(settings: PlatformSettingsDTO): ExploreWholesaleFormState {
  return {
    hideEmptyStores: settings.hideEmptyStores,
    minProductsStr: String(settings.minProductsForExplore),
    inactiveDaysStr: String(settings.inactiveStoreHideDays),
    enableWholesaleCloning: settings.enableWholesaleCloning,
    maxMarkupPctStr: String(settings.maxWholesaleMarkupPct),
  };
}

function parseIntField(raw: string): number {
  const trimmed = raw.trim();
  if (trimmed === "") return NaN;
  const n = Number(trimmed);
  return Number.isInteger(n) ? n : NaN;
}

export function ExploreWholesaleTab({
  settings,
  onSettingsChange,
}: ExploreWholesaleTabProps) {
  const { showToast } = useToast();
  const baseId = useId();
  const [form, setForm] = useState<ExploreWholesaleFormState>(() =>
    toFormState(settings),
  );
  const [fieldErrors, setFieldErrors] = useState<AdminSettingsFieldErrors>({});
  const [isSaving, setIsSaving] = useState(false);

  const minProducts = parseIntField(form.minProductsStr);
  const inactiveDays = parseIntField(form.inactiveDaysStr);
  const maxMarkupPct = parseIntField(form.maxMarkupPctStr);

  const changedCount = useMemo(() => {
    let count = 0;
    if (form.hideEmptyStores !== settings.hideEmptyStores) count += 1;
    if (minProducts !== settings.minProductsForExplore) count += 1;
    if (inactiveDays !== settings.inactiveStoreHideDays) count += 1;
    if (form.enableWholesaleCloning !== settings.enableWholesaleCloning) count += 1;
    if (maxMarkupPct !== settings.maxWholesaleMarkupPct) count += 1;
    return count;
  }, [
    form.hideEmptyStores,
    form.enableWholesaleCloning,
    minProducts,
    inactiveDays,
    maxMarkupPct,
    settings,
  ]);

  const isDirty = changedCount > 0;

  const preview = useMemo(() => {
    const pct = Number.isFinite(maxMarkupPct)
      ? Math.min(Math.max(maxMarkupPct, 0), 1000)
      : 0;
    const maxRetailKobo = Math.round(SAMPLE_WHOLESALE_KOBO * (1 + pct / 100));
    return { pct, maxRetailKobo };
  }, [maxMarkupPct]);

  const handleDiscard = () => {
    setForm(toFormState(settings));
    setFieldErrors({});
  };

  const handleSave = async () => {
    const localErrors: AdminSettingsFieldErrors = {};
    if (!Number.isInteger(minProducts)) {
      localErrors.minProductsForExplore = ["Enter a whole number between 1 and 50."];
    }
    if (!Number.isInteger(inactiveDays)) {
      localErrors.inactiveStoreHideDays = ["Enter 0 (off) or a whole number 7–365."];
    }
    if (!Number.isInteger(maxMarkupPct)) {
      localErrors.maxWholesaleMarkupPct = ["Enter a whole number between 10 and 1000."];
    }
    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      showToast(
        "Invalid settings",
        "Please fix the highlighted Explore & Wholesale fields.",
        "error",
      );
      return;
    }

    setIsSaving(true);
    setFieldErrors({});
    try {
      const res = await updateExploreWholesaleAction({
        hideEmptyStores: form.hideEmptyStores,
        minProductsForExplore: minProducts,
        inactiveStoreHideDays: inactiveDays,
        enableWholesaleCloning: form.enableWholesaleCloning,
        maxWholesaleMarkupPct: maxMarkupPct,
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
          "Explore & Wholesale saved",
          "Directory and wholesale cloning rules updated.",
          "success",
        );
      } else {
        showToast(
          "No changes",
          "Explore & Wholesale settings are already up to date.",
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
        icon={<ExploreGridIcon className="w-4 h-4" strokeWidth={1.75} />}
        title="Explore Directory Rules"
        description="Control storefront eligibility thresholds on /explore."
      >
        <div className="space-y-4">
          <div className="border-b border-[var(--dash-border)] pb-2">
            <ToggleRow
              label="Hide zero-product stores"
              description="Excludes stores with 0 published products from public Explore discovery."
              checked={form.hideEmptyStores}
              onChange={(next) =>
                setForm((prev) => ({ ...prev, hideEmptyStores: next }))
              }
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="min-w-0">
              <FloatingLabelInput
                id={`${baseId}-min-prod`}
                type="number"
                inputMode="numeric"
                min="1"
                max="50"
                placeholder="Min Products for /explore"
                value={form.minProductsStr}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, minProductsStr: e.target.value }))
                }
                error={fieldErrors.minProductsForExplore?.[0]}
                className="text-[16px] sm:text-[14px] tabular-nums"
              />
              <p className="dash-caption mt-1.5 tabular-nums">
                Allowed range: 1 – 50 products.
              </p>
            </div>

            <div className="min-w-0">
              <FloatingLabelInput
                id={`${baseId}-inactive`}
                type="number"
                inputMode="numeric"
                min="0"
                max="365"
                placeholder="Auto-hide Inactive Stores (days)"
                value={form.inactiveDaysStr}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, inactiveDaysStr: e.target.value }))
                }
                error={fieldErrors.inactiveStoreHideDays?.[0]}
                className="text-[16px] sm:text-[14px] tabular-nums"
              />
              <p className="dash-caption mt-1.5 tabular-nums">
                0 = disabled, or 7 – 365 days without activity.
              </p>
            </div>
          </div>
        </div>
      </SettingsCard>

      <SettingsCard
        icon={<LayersIcon className="w-4 h-4" strokeWidth={1.75} />}
        title="Wholesale Cloning Controls"
        description="Global catalog cloning switch and reseller retail markup ceiling."
      >
        <div className="space-y-4">
          <div className="border-b border-[var(--dash-border)] pb-2">
            <ToggleRow
              label="Enable wholesale product cloning"
              description="Allows approved resellers to clone products from wholesale suppliers."
              checked={form.enableWholesaleCloning}
              onChange={(next) =>
                setForm((prev) => ({ ...prev, enableWholesaleCloning: next }))
              }
            />
          </div>

          {!form.enableWholesaleCloning && (
            <div className="rounded-[12px] bg-[var(--dash-warning-soft)] text-[var(--dash-warning)] px-3.5 py-2.5 text-[12.5px]">
              Wholesale cloning is switched off. Existing reseller catalogs remain live,
              but new clones are blocked.
            </div>
          )}

          <div className="max-w-xs">
            <FloatingLabelInput
              id={`${baseId}-markup`}
              type="number"
              inputMode="numeric"
              min="10"
              max="1000"
              placeholder="Max Markup Cap (%)"
              value={form.maxMarkupPctStr}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, maxMarkupPctStr: e.target.value }))
              }
              error={fieldErrors.maxWholesaleMarkupPct?.[0]}
              className="text-[16px] sm:text-[14px] tabular-nums"
            />
            <p className="dash-caption mt-1.5 tabular-nums">
              Allowed range: 10% – 1,000%.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 rounded-[14px] bg-[var(--color-warm-sand)] p-3.5">
            <div className="rounded-[12px] bg-[var(--dash-surface)] p-3.5">
              <p className="dash-caption">Wholesale base</p>
              <p className="text-[14px] font-semibold text-[var(--dash-ink)] tabular-nums mt-0.5">
                ₦10,000
              </p>
            </div>
            <div className="rounded-[12px] bg-[var(--dash-surface)] p-3.5">
              <p className="dash-caption">Max markup</p>
              <p className="text-[14px] font-semibold text-[var(--dash-ink)] tabular-nums mt-0.5">
                +{preview.pct}%
              </p>
            </div>
            <div className="rounded-[12px] bg-[var(--dash-surface)] p-3.5">
              <p className="dash-caption">Max retail price</p>
              <p className="text-[14px] font-semibold text-[var(--dash-brand)] tabular-nums mt-0.5">
                {formatKobo(preview.maxRetailKobo)}
              </p>
            </div>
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
    </div>
  );
}

export default ExploreWholesaleTab;
