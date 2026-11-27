"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  CheckIcon,
  ChevronDownIcon,
  EditIcon,
  MinusIcon,
  PlusIcon,
  Trash2Icon,
  XIcon,
} from "@/src/components/icons";
import FloatingLabelInput from "@/src/components/floating-label-input";
import FloatingLabelTextarea from "@/src/components/floating-label-textarea";
import FancySelect from "../add-product/components/fancy-select";
import { Product, ProductOption, ProductImage, Category } from "../product.types";
import OptionModal from "./edit-option-modal";
import {
  CatalogModal,
  DashSwitch,
} from "./catalog-primitives";

interface EditableProductImage extends ProductImage {
  preview?: string;
  file?: File | null;
  isNew?: boolean;
  toDelete?: boolean;
  fileRefIndex?: number;
}

interface EditableProduct extends Omit<Product, "images"> {
  images: EditableProductImage[];
  deletedImageIds?: string[];
  thumbnailIndex?: number;
}

interface EditProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: Product | null;
  onSave: (updatedProduct: EditableProduct, newFiles: File[]) => void;
  categories: Category[];
  isSaving?: boolean;
}

function buildEditableProduct(product: Product): EditableProduct {
  const thumbnailIndex = product.images.findIndex((img) => img.isThumbnail);
  return {
    ...product,
    images: product.images.map((img) => ({
      ...img,
      preview: img.url,
      file: null,
      isNew: false,
      toDelete: false,
      fileRefIndex: undefined,
    })),
    thumbnailIndex: thumbnailIndex !== -1 ? thumbnailIndex : 0,
    deletedImageIds: [],
  };
}

const EditProductModal: React.FC<EditProductModalProps> = ({
  isOpen,
  onClose,
  product,
  onSave,
  categories,
  isSaving = false,
}) => {
  const [session, setSession] = useState(0);
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen);
    if (isOpen) {
      setSession((s) => s + 1);
    }
  }

  if (!product) return null;

  return (
    <EditProductModalInner
      key={`${product.id}-${session}`}
      isOpen={isOpen}
      onClose={onClose}
      product={product}
      onSave={onSave}
      categories={categories}
      isSaving={isSaving}
    />
  );
};

interface EditProductModalInnerProps {
  isOpen: boolean;
  onClose: () => void;
  product: Product;
  onSave: (updatedProduct: EditableProduct, newFiles: File[]) => void;
  categories: Category[];
  isSaving: boolean;
}

const EditProductModalInner: React.FC<EditProductModalInnerProps> = ({
  isOpen,
  onClose,
  product,
  onSave,
  categories,
  isSaving,
}) => {
  const [currentProduct, setCurrentProduct] = useState<EditableProduct>(() =>
    buildEditableProduct(product),
  );

  const [isPricingOpen, setIsPricingOpen] = useState(true);
  const [isQuantityOpen, setIsQuantityOpen] = useState(true);
  const [isOptionsOpen, setIsOptionsOpen] = useState(false);
  const [isExtraOpen, setIsExtraOpen] = useState(false);
  const [isOptionModalOpen, setIsOptionModalOpen] = useState(false);
  const [optionModalSession, setOptionModalSession] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const addMoreImagesRef = useRef<HTMLInputElement>(null);
  const blobUrlsRef = useRef<Set<string>>(new Set());
  const pendingFilesRef = useRef<File[]>([]);

  useEffect(() => {
    const urls = blobUrlsRef.current;
    return () => {
      urls.forEach((url) => {
        try {
          URL.revokeObjectURL(url);
        } catch (e) {
          console.warn("Failed to revoke blob URL:", e);
        }
      });
      urls.clear();
    };
  }, []);

  const updateDetail = <K extends keyof EditableProduct>(
    key: K,
    value: EditableProduct[K],
  ) => {
    setCurrentProduct((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleSelectFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0 && currentProduct) {
      const filesArray = Array.from(e.target.files);

      const startIndex = pendingFilesRef.current.length;
      pendingFilesRef.current.push(...filesArray);

      const newImages: EditableProductImage[] = filesArray.map((file, idx) => {
        const blobUrl = URL.createObjectURL(file);
        blobUrlsRef.current.add(blobUrl);

        return {
          id: undefined,
          url: blobUrl,
          isThumbnail: false,
          preview: blobUrl,
          file,
          isNew: true,
          toDelete: false,
          fileRefIndex: startIndex + idx,
        };
      });

      setCurrentProduct((prev) => ({
        ...prev,
        images: [...prev.images, ...newImages],
      }));
    }
    e.target.value = "";
  };

  const setThumbnail = (imgIndex: number) => {
    const visibleImages = currentProduct.images.filter((img) => !img.toDelete);
    const selectedImage = visibleImages[imgIndex];
    if (!selectedImage) return;

    setCurrentProduct((prev) => ({
      ...prev,
      images: prev.images.map((img) => ({
        ...img,
        isThumbnail: img === selectedImage,
      })),
      thumbnailIndex: imgIndex,
    }));
  };

  const deleteImage = (index: number) => {
    if (!currentProduct) return;

    const visibleImages = currentProduct.images.filter((img) => !img.toDelete);
    const imageToDelete = visibleImages[index];
    if (!imageToDelete) return;

    if (imageToDelete.isNew) {
      if (imageToDelete.fileRefIndex !== undefined) {
        (pendingFilesRef.current as (File | null)[])[
          imageToDelete.fileRefIndex
        ] = null;
      }

      const updatedImages = currentProduct.images.filter(
        (img) => img !== imageToDelete,
      );

      if (
        imageToDelete.preview &&
        blobUrlsRef.current.has(imageToDelete.preview)
      ) {
        URL.revokeObjectURL(imageToDelete.preview);
        blobUrlsRef.current.delete(imageToDelete.preview);
      }

      setCurrentProduct({
        ...currentProduct,
        images: updatedImages,
        thumbnailIndex: Math.max(
          0,
          Math.min(
            currentProduct.thumbnailIndex ?? 0,
            updatedImages.filter((img) => !img.toDelete).length - 1,
          ),
        ),
      });
    } else {
      const updatedImages = currentProduct.images.filter(
        (img) => img !== imageToDelete,
      );

      setCurrentProduct({
        ...currentProduct,
        images: updatedImages,
        thumbnailIndex: Math.max(
          0,
          Math.min(
            currentProduct.thumbnailIndex ?? 0,
            updatedImages.filter((img) => !img.toDelete).length - 1,
          ),
        ),
        deletedImageIds: [
          ...(currentProduct.deletedImageIds || []),
          imageToDelete.id as string,
        ],
      });
    }
  };

  const openOptionModal = () => {
    setOptionModalSession((s) => s + 1);
    setIsOptionModalOpen(true);
  };

  const closeOptionModal = () => {
    setIsOptionModalOpen(false);
    setError(null);
  };

  const handleSaveOption = (option: ProductOption) => {
    if (currentProduct) {
      setCurrentProduct({
        ...currentProduct,
        options: [option],
      });
    }
    closeOptionModal();
  };

  const deleteOption = () => {
    if (currentProduct) {
      setCurrentProduct({
        ...currentProduct,
        options: [],
      });
    }
  };

  const validateProduct = (prod: EditableProduct): string | null => {
    if (!prod.name.trim()) return "Product name is required";
    if (!prod.price || isNaN(Number(prod.price)))
      return "Valid price is required";
    if (
      prod.discountPrice &&
      (isNaN(Number(prod.discountPrice)) ||
        Number(prod.discountPrice) >= Number(prod.price))
    )
      return "Discount price must be less than regular price";
    return null;
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentProduct) return;

    const validationError = validateProduct(currentProduct);
    if (validationError) {
      setError(validationError);
      return;
    }

    const filesToUpload = currentProduct.images
      .filter((img) => img.isNew && !img.toDelete && img.file)
      .map((img) => img.file as File);

    const payload = currentProduct.adminUnlistedAt
      ? { ...currentProduct, availability: false }
      : currentProduct;

    onSave(payload, filesToUpload);
  };

  const visibleImages = currentProduct.images.filter((img) => !img.toDelete);
  const resolvedCategoryId =
    currentProduct.categoryId ||
    (typeof currentProduct.category === "object"
      ? currentProduct.category?.id
      : currentProduct.category) ||
    "";

  return (
    <>
      <CatalogModal
        isOpen={isOpen}
        onClose={onClose}
        title="Edit product"
        subtitle={currentProduct.name || "Update product details"}
        maxWidth="lg"
        disableClose={isSaving}
        footer={
          <>
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="dash-btn-secondary h-9 px-4 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="edit-product-form"
              disabled={isSaving}
              className="dash-btn-primary shadow-none h-9 px-4 disabled:opacity-60"
            >
              {isSaving ? "Saving..." : "Save changes"}
            </button>
          </>
        }
      >
        <form
          id="edit-product-form"
          onSubmit={handleSaveProduct}
          className="space-y-5"
        >
          {error && (
            <div className="p-3 rounded-[10px] bg-[var(--dash-danger-soft)] border border-[var(--dash-danger)]/20 text-[12.5px] text-[var(--dash-danger)]">
              {error}
            </div>
          )}

          {/* Media Strip */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12.5px] font-medium tracking-[-0.01em] text-[var(--dash-ink-secondary)]">
                Product media
              </span>
              <span className="text-[11.5px] text-[var(--dash-ink-muted)]">
                Tap an image to set cover
              </span>
            </div>

            <div className="flex items-center gap-3 overflow-x-auto pt-2.5 pb-1.5 px-1.5 -mx-1.5">
              {visibleImages.map((img, idx) => {
                const isCover = (currentProduct.thumbnailIndex ?? 0) === idx;
                return (
                  <div
                    key={img.id || `new-${idx}-${img.preview}`}
                    className="relative shrink-0 group"
                  >
                    <button
                      type="button"
                      onClick={() => setThumbnail(idx)}
                      aria-label={`Set image ${idx + 1} as cover`}
                      className={`w-16 h-16 rounded-[10px] overflow-hidden block transition-colors duration-150 ${
                        isCover
                          ? "border-[1.5px] border-[var(--dash-brand)]"
                          : "border border-[var(--dash-border-strong)] hover:border-[var(--dash-ink-tertiary)]"
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={img.preview || "/placeholder.png"}
                        alt={`Product visual ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </button>

                    {!isCover && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteImage(idx);
                        }}
                        aria-label={`Delete image ${idx + 1}`}
                        className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] text-[var(--dash-danger)] hover:bg-[var(--dash-danger)] hover:text-white flex items-center justify-center transition-colors"
                      >
                        <XIcon className="w-3 h-3" strokeWidth={2} />
                      </button>
                    )}

                    {isCover && (
                      <span className="absolute bottom-1 left-1 right-1 text-center rounded-full bg-[var(--dash-brand)] text-white text-[9.5px] font-semibold tracking-wide py-0.5 pointer-events-none inline-flex items-center justify-center gap-0.5">
                        <CheckIcon className="w-2.5 h-2.5" strokeWidth={2.5} />
                        Cover
                      </span>
                    )}
                  </div>
                );
              })}

              <button
                type="button"
                onClick={() => addMoreImagesRef.current?.click()}
                aria-label="Add more images"
                className="w-16 h-16 shrink-0 rounded-[10px] border border-dashed border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] hover:border-[var(--dash-brand)] hover:bg-[var(--dash-brand-soft)]/40 text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-brand)] flex flex-col items-center justify-center gap-0.5 transition-colors"
              >
                <PlusIcon className="w-4 h-4" strokeWidth={1.75} />
                <span className="text-[10.5px] font-medium">Add</span>
              </button>
            </div>

            <input
              type="file"
              multiple
              accept="image/*"
              onChange={handleSelectFiles}
              className="hidden"
              ref={addMoreImagesRef}
              aria-hidden="true"
            />
          </div>

          {/* Core Details */}
          <div className="space-y-4">
            <FloatingLabelInput
              id="edit-product-name"
              name="productName"
              type="text"
              placeholder="Product name"
              aria-required="true"
              value={currentProduct.name}
              onChange={(e) => updateDetail("name", e.target.value)}
            />

            <FancySelect
              name="edit-product-category"
              floatingLabel="Category"
              options={categories.map((cat) => ({
                value: cat.id,
                label: cat.name,
              }))}
              value={resolvedCategoryId}
              onChange={(val) => updateDetail("categoryId", val)}
              placeholder="Select category"
              margin="mb-0"
            />

            <FloatingLabelTextarea
              id="edit-product-description"
              name="description"
              rows={3}
              placeholder="Description"
              value={currentProduct.description || ""}
              onChange={(e) => updateDetail("description", e.target.value)}
            />
          </div>

          {/* Pricing Accordion */}
          <div className="rounded-[12px] border border-[var(--dash-border)] bg-[var(--dash-surface)] overflow-hidden">
            <button
              type="button"
              onClick={() => setIsPricingOpen((v) => !v)}
              aria-expanded={isPricingOpen}
              className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-[var(--dash-surface-subtle)] transition-colors"
            >
              <span className="text-[13.5px] font-semibold text-[var(--dash-ink)]">
                Pricing
              </span>
              <ChevronDownIcon
                strokeWidth={1.6}
                className={`w-4 h-4 text-[var(--dash-ink-tertiary)] transition-transform duration-150 ${
                  isPricingOpen ? "rotate-180" : ""
                }`}
              />
            </button>
            {isPricingOpen && (
              <div className="px-4 pb-4 pt-3 border-t border-[var(--dash-border)] grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <FloatingLabelInput
                  id="edit-price"
                  name="price"
                  type="text"
                  inputMode="decimal"
                  placeholder="Price (NGN)"
                  aria-required="true"
                  value={String(currentProduct.price ?? "")}
                  onChange={(e) => updateDetail("price", e.target.value)}
                  className="tabular-nums"
                />
                <div>
                  <FloatingLabelInput
                    id="edit-discount-price"
                    name="discountPrice"
                    type="text"
                    inputMode="decimal"
                    placeholder="Sale price (NGN)"
                    value={String(currentProduct.discountPrice ?? "")}
                    onChange={(e) =>
                      updateDetail("discountPrice", e.target.value || null)
                    }
                    className="tabular-nums"
                  />
                  <p className="dash-caption mt-1.5">Optional markdown price</p>
                </div>
              </div>
            )}
          </div>

          {/* Inventory Accordion */}
          <div className="rounded-[12px] border border-[var(--dash-border)] bg-[var(--dash-surface)] overflow-hidden">
            <button
              type="button"
              onClick={() => setIsQuantityOpen((v) => !v)}
              aria-expanded={isQuantityOpen}
              className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-[var(--dash-surface-subtle)] transition-colors"
            >
              <span className="text-[13.5px] font-semibold text-[var(--dash-ink)]">
                Inventory
              </span>
              <ChevronDownIcon
                strokeWidth={1.6}
                className={`w-4 h-4 text-[var(--dash-ink-tertiary)] transition-transform duration-150 ${
                  isQuantityOpen ? "rotate-180" : ""
                }`}
              />
            </button>
            {isQuantityOpen && (
              <div className="px-4 pb-4 pt-3 border-t border-[var(--dash-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <span className="block text-[12.5px] font-medium text-[var(--dash-ink-secondary)]">
                    Stock quantity
                  </span>
                  <div className="inline-flex items-center rounded-[10px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] p-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        updateDetail(
                          "quantity",
                          Math.max(0, Number(currentProduct.quantity) - 1),
                        )
                      }
                      aria-label="Decrease quantity"
                      className="w-8 h-8 rounded-[8px] inline-flex items-center justify-center text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-[background-color,transform] duration-150"
                    >
                      <MinusIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </button>
                    <span className="min-w-[40px] text-center text-[13.5px] font-semibold tabular-nums text-[var(--dash-ink)]">
                      {currentProduct.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateDetail(
                          "quantity",
                          Number(currentProduct.quantity) + 1,
                        )
                      }
                      aria-label="Increase quantity"
                      className="w-8 h-8 rounded-[8px] inline-flex items-center justify-center text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-[background-color,transform] duration-150"
                    >
                      <PlusIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3">
                  <div>
                    <p className="text-[13px] font-medium text-[var(--dash-ink)]">
                      Available for purchase
                    </p>
                    <p className="text-[12px] text-[var(--dash-ink-tertiary)]">
                      {currentProduct.adminUnlistedAt
                        ? "Locked: Unlisted by Admin"
                        : "Show product on storefront"}
                    </p>
                  </div>
                  <DashSwitch
                    checked={
                      currentProduct.adminUnlistedAt
                        ? false
                        : currentProduct.availability
                    }
                    disabled={Boolean(currentProduct.adminUnlistedAt)}
                    onChange={() => {
                      if (currentProduct.adminUnlistedAt) return;
                      updateDetail("availability", !currentProduct.availability);
                    }}
                    ariaLabel="Toggle product availability"
                  />
                </div>
              </div>
            )}
            {currentProduct.adminUnlistedAt && (
              <div className="mx-4 mb-4 p-3 rounded-[10px] bg-[var(--dash-danger-soft)] border border-[var(--dash-danger-border)] text-[12px] text-[var(--dash-danger)]">
                <span className="font-semibold">Unlisted by Admin:</span>{" "}
                {currentProduct.adminUnlistedReason ||
                  "Publishing is locked until an administrator relists this item."}
              </div>
            )}
          </div>

          {/* Options Accordion */}
          <div className="rounded-[12px] border border-[var(--dash-border)] bg-[var(--dash-surface)] overflow-hidden">
            <button
              type="button"
              onClick={() => setIsOptionsOpen((v) => !v)}
              aria-expanded={isOptionsOpen}
              className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-[var(--dash-surface-subtle)] transition-colors"
            >
              <span className="text-[13.5px] font-semibold text-[var(--dash-ink)]">
                Options &amp; variants
              </span>
              <ChevronDownIcon
                strokeWidth={1.6}
                className={`w-4 h-4 text-[var(--dash-ink-tertiary)] transition-transform duration-150 ${
                  isOptionsOpen ? "rotate-180" : ""
                }`}
              />
            </button>
            {isOptionsOpen && (
              <div className="px-4 pb-4 pt-3 border-t border-[var(--dash-border)] space-y-3">
                {currentProduct.options && currentProduct.options.length > 0 ? (
                  currentProduct.options.map((option, idx) => (
                    <div
                      key={option.id || `option-${idx}`}
                      className="rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-medium text-[var(--dash-ink)]">
                          {option.templateName
                            ? `Template: ${option.templateName}`
                            : "Custom options"}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openOptionModal()}
                            aria-label="Edit option"
                            className="w-7 h-7 rounded-[7px] inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface)] transition-colors"
                          >
                            <EditIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
                          </button>
                          <button
                            type="button"
                            onClick={deleteOption}
                            aria-label="Delete option"
                            className="w-7 h-7 rounded-[7px] inline-flex items-center justify-center text-[var(--dash-danger)] hover:bg-[var(--dash-danger-soft)] transition-colors"
                          >
                            <Trash2Icon className="w-3.5 h-3.5" strokeWidth={1.6} />
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {option.options.map((opt, i) => {
                          const [name, price] = opt.includes(":")
                            ? opt.split(":")
                            : [opt, ""];
                          return (
                            <span
                              key={i}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--dash-surface)] border border-[var(--dash-border)] text-[12px] font-medium text-[var(--dash-ink)]"
                            >
                              <span>{name}</span>
                              {price && (
                                <span className="text-[11px] tabular-nums text-[var(--dash-brand)]">
                                  +NGN {price}
                                </span>
                              )}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-[12.5px] text-[var(--dash-ink-tertiary)]">
                    No options added yet.
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => openOptionModal()}
                  className="dash-btn-secondary h-8 px-3.5 text-[12.5px] inline-flex items-center gap-1.5"
                >
                  <PlusIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>
                    {currentProduct.options?.length > 0
                      ? "Edit options"
                      : "Add options"}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Extra Info Accordion */}
          <div className="rounded-[12px] border border-[var(--dash-border)] bg-[var(--dash-surface)] overflow-hidden">
            <button
              type="button"
              onClick={() => setIsExtraOpen((v) => !v)}
              aria-expanded={isExtraOpen}
              className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-[var(--dash-surface-subtle)] transition-colors"
            >
              <span className="text-[13.5px] font-semibold text-[var(--dash-ink)]">
                Additional information
              </span>
              <ChevronDownIcon
                strokeWidth={1.6}
                className={`w-4 h-4 text-[var(--dash-ink-tertiary)] transition-transform duration-150 ${
                  isExtraOpen ? "rotate-180" : ""
                }`}
              />
            </button>
            {isExtraOpen && (
              <div className="px-4 pb-4 pt-3 border-t border-[var(--dash-border)]">
                <div>
                  <FloatingLabelTextarea
                    id="edit-extra-info"
                    name="extraInfo"
                    rows={3}
                    placeholder="Care notes or specs"
                    value={currentProduct.extraInfo || ""}
                    onChange={(e) => updateDetail("extraInfo", e.target.value)}
                  />
                  <p className="dash-caption mt-1.5">
                    Optional details shown on the product page.
                  </p>
                </div>
              </div>
            )}
          </div>
        </form>
      </CatalogModal>

      <OptionModal
        key={optionModalSession}
        isOpen={isOptionModalOpen}
        onClose={closeOptionModal}
        onSave={handleSaveOption}
        initialOption={currentProduct || undefined}
      />
    </>
  );
};

export default EditProductModal;
