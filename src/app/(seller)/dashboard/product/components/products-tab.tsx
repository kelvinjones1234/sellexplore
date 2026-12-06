"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  PackageIcon,
  PlusIcon,
  Trash2Icon,
} from "@/src/components/icons";
import PageLoader from "@/src/components/page-loader";
import ConfirmationModal from "@/src/components/confirmation-modal";
import { useToast } from "@/src/context/toast-context";
import {
  deleteProductAction,
  deleteProductsBulkAction,
} from "@/src/actions/manage-product.actions";
import { Product, ProductImage, ProductOption } from "../product.types";
import ProductActions from "./product-actions";
import {
  CatalogBulkBar,
  CatalogEmptyState,
  CatalogErrorState,
  CatalogPagination,
  dashCheckboxClass,
} from "./catalog-primitives";

type DeleteTarget =
  | { kind: "single"; product: Product }
  | { kind: "bulk"; ids: string[] };

interface ProductsTabProps {
  products: Product[];
  selectedProducts: string[];
  setSelectedProducts: React.Dispatch<React.SetStateAction<string[]>>;
  productPage: number;
  setProductPage: React.Dispatch<React.SetStateAction<number>>;
  productTotal: number;
  itemsPerPage: number;
  setItemsPerPage: React.Dispatch<React.SetStateAction<number>>;
  handleDuplicate: (product: Product) => Promise<void>;
  setProductToEdit: React.Dispatch<React.SetStateAction<Product | null>>;
  setIsEditModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  loading: boolean;
  error: string | null;
  fetchProducts: () => Promise<void>;
  formatPrice: (price: number | string, currency: string) => string;
  getThumbnail: (images: ProductImage[]) => string | null;
  storeSlug?: string | null;
  searchQuery?: string;
  onClearSearch?: () => void;
}

function getStockStatus(product: Product) {
  if (product.adminUnlistedAt) {
    return {
      label: "Unlisted by Admin",
      badgeClass:
        "bg-[#fef2f2] text-[#c83232] border border-[#f5c2c2]",
      dotClass: "bg-[#c83232]",
    };
  }
  const qty = Number(product.quantity);
  if (!product.availability) {
    return {
      label: "Unavailable",
      badgeClass:
        "bg-[#f2f4f5] text-[#787574] border border-[#d1d5db]",
      dotClass: "bg-[#787574]",
    };
  }
  if (qty <= 0) {
    return {
      label: "Out of stock",
      badgeClass:
        "bg-[#fef2f2] text-[#c83232] border border-[#f5c2c2]",
      dotClass: "bg-[#c83232]",
    };
  }
  if (qty <= 5) {
    return {
      label: "Low stock",
      badgeClass:
        "bg-[#fef7ec] text-[#a16207] border border-[#f2d4a7]",
      dotClass: "bg-[#a16207]",
    };
  }
  return {
    label: "Available",
    badgeClass:
      "bg-[#eef8f3] text-[#16794f] border border-[#c3dfd2]",
    dotClass: "bg-[#16794f]",
  };
}

function getWholesaleSyncBadge(product: Product): {
  label: string;
  badgeClass: string;
} | null {
  if (!product.wholesaleSyncState) {
    return null;
  }
  if (product.wholesaleSyncState === "source_out_of_stock") {
    return {
      label: "Source Out of Stock",
      badgeClass: "bg-[#fef2f2] text-[#c83232] border border-[#f5c2c2]",
    };
  }
  if (product.wholesaleSyncState === "synced") {
    return {
      label: "Synced",
      badgeClass: "bg-[#eef8f3] text-[#16794f] border border-[#c3dfd2]",
    };
  }
  return {
    label: "Manual",
    badgeClass: "bg-[#f2f4f5] text-[#332f2d] border border-[#d1d5db]",
  };
}

const ProductsTab: React.FC<ProductsTabProps> = ({
  products,
  selectedProducts,
  setSelectedProducts,
  productPage,
  setProductPage,
  productTotal,
  itemsPerPage,
  setItemsPerPage,
  handleDuplicate,
  setProductToEdit,
  setIsEditModalOpen,
  loading,
  error,
  fetchProducts,
  formatPrice,
  getThumbnail,
  storeSlug,
  searchQuery,
  onClearSearch,
}) => {
  const { showToast } = useToast();
  const router = useRouter();
  const totalPages = Math.ceil(productTotal / itemsPerPage);

  const selectAllRef = useRef<HTMLInputElement>(null);

  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const allSelected =
    products.length > 0 &&
    products.every((p) => selectedProducts.includes(p.id));
  const someSelected =
    products.some((p) => selectedProducts.includes(p.id)) && !allSelected;
  const selectedCount = selectedProducts.length;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someSelected;
    }
  }, [someSelected]);

  const openProductDetail = (productId: string) => {
    router.push(`/dashboard/product/${productId}`);
  };

  const countOptions = (options: ProductOption[]) =>
    options.reduce((sum, opt) => sum + (opt.options?.length || 0), 0);

  const handleRowSelect = (productId: string, checked: boolean) => {
    setSelectedProducts((prev) =>
      checked ? [...prev, productId] : prev.filter((id) => id !== productId),
    );
  };

  const toggleAll = () => {
    if (allSelected) {
      const pageIds = new Set(products.map((p) => p.id));
      setSelectedProducts((prev) => prev.filter((id) => !pageIds.has(id)));
    } else {
      const pageIds = products.map((p) => p.id);
      setSelectedProducts((prev) =>
        Array.from(new Set([...prev, ...pageIds])),
      );
    }
  };

  const openSingleDeleteModal = (product: Product) => {
    setDeleteError(null);
    setDeleteTarget({ kind: "single", product });
  };

  const openBulkDeleteModal = () => {
    if (selectedProducts.length === 0) return;
    setDeleteError(null);
    setDeleteTarget({ kind: "bulk", ids: [...selectedProducts] });
  };

  const closeDeleteModal = () => {
    if (isDeleting) return;
    setDeleteTarget(null);
    setDeleteError(null);
  };

  const handleDelete = async (input: Product | string[]) => {
    if (Array.isArray(input)) {
      openBulkDeleteModal();
    } else {
      openSingleDeleteModal(input);
    }
  };

  const handleSingleDelete = async (id: string) => {
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await deleteProductAction(id);
      showToast("Deleted", "Product deleted successfully", "success");
      setDeleteTarget(null);
      setSelectedProducts((prev) => prev.filter((pid) => pid !== id));
      await fetchProducts();
    } catch (err: unknown) {
      setDeleteError(
        (err instanceof Error ? err.message : null) ||
          "Failed to delete product",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const handleBulkDelete = async (ids: string[]) => {
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await deleteProductsBulkAction(ids);
      showToast(
        "Deleted",
        `${ids.length} ${ids.length === 1 ? "product" : "products"} deleted successfully`,
        "success",
      );
      setDeleteTarget(null);
      setSelectedProducts([]);
      await fetchProducts();
    } catch (err: unknown) {
      setDeleteError(
        (err instanceof Error ? err.message : null) ||
          "Failed to delete products",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    if (deleteTarget.kind === "bulk") {
      handleBulkDelete(deleteTarget.ids);
    } else {
      handleSingleDelete(deleteTarget.product.id);
    }
  };

  if (loading) {
    return <PageLoader message="Loading products..." className="min-h-[360px]" />;
  }

  if (error) {
    return (
      <CatalogErrorState
        title="Could not load products"
        message={error}
        onRetry={fetchProducts}
      />
    );
  }

  const emptyState = searchQuery ? (
    <CatalogEmptyState
      icon={<PackageIcon className="w-5 h-5" strokeWidth={1.6} />}
      title="No matching products"
      description={`No products matched "${searchQuery}". Try another keyword.`}
      action={
        onClearSearch && (
          <button
            type="button"
            onClick={onClearSearch}
            className="dash-btn-secondary shadow-none h-9 px-4"
          >
            Clear search
          </button>
        )
      }
    />
  ) : (
    <CatalogEmptyState
      icon={<PackageIcon className="w-5 h-5" strokeWidth={1.6} />}
      title="No products yet"
      description="Add your first product to start showcasing items on your storefront."
      action={
        <Link
          href="/dashboard/product/add-product"
          className="dash-btn-primary shadow-none h-9 px-4 inline-flex items-center gap-1.5"
        >
          <PlusIcon className="w-4 h-4" strokeWidth={1.75} />
          <span>Add product</span>
        </Link>
      }
    />
  );

  return (
    <div className="flex flex-col">
      <CatalogBulkBar
        selectedCount={selectedCount}
        singularLabel="product"
        pluralLabel="products"
        onClear={() => setSelectedProducts([])}
        onDelete={openBulkDeleteModal}
        isDeleting={isDeleting}
      />

      {/* Mobile List */}
      <div className="md:hidden divide-y divide-[var(--dash-border)]">
        {products.length === 0
          ? emptyState
          : products.map((product) => {
              const thumbnail = getThumbnail(product.images);
              const status = getStockStatus(product);
              const wholesaleBadge = getWholesaleSyncBadge(product);
              const optionCount = countOptions(product.options);
              const hasDiscount =
                product.discountPrice != null &&
                product.discountPrice !== "" &&
                Number(product.discountPrice) > 0 &&
                Number(product.discountPrice) < Number(product.price);

              return (
                <div
                  key={product.id}
                  className="flex items-center gap-2 px-3 py-3 hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150"
                >
                  <div
                    className="flex items-center justify-center w-9 h-10 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="checkbox"
                      checked={selectedProducts.includes(product.id)}
                      onChange={(e) =>
                        handleRowSelect(product.id, e.target.checked)
                      }
                      aria-label={`Select ${product.name}`}
                      className={dashCheckboxClass}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => openProductDetail(product.id)}
                    className="flex items-center gap-3 flex-1 min-w-0 text-left rounded-[10px] py-0.5 active:scale-[0.99] transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
                  >
                    <div className="w-12 h-12 rounded-[10px] bg-[var(--dash-surface-subtle)] ring-1 ring-black/10 shrink-0 overflow-hidden flex items-center justify-center">
                      {thumbnail ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={thumbnail}
                          alt={product.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <PackageIcon
                          className="w-5 h-5 text-[var(--dash-ink-muted)]"
                          strokeWidth={1.6}
                        />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="text-[13.5px] font-medium tracking-[-0.01em] text-[var(--dash-ink)] truncate">
                        {product.name}
                      </p>

                      <div className="flex items-baseline gap-1.5 mt-0.5">
                        <span className="text-[13px] font-semibold tabular-nums text-[var(--dash-ink)]">
                          {formatPrice(
                            hasDiscount ? product.discountPrice! : product.price,
                            "NGN",
                          )}
                        </span>
                        {hasDiscount && (
                          <span className="text-[11px] tabular-nums line-through text-[var(--dash-ink-muted)]">
                            {formatPrice(product.price, "NGN")}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 mt-1 text-[11.5px] text-[var(--dash-ink-tertiary)] tabular-nums flex-wrap min-w-0">
                        <span className="inline-flex items-center gap-1">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${status.dotClass}`}
                          />
                          {status.label}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Qty {product.quantity}</span>
                        {optionCount > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{optionCount} opts</span>
                          </>
                        )}
                        {wholesaleBadge && (
                          <span
                            title={
                              product.sourceStoreName
                                ? `Supplier: ${product.sourceStoreName}`
                                : undefined
                            }
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-medium max-w-full truncate ${wholesaleBadge.badgeClass}`}
                          >
                            {wholesaleBadge.label}
                          </span>
                        )}
                      </div>
                      {product.adminUnlistedAt && product.adminUnlistedReason && (
                        <p className="text-[11px] text-[var(--dash-danger)] truncate mt-0.5">
                          Reason: {product.adminUnlistedReason}
                        </p>
                      )}
                    </div>
                  </button>

                  <ProductActions
                    product={product}
                    variant="mobile"
                    storeSlug={storeSlug}
                    onDelete={handleDelete}
                    onDuplicate={handleDuplicate}
                    onOpenDeleteModal={openSingleDeleteModal}
                    onOpenEditModal={(item) => {
                      setProductToEdit(item);
                      setIsEditModalOpen(true);
                    }}
                  />
                </div>
              );
            })}
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block overflow-x-auto">
        {products.length === 0 ? (
          emptyState
        ) : (
          <table className="w-full min-w-[780px] border-collapse">
            <thead>
              <tr className="bg-[var(--dash-surface-subtle)] border-b border-[var(--dash-border)]">
                <th className="w-12 px-4 py-3 text-left">
                  <input
                    ref={selectAllRef}
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleAll}
                    aria-label="Select all products"
                    className={dashCheckboxClass}
                  />
                </th>
                <th className="py-3 px-4 text-left dash-overline">Product</th>
                <th className="py-3 px-4 text-left dash-overline">Status</th>
                <th className="py-3 px-4 text-left dash-overline">Stock</th>
                <th className="py-3 px-4 text-left dash-overline">Price</th>
                <th className="py-3 px-4 text-left dash-overline">Options</th>
                <th className="py-3 px-4 text-right dash-overline">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--dash-border)]">
              {products.map((product) => {
                const thumbnail = getThumbnail(product.images);
                const status = getStockStatus(product);
                const wholesaleBadge = getWholesaleSyncBadge(product);
                const optionCount = countOptions(product.options);
                const hasDiscount =
                  product.discountPrice != null &&
                  product.discountPrice !== "" &&
                  Number(product.discountPrice) > 0 &&
                  Number(product.discountPrice) < Number(product.price);

                return (
                  <tr
                    key={product.id}
                    onClick={() => openProductDetail(product.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        openProductDetail(product.id);
                      }
                    }}
                    tabIndex={0}
                    role="link"
                    aria-label={`View ${product.name} details`}
                    className="group hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--dash-brand)]"
                  >
                    <td
                      className="w-12 px-4 py-3.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        checked={selectedProducts.includes(product.id)}
                        onChange={(e) =>
                          handleRowSelect(product.id, e.target.checked)
                        }
                        aria-label={`Select ${product.name}`}
                        className={dashCheckboxClass}
                      />
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-[8px] bg-[var(--dash-surface-subtle)] ring-1 ring-black/10 shrink-0 overflow-hidden flex items-center justify-center">
                          {thumbnail ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={thumbnail}
                              alt={product.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <PackageIcon
                              className="w-4 h-4 text-[var(--dash-ink-muted)]"
                              strokeWidth={1.6}
                            />
                          )}
                        </div>
                        <div className="min-w-0">
                          <Link
                            href={`/dashboard/product/${product.id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="text-[13.5px] font-medium tracking-[-0.01em] text-[var(--dash-ink)] group-hover:text-[var(--dash-brand)] transition-colors block truncate max-w-[260px]"
                          >
                            {product.name}
                          </Link>
                          {product.category?.name && (
                            <span className="text-[12px] text-[var(--dash-ink-tertiary)] truncate block max-w-[260px]">
                              {product.category.name}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex flex-col items-start gap-1">
                        <span
                          title={product.adminUnlistedReason || undefined}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-medium ${status.badgeClass}`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${status.dotClass}`}
                          />
                          {status.label}
                        </span>
                        {wholesaleBadge && (
                          <span
                            title={
                              product.sourceStoreName
                                ? `Supplier: ${product.sourceStoreName}`
                                : undefined
                            }
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium ${wholesaleBadge.badgeClass}`}
                          >
                            {wholesaleBadge.label}
                          </span>
                        )}
                      </div>
                      {product.adminUnlistedAt && product.adminUnlistedReason && (
                        <p className="text-[11px] text-[var(--dash-danger)] truncate max-w-[180px] mt-1">
                          {product.adminUnlistedReason}
                        </p>
                      )}
                    </td>

                    <td className="px-4 py-3.5">
                      <span className="text-[13.5px] font-medium tabular-nums text-[var(--dash-ink-secondary)]">
                        {Number(product.quantity).toLocaleString()}
                      </span>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex flex-col">
                        <span className="text-[13.5px] font-medium tabular-nums text-[var(--dash-ink)]">
                          {formatPrice(
                            hasDiscount ? product.discountPrice! : product.price,
                            "NGN",
                          )}
                        </span>
                        {hasDiscount && (
                          <span className="text-[11.5px] tabular-nums line-through text-[var(--dash-ink-muted)]">
                            {formatPrice(product.price, "NGN")}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <span className="text-[13px] tabular-nums text-[var(--dash-ink-tertiary)]">
                        {optionCount > 0 ? optionCount : "—"}
                      </span>
                    </td>

                    <td
                      className="px-4 py-3.5 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex justify-end">
                        <ProductActions
                          product={product}
                          variant="desktop"
                          storeSlug={storeSlug}
                          onDelete={handleDelete}
                          onDuplicate={handleDuplicate}
                          onOpenDeleteModal={openSingleDeleteModal}
                          onOpenEditModal={(item) => {
                            setProductToEdit(item);
                            setIsEditModalOpen(true);
                          }}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {products.length > 0 && (
        <CatalogPagination
          page={productPage}
          totalPages={totalPages}
          totalItems={productTotal}
          itemsPerPage={itemsPerPage}
          onPageChange={setProductPage}
          onItemsPerPageChange={(newSize) => {
            setItemsPerPage(newSize);
            setProductPage(1);
          }}
        />
      )}

      <ConfirmationModal
        isOpen={!!deleteTarget}
        onClose={closeDeleteModal}
        onConfirm={confirmDelete}
        title={
          deleteTarget?.kind === "bulk" ? "Delete products" : "Delete product"
        }
        description={
          deleteTarget?.kind === "bulk" ? (
            <>
              Are you sure you want to delete{" "}
              <span className="font-semibold text-[var(--dash-ink)]">
                {deleteTarget.ids.length}
              </span>{" "}
              {deleteTarget.ids.length === 1 ? "product" : "products"}? This
              action cannot be undone.
            </>
          ) : (
            <>
              Are you sure you want to delete{" "}
              <span className="font-semibold text-[var(--dash-ink)]">
                {deleteTarget?.product.name}
              </span>
              ? This action cannot be undone.
            </>
          )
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

export default ProductsTab;
