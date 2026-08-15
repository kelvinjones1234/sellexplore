"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ChevronDownIcon, ExternalLinkIcon, PackageIcon, PlusIcon, SearchIcon } from "@/src/components/icons";
import CategoryManager from "./CategoryManager";
import { Product, Category, ProductImage } from "../types";
import EditProductModal from "./EditProductModal";
import CategoriesTab from "./CategoriesTab";
import ProductsTab from "./ProductsTab";
import CouponsTab from "./CouponTab";
import AddCouponModal from "./AddCouponModal";
import EditCouponModal from "./EditCouponModal";
import Link from "next/link";
import { useToast } from "@/src/context/ToastContext";
import FloatingLabelInput from "@/src/components/FloatingLabelInput";
import PageLoader from "@/src/components/PageLoader";
import { signOut } from "next-auth/react";

// Server Actions
import {
  getProductsAction,
  duplicateProductAction,
  updateProductAction,
} from "@/src/actions/manageProduct.actions";
import { getPaginatedCategoriesAction } from "@/src/actions/category.actions";
import type { CouponDTO } from "@/src/actions/coupon.actions";

const TAB_STORAGE_KEY = "selectedTab";

const ProductsPage: React.FC<{ storeSlug?: string | null }> = ({ storeSlug }) => {
  const { showToast } = useToast();
  const logout = () => signOut();

  // --- State ---
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTab, setSelectedTab] = useState("products");

  // Pagination State
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [selectedProducts, setSelectedProducts] = useState<string[]>([]);

  // UI State
  const [isSearchVisible, setIsSearchVisible] = useState(false);
  const [isQuickActionsOpen, setIsQuickActionsOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [categoryToEdit, setCategoryToEdit] = useState<Category | null>(null);
  const [isCouponModalOpen, setIsCouponModalOpen] = useState(false);
  const [couponRefreshSignal, setCouponRefreshSignal] = useState(0);
  const [isEditCouponModalOpen, setIsEditCouponModalOpen] = useState(false);
  const [couponToEdit, setCouponToEdit] = useState<CouponDTO | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);

  // Modal State
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [productToEdit, setProductToEdit] = useState<Product | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Pagination Counts
  const [productPage, setProductPage] = useState(1);
  const [categoryPage, setCategoryPage] = useState(1);
  const [productTotal, setProductTotal] = useState(0);
  const [categoryTotal, setCategoryTotal] = useState(0);
  const [couponTotal, setCouponTotal] = useState(0);

  // Refs
  const quickActionsRef = useRef<HTMLDivElement>(null);
  const actionsButtonRef = useRef<HTMLButtonElement>(null);

  // --- Bootstrapping ---

  // Restore the saved tab immediately on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    const savedTab = localStorage.getItem(TAB_STORAGE_KEY);
    if (savedTab) setSelectedTab(savedTab);
    setIsInitialized(true);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    localStorage.setItem(TAB_STORAGE_KEY, selectedTab);
  }, [selectedTab]);

  // Quick actions dropdown outside-click handling
  useEffect(() => {
    const closeQuickActions = (event: MouseEvent) => {
      if (
        quickActionsRef.current &&
        !quickActionsRef.current.contains(event.target as Node) &&
        actionsButtonRef.current &&
        !actionsButtonRef.current.contains(event.target as Node)
      ) {
        setIsQuickActionsOpen(false);
      }
    };

    document.addEventListener("mousedown", closeQuickActions);
    return () => document.removeEventListener("mousedown", closeQuickActions);
  }, []);

  // --- Data Fetching ---

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const data = await getProductsAction(
        productPage,
        searchQuery,
        itemsPerPage,
      );
      setProducts((data.results as unknown as Product[]) || []);
      setProductTotal(data.count || 0);
    } catch (err: unknown) {
      console.error("Failed to fetch products:", err);
      const message =
        err instanceof Error ? err.message : "Failed to fetch products";
      setError(message);
      if (
        message.includes("401") ||
        (typeof err === "object" &&
          err !== null &&
          "status" in err &&
          err.status === 401)
      ) {
        setError("Session expired. Please log in again.");
        logout();
      }
    } finally {
      setLoading(false);
    }
  }, [productPage, searchQuery, itemsPerPage]);

  const fetchCategories = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const query = selectedTab === "categories" ? searchQuery : "";
      const limit = selectedTab === "categories" ? itemsPerPage : 100;

      const data = await getPaginatedCategoriesAction(
        categoryPage,
        query,
        limit,
      );
      setCategories((data.results as unknown as Category[]) || []);
      setCategoryTotal(data.count || 0);
    } catch (err: unknown) {
      console.error("Failed to fetch categories:", err);
      const message =
        err instanceof Error ? err.message : "Failed to fetch categories";
      setError(message);
      if (
        message.includes("401") ||
        (typeof err === "object" &&
          err !== null &&
          "status" in err &&
          err.status === 401)
      ) {
        setError("Session expired. Please log in again.");
        logout();
      }
    } finally {
      setLoading(false);
    }
  }, [selectedTab, searchQuery, categoryPage, itemsPerPage]);

  useEffect(() => {
    if (!isInitialized) return;

    if (selectedTab === "products") {
      fetchProducts();
      fetchCategories();
    } else if (selectedTab === "categories") {
      fetchCategories();
    }
  }, [isInitialized, selectedTab, fetchProducts, fetchCategories]);

  // --- Server Action Handlers ---

  const handleDuplicate = async (product: Product) => {
    try {
      await duplicateProductAction(product.id);
      showToast("Duplicated", "Product duplicated successfully", "success");
      fetchProducts();
    } catch (err: unknown) {
      console.error("Duplicate error:", err);
      showToast(
        "Error",
        (err instanceof Error ? err.message : null) ||
          "Failed to duplicate product",
        "error",
      );
    }
  };

  const handleSaveProduct = async (
    updatedProduct: Product,
    newFiles: File[],
  ) => {
    setIsSaving(true);
    setError(null);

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

      const editableProduct = updatedProduct as any;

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

      setProducts((prev) =>
        prev.map((p) =>
          p.id === completeUpdatedProduct.id
            ? (completeUpdatedProduct as unknown as Product)
            : p,
        ),
      );

      setIsEditModalOpen(false);
      setProductToEdit(null);
      showToast("Success", "Product updated successfully", "success");
    } catch (err: unknown) {
      const errorMessage =
        err instanceof Error
          ? err.message
          : "Failed to save product. Please try again.";
      setError(errorMessage);
      showToast("Error", errorMessage, "error");
      console.error("Error saving product:", err);
    } finally {
      setIsSaving(false);
    }
  };

  // --- Derived Data ---

  const tabs = useMemo(
    () => [
      { id: "products", label: "Products", count: productTotal },
      { id: "categories", label: "Categories", count: categoryTotal },
      { id: "discounts", label: "Discounts", count: 0 },
      { id: "coupons", label: "Coupons", count: couponTotal },
    ],
    [productTotal, categoryTotal, couponTotal],
  );

  const formatPrice = useCallback(
    (price: number | string, currency: string) => {
      const numericPrice =
        typeof price === "string" ? parseFloat(price) : price;
      if (isNaN(numericPrice)) return `${currency} 0.00`;

      return `${currency} ${numericPrice.toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;
    },
    [],
  );

  const getThumbnail = useCallback((images: ProductImage[]): string | null => {
    if (!images || images.length === 0) return null;
    const thumbnail = images.find((img) => img.isThumbnail);
    return thumbnail ? thumbnail.url : images[0]?.url || null;
  }, []);

  const placeholderText = useMemo(() => {
    if (selectedTab === "categories") return "category";
    if (selectedTab === "coupons") return "coupon";
    if (selectedTab === "discounts") return "discount";
    return "product";
  }, [selectedTab]);

  if (!isInitialized) {
    return <PageLoader message="Initializing store dashboard..." />;
  }

  return (
    /* Constrain to the parent scrollport so inner tables scroll and the pagination bar stays pinned at the bottom */
    <div className="h-full flex flex-col bg-[var(--color-bg-secondary)] relative overflow-hidden">
      
      {/* HEADER SECTION - flex-none so it doesn't shrink or grow */}
      <div className="flex-none z-40 bg-[var(--color-bg-surface)]">
        <div className="flex items-center justify-between px-2 py-3">
          <h2
            className={`text-lg font-semibold tracking-tight text-[var(--color-text-primary)] mb-2 ${
              isSearchVisible ? "hidden" : ""
            }`}
          >
            {selectedTab === "products"
              ? "All products"
              : selectedTab.charAt(0).toUpperCase() + selectedTab.slice(1)}
          </h2>
          <div className="flex gap-4 items-center justify-between">
            <div
              className={`relative flex-1 max-w-md ${
                isSearchVisible ? "" : "lg:block hidden"
              }`}
            >
              <FloatingLabelInput
                type="text"
                name="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Search ${placeholderText}`}
              />
            </div>
            <button
              className="lg:hidden w-10 h-10 rounded-full flex items-center justify-center"
              onClick={() => setIsSearchVisible(!isSearchVisible)}
              aria-label="Toggle search"
            >
              <SearchIcon className="w-5 h-5" />
            </button>
            <div className="relative z-30">
              <button
                ref={actionsButtonRef}
                onClick={() => {
                  if (selectedTab === "categories") {
                    setIsCategoryModalOpen(true);
                  } else if (selectedTab === "coupons") {
                    setIsCouponModalOpen(true);
                  } else {
                    setIsQuickActionsOpen(!isQuickActionsOpen);
                  }
                }}
                className={`flex items-center justify-center bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] text-sm font-medium hover:bg-[var(--color-brand-hover)] ${
                  selectedTab === "categories" || selectedTab === "coupons"
                    ? "w-10 h-10 rounded-full md:px-4 md:py-2.5 md:w-auto md:h-auto md:rounded-lg"
                    : "px-4 py-2.5 rounded-lg"
                }`}
              >
                {(selectedTab === "categories" ||
                  selectedTab === "coupons") && (
                  <span className="md:hidden flex items-center justify-center">
                    <PlusIcon className="w-5 h-5" />
                  </span>
                )}
                <span
                  className={`flex items-center gap-2 ${
                    selectedTab === "categories" || selectedTab === "coupons"
                      ? "hidden md:flex"
                      : ""
                  }`}
                >
                  {selectedTab === "products"
                    ? "Actions"
                    : selectedTab === "categories"
                      ? "Manage Categories"
                      : selectedTab === "coupons"
                        ? "Create Coupon"
                        : "Manage Discounts"}
                </span>
              </button>
              {/* {isQuickActionsOpen && (
                <div
                  ref={quickActionsRef}
                  className="absolute top-full right-0 mt-2 z-50"
                >
                  <div className="bg-[var(--color-bg-primary)] rounded-xl shadow-sm border border-[var(--color-border-default)] p-4 min-w-[200px]">
                    <div className="space-y-2">
                      <Link
                        href="/dashboard/product/add-product"
                        className="w-full flex items-center gap-3 px-3 py-2 bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] rounded-lg text-sm font-medium hover:bg-[var(--color-brand-hover)] transition-transform active:scale-95"
                      >
                        Add Product
                      </Link>

                      <button className="w-full flex items-center gap-3 px-3 py-2 text-[var(--color-text-secondary)] rounded-lg text-sm font-medium hover:bg-[var(--color-bg-surface)] hover:text-[var(--color-text-primary)] active:bg-[var(--color-brand-primary)] active:text-[var(--color-on-brand)]">
                        <Package className="w-4 h-4" />
                        Import Products
                      </button>

                      <button className="w-full flex items-center gap-3 px-3 py-2 text-[var(--color-text-secondary)] rounded-lg text-sm font-medium hover:bg-[var(--color-bg-surface)] hover:text-[var(--color-text-primary)] active:bg-[var(--color-brand-primary)] active:text-[var(--color-on-brand)]">
                        <ExternalLink className="w-4 h-4" />
                        Export Products
                      </button>
                    </div>
                  </div>
                </div>
              )} */}

              {isQuickActionsOpen && (
  <div
    ref={quickActionsRef}
    // Added entrance animations for a smoother feel
    className="absolute top-full right-0 mt-2 z-50 animate-in fade-in zoom-in-95 duration-200 ease-out"
  >
    {/* Softened the shadow, tightened the padding, and used a ring for a crisper border */}
    <div className="bg-[var(--color-bg-primary)] rounded-xl shadow-lg shadow-black/5  border border-[var(--color-border-default)] p-1.5 min-w-[220px]">
      <div className="flex flex-col">
        
        {/* Primary Action: Integrated into the list but highlighted via hover states */}
        <Link
          href="/dashboard/product/add-product"
          className="group flex items-center gap-3 px-3 py-2 text-[var(--color-text-primary)] hover:bg-[var(--color-bg-surface)] hover:text-[var(--color-text-primary)] rounded-md text-xs md:text-sm font-medium transition-colors"
        >
          {/* Added missing icon for alignment consistency */}
          <PlusIcon className="w-4 h-4 text-[var(--color-brand-primary)]  transition-colors" />
          Add New Product
        </Link>

        {/* Subtle divider to separate creation actions from management actions */}
        <div className="h-px bg-[var(--color-border-default)] my-1 mx-2" />

        {/* Secondary Actions: Tightened border-radius and smooth color transitions */}
        <button className="w-full flex items-center gap-3 px-3 py-2 text-[var(--color-text-secondary)] rounded-md text-sm font-medium hover:bg-[var(--color-bg-surface)] hover:text-[var(--color-text-primary)] transition-colors">
          <PackageIcon className="w-4 h-4" />
          Import Products
        </button>

        <button className="w-full flex items-center gap-3 px-3 py-2 text-[var(--color-text-secondary)] rounded-md text-sm font-medium hover:bg-[var(--color-bg-surface)] hover:text-[var(--color-text-primary)] transition-colors">
          <ExternalLinkIcon className="w-4 h-4" />
          Export Products
        </button>
        
      </div>
    </div>
  </div>
)}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto no-scrollbar py-0">
          <div className="flex items-center gap-x-6 border-b px-2 bg-[var(--color-bg-primary)] border-[var(--color-border-default)] min-w-max">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setSelectedTab(tab.id)}
                className={`relative py-3 text-sm font-medium whitespace-nowrap border-b-2 ${
                  selectedTab === tab.id
                    ? "border-[var(--color-brand-primary)] text-[var(--color-brand-primary)]"
                    : "border-transparent text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                }`}
              >
                <span className="inline-block">
                  {tab.label}
                  {tab.count > 0 && (
                    <span className="ml-4 py-1 rounded-full text-xs">
                      {tab.count}
                    </span>
                  )}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* CONTENT SECTION - flex-1 min-h-0 forces inner scrolling */}
      <div className="flex-1 min-h-0 relative z-0">
        {selectedTab === "products" && (
          <ProductsTab
            products={products}
            selectedProducts={selectedProducts}
            setSelectedProducts={setSelectedProducts}
            productPage={productPage}
            setProductPage={setProductPage}
            productTotal={productTotal}
            itemsPerPage={itemsPerPage}
            setItemsPerPage={setItemsPerPage}
            handleDuplicate={handleDuplicate}
            setProductToEdit={setProductToEdit}
            setIsEditModalOpen={setIsEditModalOpen}
            loading={loading}
            error={error}
            fetchProducts={fetchProducts}
            formatPrice={formatPrice}
            getThumbnail={getThumbnail}
          />
        )}
        {selectedTab === "categories" && (
          <CategoriesTab
            categories={categories}
            categoryPage={categoryPage}
            setCategoryPage={setCategoryPage}
            categoryTotal={categoryTotal}
            itemsPerPage={itemsPerPage}
            setItemsPerPage={setItemsPerPage}
            loading={loading}
            error={error}
            fetchCategories={fetchCategories}
            onEditCategory={(category) => {
              setCategoryToEdit(category);
              setIsCategoryModalOpen(true);
            }}
            storeSlug={storeSlug}
          />
        )}
        {selectedTab === "discounts" && (
          <div className="p-4">Discounts Tab</div>
        )}
        {selectedTab === "coupons" && (
          <CouponsTab
            itemsPerPage={itemsPerPage}
            setItemsPerPage={setItemsPerPage}
            searchQuery={searchQuery}
            refreshSignal={couponRefreshSignal}
            onTotalChange={setCouponTotal}
            onEditCoupon={(coupon) => {
              setCouponToEdit(coupon);
              setIsEditCouponModalOpen(true);
            }}
          />
        )}
      </div>

      <AddCouponModal
        isOpen={isCouponModalOpen}
        onClose={() => setIsCouponModalOpen(false)}
        onSave={async () => {
          setCouponRefreshSignal((s) => s + 1);
        }}
      />
      {isEditCouponModalOpen && couponToEdit && (
        <EditCouponModal
          key={couponToEdit.id}
          isOpen={isEditCouponModalOpen}
          onClose={() => {
            setIsEditCouponModalOpen(false);
            setCouponToEdit(null);
          }}
          onSave={async () => {
            setCouponRefreshSignal((s) => s + 1);
          }}
          coupon={couponToEdit}
        />
      )}
      <EditProductModal
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false);
          setProductToEdit(null);
        }}
        product={productToEdit}
        onSave={handleSaveProduct}
        categories={categories}
      />
      <CategoryManager
        key={categoryToEdit?.id ?? "new-category"}
        isOpen={isCategoryModalOpen}
        initialCategory={categoryToEdit}
        onClose={() => {
          setIsCategoryModalOpen(false);
          setCategoryToEdit(null);
          if (selectedTab === "categories") {
            fetchCategories();
          }
        }}
        onCategoryChanged={() => {
          if (selectedTab === "categories") {
            fetchCategories();
          }
        }}
      />
    </div>
  );
};

export default ProductsPage;