"use client";

import React, { useState, useEffect } from "react";
import { AlertCircleIcon, ChevronDownIcon, FileTextIcon, LinkIcon, Loader2Icon, MapPinIcon, PhoneIcon, StoreIcon } from "@/src/components/icons";
import FloatingLabelInput from "@/src/components/FloatingLabelInput";
import Link from "next/link";
import FloatingLabelTextarea from "@/src/components/FloatingLabelTextarea";
import PageLoader from "@/src/components/PageLoader";
import { useToast } from "@/src/context/ToastContext";
import {
  getStoreDetailsAction,
  updateStoreDetailsAction,
  type StoreDetailsData,
} from "@/src/actions/storeDetails.actions";

// --- Interfaces ---
interface FormErrors {
  storeName?: string;
  phone?: string;
  contactEmail?: string;
  location?: string;
}

const socialFields: {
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

// --- Main Component ---
const StoreDetailsPage = () => {
  const { showToast } = useToast();
  const [form, setForm] = useState<StoreDetailsData | null>(null);
  const [errors, setErrors] = useState<FormErrors>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const [isBasicOpen, setIsBasicOpen] = useState(true);
  const [isAboutOpen, setIsAboutOpen] = useState(true);
  const [isContactOpen, setIsContactOpen] = useState(true);
  const [isLocationOpen, setIsLocationOpen] = useState(true);
  const [isSocialOpen, setIsSocialOpen] = useState(true);

  useEffect(() => {
    const fetchStoreDetails = async () => {
      try {
        setLoading(true);
        const result = await getStoreDetailsAction();
        if (!result.success) {
          showToast("Error", result.error, "error");
          return;
        }
        setForm(result.store);
      } catch (err: unknown) {
        showToast(
          "Error",
          err instanceof Error ? err.message : "Failed to load store details",
          "error",
        );
      } finally {
        setLoading(false);
      }
    };
    fetchStoreDetails();
  }, [showToast]);

  const updateField = <K extends keyof StoreDetailsData>(
    key: K,
    value: StoreDetailsData[K],
  ) => {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
    setHasUnsavedChanges(true);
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

  const handleSave = async () => {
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

  if (loading || !form) {
    return <PageLoader message="Loading store details..." />;
  }

  const sectionHeader = (
    title: string,
    isOpen: boolean,
    onToggle: () => void,
    Icon: React.ComponentType<{ className?: string }>,
  ) => (
    <button
      onClick={onToggle}
      className="w-full text-left text-sm py-3 text-[var(--color-text-primary)] font-semibold flex justify-between items-center cursor-pointer"
    >
      <span className="flex items-center gap-2">
        <Icon className="w-5 h-5 text-[var(--color-text-secondary)]" />
        {title}
      </span>
      <ChevronDownIcon
        className={`w-5 h-5 transition-transform ${isOpen ? "rotate-180" : ""}`}
      />
    </button>
  );

  const socialInputValue = (key: keyof StoreDetailsData["socialLinks"]) =>
    form.socialLinks[key] ?? "";

  return (
    <div className="min-h-screen bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)] flex flex-col">
      <header className="sticky top-0 bg-[var(--color-bg-surface)] border-b border-[var(--color-border-default)] px-4 py-3 z-50">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
            <Link href="/dashboard">
              <span className="font-medium text-[var(--color-brand-primary)] hover:text-[var(--color-brand-hover)] transition-colors">
                Dashboard
              </span>
            </Link>
            <span>›</span>
            <span>Store Details</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[var(--color-warning)]">⚡</span>
            <ChevronDownIcon className="w-4 h-4 text-[var(--color-text-muted)]" />
          </div>
        </div>
      </header>
      <main className="flex-1 pb-12">
        <div className="max-w-xl mx-auto py-6 px-4 sm:py-8">
          <div className="text-center mt-6 mb-4">
            <h2 className="font-semibold text-[var(--color-text-primary)]">
              Store Details
            </h2>
            <p className="text-xs text-[var(--color-text-secondary)] mt-1">
              Location, social links, and everything about your store.
            </p>
          </div>

          <div className="mt-4 flex flex-col gap-4">
            {/* Basic Information */}
            <div>
              {sectionHeader(
                "Basic Information",
                isBasicOpen,
                () => setIsBasicOpen(!isBasicOpen),
                StoreIcon,
              )}
              {isBasicOpen && (
                <div className="py-2 space-y-3">
                  <FloatingLabelInput
                    name="storeName"
                    placeholder="Store Name"
                    value={form.storeName}
                    onChange={(e) => updateField("storeName", e.target.value)}
                  />
                  {errors.storeName && (
                    <p className="text-xs text-[var(--color-danger)] mt-1 flex items-center gap-1">
                      <AlertCircleIcon className="w-3 h-3" />
                      {errors.storeName}
                    </p>
                  )}
                  <FloatingLabelTextarea
                    name="description"
                    placeholder="Short Description"
                    value={form.description}
                    onChange={(e) => updateField("description", e.target.value)}
                  />
                </div>
              )}
            </div>

            {/* About Store */}
            <div>
              {sectionHeader(
                "About Store",
                isAboutOpen,
                () => setIsAboutOpen(!isAboutOpen),
                FileTextIcon,
              )}
              {isAboutOpen && (
                <div className="py-2">
                  <FloatingLabelTextarea
                    name="about"
                    placeholder="Tell customers about your store..."
                    value={form.about}
                    onChange={(e) => updateField("about", e.target.value)}
                  />
                </div>
              )}
            </div>

            {/* Contact */}
            <div>
              {sectionHeader(
                "Contact Information",
                isContactOpen,
                () => setIsContactOpen(!isContactOpen),
                PhoneIcon,
              )}
              {isContactOpen && (
                <div className="py-2 space-y-3">
                  <FloatingLabelInput
                    name="phone"
                    type="tel"
                    placeholder="Phone Number"
                    value={form.phone}
                    onChange={(e) => updateField("phone", e.target.value)}
                  />
                  {errors.phone && (
                    <p className="text-xs text-[var(--color-danger)] mt-1 flex items-center gap-1">
                      <AlertCircleIcon className="w-3 h-3" />
                      {errors.phone}
                    </p>
                  )}
                  <FloatingLabelInput
                    name="contactEmail"
                    type="email"
                    placeholder="Contact Email"
                    value={form.contactEmail}
                    onChange={(e) =>
                      updateField("contactEmail", e.target.value)
                    }
                  />
                  {errors.contactEmail && (
                    <p className="text-xs text-[var(--color-danger)] mt-1 flex items-center gap-1">
                      <AlertCircleIcon className="w-3 h-3" />
                      {errors.contactEmail}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Location */}
            <div>
              {sectionHeader(
                "Location",
                isLocationOpen,
                () => setIsLocationOpen(!isLocationOpen),
                MapPinIcon,
              )}
              {isLocationOpen && (
                <div className="py-2 space-y-3">
                  <FloatingLabelInput
                    name="location"
                    placeholder="Location / City"
                    value={form.location}
                    onChange={(e) => updateField("location", e.target.value)}
                  />
                  {errors.location && (
                    <p className="text-xs text-[var(--color-danger)] mt-1 flex items-center gap-1">
                      <AlertCircleIcon className="w-3 h-3" />
                      {errors.location}
                    </p>
                  )}
                  <FloatingLabelInput
                    name="address"
                    placeholder="Street Address (Optional)"
                    value={form.address}
                    onChange={(e) => updateField("address", e.target.value)}
                  />
                </div>
              )}
            </div>

            {/* Social Links */}
            <div>
              {sectionHeader(
                "Social Links",
                isSocialOpen,
                () => setIsSocialOpen(!isSocialOpen),
                LinkIcon,
              )}
              {isSocialOpen && (
                <div className="py-2 space-y-3">
                  {socialFields.map(({ key, label }) => (
                    <FloatingLabelInput
                      key={key}
                      name={`social-${key}`}
                      type="url"
                      placeholder={`${label} (Optional)`}
                      value={socialInputValue(key)}
                      onChange={(e) => updateSocial(key, e.target.value)}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <div className="sticky bottom-0 bg-[var(--color-bg-surface)] border-t border-[var(--color-border-default)] py-4 px-6 z-10">
        <div className="max-w-xl mx-auto flex justify-between items-center">
          <span className="text-[11px] text-[var(--color-text-muted)]">
            Unsaved changes will be lost.
          </span>
          <button
            className="flex items-center gap-2 px-4 py-2.5 bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] rounded-lg text-sm font-medium hover:bg-[var(--color-brand-hover)] transition-colors cursor-pointer disabled:opacity-70"
            onClick={handleSave}
            disabled={saving || !hasUnsavedChanges}
          >
            {saving && <Loader2Icon className="w-4 h-4 animate-spin" />}
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default StoreDetailsPage;
