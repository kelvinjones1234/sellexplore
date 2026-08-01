"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Search, ChevronDown, ExternalLink, Plus, Package } from "lucide-react";
import CategoryManager from "./CategoryManager";
import { Product, Category, ProductImage } from "../types";
import ProductDeleteModal from "./DeleteProductModal";
import EditProductModal from "./EditProductModal";
import CategoriesTab from "./CategoriesTab";
import ProductsTab from "./ProductsTab";
import CouponsTab from "./CouponTab";
import CouponModal from "./AddCouponModal";
import Link from "next/link";
import { useToast } from "@/src/context/ToastContext";
import FloatingLabelInput from "@/src/components/FloatingLabelInput";
import PageLoader from "@/src/components/PageLoader";
import { signOut } from "next-auth/react";

// Server Actions
import {
  getProductsAction,
  duplicateProductAction,
  deleteProductAction,
  deleteProductsBulkAction,
  updateProductAction,
} from "@/src/actions/manageProduct.actions";
import { getPaginatedCategoriesAction } from "@/src/actions/category.actions";

const TAB_STORAGE_KEY = "selectedTab";

const Main: React.FC = () => {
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
  const [isCouponModalOpen, setIsCouponModalOpen] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);

  // Modal State
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [productToEdit, setProductToEdit] = useState<Product | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Pagination Counts
  const [productPage, setProductPage] = useState(1);
  const [categoryPage, setCategoryPage] = useState(1);
  const [productTotal, setProductTotal] = useState(0);
  const [categoryTotal, setCategoryTotal] = useState(0);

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
    } catch (err: any) {
      console.error("Failed to fetch products:", err);
      setError(err.message || "Failed to fetch products");
      if (err.message?.includes("401") || err.status === 401) {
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

      const data = await getPaginatedCategoriesAction(categoryPage, query, limit);
      setCategories((data.results as unknown as Category[]) || []);
      setCategoryTotal(data.count || 0);
    } catch (err: any) {
      console.error("Failed to fetch categories:", err);
      setError(err.message || "Failed to fetch categories");
      if (err.message?.includes("401") || err.status === 401) {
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
    } catch (err: any) {
      console.error("Duplicate error:", err);
      showToast("Error", err.message || "Failed to duplicate product", "error");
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

      // 1. Append standard product fields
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

      // 2. Append thumbnail index
      if (editableProduct.thumbnailIndex !== undefined) {
        formData.append(
          "thumbnailIndex",
          editableProduct.thumbnailIndex.toString(),
        );
      }

      // 3. Append deleted image IDs
      if (
        editableProduct.deletedImageIds &&
        editableProduct.deletedImageIds.length > 0
      ) {
        formData.append(
          "deletedImageIds",
          JSON.stringify(editableProduct.deletedImageIds),
        );
      }

      // 4. Upload new images sequentially to your API route and collect URLs
      const uploadedUrls: string[] = [];
      if (newFiles.length > 0) {
        // Optional: showToast("Info", `Uploading ${newFiles.length} new image(s)...`, "info");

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

      // 5. Append the uploaded URLs (strings) to the final form data
      uploadedUrls.forEach((url) => {
        formData.append("newImageUrls", url);
      });

      // 6. Trigger the Server Action
      const completeUpdatedProduct = await updateProductAction(formData);

      // 7. Update UI State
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

  const handleDelete = async (input: Product | string[]) => {
    setIsDeleting(true);
    setError(null);

    try {
      if (Array.isArray(input)) {
        await deleteProductsBulkAction(input);
        setProducts((prev) => prev.filter((p) => !input.includes(p.id)));
        setProductTotal((prev) => prev - input.length);
        setSelectedProducts([]);
      } else {
        await deleteProductAction(input.id);
        setProducts((prev) => prev.filter((p) => p.id !== input.id));
        setProductTotal((prev) => prev - 1);
        setSelectedProducts((prev) => prev.filter((id) => id !== input.id));
      }

      setIsDeleteModalOpen(false);
      setProductToDelete(null);
      showToast("Deleted", "Product deleted successfully", "success");
    } catch (err: unknown) {
      const errorMessage =
        err instanceof Error
          ? err.message
          : "Failed to delete product(s). Please try again.";
      setError(errorMessage);
      showToast("Error", errorMessage, "error");
      console.error("Error deleting product(s):", err);
    } finally {
      setIsDeleting(false);
    }
  };

  // --- Derived Data ---

  const tabs = useMemo(
    () => [
      { id: "products", label: "Products", count: productTotal },
      { id: "categories", label: "Categories", count: categoryTotal },
      { id: "discounts", label: "Discounts", count: 0 },
      { id: "coupons", label: "Coupons", count: 0 },
    ],
    [productTotal, categoryTotal],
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

  // Brief initial mount check to prevent SSR tab hydration mismatch
  if (!isInitialized) {
    return <PageLoader message="Initializing store dashboard..." />;
  }

  return (
    <div className="min-h-screen bg-[var(--color-bg-primary)] relative">
      <div>
        <div className="flex items-center justify-between px-4 pt-6">
          <h2
            className={`font-medium text-[var(--color-text-primary)] mb-2 ${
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
              <Search className="w-5 h-5" />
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
                    <Plus className="w-5 h-5" />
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
                  {selectedTab !== "coupons" && (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </span>
              </button>
              {isQuickActionsOpen && (
                <div
                  ref={quickActionsRef}
                  className="absolute top-full right-0 mt-2 z-50"
                >
                  <div className="bg-[var(--color-bg-primary)] rounded-xl shadow-sm border border-[var(--color-border-default)] p-4 min-w-[200px]">
                    <div className="space-y-2">
                      <Link
                        href="/dashboard/products/add-product"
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
              )}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto no-scrollbar sticky top-0 py-0 z-10">
          <div className="flex items-center gap-x-6 border-b px-4 bg-[var(--color-bg-primary)] border-[var(--color-border-default)] min-w-max">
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

        <div className="relative z-0">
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
              isDeleting={isDeleting}
              handleDelete={handleDelete}
              handleDuplicate={handleDuplicate}
              setProductToDelete={setProductToDelete}
              setIsDeleteModalOpen={setIsDeleteModalOpen}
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
            />
          )}
        </div>
      </div>

      <CouponModal
        isOpen={isCouponModalOpen}
        onClose={() => setIsCouponModalOpen(false)}
        onSave={async (data) => {
          console.log("Coupon save triggered", data);
        }}
        coupon={null}
      />
      <ProductDeleteModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setProductToDelete(null);
        }}
        onConfirm={() => productToDelete && handleDelete(productToDelete)}
        product={productToDelete}
        isDeleting={isDeleting}
      />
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
        isOpen={isCategoryModalOpen}
        onClose={() => {
          setIsCategoryModalOpen(false);
          if (selectedTab === "categories") {
            fetchCategories();
          }
        }}
      />
    </div>
  );
};

export default Main;
