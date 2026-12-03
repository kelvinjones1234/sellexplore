"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { signOut } from "next-auth/react";
import { PlusIcon, SearchIcon, XIcon } from "@/src/components/icons";
import FloatingLabelInput from "@/src/components/floating-label-input";
import DashboardPageHeader from "@/src/app/(seller)/components/dashboard-page-header";
import { useToast } from "@/src/context/toast-context";
import {
  getProductsAction,
  duplicateProductAction,
  updateProductAction,
} from "@/src/actions/manage-product.actions";
import { getPaginatedCategoriesAction } from "@/src/actions/category.actions";
import type { CouponDTO } from "@/src/actions/coupon.actions";
import { Product, Category, ProductImage } from "../product.types";
import CategoryManager from "./category-manager";
import EditProductModal from "./edit-product-modal";
import CategoriesTab from "./categories-tab";
import ProductsTab from "./products-tab";
import CouponsTab from "./coupon-tab";
import DiscountsTab from "./discount-tab";
import AddCouponModal from "./add-coupon-modal";
import EditCouponModal from "./edit-coupon-modal";

const VALID_TABS = new Set(["products", "categories", "coupons", "discounts"]);

const ProductsPage: React.FC<{ storeSlug?: string | null }> = ({
  storeSlug,
}) => {
  const { showToast } = useToast();
  const logout = () => signOut({ callbackUrl: "/signin?sessionExpired=1" });

  // --- Data State ---
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [productsError, setProductsError] = useState<string | null>(null);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);
  const [productsRefreshTick, setProductsRefreshTick] = useState(0);
  const [categoriesRefreshTick, setCategoriesRefreshTick] = useState(0);
  const [productsLoadedKey, setProductsLoadedKey] = useState<string | null>(
    null,
  );
  const [categoriesLoadedKey, setCategoriesLoadedKey] = useState<string | null>(
    null,
  );

  // --- Navigation & Filtering ---
  const [searchQuery, setSearchQuery] = useState("");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const selectedTab =
    tabParam && VALID_TABS.has(tabParam) ? tabParam : "products";
  const setSelectedTab = useCallback(
    (tab: string) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("tab", tab);
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  // --- Pagination & Selection ---
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [selectedProducts, setSelectedProducts] = useState<string[]>([]);
  const [productPage, setProductPage] = useState(1);
  const [categoryPage, setCategoryPage] = useState(1);
  const [productTotal, setProductTotal] = useState(0);
  const [categoryTotal, setCategoryTotal] = useState(0);
  const [couponTotal, setCouponTotal] = useState(0);

  // --- Modals State ---
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [categoryModalSession, setCategoryModalSession] = useState(0);
  const [categoryToEdit, setCategoryToEdit] = useState<Category | null>(null);
  const [isCouponModalOpen, setIsCouponModalOpen] = useState(false);
  const [couponRefreshSignal, setCouponRefreshSignal] = useState(0);
  const [isEditCouponModalOpen, setIsEditCouponModalOpen] = useState(false);
  const [editCouponSession, setEditCouponSession] = useState(0);
  const [couponToEdit, setCouponToEdit] = useState<CouponDTO | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [productToEdit, setProductToEdit] = useState<Product | null>(null);
  const [isSavingProduct, setIsSavingProduct] = useState(false);

  // --- Data Fetching ---
  const isUnauthorized = (err: unknown, message: string) =>
    message.includes("401") ||
    message.toLowerCase().includes("unauthorized") ||
    (typeof err === "object" &&
      err !== null &&
      "status" in err &&
      err.status === 401);

  const productsRequestKey = `${productPage}|${searchQuery}|${itemsPerPage}|${productsRefreshTick}`;
  const productsLoading =
    selectedTab === "products" && productsLoadedKey !== productsRequestKey;

  const catQuery = selectedTab === "categories" ? searchQuery : "";
  const catLimit = selectedTab === "categories" ? itemsPerPage : 100;
  const categoriesRequestKey = `${categoryPage}|${catQuery}|${catLimit}|${categoriesRefreshTick}`;
  const categoriesLoading =
    selectedTab === "categories" &&
    categoriesLoadedKey !== categoriesRequestKey;

  const fetchProducts = useCallback(async () => {
    setProductsRefreshTick((t) => t + 1);
  }, []);

  const fetchCategories = useCallback(async () => {
    setCategoriesRefreshTick((t) => t + 1);
  }, []);

  useEffect(() => {
    if (selectedTab !== "products") return;
    let cancelled = false;
    const run = async () => {
      try {
        const data = await getProductsAction(
          productPage,
          searchQuery,
          itemsPerPage,
        );
        if (cancelled) return;
        setProducts((data.results as unknown as Product[]) || []);
        setProductTotal(data.count || 0);
        setProductsError(null);
      } catch (err: unknown) {
        if (cancelled) return;
        console.error("Failed to fetch products:", err);
        const message =
          err instanceof Error ? err.message : "Failed to fetch products";
        setProductsError(message);
        if (isUnauthorized(err, message)) {
          setProductsError("Session expired. Please log in again.");
          logout();
        }
      } finally {
        if (!cancelled) setProductsLoadedKey(productsRequestKey);
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [selectedTab, productPage, searchQuery, itemsPerPage, productsRequestKey]);

  useEffect(() => {
    if (selectedTab !== "products" && selectedTab !== "categories") return;
    let cancelled = false;
    const run = async () => {
      try {
        const data = await getPaginatedCategoriesAction(
          categoryPage,
          catQuery,
          catLimit,
        );
        if (cancelled) return;
        setCategories((data.results as unknown as Category[]) || []);
        setCategoryTotal(data.count || 0);
        setCategoriesError(null);
      } catch (err: unknown) {
        if (cancelled) return;
        console.error("Failed to fetch categories:", err);
        const message =
          err instanceof Error ? err.message : "Failed to fetch categories";
        setCategoriesError(message);
        if (isUnauthorized(err, message)) {
          setCategoriesError("Session expired. Please log in again.");
          logout();
        }
      } finally {
        if (!cancelled) setCategoriesLoadedKey(categoriesRequestKey);
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [
    selectedTab,
    categoryPage,
    catQuery,
    catLimit,
    categoriesRequestKey,
  ]);

  // --- Handlers ---
  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setProductPage(1);
    setCategoryPage(1);
  };

  const handleDuplicate = async (product: Product) => {
    try {
      await duplicateProductAction(product.id);
      showToast("Duplicated", "Product duplicated successfully", "success");
      await fetchProducts();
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
    setIsSavingProduct(true);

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

      const editableProduct = updatedProduct as Product & {
        thumbnailIndex?: number;
        deletedImageIds?: string[];
      };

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
      showToast("Error", errorMessage, "error");
      console.error("Error saving product:", err);
    } finally {
      setIsSavingProduct(false);
    }
  };

  // --- Derived ---
  const tabs = useMemo(
    () => [
      { id: "products", label: "Products", count: productTotal },
      { id: "categories", label: "Categories", count: categoryTotal },
      { id: "coupons", label: "Coupons", count: couponTotal },
      { id: "discounts", label: "Discounts", count: 0 },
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

  const searchPlaceholder = useMemo(() => {
    if (selectedTab === "categories") return "Search categories...";
    if (selectedTab === "coupons") return "Search coupons...";
    return "Search products...";
  }, [selectedTab]);

  return (
    <div className="mx-auto w-full max-w-[1160px] px-3 sm:px-6 lg:px-8 py-4 md:py-7 space-y-4 md:space-y-5">
      <DashboardPageHeader
        title="Products"
        subtitle="Inventory, categories, and coupons."
        actions={
          <>
            {selectedTab === "products" && (
              <Link
                href="/dashboard/product/add-product"
                className="dash-btn-primary shadow-none h-9 px-3.5 inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap"
              >
                <PlusIcon className="w-4 h-4" strokeWidth={1.75} />
                <span>Add product</span>
              </Link>
            )}
            {selectedTab === "categories" && (
              <button
                type="button"
                onClick={() => {
                  setCategoryToEdit(null);
                  setCategoryModalSession((s) => s + 1);
                  setIsCategoryModalOpen(true);
                }}
                className="dash-btn-primary shadow-none h-9 px-3.5 inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap"
              >
                <PlusIcon className="w-4 h-4" strokeWidth={1.75} />
                <span>New category</span>
              </button>
            )}
            {(selectedTab === "coupons" || selectedTab === "discounts") && (
              <button
                type="button"
                onClick={() => setIsCouponModalOpen(true)}
                className="dash-btn-primary shadow-none h-9 px-3.5 inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap"
              >
                <PlusIcon className="w-4 h-4" strokeWidth={1.75} />
                <span>Create coupon</span>
              </button>
            )}
          </>
        }
      />

      {/* Catalog Workbench Card */}
      <section className="dash-card shadow-none overflow-hidden">
        {/* Tabs + Search Toolbar */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 px-3 sm:px-4 pt-2 pb-2.5 md:py-0 border-b border-[var(--dash-border)] bg-[var(--dash-surface)]">
          <div
            role="tablist"
            aria-label="Catalog sections"
            className="flex items-center gap-1 overflow-x-auto no-scrollbar -mx-1 px-1"
          >
            {tabs.map((tab) => {
              const isActive = selectedTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setSelectedTab(tab.id)}
                  className={`relative inline-flex items-center gap-2 px-3 py-3 text-[13px] font-medium tracking-[-0.01em] whitespace-nowrap border-b-2 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--dash-brand)] ${
                    isActive
                      ? "border-[var(--dash-brand)] text-[var(--dash-ink)]"
                      : "border-transparent text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.count > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[11px] font-medium tabular-nums leading-none ${
                        isActive
                          ? "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)]"
                          : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-tertiary)]"
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {selectedTab !== "discounts" && (
            <div className="relative w-full md:w-64 lg:w-72 md:py-2 shrink-0">
              <FloatingLabelInput
                type="search"
                name="catalog-search"
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                icon={<SearchIcon strokeWidth={1.6} />}
                className="pr-8 [&::-webkit-search-cancel-button]:hidden"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => handleSearchChange("")}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 inline-flex items-center justify-center rounded-full text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] transition-colors"
                >
                  <XIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Active Tab Content */}
        <div>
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
              loading={productsLoading}
              error={productsError}
              fetchProducts={fetchProducts}
              formatPrice={formatPrice}
              getThumbnail={getThumbnail}
              storeSlug={storeSlug}
              searchQuery={searchQuery}
              onClearSearch={() => handleSearchChange("")}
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
              loading={categoriesLoading}
              error={categoriesError}
              fetchCategories={fetchCategories}
              onEditCategory={(category) => {
                setCategoryToEdit(category);
                setCategoryModalSession((s) => s + 1);
                setIsCategoryModalOpen(true);
              }}
              onCreateCategory={() => {
                setCategoryToEdit(null);
                setCategoryModalSession((s) => s + 1);
                setIsCategoryModalOpen(true);
              }}
              storeSlug={storeSlug}
              searchQuery={searchQuery}
              onClearSearch={() => handleSearchChange("")}
            />
          )}

          {selectedTab === "coupons" && (
            <CouponsTab
              itemsPerPage={itemsPerPage}
              setItemsPerPage={setItemsPerPage}
              searchQuery={searchQuery}
              onClearSearch={() => handleSearchChange("")}
              refreshSignal={couponRefreshSignal}
              onTotalChange={setCouponTotal}
              onEditCoupon={(coupon) => {
                setCouponToEdit(coupon);
                setEditCouponSession((s) => s + 1);
                setIsEditCouponModalOpen(true);
              }}
              onCreateCoupon={() => setIsCouponModalOpen(true)}
            />
          )}

          {selectedTab === "discounts" && (
            <DiscountsTab onNavigateTab={setSelectedTab} />
          )}
        </div>
      </section>

      {/* Modals */}
      <AddCouponModal
        isOpen={isCouponModalOpen}
        onClose={() => setIsCouponModalOpen(false)}
        onSave={async () => {
          setCouponRefreshSignal((s) => s + 1);
        }}
      />

      {couponToEdit && (
        <EditCouponModal
          key={`${couponToEdit.id}-${editCouponSession}`}
          isOpen={isEditCouponModalOpen}
          onClose={() => setIsEditCouponModalOpen(false)}
          onSave={async () => {
            setCouponRefreshSignal((s) => s + 1);
          }}
          coupon={couponToEdit}
        />
      )}

      <EditProductModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        product={productToEdit}
        onSave={handleSaveProduct}
        categories={categories}
        isSaving={isSavingProduct}
      />

      <CategoryManager
        key={`${categoryToEdit?.id ?? "new-category"}-${categoryModalSession}`}
        isOpen={isCategoryModalOpen}
        initialCategory={categoryToEdit}
        onClose={() => {
          setIsCategoryModalOpen(false);
          if (selectedTab === "categories") {
            fetchCategories();
          }
        }}
        onCategoryChanged={() => {
          fetchCategories();
        }}
      />
    </div>
  );
};

export default ProductsPage;
