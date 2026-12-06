"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { updateStoreAnalyticsPixelsAction } from "@/src/actions/analytics.actions";
import {
  ArrowUpRightIcon,
  CheckIcon,
  ChevronDownIcon,
  Loader2Icon,
  LockIcon,
  XIcon,
} from "@/src/components/icons";
import {
  validatePixelIds,
  type PixelIdsInput,
  type SanitizedPixelIds,
} from "@/src/lib/analytics/format";

const SUBSCRIPTION_HREF = "/dashboard/subscription";

type PixelFieldKey = keyof SanitizedPixelIds;

const PIXEL_FIELDS: Array<{
  key: PixelFieldKey;
  shortLabel: string;
  label: string;
  placeholder: string;
  helper: string;
  inputMode?: "numeric" | "text";
}> = [
  {
    key: "metaPixelId",
    shortLabel: "Meta",
    label: "Meta Pixel ID",
    placeholder: "123456789012345",
    helper: "10–20 digits",
    inputMode: "numeric",
  },
  {
    key: "tiktokPixelId",
    shortLabel: "TikTok",
    label: "TikTok Pixel ID",
    placeholder: "C1234567890ABCDEF",
    helper: "10–30 letters or digits",
    inputMode: "text",
  },
  {
    key: "ga4MeasurementId",
    shortLabel: "GA4",
    label: "GA4 Measurement ID",
    placeholder: "G-AB12CD34EF",
    helper: "Format: G-XXXXXXXXXX",
    inputMode: "text",
  },
];

function toDraft(pixels: SanitizedPixelIds): Record<PixelFieldKey, string> {
  return {
    metaPixelId: pixels.metaPixelId ?? "",
    tiktokPixelId: pixels.tiktokPixelId ?? "",
    ga4MeasurementId: pixels.ga4MeasurementId ?? "",
  };
}

export interface MarketingPixelsCardProps {
  initialPixels: SanitizedPixelIds;
  locked: boolean;
}

export function MarketingPixelsCard({
  initialPixels,
  locked,
}: MarketingPixelsCardProps) {
  const router = useRouter();
  const panelId = useId();

  const [expanded, setExpanded] = useState(false);
  const [saved, setSaved] = useState<SanitizedPixelIds>(initialPixels);
  const [draft, setDraft] = useState<Record<PixelFieldKey, string>>(() =>
    toDraft(initialPixels),
  );
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<PixelFieldKey, string>>
  >({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  if (locked) {
    return (
      <section
        id="ad-pixels"
        aria-label="Ad Pixels"
        className="scroll-mt-20 dash-card shadow-none border border-[#ebebeb] bg-[var(--dash-surface)] p-4 md:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 min-w-0"
      >
        <div className="flex items-start gap-3 min-w-0">
          <span className="w-10 h-10 rounded-[12px] border border-[#d6d4d2] bg-[var(--dash-surface-subtle)] inline-flex items-center justify-center text-[var(--dash-ink-secondary)] shrink-0">
            <LockIcon className="w-4 h-4 shrink-0" />
          </span>
          <div className="min-w-0 space-y-1">
            <h2 className="dash-section-title">
              Ad Pixels (Meta, TikTok, GA4)
            </h2>
            <p className="dash-body-sm">
              Forward storefront PageView, ViewContent, AddToCart,
              InitiateCheckout, and Purchase events to your ad accounts.
            </p>
          </div>
        </div>

        <Link
          href={SUBSCRIPTION_HREF}
          className="dash-btn-primary shadow-none min-h-[44px] sm:min-h-[40px] px-4 inline-flex items-center justify-center gap-1.5 shrink-0 self-start sm:self-auto"
        >
          <span>Upgrade to Grow</span>
          <ArrowUpRightIcon className="w-3.5 h-3.5 shrink-0" />
        </Link>
      </section>
    );
  }

  const activeCount = PIXEL_FIELDS.filter((f) => Boolean(saved[f.key])).length;
  const isDirty = PIXEL_FIELDS.some(
    (f) => draft[f.key].trim() !== (saved[f.key] ?? ""),
  );

  const handleFieldChange = (key: PixelFieldKey, value: string) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setSaveSuccess(false);
    setFormError(null);
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleClearField = (key: PixelFieldKey) => {
    handleFieldChange(key, "");
  };

  const handleDiscard = () => {
    setDraft(toDraft(saved));
    setFieldErrors({});
    setFormError(null);
    setSaveSuccess(false);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSaving) return;

    const payload: PixelIdsInput = {
      metaPixelId: draft.metaPixelId.trim() || null,
      tiktokPixelId: draft.tiktokPixelId.trim() || null,
      ga4MeasurementId: draft.ga4MeasurementId.trim() || null,
    };

    const validation = validatePixelIds(payload);
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      setFormError("Please fix the highlighted pixel ID format.");
      setSaveSuccess(false);
      return;
    }

    setIsSaving(true);
    setFieldErrors({});
    setFormError(null);
    setSaveSuccess(false);

    try {
      const result = await updateStoreAnalyticsPixelsAction(validation.values);
      if (result.success) {
        setSaved(result.pixels);
        setDraft(toDraft(result.pixels));
        setSaveSuccess(true);
        router.refresh();
      } else {
        if (result.fieldErrors) {
          setFieldErrors(result.fieldErrors);
        }
        setFormError(result.error);
      }
    } catch {
      setFormError("Could not save ad pixels right now. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section
      id="ad-pixels"
      aria-label="Ad Pixels"
      className="scroll-mt-20 dash-card shadow-none border border-[#ebebeb] bg-[var(--dash-surface)] p-4 md:p-5 space-y-3.5 min-w-0"
    >
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        aria-controls={panelId}
        className="w-full min-h-[44px] flex items-center justify-between gap-3 text-left rounded-[10px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
      >
        <div className="min-w-0 space-y-0.5">
          <h2 className="dash-section-title truncate">
            Ad Pixels (Meta, TikTok, GA4)
          </h2>
          <p className="dash-caption">
            Connect ad pixels to forward storefront events automatically.
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className={`hidden min-[400px]:inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-medium tabular-nums bg-[var(--dash-surface-subtle)] ${
              activeCount > 0
                ? "border-[#b8dccb] text-[var(--dash-success)]"
                : "border-[#ebebeb] text-[var(--dash-ink-tertiary)]"
            }`}
          >
            {activeCount} active
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-[#d6d4d2] bg-[var(--dash-surface)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--dash-ink)]">
            <span>{expanded ? "Close" : "Configure"}</span>
            <ChevronDownIcon
              className={`w-3.5 h-3.5 text-[var(--dash-ink-secondary)] shrink-0 transition-transform duration-150 ${
                expanded ? "rotate-180" : ""
              }`}
            />
          </span>
        </div>
      </button>

      {/* Always-visible status strip */}
      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
        {PIXEL_FIELDS.map((field) => {
          const isActive = Boolean(saved[field.key]);
          return (
            <span
              key={field.key}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                isActive
                  ? "border-[#b8dccb] bg-[var(--dash-surface)] text-[var(--dash-success)]"
                  : "border-[#ebebeb] bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-tertiary)]"
              }`}
            >
              <span
                aria-hidden="true"
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  isActive
                    ? "bg-[var(--dash-success)]"
                    : "bg-[var(--dash-ink-muted)]"
                }`}
              />
              <span>
                {field.shortLabel} · {isActive ? "Active" : "Not set"}
              </span>
            </span>
          );
        })}
      </div>

      {expanded && (
        <form
          id={panelId}
          onSubmit={handleSubmit}
          noValidate
          className="border-t border-[#ebebeb] pt-4 space-y-4 min-w-0"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 min-w-0">
            {PIXEL_FIELDS.map((field) => {
              const value = draft[field.key];
              const error = fieldErrors[field.key];
              const errorId = `${panelId}-${field.key}-error`;
              const helperId = `${panelId}-${field.key}-helper`;

              return (
                <div key={field.key} className="space-y-1.5 min-w-0">
                  <label
                    htmlFor={`${panelId}-${field.key}`}
                    className="dash-caption block text-[var(--dash-ink-secondary)]"
                  >
                    {field.label}
                  </label>

                  <div className="relative min-w-0">
                    <input
                      id={`${panelId}-${field.key}`}
                      type="text"
                      inputMode={field.inputMode}
                      autoComplete="off"
                      spellCheck={false}
                      value={value}
                      onChange={(e) =>
                        handleFieldChange(field.key, e.target.value)
                      }
                      placeholder={field.placeholder}
                      aria-invalid={Boolean(error)}
                      aria-describedby={error ? errorId : helperId}
                      className={`w-full min-h-[44px] rounded-[10px] border bg-[var(--dash-surface)] pl-3 pr-11 text-[16px] sm:text-[14px] text-[var(--dash-ink)] placeholder:text-[var(--dash-ink-muted)] tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] ${
                        error ? "border-[#c83232]" : "border-[#d6d4d2]"
                      }`}
                    />
                    {value.length > 0 && (
                      <button
                        type="button"
                        onClick={() => handleClearField(field.key)}
                        aria-label={`Clear ${field.label}`}
                        title={`Clear ${field.label}`}
                        className="absolute right-0.5 top-1/2 -translate-y-1/2 w-10 h-10 rounded-[8px] inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
                      >
                        <XIcon className="w-3.5 h-3.5 shrink-0" />
                      </button>
                    )}
                  </div>

                  {error ? (
                    <p
                      id={errorId}
                      role="alert"
                      className="text-[12px] text-[var(--dash-danger)]"
                    >
                      {error}
                    </p>
                  ) : (
                    <p id={helperId} className="dash-caption">
                      {field.helper}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {formError && (
            <p
              role="alert"
              className="rounded-[10px] border border-[#eabcbc] bg-[var(--dash-surface-subtle)] px-3 py-2 text-[12px] text-[var(--dash-danger)]"
            >
              {formError}
            </p>
          )}

          {saveSuccess && (
            <p
              role="status"
              className="rounded-[10px] border border-[#b8dccb] bg-[var(--dash-surface-subtle)] px-3 py-2 text-[12px] text-[var(--dash-success)] inline-flex items-center gap-1.5"
            >
              <CheckIcon className="w-3.5 h-3.5 shrink-0" />
              <span>Ad pixels saved and live on your storefront.</span>
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2">
            {isDirty && (
              <button
                type="button"
                onClick={handleDiscard}
                disabled={isSaving}
                className="dash-btn-secondary border border-[#d6d4d2] min-h-[44px] sm:min-h-[40px] px-4 disabled:opacity-60"
              >
                Discard
              </button>
            )}
            <button
              type="submit"
              disabled={!isDirty || isSaving}
              className="dash-btn-primary shadow-none min-h-[44px] sm:min-h-[40px] px-5 inline-flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSaving && (
                <Loader2Icon className="w-4 h-4 shrink-0 animate-spin" />
              )}
              <span>{isSaving ? "Saving..." : "Save pixels"}</span>
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
