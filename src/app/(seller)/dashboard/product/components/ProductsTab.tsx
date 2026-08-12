"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AlertTriangleIcon, PackageIcon, Trash2Icon } from "@/src/components/icons";

import { Product, ProductImage, ProductOption } from "../types";
import ProductActions from "./ProductActions";
import PageLoader from "@/src/components/PageLoader";
import ConfirmationModal from "@/src/components/ConfirmationModal";
import { useToast } from "@/src/context/ToastContext";
import {
  deleteProductAction,
  deleteProductsBulkAction,
} from "@/src/actions/manageProduct.actions";

type DeleteTarget =
  | { kind: "single"; product: Product }
  | { kind: "bulk"; ids: string[] };

// ProductsTab Component
const ProductsTab: React.FC<{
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
}> = ({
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
}) => {
  const { showToast } = useToast();
  const router = useRouter();
  const totalPages = Math.ceil(productTotal / itemsPerPage);

  const openProductDetail = (productId: string) => {
    router.push(`/dashboard/product/${productId}`);
  };

  const checkboxClass =
    "h-4 w-4 rounded border-[var(--color-border-default)] bg-[var(--color-bg-surface)] accent-[var(--color-brand-primary)] cursor-pointer focus:ring-1 focus:ring-[var(--color-brand-primary)] focus:outline-none";

  // Selection State
  const selectAllRef = useRef<HTMLInputElement>(null);

  // Delete State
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

  const countOptions = (options: ProductOption[]) =>
    options.reduce((sum, opt) => sum + (opt.options?.length || 0), 0);

  // --- Selection Handlers ---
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

  const clearSelection = () => setSelectedProducts([]);

  // --- Delete Handlers ---
  const handleDelete = async (input: Product | string[]) => {
    if (Array.isArray(input)) {
      openBulkDeleteModal();
    } else {
      openSingleDeleteModal(input);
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

  const confirmDelete = () => {
    if (!deleteTarget) return;
    if (deleteTarget.kind === "bulk") {
      handleBulkDelete(deleteTarget.ids);
    } else {
      handleSingleDelete(deleteTarget.product.id);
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
    } catch (error: unknown) {
      setDeleteError(
        (error instanceof Error ? error.message : null) ||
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
    } catch (error: unknown) {
      setDeleteError(
        (error instanceof Error ? error.message : null) ||
          "Failed to delete products",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  if (loading) {
    return (
      <PageLoader message="Loading products..." className="min-h-[60vh]" />
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-24 px-4 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-500/10">
          <AlertTriangleIcon className="h-6 w-6 text-red-500" />
        </div>
        <div>
          <p className="text-[var(--color-text-primary)] font-medium mb-1">
            Couldn&apos;t load products
          </p>
          <p className="text-[var(--color-text-secondary)] text-sm">{error}</p>
        </div>
        <button
          onClick={fetchProducts}
          className="px-4 py-2 bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] rounded-lg text-sm font-medium hover:bg-[var(--color-brand-hover)] transition-colors"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      {/* Bulk Selection Toolbar */}
      {selectedCount > 0 && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[var(--color-bg-surface)] border-b border-[var(--color-border-default)]">
          <span className="text-sm text-[var(--color-text-secondary)]">
            <span className="font-medium text-[var(--color-text-primary)]">
              {selectedCount}
            </span>{" "}
            {selectedCount === 1 ? "product selected" : "products selected"}
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={clearSelection}
              disabled={isDeleting}
              className="px-3 py-1.5 text-xs font-medium text-[var(--color-text-secondary)] bg-[var(--color-bg-primary)] border border-[var(--color-border-default)] rounded-lg hover:bg-[var(--color-bg-secondary)] transition-colors disabled:opacity-50"
            >
              Clear
            </button>
            <button
              onClick={openBulkDeleteModal}
              disabled={isDeleting}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Trash2Icon className="w-3.5 h-3.5" />
              Bulk Delete
            </button>
          </div>
        </div>
      )}

      {/* Mobile List View */}
      <div className="md:hidden flex-1 min-h-0 overflow-y-auto divide-y divide-[var(--color-border-strong)]">
        {products.length === 0 ? (
          <EmptyState />
        ) : (
          products.map((product) => {
            const thumbnail = getThumbnail(product.images);
            return (
              <div
                key={product.id}
                className="flex items-center gap-3 px-4 py-3"
              >
                <input
                  type="checkbox"
                  checked={selectedProducts.includes(product.id)}
                  onChange={(e) =>
                    handleRowSelect(product.id, e.target.checked)
                  }
                  onClick={(e) => e.stopPropagation()}
                  aria-label={`Select ${product.name}`}
                  className={checkboxClass}
                />
                <button
                  onClick={() => openProductDetail(product.id)}
                  className="flex items-center gap-3 flex-1 min-w-0 text-left active:bg-[var(--color-bg-surface)] rounded-lg -mx-1 px-1 py-1"
                >
                  <div className="w-12 h-12 bg-[var(--color-bg-secondary)] rounded-lg flex-shrink-0 flex items-center justify-center border border-[var(--color-border-default)] overflow-hidden">
                    {thumbnail ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={thumbnail}
                        alt={product.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <PackageIcon className="w-6 h-6 text-[var(--color-text-secondary)]" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] md:text-sm font-medium text-[var(--color-text-primary)] truncate">
                      {product.name}
                    </p>
                    <p className="text-[11px] md:text-xs tabular-nums text-[var(--color-text-secondary)] mt-0.5">
                      {formatPrice(product.price, "NGN")}
                    </p>
                    <div className="flex items-center gap-1.5 mt-1.5">
                      <span className="inline-flex rounded-full text-[10px] font-medium text-[var(--color-text-secondary)]">
                        Qty: {product.quantity}
                      </span>
                      <span className="inline-flex rounded-full text-[10px] font-medium text-[var(--color-text-secondary)]">
                        Options: {countOptions(product.options)}
                      </span>
                    </div>
                  </div>
                </button>
                <ProductActions
                  product={product}
                  variant="mobile"
                  onDelete={handleDelete}
                  onDuplicate={handleDuplicate}
                  onOpenDeleteModal={openSingleDeleteModal}
                  onOpenEditModal={(product) => {
                    setProductToEdit(product);
                    setIsEditModalOpen(true);
                  }}
                />
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Table View */}
      <div className="hidden md:block flex-1 min-h-0 overflow-auto bg-[var(--color-bg-primary)]">
        <table className="w-full min-w-[800px] border-separate border-spacing-0">
          <thead>
            <tr>
              <th className="sticky top-0 left-0 z-30 w-12 px-4 py-3 text-left bg-[var(--color-bg-secondary)] border-b border-r border-[var(--color-border-default)]">
                <input
                  ref={selectAllRef}
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleAll}
                  aria-label="Select all products"
                  className={checkboxClass}
                />
              </th>
              <th className="sticky top-0 z-20 text-left py-3 text-xs px-4 font-medium bg-[var(--color-bg-secondary)] uppercase tracking-wider text-[var(--color-text-primary)] border-b border-[var(--color-border-default)] w-20">
                Image
              </th>
              <th className="sticky top-0 z-20 text-left py-3 text-xs px-4 font-medium bg-[var(--color-bg-secondary)] uppercase tracking-wider text-[var(--color-text-primary)] border-b border-[var(--color-border-default)]">
                Product
              </th>
              <th className="sticky top-0 z-20 text-left py-3 text-xs px-4 font-medium bg-[var(--color-bg-secondary)] uppercase tracking-wider text-[var(--color-text-primary)] border-b border-[var(--color-border-default)]">
                Quantity
              </th>
              <th className="sticky top-0 z-20 text-left py-3 text-xs px-4 font-medium bg-[var(--color-bg-secondary)] uppercase tracking-wider text-[var(--color-text-primary)] border-b border-[var(--color-border-default)]">
                Price
              </th>
              <th className="sticky top-0 z-20 text-left py-3 text-xs px-4 font-medium bg-[var(--color-bg-secondary)] uppercase tracking-wider text-[var(--color-text-primary)] border-b border-[var(--color-border-default)]">
                Options
              </th>
              <th className="sticky top-0 z-20 text-right py-3 text-xs px-4 font-medium bg-[var(--color-bg-secondary)] uppercase tracking-wider text-[var(--color-text-primary)] border-b border-[var(--color-border-default)]">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="text-[var(--color-text-secondary)]">
            {products.map((product) => {
              const thumbnail = getThumbnail(product.images);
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
                  className="hover:bg-[var(--color-bg-surface)] group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--color-brand-primary)]"
                >
                  <td className="sticky left-0 z-20 w-12 px-4 py-3 bg-[var(--color-bg-primary)] group-hover:bg-[var(--color-bg-surface)] border-b border-r border-[var(--color-border-default)]">
                    <input
                      type="checkbox"
                      checked={selectedProducts.includes(product.id)}
                      onChange={(e) =>
                        handleRowSelect(product.id, e.target.checked)
                      }
                      onClick={(e) => e.stopPropagation()}
                      aria-label={`Select ${product.name}`}
                      className={checkboxClass}
                    />
                  </td>
                  <td className="px-4 py-3 border-b border-[var(--color-border-default)]">
                    <div className="w-10 h-10 rounded-md overflow-hidden flex-shrink-0 flex items-center justify-center border border-[var(--color-border-default)] bg-[var(--color-bg-secondary)]">
                      {thumbnail ? (
                        <img
                          src={thumbnail}
                          alt={product.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <PackageIcon className="w-5 h-5 text-[var(--color-text-secondary)]" />
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 border-b border-[var(--color-border-default)]">
                    <Link
                      href={`/dashboard/product/${product.id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="text-sm font-medium text-[var(--color-text-primary)] hover:text-[var(--color-brand-primary)] hover:underline transition-colors"
                    >
                      {product.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 border-b border-[var(--color-border-default)]">
                    <span className="inline-flex px-2.5 py-0.5 rounded-full text-[10px] md:text-[11px] font-medium text-[var(--color-text-secondary)]">
                      {product.quantity}
                    </span>
                  </td>
                  <td className="px-4 py-3 border-b border-[var(--color-border-default)]">
                    <span className="text-sm font-medium tabular-nums text-[var(--color-text-primary)]">
                      {formatPrice(product.price, "NGN")}
                    </span>
                  </td>
                  <td className="px-4 py-3 border-b border-[var(--color-border-default)]">
                    <span className="inline-flex px-2.5 py-0.5 rounded-full text-[10px] md:text-[11px] font-medium text-[var(--color-text-secondary)]">
                      {countOptions(product.options)}
                    </span>
                  </td>
                  <td className="px-4 py-3 border-b border-[var(--color-border-default)] text-right">
                    <div className="flex justify-end">
                      <ProductActions
                        product={product}
                        variant="desktop"
                        onDelete={handleDelete}
                        onDuplicate={handleDuplicate}
                        onOpenDeleteModal={openSingleDeleteModal}
                        onOpenEditModal={(product) => {
                          setProductToEdit(product);
                          setIsEditModalOpen(true);
                        }}
                      />
                    </div>
                  </td>
                </tr>
              );
            })}
            {products.length === 0 && (
              <tr>
                <td
                  colSpan={7}
                  className="px-4 py-16 text-center text-[var(--color-text-muted)] border-b border-[var(--color-border-default)]"
                >
                  <EmptyState />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="flex-none shrink-0 sticky bottom-0 flex flex-col sm:flex-row justify-between items-center p-4 border-t border-[var(--color-border-default)] bg-[var(--color-bg-primary)] gap-4 z-10">
        <div className="flex items-center gap-2">
          <span className="text-xs text-[var(--color-text-secondary)]">
            Items per page:
          </span>
          <select
            value={itemsPerPage}
            onChange={(e) => {
              const newSize = Number(e.target.value);
              setItemsPerPage(newSize);
              setProductPage(1);
            }}
            className="border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] rounded px-2 py-1 text-xs text-[var(--color-text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-brand-primary)]"
          >
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setProductPage((prev) => Math.max(prev - 1, 1))}
            disabled={productPage === 1}
            className="px-3 py-1.5 border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-secondary)] text-[var(--color-text-primary)] rounded text-xs disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            Previous
          </button>

          <span className="text-xs text-[var(--color-text-secondary)] px-2">
            Page{" "}
            <span className="font-medium text-[var(--color-text-primary)]">
              {productPage}
            </span>{" "}
            of{" "}
            <span className="font-medium text-[var(--color-text-primary)]">
              {totalPages || 1}
            </span>
          </span>

          <button
            onClick={() =>
              setProductPage((prev) => Math.min(prev + 1, totalPages))
            }
            disabled={productPage === totalPages || totalPages === 0}
            className="px-3 py-1.5 border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-secondary)] text-[var(--color-text-primary)] rounded text-xs disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            Next
          </button>
        </div>
      </div>

      <ConfirmationModal
        isOpen={!!deleteTarget}
        onClose={closeDeleteModal}
        onConfirm={confirmDelete}
        title={deleteTarget?.kind === "bulk" ? "Delete Products" : "Delete Product"}
        description={
          deleteTarget?.kind === "bulk" ? (
            <>
              Are you sure you want to delete{" "}
              <span className="font-medium text-[var(--color-text-primary)]">
                {deleteTarget.ids.length}
              </span>{" "}
              {deleteTarget.ids.length === 1 ? "product" : "products"}? This
              action is irreversible and cannot be undone.
            </>
          ) : (
            <>
              Are you sure you want to delete{" "}
              <span className="font-medium text-[var(--color-text-primary)]">
                {deleteTarget?.product.name}
              </span>
              ? This action is irreversible and cannot be undone.
            </>
          )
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

const EmptyState: React.FC = () => (
  <div className="flex flex-col items-center justify-center gap-2 py-12 text-[var(--color-text-muted)]">
    <PackageIcon className="w-8 h-8 opacity-20" />
    <p className="text-sm">No products found.</p>
  </div>
);

export default ProductsTab;