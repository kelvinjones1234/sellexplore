"use client";

import React, { useEffect, useState, ChangeEvent } from "react";

import {
  StoreIcon,
  CreditCardIcon,
  MapPinIcon,
  UsersIcon,
  ShoppingCartIcon,
  EditIcon,
  ExternalLinkIcon,
  ChevronDownIcon,
  CameraIcon,
} from "@/src/components/icons";

import Link from "next/link";
import PageLoader from "@/src/components/PageLoader";
import { PaletteIcon, Loader2 } from "lucide-react";
import { useToast } from "@/src/context/ToastContext";
import {
  getStoreBrandingAction,
  updateStoreBrandingAction,
} from "@/src/actions/storeDetails.actions";
import { getApexDomain } from "@/src/lib/site";

// ─── Image Upload Helper ───────────────────────────────────────────
// Uploads a file via the shared upload endpoint and returns its URL.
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

// ─── Component ───────────────────────────────────────────────────

export default function Main() {
  const { showToast } = useToast();
  const [coverImage, setCoverImage] = useState("/api/placeholder/1200/300");
  const [profileImage, setProfileImage] = useState("/api/placeholder/80/80");

  // Loading states
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // === Fetch Functions ===
  const fetchBranding = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await getStoreBrandingAction();
      if (!result.success || !result.store) {
        throw new Error(result.error || "Failed to load store branding.");
      }
      const { logo, coverImage } = result.store;
      if (logo) setProfileImage(logo);
      if (coverImage) setCoverImage(coverImage);
    } catch (err: unknown) {
      setError(
        (err instanceof Error ? err.message : null) ||
          "Failed to load store data.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBranding();
  }, []);

  // === Upload + Persist Function ===
  const handleImageUpload = async (
    event: ChangeEvent<HTMLInputElement>,
    type: "logo" | "cover_image",
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please upload an image file");
      return;
    }

    type === "cover_image"
      ? setIsUploadingCover(true)
      : setIsUploadingLogo(true);
    setError(null);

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
      setError(message);
      showToast("Error", message, "error");
    } finally {
      type === "cover_image"
        ? setIsUploadingCover(false)
        : setIsUploadingLogo(false);
      event.target.value = "";
    }
  };

  // === Settings Cards ===
  const settingsCards = [
    {
      icon: PaletteIcon, // PaletteIcon or LayoutIcon is recommended here instead of SettingsIcon
      title: "Storefront Appearance",
      description:
        "Storefront customisation, theme, and overall appearance.",
      action: "Edit Store Design",
      color: "var(--color-brand-primary)",
      link: "store-settings/store-appearance/templates",
    },
    {
      icon: StoreIcon,
      title: "Store Information",
      description:
        "Basic details, Location details, Social links and Extra info",
      action: "Manage Details",
      color: "var(--color-accent)",
      link: "/dashboard/store-details",
    },
    {
      icon: CreditCardIcon,
      title: "Payments",
      description: "Payment options, Direct checkout & Withdrawal settings",
      action: "Payment Settings",
      color: "var(--color-success)",
      link: "/dashboard/payment",
    },
    {
      icon: MapPinIcon,
      title: "Delivery Areas",
      description: "Set areas you want to with corresponding fees",
      action: "Manage Delivery Areas",
      color: "var(--color-success)",
      link: "store-settings/delivery-areas",
    },
    {
      icon: UsersIcon,
      title: "Store Managers",
      description: "Give other people access to manage your store",
      action: "Manage Settings",
      color: "var(--color-warning)",
      // link: "manage-users",
    },
    {
      icon: ShoppingCartIcon,
      title: "Checkout Options",
      description: "Configure Whatsapp numbers, Instagram, Delivery & Pickup",
      action: "Manage Checkout",
      color: "var(--color-danger)",
      link: "my-store/checkout-options",
    },
  ];

  // === UI States ===
  if (loading) {
    return <PageLoader message="Loading store data..." />;
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[var(--color-bg-primary)] flex items-center justify-center">
        <div className="text-center">
          <p className="text-[var(--color-danger)] mb-4">Error: {error}</p>
          <button
            onClick={fetchBranding}
            className="px-4 py-2 bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] rounded-lg hover:bg-[var(--color-brand-hover)]"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  // === Main Render ===
  return (
    <div className="min-h-screen bg-[var(--color-bg-primary)]">
      {/* Header */}
      <header className="bg-[var(--color-bg-primary)] py-3 px-4 sticky top-0 z-40 border-b border-[var(--color-border-default)]">
        <div className="flex items-center justify-between">
          <h1 className="font-semibold text-[var(--color-text-primary)]">
            My Store
          </h1>
          <div className="flex items-center gap-2">
            <span className="text-[var(--color-warning)]">⚡</span>
            <ChevronDownIcon className="w-4 h-4 text-[var(--color-text-muted)]" />
          </div>
        </div>
      </header>

      {/* Cover Section */}
      <div className="relative">
        <div
          className="h-48 md:h-64 lg:h-80 bg-cover bg-center"
          style={{ backgroundImage: `url(${coverImage})` }}
        >
          <div className="absolute inset-0 bg-black bg-opacity-40"></div>

          {isUploadingCover && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                <Loader2 className="w-6 h-6 text-white animate-spin" />
              </div>
            </div>
          )}

          {/* Cover Upload */}
          <label className="absolute bottom-4 right-4 bg-white bg-opacity-20 backdrop-blur-sm text-white px-3 py-2 rounded-lg text-sm font-medium hover:bg-opacity-30 flex items-center gap-2 cursor-pointer">
            <CameraIcon className="w-4 h-4" />
            {isUploadingCover ? "Uploading..." : "Change cover image"}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleImageUpload(e, "cover_image")}
              disabled={isUploadingCover}
            />
          </label>
        </div>

        {/* Profile Section */}
        <div className="absolute -bottom-10 left-4 md:left-8">
          <div className="relative">
            <div className="relative w-20 h-20 md:w-24 md:h-24">
              <img
                src={profileImage}
                alt="Store Profile"
                className="w-full h-full rounded-full border-4 border-[var(--color-bg-surface)] shadow-lg object-cover"
              />
              {isUploadingLogo && (
                <div className="absolute inset-0 rounded-full bg-black/40 flex items-center justify-center">
                  <Loader2 className="w-6 h-6 text-white animate-spin" />
                </div>
              )}
            </div>
            <label
              className={`absolute bottom-0 right-0 bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] p-1.5 rounded-full hover:bg-[var(--color-brand-hover)] cursor-pointer transition ${
                isUploadingLogo
                  ? "opacity-60 pointer-events-none"
                  : ""
              }`}
            >
              <EditIcon className="w-3 h-3" />
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleImageUpload(e, "logo")}
                disabled={isUploadingLogo}
              />
            </label>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="pt-16 pb-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6 px-4">
          {/* Right Column */}
          <div className="lg:col-span-1 order-1 lg:order-2">
            <h3 className="font-semibold text-[var(--color-text-primary)]">
              More Options
            </h3>
            <div className="border border-[var(--color-border-default)] rounded-2xl mt-6 bg-[var(--color-bg-surface)] shadow-xs">
              <div className="p-6">
                <h3 className="font-semibold text-sm mb-4 text-[var(--color-text-primary)]">
                  Store Link
                </h3>
                <div className="space-y-3">
                  <div>
                    <span className="text-xs font-medium bg-[var(--color-brand-light)] text-[var(--color-brand-dark)] px-2 py-1 rounded">
                      COPY LINK
                    </span>
                    <div className="mt-2 flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
                      <span>{getApexDomain()}/gents</span>
                      <ExternalLinkIcon className="w-3 h-3" />
                    </div>
                  </div>
                </div>
                <div className="mt-4 border-t border-[var(--color-border-strong)]">
                  <p className="text-xs text-[var(--color-text-secondary)] mb-2">
                    Eligible for custom links:
                  </p>
                  <button className="text-[var(--color-brand-primary)] text-xs font-medium hover:underline flex items-center gap-1">
                    Edit <EditIcon className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <div className="p-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-2 bg-[var(--color-success)] bg-opacity-10 rounded-lg">
                    <CreditCardIcon className="w-5 h-5 text-[var(--color-success)]" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-sm text-[var(--color-text-primary)]">
                      Subscription
                    </h3>
                    <p className="text-sm text-[var(--color-text-secondary)]">
                      Basic Plan
                    </p>
                  </div>
                </div>
                <button className="text-[var(--color-brand-primary)] text-xs font-medium hover:underline flex items-center gap-1">
                  Manage Subscription <ExternalLinkIcon className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>

          {/* Left Column */}
          <div className="lg:col-span-1 xl:col-span-2 order-2 lg:order-1">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6">
              <h2 className="font-semibold text-[var(--color-text-primary)]">
                Settings
              </h2>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 2xl:grid-cols-3">
              {settingsCards.map((card, index) => (
                <div
                  key={index}
                  className="p-6 bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-secondary)] border-l border-t border-[var(--color-border-default)] -mr-px -mb-px"
                >
                  <div className="flex items-start gap-4">
                    <div
                      className="p-2 rounded-lg"
                      style={{
                        backgroundColor: `${card.color}20`,
                        color: card.color,
                      }}
                    >
                      <card.icon className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-sm mb-2 text-[var(--color-text-primary)]">
                        {card.title}
                      </h3>
                      <p className="text-xs text-[var(--color-text-secondary)] mb-4 leading-relaxed">
                        {card.description}
                      </p>
                      {card.link ? (
                        <Link href={`${card.link}`}>
                          <button className="text-[var(--color-brand-primary)] text-xs font-medium hover:text-[var(--color-brand-hover)] flex items-center gap-1">
                            {card.action}
                            <ExternalLinkIcon className="w-3 h-3" />
                          </button>
                        </Link>
                      ) : (
                        <button
                          disabled
                          className="text-[var(--color-text-secondary)] text-xs font-medium opacity-50 cursor-not-allowed flex items-center gap-1"
                        >
                          {card.action}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
