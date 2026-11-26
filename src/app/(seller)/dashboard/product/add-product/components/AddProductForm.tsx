"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  InfoIcon,
  PlusIcon,
  XIcon,
} from "@/src/components/icons";
import { useToast } from "@/src/context/ToastContext";
import { createProductsAction } from "@/src/actions/addProduct.actions";
import { getCategoriesAction } from "@/src/actions/category.actions";
import ProductDetailEditor from "./ProductDetailEditor";

export interface ImageData {
  file?: File;
  preview: string;
  progress: number;
  uploadedUrl?: string;
}

export interface ProductOption {
  id?: string | number;
  product?: number;
  options: string[];
  as_template?: boolean;
  template_name?: string | null;
  note?: {
    id: number;
    product: number;
    note: string;
    created_at: string;
    updated_at: string;
  } | null;
  created_at?: string;
  updated_at?: string;
}

export interface ProductFormValues {
  images: ImageData[];
  thumbnailIndex: number;
  details: {
    name: string;
    category: string;
    description: string;
    price: string;
    quantity: string;
    discountPrice: string;
    availability: boolean;
    hot_deal: boolean;
    recent: boolean;
    featured: boolean;
    extraInfo: string;
    options: ProductOption[];
  };
}

export interface CategoryResponse {
  id: string;
  name: string;
  image?: string | null;
}

interface SelectionViewProps {
  products: ProductFormValues[];
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  handleSelectFiles: (
    e: React.ChangeEvent<HTMLInputElement>,
    productIndex?: number,
  ) => void;
  removeProduct: (indexToRemove: number) => void;
  proceedToDetails: () => void;
  isUploadingAny: boolean;
}

const DRAFT_KEY = "sellexplore:add-product-draft";

type DraftStep = "selection" | "details";

interface StoredDraft {
  step: DraftStep;
  currentIndex: number;
  products: {
    images: { uploadedUrl: string }[];
    thumbnailIndex: number;
    details: ProductFormValues["details"];
  }[];
}

// Blob previews die on refresh, so only images that finished uploading are kept.
// Local files that were still uploading are dropped.
const toStoredDraft = (
  products: ProductFormValues[],
  step: DraftStep,
  currentIndex: number,
): StoredDraft => {
  const stored: StoredDraft["products"] = [];
  let newCurrent = -1;

  products.forEach((product, pIdx) => {
    const kept = product.images
      .map((img, i) => ({ img, i }))
      .filter(
        ({ img }) =>
          !!img.uploadedUrl &&
          !img.uploadedUrl.startsWith("blob:") &&
          img.progress === 100,
      );
    if (kept.length === 0) return;

    if (newCurrent === -1 && pIdx >= currentIndex) newCurrent = stored.length;

    const thumbPos = kept.findIndex(({ i }) => i === product.thumbnailIndex);
    stored.push({
      images: kept.map(({ img }) => ({
        uploadedUrl: img.uploadedUrl as string,
      })),
      thumbnailIndex: thumbPos < 0 ? 0 : thumbPos,
      details: product.details,
    });
  });

  return {
    step: stored.length === 0 ? "selection" : step,
    currentIndex:
      newCurrent === -1 ? Math.max(0, stored.length - 1) : newCurrent,
    products: stored,
  };
};

const fromStoredDraft = (
  draft: StoredDraft,
): {
  products: ProductFormValues[];
  step: DraftStep;
  currentIndex: number;
} | null => {
  if (!draft || !Array.isArray(draft.products) || draft.products.length === 0) {
    return null;
  }

  const products: ProductFormValues[] = draft.products.map((p) => {
    const images: ImageData[] = p.images.map((img) => ({
      preview: img.uploadedUrl,
      progress: 100,
      uploadedUrl: img.uploadedUrl,
    }));
    return {
      images,
      thumbnailIndex: Math.min(
        Math.max(0, p.thumbnailIndex),
        images.length - 1,
      ),
      details: { ...p.details },
    };
  });

  return {
    products,
    step: draft.step === "details" ? "details" : "selection",
    currentIndex: Math.min(
      Math.max(0, draft.currentIndex),
      products.length - 1,
    ),
  };
};

const AddProductForm = () => {
  const router = useRouter();
  const { showToast } = useToast();

  const [step, setStep] = useState<"selection" | "details">("selection");
  const [products, setProducts] = useState<ProductFormValues[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [categories, setCategories] = useState<CategoryResponse[]>([]);
  const [isPublishing, setIsPublishing] = useState(false);
  const [draftReady, setDraftReady] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const addMoreImagesRef = useRef<HTMLInputElement | null>(null);

  // Restore the saved draft after mount (localStorage is not available during SSR).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const restored = fromStoredDraft(JSON.parse(raw) as StoredDraft);
        if (restored) {
          // One-time sync from localStorage (an external system) on mount; it
          // cannot run during SSR, so it has to happen in an effect.
          // eslint-disable-next-line react-hooks/set-state-in-effect
          setProducts(restored.products);
          setCurrentIndex(restored.currentIndex);
          setStep(restored.step);
        }
      }
    } catch {
      // unreadable draft: start fresh
    }
    setDraftReady(true);
  }, []);

  // Save after the restore so the initial empty state never overwrites a draft.
  useEffect(() => {
    if (!draftReady) return;
    try {
      if (products.length === 0) {
        localStorage.removeItem(DRAFT_KEY);
      } else {
        localStorage.setItem(
          DRAFT_KEY,
          JSON.stringify(toStoredDraft(products, step, currentIndex)),
        );
      }
    } catch {
      // storage unavailable (e.g. private mode)
    }
  }, [draftReady, products, step, currentIndex]);

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const result = await getCategoriesAction();
        if (result.success && result.categories) {
          setCategories(result.categories);
        }
      } catch (err) {
        console.error("Failed to fetch categories", err);
      }
    };

    fetchCategories();
  }, []);

  const uploadImageToServer = async (
    productIndex: number,
    imageIndex: number,
    file: File,
  ) => {
    setProducts((prev) => {
      const updated = [...prev];
      if (updated[productIndex] && updated[productIndex].images[imageIndex]) {
        updated[productIndex].images[imageIndex].progress = 30;
      }
      return updated;
    });

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) throw new Error("Failed to upload image");

      const data = await res.json();

      setProducts((prev) => {
        const updated = [...prev];
        if (updated[productIndex] && updated[productIndex].images[imageIndex]) {
          const img = updated[productIndex].images[imageIndex];
          img.uploadedUrl = data.url;
          img.progress = 100;
        }
        return updated;
      });
    } catch (error) {
      console.error("Upload error:", error);
      setProducts((prev) => {
        const updated = [...prev];
        if (updated[productIndex] && updated[productIndex].images[imageIndex]) {
          updated[productIndex].images[imageIndex].progress = 0;
        }
        return updated;
      });
      showToast(
        "Upload failed",
        "Failed to upload one of the images. Remove it and try again.",
        "error",
      );
    }
  };

  const handleSelectFiles = (
    e: React.ChangeEvent<HTMLInputElement>,
    productIndex?: number,
  ) => {
    if (!e.target.files) return;

    const newFiles = Array.from(e.target.files);
    const newImagesData: ImageData[] = newFiles.map((file) => ({
      file,
      preview: URL.createObjectURL(file),
      progress: 0,
    }));

    if (productIndex !== undefined) {
      setProducts((prev) => {
        const updatedProducts = [...prev];
        const product = updatedProducts[productIndex];
        const existing = new Set(
          product.images.map((img) => `${img.file?.name}-${img.file?.size}`),
        );
        const filteredNewImages = newImagesData.filter(
          (img) => !existing.has(`${img.file?.name}-${img.file?.size}`),
        );
        const startingIndex = product.images.length;
        product.images = [...product.images, ...filteredNewImages];

        filteredNewImages.forEach((img, idx) => {
          if (img.file) {
            uploadImageToServer(productIndex, startingIndex + idx, img.file);
          }
        });

        return updatedProducts;
      });
    } else {
      const newProducts: ProductFormValues[] = newFiles.map((file) => ({
        images: [{ file, preview: URL.createObjectURL(file), progress: 0 }],
        thumbnailIndex: 0,
        details: {
          name: "",
          category: "",
          description: "",
          price: "",
          quantity: "1",
          discountPrice: "",
          availability: true,
          hot_deal: false,
          recent: false,
          featured: false,
          extraInfo: "",
          options: [],
        },
      }));

      const currentProductCount = products.length;
      setProducts((prev) => [...prev, ...newProducts]);

      newProducts.forEach((prod, idx) => {
        if (prod.images[0].file) {
          uploadImageToServer(
            currentProductCount + idx,
            0,
            prod.images[0].file,
          );
        }
      });
    }

    e.target.value = "";
  };

  const removeProduct = (indexToRemove: number) => {
    setProducts((prev) => prev.filter((_, i) => i !== indexToRemove));
    if (step === "details") {
      if (products.length <= 1) {
        setStep("selection");
        setCurrentIndex(0);
      } else if (currentIndex >= indexToRemove) {
        setCurrentIndex((prevIdx) => Math.max(0, prevIdx - 1));
      }
    }
  };

  const setThumbnail = (productIndex: number, imageIndex: number) => {
    setProducts((prev) => {
      const updated = [...prev];
      updated[productIndex].thumbnailIndex = imageIndex;
      return updated;
    });
  };

  const removeImage = (productIndex: number, imageIndex: number) => {
    setProducts((prev) => {
      const updated = [...prev];
      const productToUpdate = { ...updated[productIndex] };
      const newImages = [...productToUpdate.images];

      newImages.splice(imageIndex, 1);
      productToUpdate.images = newImages;

      if (productToUpdate.thumbnailIndex === imageIndex) {
        productToUpdate.thumbnailIndex = 0;
      } else if (productToUpdate.thumbnailIndex > imageIndex) {
        productToUpdate.thumbnailIndex -= 1;
      }

      updated[productIndex] = productToUpdate;
      return updated;
    });
  };

  const addOption = (option: ProductOption) => {
    setProducts((prev) => {
      const updated = [...prev];
      updated[currentIndex].details.options = [
        { ...option, id: Math.random().toString(36).substring(2, 11) },
      ];
      return updated;
    });
  };

  const updateOption = (index: number, option: ProductOption) => {
    setProducts((prev) => {
      const updated = [...prev];
      updated[currentIndex].details.options = [
        {
          ...option,
          id:
            updated[currentIndex].details.options[index]?.id ||
            Math.random().toString(36).substring(2, 11),
        },
      ];
      return updated;
    });
  };

  const removeOption = () => {
    setProducts((prev) => {
      const updated = [...prev];
      updated[currentIndex].details.options = [];
      return updated;
    });
  };

  const isUploadingAny = products.some((p) =>
    p.images.some((img) => img.progress < 100),
  );

  const proceedToDetails = () => {
    if (products.length === 0) return;
    if (products.every((p) => p.images.every((img) => img.progress === 100))) {
      setStep("details");
    } else {
      showToast(
        "Uploading",
        "Please wait for all images to finish uploading.",
        "warning",
      );
    }
  };

  const updateDetail = <K extends keyof ProductFormValues["details"]>(
    field: K,
    value: ProductFormValues["details"][K],
  ) => {
    setProducts((prev) => {
      const updated = [...prev];
      updated[currentIndex].details[field] = value;
      return updated;
    });
  };

  const validateProduct = (product: ProductFormValues): string | null => {
    const { details } = product;
    if (!details.name.trim()) return "Product name is required";
    if (!details.category) return "Category is required";
    if (!details.price || isNaN(Number(details.price)))
      return "Valid price is required";
    if (!details.quantity || isNaN(Number(details.quantity)))
      return "Valid quantity is required";
    return null;
  };

  const postAllProducts = async () => {
    const validationErrors = products
      .map((product, idx) => {
        const error = validateProduct(product);
        return error ? `Product ${idx + 1}: ${error}` : null;
      })
      .filter(Boolean);

    if (validationErrors.length > 0) {
      showToast(
        "Missing details",
        validationErrors[0] || "Check required product fields",
        "warning",
      );
      return;
    }

    setIsPublishing(true);
    try {
      const serializedProducts = products.map((product) => ({
        ...product,
        images: product.images.map((img) => {
          if (!img.uploadedUrl || img.uploadedUrl.startsWith("blob:")) {
            throw new Error(
              `An image for ${product.details.name || "a product"} has not finished uploading or failed.`,
            );
          }
          return {
            preview: img.preview,
            progress: img.progress,
            uploadedUrl: img.uploadedUrl,
          };
        }),
      }));

      const result = await createProductsAction(serializedProducts);

      if (!result.success) {
        throw new Error(result.error || "Failed to create products");
      }

      showToast(
        "Published",
        `${products.length} ${
          products.length === 1 ? "product" : "products"
        } added to your store`,
        "success",
      );
      localStorage.removeItem(DRAFT_KEY);
      router.push("/dashboard/product");
    } catch (error: unknown) {
      console.error("Error posting products:", error);
      showToast(
        "Publish failed",
        (error instanceof Error ? error.message : null) ||
          "Failed to create products. Please try again.",
        "error",
      );
    } finally {
      setIsPublishing(false);
    }
  };

  const nextProduct = () => {
    if (currentIndex < products.length - 1) {
      setCurrentIndex((i) => i + 1);
    } else {
      postAllProducts();
    }
  };

  const prevProduct = () => {
    if (currentIndex > 0) {
      setCurrentIndex((i) => i - 1);
    } else {
      goBackToSelection();
    }
  };

  const goBackToSelection = () => {
    setStep("selection");
  };

  return (
    <div className="mx-auto w-full max-w-[820px] px-3 sm:px-6 lg:px-8 py-5 md:py-8 space-y-5">
      {/* Top Breadcrumb + 2-Step Indicator */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/dashboard/product"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] transition-colors"
        >
          <ArrowLeftIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>Products</span>
        </Link>

        <div className="inline-flex items-center gap-2 text-[12px] font-medium">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full ${
              step === "selection"
                ? "text-[var(--dash-brand)]"
                : "text-[var(--dash-success)]"
            }`}
          >
            <span className="tabular-nums">01</span>
            <span>Media</span>
          </span>
          <span className="text-[var(--dash-ink-muted)]">/</span>
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full ${
              step === "details"
                ? "text-[var(--dash-brand)]"
                : "text-[var(--dash-ink-tertiary)]"
            }`}
          >
            <span className="tabular-nums">02</span>
            <span>Details</span>
          </span>
        </div>
      </div>

      {step === "selection" ? (
        <SelectionView
          products={products}
          fileInputRef={fileInputRef}
          handleSelectFiles={handleSelectFiles}
          removeProduct={removeProduct}
          proceedToDetails={proceedToDetails}
          isUploadingAny={isUploadingAny}
        />
      ) : (
        <ProductDetailEditor
          products={products}
          currentIndex={currentIndex}
          setThumbnail={setThumbnail}
          removeImage={removeImage}
          removeProduct={removeProduct}
          updateDetail={updateDetail}
          addOption={addOption}
          updateOption={updateOption}
          removeOption={removeOption}
          nextProduct={nextProduct}
          prevProduct={prevProduct}
          goBackToSelection={goBackToSelection}
          addMoreImagesRef={addMoreImagesRef}
          handleSelectFiles={handleSelectFiles}
          categories={categories}
          isPublishing={isPublishing}
        />
      )}
    </div>
  );
};

const SelectionView: React.FC<SelectionViewProps> = ({
  products,
  fileInputRef,
  handleSelectFiles,
  removeProduct,
  proceedToDetails,
  isUploadingAny,
}) => (
  <div className="dash-card shadow-none p-5 sm:p-7 space-y-5">
    <div className="flex items-start gap-3.5">
      <div>
        <p className="dash-overline">Step 1 of 2</p>
        <h1 className="dash-title mt-0.5">Add product media</h1>
        <p className="dash-body-sm mt-1">
          Select one primary photo for each product you want to create. You can
          add extra gallery angles in the next step.
        </p>
      </div>
    </div>

    <div className="flex items-start gap-2.5 p-3 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)]">
      <InfoIcon
        className="w-4 h-4 text-[var(--dash-ink-tertiary)] shrink-0 mt-0.5"
        strokeWidth={1.6}
      />
      <p className="text-[12.5px] leading-[1.45] text-[var(--dash-ink-secondary)]">
        Upload image files only (JPG, PNG, WebP). Each selected image starts a
        separate product draft.
      </p>
    </div>

    {products.length === 0 && (
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        className="flex w-full flex-col items-center justify-center gap-4 px-5 py-8 sm:py-10 rounded-[12px] border border-dashed border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] hover:border-[var(--dash-brand)] hover:bg-[var(--dash-brand-soft)]/40 active:scale-[0.99] transition-[background-color,border-color,transform] duration-150 cursor-pointer text-center"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/illustrations/add-image.svg"
          alt=""
          aria-hidden="true"
          width={960}
          height={663}
          className="w-full max-w-[200px] sm:max-w-[240px] h-auto pointer-events-none"
        />
        <span className="flex flex-col items-center gap-1">
          <span className="text-[14px] font-medium text-[var(--dash-ink)]">
            Select product images
          </span>
          <span className="text-[12.5px] text-[var(--dash-ink-tertiary)]">
            Choose one photo for each product you want to create.
          </span>
        </span>
      </button>
    )}

    <div className={products.length === 0 ? "hidden" : "grid grid-cols-1 sm:grid-cols-2 gap-3"}>
      {products.map((product, idx) => {
        const cover = product.images[0];
        const isReady = cover.progress >= 100;
        return (
          <div
            key={idx}
            className="flex items-center gap-3 p-2.5 rounded-[12px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)]"
          >
            <div className="relative w-14 h-14 rounded-[8px] ring-1 ring-black/10 overflow-hidden shrink-0 bg-[var(--dash-surface)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={cover.preview}
                alt={`Product ${idx + 1}`}
                className="w-full h-full object-cover"
              />
              {!isReady && (
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-[var(--dash-surface-inset)]">
                  <div
                    className="h-full bg-[var(--dash-brand)] transition-[width] duration-200"
                    style={{ width: `${cover.progress}%` }}
                  />
                </div>
              )}
            </div>

            <div className="flex-1 min-w-0">
              <p className="text-[13.5px] font-medium text-[var(--dash-ink)] tabular-nums">
                Product {idx + 1}
              </p>
              <p className="text-[12px] mt-0.5 flex items-center gap-1">
                {isReady ? (
                  <span className="inline-flex items-center gap-1 text-[var(--dash-success)] font-medium">
                    <CheckIcon className="w-3 h-3" strokeWidth={2.25} />
                    Ready
                  </span>
                ) : (
                  <span className="text-[var(--dash-ink-tertiary)]">
                    Uploading...
                  </span>
                )}
              </p>
            </div>

            <button
              type="button"
              onClick={() => removeProduct(idx)}
              aria-label={`Remove product ${idx + 1}`}
              className="w-8 h-8 inline-flex items-center justify-center rounded-[8px] text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-danger)] hover:bg-[var(--dash-danger-soft)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 shrink-0"
            >
              <XIcon className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
        );
      })}

      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        className="flex items-center justify-center gap-2 min-h-[76px] px-4 py-4 rounded-[12px] border border-dashed border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] hover:border-[var(--dash-brand)] hover:bg-[var(--dash-brand-soft)]/40 text-[var(--dash-ink-secondary)] hover:text-[var(--dash-brand)] active:scale-[0.99] transition-[background-color,border-color,color,transform] duration-150 cursor-pointer"
      >
        <PlusIcon className="w-4 h-4" strokeWidth={1.75} />
        <span className="text-[13px] font-medium">Add more images</span>
      </button>
    </div>

    <input
      type="file"
      multiple
      accept="image/*"
      onChange={(e) => handleSelectFiles(e)}
      className="hidden"
      ref={fileInputRef}
    />

    {products.length > 0 && (
      <div className="pt-3 border-t border-[var(--dash-border)] flex items-center justify-between gap-3">
        <p className="dash-caption tabular-nums min-w-0">
          {products.length} {products.length === 1 ? "product" : "products"}{" "}
          queued
        </p>
        <button
          type="button"
          onClick={proceedToDetails}
          disabled={isUploadingAny}
          className="dash-btn-primary shadow-none h-9 px-4 inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap disabled:opacity-60"
        >
          <span>
            {isUploadingAny ? "Uploading images..." : "Continue to details"}
          </span>
          {!isUploadingAny && (
            <ArrowRightIcon className="w-4 h-4" strokeWidth={1.75} />
          )}
        </button>
      </div>
    )}
  </div>
);

export default AddProductForm;
