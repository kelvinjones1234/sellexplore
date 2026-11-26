"use client";

import React, {
  useCallback,
  useEffect,
  useState,
  type ChangeEvent,
} from "react";
import Link from "next/link";
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  CameraIcon,
  CheckIcon,
  ChevronRightIcon,
  CopyIcon,
  CreditCardIcon,
  Loader2Icon,
  ShieldIcon,
  ShoppingCartIcon,
  StoreIcon,
  UsersIcon,
} from "@/src/components/icons";
import PageLoader from "@/src/components/PageLoader";
import ConfirmationModal from "@/src/components/ConfirmationModal";
import { useToast } from "@/src/context/ToastContext";
import {
  getStoreBrandingAction,
  setStoreMaintenanceModeAction,
  updateStoreBrandingAction,
} from "@/src/actions/storeDetails.actions";
import { getStoreDomain, getStoreUrl } from "@/src/lib/site";
import {
  CatalogErrorState,
  DashSwitch,
} from "../../product/components/CatalogPrimitives";

// Uploads an image file via the shared upload endpoint and returns its URL.
async function uploadFile(file: File): Promise<string> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch("/api/upload", {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data?.error || "Failed to upload image");
  }

  const data = await response.json();
  if (!data?.url) {
    throw new Error("Upload succeeded but no URL was returned");
  }
  return data.url;
}

interface SettingOption {
  icon?: React.ComponentType<
    React.SVGProps<SVGSVGElement> & { strokeWidth?: number | string }
  >;
  illustration?: string;
  title: string;
  description: string;
  action: string;
  link?: string;
}

const SETTINGS_OPTIONS: SettingOption[] = [
  {
    illustration: "/illustrations/customization.svg",
    title: "Storefront appearance",
    description:
      "Customize your storefront theme, sections, typography, and colors.",
    action: "Edit design",
    link: "/dashboard/store-settings/store-appearance/templates",
  },
  {
    illustration: "/illustrations/information.svg",
    title: "Store information",
    description:
      "Update your store name, business location, contact info, and socials.",
    action: "Manage details",
    link: "/dashboard/store-details",
  },
  {
    illustration: "/illustrations/payment.svg",
    title: "Payments & payouts",
    description:
      "Configure Paystack settlement, wallet settings, and withdrawal PIN.",
    action: "Payment settings",
    link: "/dashboard/payment",
  },
  {
    illustration: "/illustrations/location.svg",
    title: "Delivery areas",
    description: "Set delivery zones and flat shipping fees for checkout.",
    action: "Manage zones",
    link: "/dashboard/store-settings/delivery-areas",
  },
  {
    icon: UsersIcon,
    title: "Store managers",
    description: "Invite team members with scoped access to manage orders.",
    action: "Coming soon",
  },
  {
    icon: ShoppingCartIcon,
    title: "Checkout options",
    description:
      "Configure WhatsApp notifications, customer prompts, and pickup rules.",
    action: "Coming soon",
  },
];

export default function StoreSettingsPage() {
  const { showToast } = useToast();
  const [coverImage, setCoverImage] = useState<string | null>(null);
  const [profileImage, setProfileImage] = useState<string | null>(null);
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [slug, setSlug] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);

  const [refreshTick, setRefreshTick] = useState(0);
  const [loadedTick, setLoadedTick] = useState(-1);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [maintenanceModal, setMaintenanceModal] = useState<{
    open: boolean;
    enabling: boolean;
  }>({ open: false, enabling: false });
  const [isUpdatingMaintenance, setIsUpdatingMaintenance] = useState(false);

  const loading = loadedTick !== refreshTick;

  const retryFetch = useCallback(() => {
    setRefreshTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadBranding = async () => {
      try {
        const result = await getStoreBrandingAction();
        if (cancelled) return;
        if (!result.success || !result.store) {
          throw new Error(result.error || "Failed to load store branding.");
        }
        setSlug(result.store.slug);
        setProfileImage(result.store.logo ?? null);
        setCoverImage(result.store.coverImage ?? null);
        setMaintenanceMode(result.store.maintenanceMode);
        setLoadError(null);
      } catch (err: unknown) {
        if (cancelled) return;
        setLoadError(
          (err instanceof Error ? err.message : null) ||
            "Failed to load store data.",
        );
      } finally {
        if (!cancelled) {
          setLoadedTick(refreshTick);
        }
      }
    };
    void loadBranding();
    return () => {
      cancelled = true;
    };
  }, [refreshTick]);

  const handleConfirmMaintenance = async () => {
    const target = maintenanceModal.enabling;
    setIsUpdatingMaintenance(true);
    setMaintenanceModal((m) => ({ ...m, open: false }));

    const previous = maintenanceMode;
    setMaintenanceMode(target);

    try {
      const result = await setStoreMaintenanceModeAction(target);
      if (!result.success) {
        throw new Error(result.error || "Failed to update maintenance mode.");
      }
      showToast(
        "Success",
        target
          ? "Your storefront is now in maintenance mode."
          : "Your storefront is now live to customers.",
        "success",
      );
    } catch (err: unknown) {
      setMaintenanceMode(previous);
      showToast(
        "Error",
        err instanceof Error
          ? err.message
          : "Failed to update maintenance mode.",
        "error",
      );
    } finally {
      setIsUpdatingMaintenance(false);
    }
  };

  const handleImageUpload = async (
    event: ChangeEvent<HTMLInputElement>,
    type: "logo" | "cover_image",
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showToast("Error", "Please upload a valid image file.", "error");
      event.target.value = "";
      return;
    }

    if (type === "cover_image") {
      setIsUploadingCover(true);
    } else {
      setIsUploadingLogo(true);
    }

    try {
      const url = await uploadFile(file);
      const result =
        type === "cover_image"
          ? await updateStoreBrandingAction({ coverImage: url })
          : await updateStoreBrandingAction({ logo: url });

      if (!result.success || !result.store) {
        throw new Error(result.error || "Failed to save image");
      }

      if (type === "cover_image") {
        setCoverImage(url);
      } else {
        setProfileImage(url);
      }
      showToast(
        "Success",
        type === "cover_image"
          ? "Cover image updated successfully"
          : "Logo updated successfully",
        "success",
      );
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : `Failed to upload ${type === "logo" ? "logo" : "cover image"}`;
      showToast("Error", message, "error");
    } finally {
      if (type === "cover_image") {
        setIsUploadingCover(false);
      } else {
        setIsUploadingLogo(false);
      }
      event.target.value = "";
    }
  };

  const handleCopyStoreLink = async () => {
    if (!slug) return;
    try {
      await navigator.clipboard.writeText(getStoreUrl(slug));
      setCopiedLink(true);
      showToast("Success", "Store link copied to clipboard", "success");
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      showToast("Error", "Could not copy store link", "error");
    }
  };

  if (loading) {
    return <PageLoader message="Loading store settings..." />;
  }

  if (loadError) {
    return (
      <div className="mx-auto w-full max-w-[1160px] px-3 sm:px-6 lg:px-8 py-5 md:py-8">
        <div className="dash-card shadow-none overflow-hidden">
          <CatalogErrorState
            title="Could not load store settings"
            message={loadError}
            onRetry={retryFetch}
          />
        </div>
      </div>
    );
  }

  const storeDomain = slug ? getStoreDomain(slug) : getStoreDomain("store");

  return (
    <div className="mx-auto w-full max-w-[1160px] px-3 sm:px-6 lg:px-8 py-5 md:py-8 space-y-5">
      {/* Page Header */}
      <section className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3.5">
        <div className="min-w-0">
          <p className="dash-overline">Configuration</p>
          <h1 className="dash-title mt-1">Store settings</h1>
          <p className="dash-body-sm mt-1">
            Manage your storefront branding, domain link, delivery zones, and
            availability.
          </p>
        </div>
      </section>

      {/* Storefront Branding Card */}
      <section className="dash-card shadow-none overflow-hidden">
        <div className="relative h-36 sm:h-44 md:h-52 bg-[var(--dash-surface-subtle)] border-b border-[var(--dash-border)]">
          {coverImage ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={coverImage}
                alt="Store cover banner"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-black/10 to-transparent pointer-events-none" />
            </>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-[var(--dash-ink-muted)] px-4 text-center">
              <CameraIcon className="w-5 h-5" strokeWidth={1.5} />
              <span className="text-[12.5px] font-medium">
                Add a storefront cover banner
              </span>
            </div>
          )}

          {isUploadingCover && (
            <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
              <Loader2Icon className="w-5 h-5 text-white animate-spin" />
            </div>
          )}

          <label className="absolute bottom-3 right-3 h-8 px-3.5 rounded-full bg-[var(--dash-surface)]/95 backdrop-blur-sm border border-[var(--dash-border-strong)] text-[var(--dash-ink)] text-[12.5px] font-medium inline-flex items-center gap-1.5 hover:bg-[var(--dash-surface)] active:scale-[0.96] transition-[background-color,transform] duration-150 cursor-pointer">
            <CameraIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
            <span>
              {isUploadingCover
                ? "Uploading..."
                : coverImage
                  ? "Change cover"
                  : "Upload cover"}
            </span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleImageUpload(e, "cover_image")}
              disabled={isUploadingCover}
            />
          </label>
        </div>

        <div className="px-4 sm:px-5 pb-4 pt-3 flex flex-row sm:items-center justify-between gap-4">
          <div className="flex items-end sm:items-center gap-3.5 min-w-0">
            <div className="-mt-11 sm:-mt-12 relative shrink-0">
              <div className="w-20 h-20 rounded-full bg-[var(--dash-surface)] overflow-hidden flex items-center justify-center">
                {profileImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={profileImage}
                    alt="Store logo"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-[var(--dash-surface-subtle)] flex items-center justify-center">
                    <StoreIcon
                      className="w-7 h-7 text-[var(--dash-ink-muted)]"
                      strokeWidth={1.5}
                    />
                  </div>
                )}

                {isUploadingLogo && (
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center rounded-[12px]">
                    <Loader2Icon className="w-5 h-5 text-white animate-spin" />
                  </div>
                )}
              </div>

              <label
                className={`absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[var(--dash-brand)] hover:bg-[var(--dash-brand-hover)] text-[var(--dash-on-brand)] border-2 border-[var(--dash-surface)] flex items-center justify-center active:scale-[0.96] transition-[background-color,transform] duration-150 cursor-pointer ${
                  isUploadingLogo ? "opacity-60 pointer-events-none" : ""
                }`}
              >
                <CameraIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                <input
                  type="file"
                  accept="image/*"
                  aria-label="Change store logo"
                  className="hidden"
                  onChange={(e) => handleImageUpload(e, "logo")}
                  disabled={isUploadingLogo}
                />
              </label>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyStoreLink}
              disabled={!slug}
              className="dash-btn-secondary shadow-none h-8 px-3 text-[12.5px] inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              {copiedLink ? (
                <>
                  <CheckIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <CopyIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
                  <span>Copy link</span>
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Main 12-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column — Store Configuration */}
        <section className="lg:col-span-8 dash-card shadow-none overflow-hidden">
          <div className="px-4 md:px-5 py-4 border-b border-[var(--dash-border)]">
            <h2 className="dash-section-title">Store configuration</h2>
            <p className="dash-caption mt-0.5">
              Design, details, payments, and delivery zones
            </p>
          </div>

          <div className="divide-y divide-[var(--dash-border)]">
            {SETTINGS_OPTIONS.map((item) => {
              const Icon = item.icon;

              if (item.link) {
                return (
                  <Link
                    key={item.title}
                    href={item.link}
                    className="group flex items-center justify-between gap-4 px-4 md:px-5 py-4 hover:bg-[var(--dash-surface-subtle)] active:scale-[0.99] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--dash-brand)]"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="w-9 h-9 text-[var(--dash-ink-secondary)] overflow-hidden flex items-center justify-center shrink-0">
                        {item.illustration ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.illustration}
                            alt=""
                            aria-hidden="true"
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          Icon && <Icon className="w-4 h-4" strokeWidth={1.6} />
                        )}
                      </div>
                      <div className="min-w-0">
                        <h3 className="dash-item-title">{item.title}</h3>
                        <p className="dash-body-sm mt-0.5">
                          {item.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="hidden sm:inline text-[12.5px] font-medium text-[var(--dash-ink-tertiary)] group-hover:text-[var(--dash-brand)] transition-colors duration-150">
                        {item.action}
                      </span>
                      <ChevronRightIcon
                        className="w-4 h-4 text-[var(--dash-ink-muted)] group-hover:text-[var(--dash-brand)] transition-colors duration-150"
                        strokeWidth={1.6}
                      />
                    </div>
                  </Link>
                );
              }

              return (
                <div
                  key={item.title}
                  className="flex items-center justify-between gap-4 px-4 md:px-5 py-4 opacity-75"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-9 h-9 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[var(--dash-ink-muted)] overflow-hidden flex items-center justify-center shrink-0">
                      {item.illustration ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.illustration}
                          alt=""
                          aria-hidden="true"
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        Icon && <Icon className="w-4 h-4" strokeWidth={1.6} />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h3 className="dash-item-title">{item.title}</h3>
                      <p className="dash-body-sm mt-0.5">{item.description}</p>
                    </div>
                  </div>

                  <span className="px-2.5 py-0.5 rounded-full text-[11.5px] font-medium bg-[var(--dash-surface-inset)] text-[var(--dash-ink-tertiary)] border border-[var(--dash-border)] shrink-0">
                    {item.action}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right Column — Availability, Store Link & Plan */}
        <aside className="lg:col-span-4 space-y-5">
          {/* Store Availability (Maintenance Mode) */}
          <section className="dash-card shadow-none p-4 md:p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 flex items-center justify-center text-[var(--dash-ink-secondary)] shrink-0">
                  <ShieldIcon className="w-4 h-4" strokeWidth={1.6} />
                </div>
                <h2 className="dash-section-title truncate">
                  Store availability
                </h2>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-medium border shrink-0 ${
                  maintenanceMode
                    ? "text-[var(--dash-warning)] border-[var(--dash-warning)]/20"
                    : "text-[var(--dash-success)] border-[var(--dash-success-border)]"
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    maintenanceMode
                      ? "bg-[var(--dash-warning)]"
                      : "bg-[var(--dash-success)]"
                  }`}
                />
                {maintenanceMode ? "Offline" : "Live"}
              </span>
            </div>

            <p className="dash-body-sm mt-3">
              Temporarily take your storefront offline while making updates.
              Visitors see a maintenance page until you go live again.
            </p>

            <div className="mt-4 pt-3.5 border-t border-[var(--dash-border)] flex items-center justify-between gap-3">
              <span className="dash-caption">
                {isUpdatingMaintenance ? (
                  <span className="inline-flex items-center gap-1.5 text-[var(--dash-ink-tertiary)]">
                    <Loader2Icon className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving...</span>
                  </span>
                ) : maintenanceMode ? (
                  "Storefront is offline"
                ) : (
                  "Visible to customers"
                )}
              </span>

              <DashSwitch
                checked={maintenanceMode}
                disabled={isUpdatingMaintenance}
                ariaLabel="Toggle maintenance mode"
                onChange={() =>
                  setMaintenanceModal({
                    open: true,
                    enabling: !maintenanceMode,
                  })
                }
              />
            </div>
          </section>

          {/* Store Link & Subscription */}
          <section className="dash-card shadow-none divide-y divide-[var(--dash-border)]">
            <div className="p-4 md:p-5 space-y-3">
              <div>
                <h2 className="dash-section-title">Store link</h2>
                <p className="dash-caption mt-0.5">
                  Share this URL with your customers
                </p>
              </div>

              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)]">
                <a
                  href={slug ? getStoreUrl(slug) : "#"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[12.5px] font-medium text-[var(--dash-ink)] hover:text-[var(--dash-brand)] truncate transition-colors"
                >
                  {storeDomain}
                </a>
                <button
                  type="button"
                  onClick={handleCopyStoreLink}
                  disabled={!slug}
                  aria-label="Copy store link"
                  className="w-7 h-7 rounded-[7px] inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface)] transition-colors shrink-0 disabled:opacity-50"
                >
                  {copiedLink ? (
                    <CheckIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                  ) : (
                    <CopyIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
                  )}
                </button>
              </div>

              <Link
                href="/dashboard/store-details"
                className="w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-[10px] bg-[var(--dash-surface-subtle)] hover:bg-[var(--dash-surface-inset)] border border-[var(--dash-border)] text-[13px] font-medium text-[var(--dash-ink)] active:scale-[0.98] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
              >
                <span>Update store details</span>
                <ArrowRightIcon
                  className="w-4 h-4 text-[var(--dash-ink-tertiary)]"
                  strokeWidth={1.6}
                />
              </Link>
            </div>

            <div className="p-4 md:p-5 space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-[8px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] flex items-center justify-center text-[var(--dash-ink-secondary)] shrink-0">
                  <CreditCardIcon className="w-4 h-4" strokeWidth={1.6} />
                </div>
                <div className="min-w-0">
                  <h2 className="dash-section-title">Subscription</h2>
                  <p className="dash-caption">Basic plan</p>
                </div>
              </div>

              <Link
                href="/dashboard/subscription"
                className="w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-[10px] bg-[var(--dash-surface-subtle)] hover:bg-[var(--dash-surface-inset)] border border-[var(--dash-border)] text-[13px] font-medium text-[var(--dash-ink)] active:scale-[0.98] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
              >
                <span>Manage subscription</span>
                <ArrowRightIcon
                  className="w-4 h-4 text-[var(--dash-ink-tertiary)]"
                  strokeWidth={1.6}
                />
              </Link>
            </div>
          </section>
        </aside>
      </div>

      {/* Maintenance Mode Confirmation */}
      <ConfirmationModal
        isOpen={maintenanceModal.open}
        onClose={() => setMaintenanceModal((m) => ({ ...m, open: false }))}
        onConfirm={handleConfirmMaintenance}
        title={
          maintenanceModal.enabling
            ? "Turn on maintenance mode?"
            : "Turn off maintenance mode?"
        }
        description={
          maintenanceModal.enabling ? (
            <>
              Your storefront will go{" "}
              <span className="font-semibold text-[var(--dash-ink)]">
                offline
              </span>{" "}
              and visitors will see a maintenance page. Your products and orders
              stay intact, and you can still preview your store while signed in.
            </>
          ) : (
            <>
              Your storefront will become{" "}
              <span className="font-semibold text-[var(--dash-ink)]">live</span>{" "}
              and visible to customers again immediately.
            </>
          )
        }
        confirmText={
          maintenanceModal.enabling ? "Turn on maintenance" : "Go live"
        }
        cancelText="Cancel"
        confirmVariant={maintenanceModal.enabling ? "danger" : "brand"}
        isLoading={isUpdatingMaintenance}
        icon={<ShieldIcon className="w-5 h-5" />}
      />
    </div>
  );
}
