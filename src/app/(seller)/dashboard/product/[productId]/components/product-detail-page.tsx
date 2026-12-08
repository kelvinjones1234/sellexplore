"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircleIcon,
  CalendarIcon,
  CheckIcon,
  CheckCircle2Icon,
  CircleOffIcon,
  ClockIcon,
  CopyIcon,
  EditIcon,
  ExternalLinkIcon,
  ImageIcon,
  InfoIcon,
  LayersIcon,
  MessageCircleIcon,
  TagIcon,
  Trash2Icon,
} from "@/src/components/icons";
import DashboardPageHeader from "@/src/app/(seller)/components/dashboard-page-header";
import {
  deleteProductAction,
  getProductByIdAction,
  updateProductAction,
} from "@/src/actions/manage-product.actions";
import { getPaginatedCategoriesAction } from "@/src/actions/category.actions";
import { useToast } from "@/src/context/toast-context";
import { getProductUrl } from "@/src/lib/site";
import { buildProductWhatsAppShareUrl } from "@/src/lib/whatsapp";
import PageLoader from "@/src/components/page-loader";
import ConfirmationModal from "@/src/components/confirmation-modal";
import EditProductModal from "@/src/app/(seller)/dashboard/product/components/edit-product-modal";
import { Category, Product } from "@/src/app/(seller)/dashboard/product/product.types";

function formatPrice(value: string | number, currency = "NGN") {
  const numeric = typeof value === "string" ? parseFloat(value) : value;
  if (isNaN(numeric)) return `${currency} 0.00`;
  return `${currency} ${numeric.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(date: string | Date) {
  return new Date(date).toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "numeric",
    hour12: true,
  });
}

function formatShortDate(date: string | Date) {
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function parseOption(raw: string): { name: string; price: string | null } {
  if (!raw.includes(":")) return { name: raw, price: null };
  const [name, price] = raw.split(":");
  return { name: name || "", price: price || null };
}

function countOptionValues(options: Product["options"]) {
  return options.reduce((sum, opt) => sum + (opt.options?.length || 0), 0);
}

const DetailRow = ({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<
    React.SVGProps<SVGSVGElement> & { strokeWidth?: number | string }
  >;
  label: string;
  value: React.ReactNode;
}) => (
  <div className="flex items-start gap-3 py-3">
    <Icon
      className="w-4 h-4 text-[var(--dash-ink-muted)] mt-0.5 shrink-0"
      strokeWidth={1.6}
    />
    <div className="min-w-0 flex-1">
      <p className="text-[12px] font-medium text-[var(--dash-ink-tertiary)]">
        {label}
      </p>
      <div className="text-[13.5px] font-medium text-[var(--dash-ink)] mt-0.5 break-words">
        {value}
      </div>
    </div>
  </div>
);

const ProductDetailPage: React.FC<{ productId: string }> = ({ productId }) => {
  const router = useRouter();
  const { showToast } = useToast();
  const [product, setProduct] = useState<Product | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [activeImage, setActiveImage] = useState<string | null>(null);

  const [categories, setCategories] = useState<Category[]>([]);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [copiedProductLink, setCopiedProductLink] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const requestKey = productId;
  const loading = Boolean(productId) && loadedKey !== requestKey;

  useEffect(() => {
    if (!productId) return;
    let active = true;
    const run = async () => {
      try {
        const data = await getProductByIdAction(productId);
        if (!active) return;
        setProduct(data as unknown as Product);
        setError(null);
      } catch (err: unknown) {
        if (!active) return;
        setError(
          (err instanceof Error ? err.message : null) ||
            "Failed to fetch product details",
        );
      } finally {
        if (active) setLoadedKey(requestKey);
      }
    };
    run();
    return () => {
      active = false;
    };
  }, [productId, requestKey]);

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const data = await getPaginatedCategoriesAction(1, "", 100);
        setCategories((data.results as unknown as Category[]) || []);
      } catch (err: unknown) {
        console.error("Failed to fetch categories:", err);
      }
    };
    fetchCategories();
  }, []);

  const handleSaveProduct = async (
    updatedProduct: Product,
    newFiles: File[],
  ) => {
    setIsSaving(true);
    setError(null);

    const editableProduct = updatedProduct as Product & {
      thumbnailIndex?: number;
      deletedImageIds?: string[];
    };

    try {
      const formData = new FormData();

      formData.append("id", updatedProduct.id);
      formData.append("name", updatedProduct.name);

      if (updatedProduct.description) {
        formData.append("description", updatedProduct.description);
      }
      formData.append("price", updatedProduct.price.toString());
      formData.append("quantity", updatedProduct.quantity.toString());
      formData.append("availability", updatedProduct.availability.toString());

      if (updatedProduct.discountPrice) {
        formData.append(
          "discountPrice",
          updatedProduct.discountPrice.toString(),
        );
      }
      if (updatedProduct.extraInfo) {
        formData.append("extraInfo", updatedProduct.extraInfo);
      }
      formData.append("categoryId", updatedProduct.categoryId);

      if (editableProduct.thumbnailIndex !== undefined) {
        formData.append(
          "thumbnailIndex",
          editableProduct.thumbnailIndex.toString(),
        );
      }

      if (
        editableProduct.deletedImageIds &&
        editableProduct.deletedImageIds.length > 0
      ) {
        formData.append(
          "deletedImageIds",
          JSON.stringify(editableProduct.deletedImageIds),
        );
      }

      const uploadedUrls: string[] = [];
      if (newFiles.length > 0) {
        for (const file of newFiles) {
          const uploadFormData = new FormData();
          uploadFormData.append("file", file);

          const response = await fetch("/api/upload", {
            method: "POST",
            body: uploadFormData,
          });

          if (!response.ok) {
            throw new Error(`Failed to upload image: ${file.name}`);
          }

          const data = await response.json();
          if (data.url) {
            uploadedUrls.push(data.url);
          }
        }
      }

      uploadedUrls.forEach((url) => {
        formData.append("newImageUrls", url);
      });

      const completeUpdatedProduct = await updateProductAction(formData);

      setProduct(completeUpdatedProduct as unknown as Product);
      setActiveImage(null);
      setIsEditModalOpen(false);
      showToast("Success", "Product updated successfully", "success");
    } catch (err: unknown) {
      const errorMessage =
        err instanceof Error
          ? err.message
          : "Failed to save product. Please try again.";
      showToast("Error", errorMessage, "error");
      console.error("Error saving product:", err);
    } finally {
      setIsSaving(false);
    }
  };

  const closeDeleteModal = () => {
    if (isDeleting) return;
    setIsDeleteModalOpen(false);
    setDeleteError(null);
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await deleteProductAction(productId);
      showToast("Deleted", "Product deleted successfully", "success");
      router.push("/dashboard/product");
    } catch (err: unknown) {
      setDeleteError(
        (err instanceof Error ? err.message : null) ||
          "Failed to delete product",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const sortedImages = useMemo(() => {
    if (!product?.images?.length) return [];
    return [...product.images].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }, [product]);

  const mainImage =
    activeImage ??
    sortedImages.find((img) => img.isThumbnail)?.url ??
    sortedImages[0]?.url ??
    null;

  if (loading) {
    return <PageLoader message="Loading product..." />;
  }

  if (!product || error) {
    return (
      <div className="mx-auto w-full max-w-[1040px] px-3 sm:px-6 lg:px-8 py-6 md:py-10">
        <div className="dash-card shadow-none p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-full bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] flex items-center justify-center shrink-0">
              <AlertCircleIcon className="w-5 h-5" strokeWidth={1.6} />
            </div>
            <div>
              <h1 className="dash-section-title">Product not found</h1>
              <p className="dash-body-sm mt-1">
                {error ||
                  "This product doesn't exist or may have been removed."}
              </p>
            </div>
          </div>
          <Link
            href="/dashboard/product"
            className="dash-btn-secondary h-9 px-4 inline-flex items-center justify-center shrink-0"
          >
            Back to products
          </Link>
        </div>
      </div>
    );
  }

  const priceNum = Number(product.price);
  const discountNum =
    product.discountPrice != null && product.discountPrice !== ""
      ? Number(product.discountPrice)
      : 0;
  const hasDiscount = discountNum > 0 && discountNum < priceNum;
  const discountPercent =
    hasDiscount && priceNum > 0
      ? Math.round(((priceNum - discountNum) / priceNum) * 100)
      : null;
  const effectivePrice = hasDiscount ? discountNum : priceNum;
  const isAdminUnlisted = Boolean(product.adminUnlistedAt);
  const isAvailable = !isAdminUnlisted && product.availability;
  const optionCount = countOptionValues(product.options);
  const qty = Number(product.quantity);
  const isLowStock = qty > 0 && qty <= 5;
  const publicProductUrl =
    product.storeSlug && product.slug
      ? getProductUrl(product.storeSlug, product.slug)
      : null;
  const whatsappShareUrl = publicProductUrl
    ? buildProductWhatsAppShareUrl({
        productName: product.name,
        storeName: product.storeName || product.storeSlug || "our store",
        productUrl: publicProductUrl,
        priceFormatted: formatPrice(effectivePrice),
      })
    : null;

  const handleCopyProductLink = async () => {
    if (!publicProductUrl) return;
    try {
      await navigator.clipboard.writeText(publicProductUrl);
      setCopiedProductLink(true);
      showToast("Link copied", "Product link copied to clipboard", "success");
      window.setTimeout(() => setCopiedProductLink(false), 2000);
    } catch {
      showToast("Copy failed", "Could not copy product link", "error");
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto px-3 sm:px-6 py-4 md:py-7 space-y-4 md:space-y-5">
      <DashboardPageHeader
        title={product.name}
        backHref="/dashboard/product"
        backLabel="Back to products"
        mobileInlineActions
        meta={
          <div className="flex items-center gap-x-2.5 gap-y-1.5 flex-wrap">
            <span
              className={`inline-flex items-center gap-1.5 text-[12px] font-medium rounded-full px-2.5 py-0.5 ${
                isAvailable
                  ? "bg-[var(--dash-success-soft)] text-[var(--dash-success)]"
                  : "bg-[var(--dash-danger-soft)] text-[var(--dash-danger)]"
              }`}
            >
              <span
                aria-hidden="true"
                className={`w-1.5 h-1.5 rounded-full ${
                  isAvailable
                    ? "bg-[var(--dash-success)]"
                    : "bg-[var(--dash-danger)]"
                }`}
              />
              {isAdminUnlisted
                ? "Unlisted by Admin"
                : isAvailable
                  ? "Available"
                  : "Unavailable"}
            </span>

            {product.category?.name && (
              <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--dash-ink-secondary)]">
                <TagIcon
                  aria-hidden="true"
                  className="w-3.5 h-3.5 text-[var(--dash-ink-tertiary)] shrink-0"
                  strokeWidth={1.75}
                />
                <span>{product.category.name}</span>
              </span>
            )}

            {product.category?.name && (
              <span
                aria-hidden="true"
                className="hidden sm:inline text-[var(--dash-ink-muted)] select-none"
              >
                ·
              </span>
            )}

            <span
              title={`Added ${formatDate(product.createdAt)}`}
              className="text-[12.5px] text-[var(--dash-ink-tertiary)] inline-flex items-center gap-1.5 tabular-nums"
            >
              <CalendarIcon
                aria-hidden="true"
                className="w-3.5 h-3.5 text-[var(--dash-ink-muted)] shrink-0"
                strokeWidth={1.6}
              />
              <span>Added {formatShortDate(product.createdAt)}</span>
            </span>
          </div>
        }
        actions={
          <>
            <button
              type="button"
              onClick={() => setIsEditModalOpen(true)}
              aria-label="Edit product"
              title="Edit product"
              className="dash-btn-primary shadow-none relative w-9 h-9 sm:w-auto sm:h-9 sm:ps-3.5 sm:pe-4 inline-flex items-center justify-center sm:gap-1.5 whitespace-nowrap after:content-[''] after:absolute after:-inset-1 sm:after:inset-0"
            >
              <EditIcon
                aria-hidden="true"
                className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0"
                strokeWidth={1.75}
              />
              <span className="hidden sm:inline">Edit</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setDeleteError(null);
                setIsDeleteModalOpen(true);
              }}
              aria-label="Delete product"
              title="Delete product"
              className="relative inline-flex items-center justify-center sm:gap-1.5 w-9 h-9 sm:w-auto sm:h-9 sm:ps-3.5 sm:pe-4 rounded-full bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] text-[13px] font-medium text-[var(--dash-danger)] hover:bg-[var(--dash-danger-soft)] hover:border-[var(--dash-danger-border)] active:scale-[0.96] transition-[background-color,border-color,transform] duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-danger)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--dash-canvas)] after:content-[''] after:absolute after:-inset-1 sm:after:inset-0"
            >
              <Trash2Icon
                aria-hidden="true"
                className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0"
                strokeWidth={1.75}
              />
              <span className="hidden sm:inline">Delete</span>
            </button>
          </>
        }
      />

      {isAdminUnlisted && (
        <div
          role="alert"
          className="dash-card p-4 border-[var(--dash-danger-border)] bg-[var(--dash-danger-soft)] flex items-start gap-3"
        >
          <AlertCircleIcon
            className="w-4 h-4 text-[var(--dash-danger)] shrink-0 mt-0.5"
            strokeWidth={1.75}
          />
          <div className="min-w-0 text-[13px] leading-[1.45] text-[var(--dash-ink-secondary)]">
            <p className="font-semibold text-[var(--dash-danger)]">
              Unlisted by Admin
            </p>
            <p className="mt-0.5">
              {product.adminUnlistedReason
                ? `Reason: ${product.adminUnlistedReason}. `
                : ""}
              This product is hidden from your storefront and Explore, and
              cannot be re-published until an administrator relists it.
            </p>
          </div>
        </div>
      )}

      {/* 12-Column Asymmetric Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        {/* Left Primary Column */}
        <div className="lg:col-span-7 space-y-5">
          {/* Gallery Card */}
          <section className="dash-card shadow-none p-3 sm:p-4">
            <div className="relative aspect-square max-h-[440px] w-full rounded-[12px] bg-[var(--dash-surface-subtle)] ring-1 ring-black/10 overflow-hidden flex items-center justify-center">
              {mainImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={mainImage}
                  alt={product.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center gap-2 text-[var(--dash-ink-muted)]">
                  <ImageIcon className="w-9 h-9" strokeWidth={1.5} />
                  <span className="text-[13px]">No image uploaded</span>
                </div>
              )}
            </div>

            {sortedImages.length > 1 && (
              <div className="flex gap-2.5 mt-3 overflow-x-auto no-scrollbar py-1 px-0.5">
                {sortedImages.map((img, index) => {
                  const isActive = img.url === mainImage;
                  return (
                    <button
                      key={img.id ?? index}
                      type="button"
                      onClick={() => setActiveImage(img.url)}
                      aria-label={`View image ${index + 1}`}
                      className={`w-16 h-16 rounded-[10px] overflow-hidden shrink-0 transition-[border-color,opacity] duration-150 ${
                        isActive
                          ? "border-[1.5px] border-[var(--dash-brand)]"
                          : "border border-[var(--dash-border)] opacity-80 hover:opacity-100"
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={img.url}
                        alt={`${product.name} ${index + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Description */}
          {product.description && (
            <section className="dash-card shadow-none p-4 md:p-5">
              <p className="dash-overline">Description</p>
              <p className="dash-body mt-2 whitespace-pre-line">
                {product.description}
              </p>
            </section>
          )}

          {/* Options & Variants */}
          <section className="dash-card shadow-none p-4 md:p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="dash-section-title flex items-center gap-2">
                <LayersIcon
                  className="w-4 h-4 text-[var(--dash-ink-tertiary)]"
                  strokeWidth={1.6}
                />
                <span>Options &amp; variants</span>
              </h2>
              {optionCount > 0 && (
                <span className="dash-caption tabular-nums">
                  {optionCount} {optionCount === 1 ? "value" : "values"}
                </span>
              )}
            </div>

            {product.options.length === 0 ? (
              <p className="dash-body-sm">
                This product has no variants or custom options.
              </p>
            ) : (
              <div className="space-y-3">
                {product.options.map((opt, optIdx) => {
                  const values = (opt.options || []).map(parseOption);
                  return (
                    <div
                      key={opt.id || optIdx}
                      className="rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] p-3.5"
                    >
                      <p className="dash-item-title">
                        {opt.templateName || "Custom option set"}
                      </p>
                      {opt.note?.note && (
                        <p className="dash-caption mt-1 flex items-center gap-1.5">
                          <InfoIcon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
                          <span>{opt.note.note}</span>
                        </p>
                      )}
                      <div className="flex flex-wrap gap-1.5 mt-3">
                        {values.map((value, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--dash-surface)] border border-[var(--dash-border)] text-[12.5px] font-medium text-[var(--dash-ink)]"
                          >
                            <span>{value.name}</span>
                            {value.price !== null && (
                              <span className="text-[11.5px] font-medium text-[var(--dash-brand)] tabular-nums">
                                +{formatPrice(value.price)}
                              </span>
                            )}
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Extra Info */}
          {product.extraInfo && (
            <section className="dash-card shadow-none p-4 md:p-5">
              <p className="dash-overline">Additional information</p>
              <p className="dash-body mt-2 whitespace-pre-line">
                {product.extraInfo}
              </p>
            </section>
          )}
        </div>

        {/* Right Secondary Column */}
        <aside className="lg:col-span-5 space-y-5">
          {/* Pricing & Inventory Card */}
          <section className="dash-card shadow-none p-4 md:p-5 space-y-4">
            <div>
              <p className="dash-overline">Price</p>
              <div className="mt-1.5 flex items-baseline gap-2.5 flex-wrap">
                <span className="dash-metric">
                  {formatPrice(effectivePrice)}
                </span>
                {hasDiscount && (
                  <>
                    <span className="text-[13.5px] text-[var(--dash-ink-muted)] line-through tabular-nums">
                      {formatPrice(product.price)}
                    </span>
                    {discountPercent !== null && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11.5px] font-medium bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] tabular-nums">
                        {discountPercent}% off
                      </span>
                    )}
                  </>
                )}
              </div>
              {hasDiscount && (
                <p className="text-[12px] font-medium text-[var(--dash-success)] mt-1.5 inline-flex items-center gap-1.5 tabular-nums">
                  <CheckCircle2Icon className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>
                    Customer saves {formatPrice(priceNum - discountNum)}
                  </span>
                </p>
              )}
            </div>

            <div className="border-t border-[var(--dash-border)] pt-4 flex items-center justify-between gap-3">
              <div>
                <p className="dash-overline">Inventory</p>
                <p className="dash-metric mt-1">{qty.toLocaleString()}</p>
              </div>

              {qty <= 0 ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-medium bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border border-[var(--dash-danger)]/20">
                  <CircleOffIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Out of stock</span>
                </span>
              ) : isLowStock ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-medium bg-[var(--dash-warning-soft)] text-[var(--dash-warning)] border border-[var(--dash-warning)]/20">
                  <AlertCircleIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Low stock</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-medium bg-[var(--dash-success-soft)] text-[var(--dash-success)]">
                  <CheckCircle2Icon className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>In stock</span>
                </span>
              )}
            </div>
          </section>

          {/* Listing & Activity Card */}
          <section className="dash-card shadow-none p-4 md:p-5">
            <p className="dash-overline pb-1">Listing</p>
            <div className="divide-y divide-[var(--dash-border)]">
              <DetailRow
                icon={TagIcon}
                label="Category"
                value={product.category?.name || "Uncategorized"}
              />
              <DetailRow
                icon={isAvailable ? CheckCircle2Icon : CircleOffIcon}
                label="Availability"
                value={
                  <span
                    className={
                      isAvailable
                        ? "text-[var(--dash-success)]"
                        : "text-[var(--dash-danger)]"
                    }
                  >
                    {isAdminUnlisted
                      ? "Unlisted by Admin (Locked)"
                      : isAvailable
                        ? "Available"
                        : "Unavailable"}
                  </span>
                }
              />
              <DetailRow
                icon={LayersIcon}
                label="Options"
                value={
                  optionCount > 0
                    ? `${product.options.length} ${
                        product.options.length === 1 ? "set" : "sets"
                      } · ${optionCount} ${
                        optionCount === 1 ? "value" : "values"
                      }`
                    : "None"
                }
              />
              <div className="py-3">
                <p className="text-[12px] font-medium text-[var(--dash-ink-tertiary)]">
                  Highlights
                </p>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {product.featured && (
                    <span className="inline-flex items-center rounded-full text-[11.5px] font-medium text-[var(--dash-ink-secondary)] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] px-2.5 py-0.5">
                      Featured
                    </span>
                  )}
                  {product.hotDeal && (
                    <span className="inline-flex items-center rounded-full text-[11.5px] font-medium text-[var(--dash-brand)] bg-[var(--dash-brand-soft)] border border-[var(--dash-brand-border)] px-2.5 py-0.5">
                      Hot deal
                    </span>
                  )}
                  {product.recent && (
                    <span className="inline-flex items-center rounded-full text-[11.5px] font-medium text-[var(--dash-ink-secondary)] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] px-2.5 py-0.5">
                      Recent
                    </span>
                  )}
                  {!product.featured &&
                    !product.hotDeal &&
                    !product.recent && (
                      <span className="text-[12.5px] text-[var(--dash-ink-muted)]">
                        None
                      </span>
                    )}
                </div>
              </div>
            </div>

            <p className="dash-overline pt-3 pb-1 border-t border-[var(--dash-border)]">
              Activity
            </p>
            <div className="divide-y divide-[var(--dash-border)]">
              <DetailRow
                icon={CalendarIcon}
                label="Created"
                value={formatDate(product.createdAt)}
              />
              <DetailRow
                icon={ClockIcon}
                label="Last updated"
                value={formatDate(product.updatedAt)}
              />
            </div>
          </section>

          {publicProductUrl && (
            <section className="dash-card shadow-none p-4 md:p-5 space-y-3">
              <div>
                <h2 className="dash-section-title">Product link</h2>
                <p className="dash-caption mt-0.5">
                  Share this public product URL with customers
                </p>
              </div>

              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-[10px] bg-[var(--dash-surface-subtle)]">
                <a
                  href={publicProductUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[12.5px] font-medium text-[var(--dash-ink)] hover:text-[var(--dash-brand)] truncate transition-colors"
                >
                  {publicProductUrl.replace(/^https?:\/\//, "")}
                </a>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopyProductLink}
                    aria-label="Copy product link"
                    className="w-7 h-7 rounded-[7px] inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
                  >
                    {copiedProductLink ? (
                      <CheckIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                    ) : (
                      <CopyIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
                    )}
                  </button>
                  <a
                    href={publicProductUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Open public product page"
                    className="w-7 h-7 rounded-[7px] inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
                  >
                    <ExternalLinkIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
                  </a>
                </div>
              </div>

              {whatsappShareUrl && (
                <a
                  href={whatsappShareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="dash-btn-secondary w-full h-9 px-3.5 inline-flex items-center justify-center gap-2 text-[13px]"
                >
                  <MessageCircleIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
                  <span>Share on WhatsApp</span>
                </a>
              )}
            </section>
          )}
        </aside>
      </div>

      <EditProductModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        product={product}
        onSave={handleSaveProduct}
        categories={categories}
        isSaving={isSaving}
      />

      <ConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={closeDeleteModal}
        onConfirm={handleDelete}
        title="Delete product"
        description={
          <>
            Are you sure you want to delete{" "}
            <span className="font-semibold text-[var(--dash-ink)]">
              {product.name}
            </span>
            ? This action cannot be undone.
          </>
        }
        confirmText="Delete"
        cancelText="Cancel"
        isLoading={isDeleting}
        error={deleteError}
        icon={<Trash2Icon className="w-4 h-4" strokeWidth={1.75} />}
      />
    </div>
  );
};

export default ProductDetailPage;
