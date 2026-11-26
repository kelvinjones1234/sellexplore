"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeftIcon,
  LinkIcon,
  MapPinIcon,
  StoreIcon,
} from "@/src/components/icons";
import FloatingLabelInput from "@/src/components/FloatingLabelInput";
import FloatingLabelTextarea from "@/src/components/FloatingLabelTextarea";
import PageLoader from "@/src/components/PageLoader";
import { useToast } from "@/src/context/ToastContext";
import {
  getStoreDetailsAction,
  updateStoreDetailsAction,
  type StoreDetailsData,
} from "@/src/actions/storeDetails.actions";
import { CatalogErrorState } from "../../product/components/CatalogPrimitives";

interface FormErrors {
  storeName?: string;
  phone?: string;
  contactEmail?: string;
  location?: string;
}

const SOCIAL_FIELDS: {
  key: keyof StoreDetailsData["socialLinks"];
  label: string;
}[] = [
  { key: "instagram", label: "Instagram" },
  { key: "facebook", label: "Facebook" },
  { key: "twitter", label: "X (Twitter)" },
  { key: "tiktok", label: "TikTok" },
  { key: "whatsapp", label: "WhatsApp" },
  { key: "youtube", label: "YouTube" },
  { key: "linkedin", label: "LinkedIn" },
];

const StoreDetailsPage = () => {
  const { showToast } = useToast();
  const [form, setForm] = useState<StoreDetailsData | null>(null);
  const [savedSnapshot, setSavedSnapshot] = useState<StoreDetailsData | null>(
    null,
  );
  const [errors, setErrors] = useState<FormErrors>({});
  const [refreshTick, setRefreshTick] = useState(0);
  const [loadedTick, setLoadedTick] = useState(-1);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const loading = loadedTick !== refreshTick;

  const retryFetch = useCallback(() => {
    setRefreshTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const fetchStoreDetails = async () => {
      try {
        const result = await getStoreDetailsAction();
        if (cancelled) return;
        if (!result.success) {
          setLoadError(result.error || "Failed to load store details.");
          return;
        }
        setForm(result.store);
        setSavedSnapshot(result.store);
        setLoadError(null);
        setHasUnsavedChanges(false);
      } catch (err: unknown) {
        if (cancelled) return;
        setLoadError(
          err instanceof Error ? err.message : "Failed to load store details.",
        );
      } finally {
        if (!cancelled) {
          setLoadedTick(refreshTick);
        }
      }
    };
    void fetchStoreDetails();
    return () => {
      cancelled = true;
    };
  }, [refreshTick]);

  const updateField = <K extends keyof StoreDetailsData>(
    key: K,
    value: StoreDetailsData[K],
  ) => {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
    setHasUnsavedChanges(true);
    if (
      key === "storeName" ||
      key === "phone" ||
      key === "contactEmail" ||
      key === "location"
    ) {
      setErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  };

  const updateSocial = (
    key: keyof StoreDetailsData["socialLinks"],
    value: string,
  ) => {
    setForm((prev) =>
      prev
        ? { ...prev, socialLinks: { ...prev.socialLinks, [key]: value } }
        : prev,
    );
    setHasUnsavedChanges(true);
  };

  const validate = (data: StoreDetailsData): FormErrors => {
    const errs: FormErrors = {};
    if (data.storeName.trim().length < 2) {
      errs.storeName = "Store name must be at least 2 characters";
    }
    if (!data.location.trim()) {
      errs.location = "Location is required";
    }
    if (data.phone.trim() && !/^[0-9+()\-\s]{7,20}$/.test(data.phone.trim())) {
      errs.phone = "Enter a valid phone number";
    }
    if (
      data.contactEmail.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.contactEmail.trim())
    ) {
      errs.contactEmail = "Enter a valid email address";
    }
    return errs;
  };

  const handleDiscard = () => {
    if (!savedSnapshot || saving) return;
    setForm(savedSnapshot);
    setErrors({});
    setHasUnsavedChanges(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;

    const errs = validate(form);
    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      showToast("Error", "Please fix the highlighted fields.", "error");
      return;
    }

    setSaving(true);
    try {
      const result = await updateStoreDetailsAction(form);
      if (!result.success) {
        showToast("Error", result.error, "error");
        return;
      }
      setForm(result.store);
      setSavedSnapshot(result.store);
      setHasUnsavedChanges(false);
      showToast("Success", "Store details saved successfully!", "success");
    } catch (err: unknown) {
      showToast(
        "Error",
        err instanceof Error ? err.message : "Failed to save store details",
        "error",
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <PageLoader message="Loading store details..." />;
  }

  if (loadError || !form) {
    return (
      <div className="mx-auto w-full max-w-[1160px] px-3 sm:px-6 lg:px-8 py-5 md:py-8">
        <div className="dash-card shadow-none overflow-hidden">
          <CatalogErrorState
            title="Could not load store details"
            message={loadError || "Unable to load store details."}
            onRetry={retryFetch}
          />
        </div>
      </div>
    );
  }

  const connectedSocials = SOCIAL_FIELDS.filter(({ key }) =>
    Boolean(form.socialLinks[key]?.trim()),
  ).length;

  return (
    <div className="mx-auto w-full max-w-[1160px] px-3 sm:px-6 lg:px-8 py-5 md:py-8 space-y-5">
      {/* Page Header */}
      <section className="space-y-3">
        <Link
          href="/dashboard/store-settings"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] transition-colors"
        >
          <ArrowLeftIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>Store settings</span>
        </Link>

        <div className="min-w-0">
          <h1 className="dash-title">Store details</h1>
          <p className="dash-body-sm mt-1">
            Manage your store bio, contact information, location, and social
            links.
          </p>
        </div>
      </section>

      {/* Main 12-Column Form Workspace */}
      <form
        id="store-details-form"
        onSubmit={handleSubmit}
        className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
      >
        {/* Left Column — Identity & Contact */}
        <div className="lg:col-span-8 space-y-5">
          {/* Basic Information & Story */}
          <section className="dash-card shadow-none overflow-hidden">
            <div className="px-4 md:px-5 py-4 border-b border-[var(--dash-border)] flex items-center gap-3">
              <div className="w-8 h-8 rounded-[8px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] flex items-center justify-center text-[var(--dash-ink-secondary)] shrink-0">
                <StoreIcon className="w-4 h-4" strokeWidth={1.6} />
              </div>
              <div className="min-w-0">
                <h2 className="dash-section-title">Basic information</h2>
                <p className="dash-caption mt-0.5">
                  Store name, short summary, and brand story
                </p>
              </div>
            </div>

            <div className="p-4 md:p-5 space-y-4">
              <FloatingLabelInput
                id="store-name"
                name="storeName"
                placeholder="Store name"
                aria-required="true"
                value={form.storeName}
                onChange={(e) => updateField("storeName", e.target.value)}
                error={errors.storeName}
              />

              <FloatingLabelTextarea
                id="store-description"
                name="description"
                rows={2}
                placeholder="Short description"
                value={form.description}
                onChange={(e) => updateField("description", e.target.value)}
              />

              <FloatingLabelTextarea
                id="store-about"
                name="about"
                rows={4}
                placeholder="About your store"
                value={form.about}
                onChange={(e) => updateField("about", e.target.value)}
              />
            </div>
          </section>

          {/* Contact & Location */}
          <section className="dash-card shadow-none overflow-hidden">
            <div className="px-4 md:px-5 py-4 border-b border-[var(--dash-border)] flex items-center gap-3">
              <div className="w-8 h-8 rounded-[8px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] flex items-center justify-center text-[var(--dash-ink-secondary)] shrink-0">
                <MapPinIcon className="w-4 h-4" strokeWidth={1.6} />
              </div>
              <div className="min-w-0">
                <h2 className="dash-section-title">Contact &amp; location</h2>
                <p className="dash-caption mt-0.5">
                  How customers reach and locate your store
                </p>
              </div>
            </div>

            <div className="p-4 md:p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FloatingLabelInput
                  id="store-phone"
                  name="phone"
                  type="tel"
                  placeholder="Phone number"
                  value={form.phone}
                  onChange={(e) => updateField("phone", e.target.value)}
                  error={errors.phone}
                />

                <FloatingLabelInput
                  id="store-email"
                  name="contactEmail"
                  type="email"
                  placeholder="Contact email"
                  value={form.contactEmail}
                  onChange={(e) => updateField("contactEmail", e.target.value)}
                  error={errors.contactEmail}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FloatingLabelInput
                  id="store-location"
                  name="location"
                  placeholder="Location / City"
                  aria-required="true"
                  value={form.location}
                  onChange={(e) => updateField("location", e.target.value)}
                  error={errors.location}
                />

                <FloatingLabelInput
                  id="store-address"
                  name="address"
                  placeholder="Street address (optional)"
                  value={form.address}
                  onChange={(e) => updateField("address", e.target.value)}
                />
              </div>
            </div>
          </section>
        </div>

        {/* Right Column — Social Links */}
        <aside className="lg:col-span-4 space-y-5">
          <section className="dash-card shadow-none overflow-hidden">
            <div className="px-4 md:px-5 py-4 border-b border-[var(--dash-border)] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-[8px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] flex items-center justify-center text-[var(--dash-ink-secondary)] shrink-0">
                  <LinkIcon className="w-4 h-4" strokeWidth={1.6} />
                </div>
                <h2 className="dash-section-title truncate">Social links</h2>
              </div>

              <span
                className={`px-2 py-0.5 rounded-full text-[11.5px] font-medium tabular-nums shrink-0 ${
                  connectedSocials > 0
                    ? "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)]"
                    : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-tertiary)]"
                }`}
              >
                {connectedSocials}/{SOCIAL_FIELDS.length}
              </span>
            </div>

            <div className="p-4 md:p-5 space-y-3.5">
              {SOCIAL_FIELDS.map(({ key, label }) => (
                <FloatingLabelInput
                  key={key}
                  id={`social-${key}`}
                  name={`social-${key}`}
                  type="url"
                  placeholder={`${label} (optional)`}
                  value={form.socialLinks[key] ?? ""}
                  onChange={(e) => updateSocial(key, e.target.value)}
                />
              ))}
            </div>
          </section>
        </aside>

        {/* Bottom Save Bar */}
        <div className="lg:col-span-12 dash-card shadow-none px-4 md:px-5 py-3.5 flex items-center justify-between gap-3">
          {hasUnsavedChanges ? (
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-[var(--dash-warning)] shrink-0" />
              <span className="text-[12.5px] font-medium text-[var(--dash-warning)] min-w-0">
                You have unsaved changes.
              </span>
            </div>
          ) : (
            <span className="dash-caption min-w-0">All changes are saved.</span>
          )}

          <div className="flex items-center justify-end gap-2 shrink-0">
            {hasUnsavedChanges && (
              <button
                type="button"
                onClick={handleDiscard}
                disabled={saving}
                className="dash-btn-secondary shadow-none h-9 px-3 sm:px-3.5 whitespace-nowrap disabled:opacity-50"
              >
                Discard
              </button>
            )}
            <button
              type="submit"
              disabled={saving || !hasUnsavedChanges}
              className="dash-btn-primary shadow-none h-9 px-3.5 sm:px-4 whitespace-nowrap disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save changes"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

export default StoreDetailsPage;
