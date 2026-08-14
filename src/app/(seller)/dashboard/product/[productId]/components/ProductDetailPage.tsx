"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircleIcon,
  CalendarIcon,
  CheckCircle2Icon,
  CircleOffIcon,
  ClockIcon,
  EditIcon,
  ImageIcon,
  InfoIcon,
  LayersIcon,
  TagIcon,
  Trash2Icon,
} from "@/src/components/icons";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  deleteProductAction,
  getProductByIdAction,
  updateProductAction,
} from "@/src/actions/manageProduct.actions";
import { getPaginatedCategoriesAction } from "@/src/actions/category.actions";
import { useToast } from "@/src/context/ToastContext";
import PageLoader from "@/src/components/PageLoader";
import ConfirmationModal from "@/src/components/ConfirmationModal";
import EditProductModal from "../../components/EditProductModal";
import { Category, Product } from "../../types";

// --- Helpers ---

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

function parseOption(raw: string): { name: string; price: string | null } {
  if (!raw.includes(":")) return { name: raw, price: null };
  const [name, price] = raw.split(":");
  return { name: name || "", price: price || null };
}

function countOptionValues(options: Product["options"]) {
  return options.reduce((sum, opt) => sum + (opt.options?.length || 0), 0);
}

// --- Shared row primitive for the details panel ---

const DetailRow = ({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: React.ReactNode;
}) => (
  <div className="flex items-start justify-between gap-4 py-3">
    <div className="flex items-start gap-2.5 min-w-0">
      <Icon className="w-4 h-4 text-[var(--color-text-muted)] mt-0.5 shrink-0" />
      <div className="min-w-0">
        <p className="text-xs text-[var(--color-text-muted)]">{label}</p>
        <p className="text-sm font-medium text-[var(--color-text-primary)] mt-0.5 break-words">
          {value}
        </p>
      </div>
    </div>
  </div>
);

const SectionLabel: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => (
  <p className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wide pt-3.5 pb-1">
    {children}
  </p>
);

// --- Main Component ---

const ProductDetailPage: React.FC<{ productId: string }> = ({ productId }) => {
  const router = useRouter();
  const { showToast } = useToast();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeImage, setActiveImage] = useState<string | null>(null);

  // Edit / Delete state
  const [categories, setCategories] = useState<Category[]>([]);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const fetchProduct = useCallback(async () => {
    if (!productId) return;
    try {
      setLoading(true);
      const data = await getProductByIdAction(productId);
      setProduct(data as unknown as Product);
      setError(null);
    } catch (err: unknown) {
      setError(
        (err instanceof Error ? err.message : null) ||
          "Failed to fetch product details",
      );
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    fetchProduct();
  }, [fetchProduct]);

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
      setError(errorMessage);
      showToast("Error", errorMessage, "error");
      console.error("Error saving product:", err);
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
      <div className="min-h-screen flex items-center justify-center bg-[var(--color-bg-primary)] px-6">
        <div className="text-center max-w-sm">
          <div className="bg-red-50 text-red-500 w-11 h-11 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertCircleIcon className="w-5 h-5" />
          </div>
          <h3 className="text-base font-semibold text-[var(--color-heading)]">
            Product not found
          </h3>
          <p className="text-sm text-[var(--color-text-secondary)] mt-1.5">
            {error || "This product doesn't exist or may have been removed."}
          </p>
          <Link
            href="/dashboard/product"
            className="mt-5 inline-flex h-10 px-5 items-center text-sm font-medium text-[var(--color-brand-primary)] border border-[var(--color-border-default)] rounded-lg hover:bg-[var(--color-bg-secondary)] transition-colors"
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
  const hasDiscount = discountNum > 0;
  const discountPercent =
    hasDiscount && priceNum > 0 && discountNum < priceNum
      ? Math.round(((priceNum - discountNum) / priceNum) * 100)
      : null;
  const effectivePrice = hasDiscount ? discountNum : priceNum;
  const isAvailable = product.availability;
  const optionCount = countOptionValues(product.options);
  const isLowStock =
    Number(product.quantity) > 0 && Number(product.quantity) <= 5;

  return (
    <div className="min-h-screen bg-[var(--color-bg-primary)] flex flex-col">
      {/* Header */}
      <header className="sticky top-0 bg-[var(--color-bg-surface)] border-b border-[var(--color-border-default)] px-2 py-3 z-40">
        <div className="flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
          <Link
            href="/dashboard/product"
            className="font-medium text-[var(--color-brand-primary)] hover:text-[var(--color-brand-hover)] transition-colors"
          >
            Products
          </Link>
          <span aria-hidden>›</span>
          <span className="truncate">Product Detail</span>
        </div>
      </header>

      <main className="flex-1 px-4 sm:px-6 py-8 bg-[var(--color-bg-primary)]">
        <div className="mx-auto max-w-6xl space-y-8">
          {/* Identity block */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="min-w-0">
                <h1 className="text-lg font-semibold tracking-tight text-[var(--color-heading)] truncate">
                  {product.name}
                </h1>
                <div className="flex items-center gap-2.5 mt-1.5 flex-wrap">
                  {product.category?.name && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-text-secondary)] bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] rounded-full px-2.5 py-1">
                      <TagIcon className="w-3 h-3 text-[var(--color-brand-primary)]" />
                      {product.category.name}
                    </span>
                  )}
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                      isAvailable
                        ? "text-[var(--color-brand-primary)]"
                        : "text-red-600"
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isAvailable
                          ? "bg-[var(--color-brand-primary)]"
                          : "bg-red-500"
                      }`}
                    />
                    {isAvailable ? "Available" : "Unavailable"}
                  </span>
                </div>
                <p className="text-xs text-[var(--color-text-muted)] mt-1.5 flex items-center gap-1.5">
                  <CalendarIcon className="w-3.5 h-3.5" />
                  Created {formatDate(product.createdAt)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                onClick={() => setIsEditModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 h-10 text-sm font-medium text-[var(--color-text-primary)] border border-[var(--color-border-strong)] bg-[var(--color-bg)] rounded-lg hover:bg-[var(--color-bg-secondary)] transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--color-brand-primary)]/30"
              >
                <EditIcon className="w-4 h-4" />
                Edit
              </button>
              <button
                onClick={() => {
                  setDeleteError(null);
                  setIsDeleteModalOpen(true);
                }}
                className="inline-flex items-center gap-2 px-4 h-10 text-sm font-medium text-[var(--color-danger)] border border-[var(--color-border-strong)] bg-[var(--color-bg)] rounded-lg hover:bg-[var(--color-danger)]/10 transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--color-danger)]/30"
              >
                <Trash2Icon className="w-4 h-4" />
                Delete
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 lg:gap-8">
            {/* Left: gallery, description, options */}
            <div className="lg:col-span-3 space-y-6">
              {/* Gallery */}
              <div>
                <div className="rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-bg)] overflow-hidden">
                  <div className="relative aspect-square max-h-[460px] w-full bg-[var(--color-bg-secondary)] flex items-center justify-center">
                    {mainImage ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={mainImage}
                        alt={product.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-2 text-[var(--color-text-muted)]">
                        <ImageIcon className="w-10 h-10" />
                        <span className="text-sm">No image</span>
                      </div>
                    )}
                  </div>
                </div>
                {sortedImages.length > 1 && (
                  <div className="flex gap-2.5 mt-3 overflow-x-auto no-scrollbar">
                    {sortedImages.map((img, index) => (
                      <button
                        key={img.id ?? index}
                        onClick={() => setActiveImage(img.url)}
                        aria-label={`View image ${index + 1}`}
                        className={`w-16 h-16 rounded-lg overflow-hidden flex-shrink-0 border transition-all ${
                          img.url === mainImage
                            ? "border-[var(--color-brand-primary)] ring-2 ring-[var(--color-brand-primary)]/30"
                            : "border-[var(--color-border-default)] hover:border-[var(--color-border-strong)]"
                        }`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={img.url}
                          alt={`${product.name} ${index + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Description */}
              {product.description && (
                <div>
                  <h2 className="text-sm font-semibold mb-2 text-[var(--color-brand-primary)]">
                    Description
                  </h2>
                  <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed whitespace-pre-line">
                    {product.description}
                  </p>
                </div>
              )}

              {/* Options & variants */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-semibold text-[var(--color-brand-primary)] flex items-center gap-1.5">
                    <LayersIcon className="w-4 h-4 text-[var(--color-text-muted)]" />
                    Options &amp; variants
                  </h2>
                  {optionCount > 0 && (
                    <span className="text-xs text-[var(--color-text-muted)]">
                      {optionCount} {optionCount === 1 ? "value" : "values"}
                    </span>
                  )}
                </div>

                {product.options.length === 0 ? (
                  <p className="text-sm text-[var(--color-text-muted)]">
                    This product has no options.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {product.options.map((opt) => {
                      const values = (opt.options || []).map(parseOption);
                      return (
                        <div
                          key={opt.id}
                          className="border border-[var(--color-border-default)] rounded-xl bg-[var(--color-bg)] px-4 py-3.5"
                        >
                          <p className="text-sm font-medium text-[var(--color-text-primary)]">
                            {opt.templateName || "Option set"}
                          </p>
                          {opt.note?.note && (
                            <p className="text-xs text-[var(--color-text-muted)] mt-0.5 flex items-center gap-1">
                              <InfoIcon className="w-3 h-3 shrink-0" />
                              {opt.note.note}
                            </p>
                          )}
                          <div className="flex flex-wrap gap-2 mt-3">
                            {values.map((value, i) => (
                              <span
                                key={i}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm text-[var(--color-text-primary)] bg-[var(--color-bg-surface)] border border-[var(--color-border-default)]"
                              >
                                {value.name}
                                {value.price !== null && (
                                  <span className="text-xs font-medium text-[var(--color-brand-primary)] tabular-nums">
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
              </div>

              {/* Extra info */}
              {product.extraInfo && (
                <div className="border border-[var(--color-border-default)] rounded-xl bg-[var(--color-bg)] px-4 py-3.5">
                  <p className="text-xs font-semibold text-[var(--color-brand-primary)] uppercase tracking-wide mb-1.5">
                    Additional information
                  </p>
                  <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed whitespace-pre-line">
                    {product.extraInfo}
                  </p>
                </div>
              )}
            </div>

            {/* Right: pricing, stock, details */}
            <div className="lg:col-span-2 space-y-6">
              {/* Pricing */}
              <div className="bg-[var(--color-bg)] border border-[var(--color-border-strong)] rounded-xl px-5 py-5">
                <p className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wide">
                  Price
                </p>
                <div className="mt-2 flex items-end gap-2.5 flex-wrap">
                  <span className="text-xl font-semibold tracking-tight text-[var(--color-heading)] tabular-nums">
                    {formatPrice(effectivePrice)}
                  </span>
                  {hasDiscount && (
                    <>
                      <span className="text-sm text-[var(--color-text-muted)] line-through tabular-nums">
                        {formatPrice(product.price)}
                      </span>
                      {discountPercent !== null && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium text-[var(--color-brand-primary)] bg-[var(--color-brand-primary)]/10 tabular-nums">
                          {discountPercent}% off
                        </span>
                      )}
                    </>
                  )}
                </div>
                {hasDiscount && (
                  <p className="text-xs text-[var(--color-brand-primary)] mt-2 flex items-center gap-1.5">
                    <CheckCircle2Icon className="w-3.5 h-3.5" />
                    You save {formatPrice(priceNum - discountNum)}
                  </p>
                )}
              </div>

              {/* Stock */}
              <div className="bg-[var(--color-bg)] border border-[var(--color-border-strong)] rounded-xl px-5 py-5 flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wide">
                    Stock
                  </p>
                  <p className="text-lg font-semibold text-[var(--color-heading)] tabular-nums mt-1">
                    {Number(product.quantity).toLocaleString()}
                  </p>
                </div>
                {isAvailable && Number(product.quantity) === 0 ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600">
                    <CircleOffIcon className="w-3.5 h-3.5" />
                    Out of stock
                  </span>
                ) : isLowStock ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-600">
                    <AlertCircleIcon className="w-3.5 h-3.5" />
                    Low stock
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-brand-primary)]">
                    <CheckCircle2Icon className="w-3.5 h-3.5" />
                    In stock
                  </span>
                )}
              </div>

              {/* Details panel */}
              <div className="bg-[var(--color-bg)] border border-[var(--color-border-strong)] rounded-xl px-5 divide-y divide-[var(--color-border-default)]">
                <SectionLabel>Listing</SectionLabel>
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
                          ? "text-[var(--color-brand-primary)]"
                          : "text-red-600"
                      }
                    >
                      {isAvailable ? "Available" : "Unavailable"}
                    </span>
                  }
                />
                <DetailRow
                  icon={LayersIcon}
                  label="Options"
                  value={
                    optionCount > 0
                      ? `${product.options.length} ${product.options.length === 1 ? "set" : "sets"} · ${optionCount} ${optionCount === 1 ? "value" : "values"}`
                      : "None"
                  }
                />
                <div className="py-3">
                  <p className="text-xs text-[var(--color-text-muted)] flex items-center gap-2">
                    Flags
                  </p>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {product.featured && (
                      <span className="inline-flex items-center rounded-full text-[11px] font-medium text-[var(--color-text-secondary)] bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] px-2.5 py-0.5">
                        Featured
                      </span>
                    )}
                    {product.hotDeal && (
                      <span className="inline-flex items-center rounded-full text-[11px] font-medium text-orange-700 bg-orange-50 border border-orange-100 px-2.5 py-0.5">
                        Hot deal
                      </span>
                    )}
                    {product.recent && (
                      <span className="inline-flex items-center rounded-full text-[11px] font-medium text-[var(--color-text-secondary)] bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] px-2.5 py-0.5">
                        Recent
                      </span>
                    )}
                    {!product.featured &&
                      !product.hotDeal &&
                      !product.recent && (
                        <span className="text-xs text-[var(--color-text-muted)]">
                          None
                        </span>
                      )}
                  </div>
                </div>

                <SectionLabel>History</SectionLabel>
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
            </div>
          </div>
        </div>
      </main>

      {/* Edit Product Modal */}
      <EditProductModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        product={product}
        onSave={handleSaveProduct}
        categories={categories}
      />

      {/* Delete Confirmation Modal */}
      <ConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={closeDeleteModal}
        onConfirm={handleDelete}
        title="Delete Product"
        description={
          <>
            Are you sure you want to delete{" "}
            <span className="font-medium text-[var(--color-text-primary)]">
              {product.name}
            </span>
            ? This action is irreversible and cannot be undone.
          </>
        }
        confirmText="Delete"
        cancelText="Cancel"
        isLoading={isDeleting}
        error={deleteError}
        icon={<Trash2Icon className="w-5 h-5" />}
      />
    </div>
  );
};

export default ProductDetailPage;
