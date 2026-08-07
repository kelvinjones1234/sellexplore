"use client";

import React, { useState, useRef, useEffect } from "react";
import { X, ChevronDown, Plus, ImagePlus, Zap } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ProductDetailEditor from "./ProductDetailEditor";
import { createProductsAction } from "@/src/actions/addProduct.actions";
import { getCategoriesAction } from "@/src/actions/category.actions";

// --- TypeScript Interfaces ---
export interface ImageData {
  file?: File;
  preview: string;
  progress: number;
  uploadedUrl?: string;
}

export interface ProductOption {
  id?: string | number;
  product?: number;
  options: string[]; // e.g., ["Red:100", "Blue:200"]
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
}
// -----------------------------

const Header = () => (
  <header className="sticky top-0 z-20 bg-[var(--color-bg-surface)] border-b border-[var(--color-border-default)] px-4 py-3">
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
        <Link href="/dashboard/product" className="cursor-pointer">
          <span className="font-medium text-[var(--color-brand-primary)] hover:text-[var(--color-brand-hover)] transition-colors">
            Products
          </span> 
        </Link>
        <span aria-hidden="true">›</span>
        <span>Add product</span>
      </div>
      <button
        type="button"
        className="flex items-center gap-1.5 cursor-pointer rounded-lg p-1 -mr-1 transition-colors hover:bg-[var(--color-bg-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--color-accent)] focus-visible:outline-offset-2"
        aria-label="Store settings"
      >
        <Zap className="w-4 h-4 text-[var(--color-brand-primary)]" />
        <ChevronDown className="w-4 h-4 text-[var(--color-text-muted)]" />
      </button>
    </div>
  </header>
);

const Main = () => {
  const router = useRouter();
  const [step, setStep] = useState<"selection" | "details">("selection");
  const [products, setProducts] = useState<ProductFormValues[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [categories, setCategories] = useState<CategoryResponse[]>([]);
  const addMoreImagesRef = useRef<HTMLInputElement | null>(null);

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

        // Trigger real upload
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

      // Trigger real upload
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

  // REPLACED fake simulateUpload with real fetch to /api/upload
  const uploadImageToServer = async (
    productIndex: number,
    imageIndex: number,
    file: File,
  ) => {
    // 1. Set initial progress indicator
    setProducts((prev) => {
      const updated = [...prev];
      if (updated[productIndex] && updated[productIndex].images[imageIndex]) {
        updated[productIndex].images[imageIndex].progress = 30; // Indicating upload started
      }
      return updated;
    });

    try {
      const formData = new FormData();
      formData.append("file", file);

      // 2. Upload to Cloudflare R2 via your API
      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) throw new Error("Failed to upload image");

      const data = await res.json();

      // 3. Complete progress and set the real R2 URL
      setProducts((prev) => {
        const updated = [...prev];
        if (updated[productIndex] && updated[productIndex].images[imageIndex]) {
          const img = updated[productIndex].images[imageIndex];
          img.uploadedUrl = data.url; // Real https://pub-...r2.dev URL
          img.progress = 100;
        }
        return updated;
      });
    } catch (error) {
      console.error("Upload error:", error);
      // Reset progress to indicate failure
      setProducts((prev) => {
        const updated = [...prev];
        if (updated[productIndex] && updated[productIndex].images[imageIndex]) {
          updated[productIndex].images[imageIndex].progress = 0;
        }
        return updated;
      });
      alert(
        `Failed to upload one of the images. Please remove it and try again.`,
      );
    }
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

      // Remove the image
      newImages.splice(imageIndex, 1);
      productToUpdate.images = newImages;

      // Fix the thumbnail index if necessary
      if (productToUpdate.thumbnailIndex === imageIndex) {
        // If they deleted the thumbnail, default back to the first image
        productToUpdate.thumbnailIndex = 0;
      } else if (productToUpdate.thumbnailIndex > imageIndex) {
        // If they deleted an image before the thumbnail, shift the index down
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

  const removeOption = (index: number) => {
    setProducts((prev) => {
      const updated = [...prev];
      updated[currentIndex].details.options = [];
      return updated;
    });
  };

  const proceedToDetails = () => {
    if (products.every((p) => p.images.every((img) => img.progress === 100))) {
      setStep("details");
    } else {
      alert("Please wait for all images to finish uploading to the server.");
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
    if (!details.name) return "Product name is required";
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
      alert(`Please fix the following errors:\n${validationErrors.join("\n")}`);
      return;
    }

    try {
      // Create a payload and strictly validate that no local blob URLs sneak through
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

      router.push("/dashboard/product");
    } catch (error: any) {
      console.error("Error posting products:", error);
      alert(error.message || "Failed to create products. Please try again.");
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
    <div className="min-h-screen bg-[var(--color-bg-secondary)] font-sans">
      <Header />
      {step === "selection" ? (
        <SelectionView
          products={products}
          fileInputRef={fileInputRef}
          handleSelectFiles={handleSelectFiles}
          removeProduct={removeProduct}
          proceedToDetails={proceedToDetails}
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
}) => (
  <div className="max-w-xl mx-auto py-6 px-4 sm:py-8">
    <div className="text-center mb-6">
      <div className="inline-flex items-center justify-center bg-[var(--color-bg-primary)] border border-[var(--color-border-default)] rounded-full w-16 h-16 mb-4 shadow-sm">
        <ImagePlus className="w-8 h-8 text-[var(--color-brand-primary)]" />
      </div>
      <h1 className="text-2xl font-semibold text-[var(--color-text-primary)]">
        Add media,
      </h1>
      <h1 className="text-2xl font-semibold text-[var(--color-text-primary)]">
        for multiple products
      </h1>
    </div>

    <div className="bg-[var(--color-danger)]/10 text-[var(--color-danger)] rounded-xl p-3 mb-6 text-xs border border-[var(--color-border-strong)]">
      <p className="font-semibold">IMPORTANT</p>
      <p>
        Select one media file for each product you want to add. <br /> Media
        file should not include videos. IMAGES ONLY!
      </p>
    </div>

    <div className="grid grid-cols-2 gap-4">
      {products.map((product, idx) => (
        <div
          key={idx}
          className="flex items-center justify-between p-2 bg-[var(--color-bg-surface)] shadow-sm rounded-xl border border-[var(--color-border-default)]"
        >
          <div className="relative w-16 h-14 flex-shrink-0">
            <img
              src={product.images[0].preview}
              alt={`Product ${idx + 1}`}
              className="w-full h-full rounded-lg object-cover bg-[var(--color-bg-secondary)]"
            />
            {product.images[0].progress < 100 && (
              <div className="absolute bottom-0 left-0 w-full h-1 bg-[var(--color-border-default)] rounded-b-lg overflow-hidden">
                <div
                  className="h-1 bg-[var(--color-success)] transition-all duration-200"
                  style={{ width: `${product.images[0].progress}%` }}
                />
              </div>
            )}
          </div>
          <div className="flex flex-col items-end gap-2">
            <button
              onClick={() => removeProduct(idx)}
              aria-label={`Remove product ${idx + 1}`}
              className="text-[var(--color-text-muted)] hover:text-[var(--color-danger)] hover:bg-[var(--color-bg-secondary)] p-1 rounded-full transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-accent)] focus-visible:outline-offset-2"
            >
              <X className="w-5 h-5" />
            </button>
            <span className="text-[var(--color-text-secondary)] text-xs font-medium">
              Product {idx + 1}
            </span>
          </div>
        </div>
      ))}
      <button
        onClick={() => fileInputRef.current?.click()}
        className="flex items-center justify-center gap-2 text-[var(--color-text-secondary)] py-4 border-2 border-dashed border-[var(--color-border-strong)] rounded-xl transition-colors cursor-pointer hover:border-[var(--color-brand-primary)] hover:text-[var(--color-brand-primary)] focus-visible:outline-2 focus-visible:outline-[var(--color-accent)] focus-visible:outline-offset-2"
      >
        <Plus className="w-5 h-5" />
        <span className="text-xs font-medium">
          {products.length > 0 ? "Add More Products" : "Add Products"}
        </span>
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
      <div className="mt-8">
        <button
          onClick={proceedToDetails}
          className="w-full bg-[var(--color-brand-primary)] hover:bg-[var(--color-brand-hover)] text-[var(--color-on-brand)] py-4 rounded-lg font-semibold text-sm shadow-sm transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-accent)] focus-visible:outline-offset-2"
        >
          Proceed to add details
        </button>
      </div>
    )}
  </div>
);

export default Main;
