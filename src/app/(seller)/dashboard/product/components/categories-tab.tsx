"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowUpRightIcon,
  EditIcon,
  LayersIcon,
  PlusIcon,
  Trash2Icon,
} from "@/src/components/icons";
import ConfirmationModal from "@/src/components/confirmation-modal";
import PageLoader from "@/src/components/page-loader";
import { useToast } from "@/src/context/toast-context";
import {
  deleteCategoryAction,
  deleteCategoriesBulkAction,
} from "@/src/actions/category.actions";
import { getStoreUrl } from "@/src/lib/site";
import { Category } from "../product.types";
import {
  CatalogBulkBar,
  CatalogEmptyState,
  CatalogErrorState,
  CatalogPagination,
  dashCheckboxClass,
} from "./catalog-primitives";

type DeleteTarget =
  | { kind: "single"; category: Category }
  | { kind: "bulk"; ids: string[] };

interface CategoriesTabProps {
  categories: Category[];
  categoryPage: number;
  setCategoryPage: React.Dispatch<React.SetStateAction<number>>;
  categoryTotal: number;
  itemsPerPage: number;
  setItemsPerPage: React.Dispatch<React.SetStateAction<number>>;
  loading: boolean;
  error: string | null;
  fetchCategories: () => Promise<void>;
  onEditCategory: (category: Category) => void;
  onCreateCategory?: () => void;
  storeSlug?: string | null;
  searchQuery?: string;
}

const CategoriesTab: React.FC<CategoriesTabProps> = ({
  categories,
  categoryPage,
  setCategoryPage,
  categoryTotal,
  itemsPerPage,
  setItemsPerPage,
  loading,
  error,
  fetchCategories,
  onEditCategory,
  onCreateCategory,
  storeSlug,
  searchQuery,
}) => {
  const { showToast } = useToast();
  const totalPages = Math.ceil(categoryTotal / itemsPerPage);

  const categoryStorefrontUrl = (categorySlug?: string) =>
    storeSlug && categorySlug
      ? `${getStoreUrl(storeSlug)}categories/${categorySlug}`
      : null;

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const selectAllRef = useRef<HTMLInputElement>(null);

  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const allSelected =
    categories.length > 0 &&
    categories.every((c) => selectedIds.includes(c.id));
  const someSelected =
    categories.some((c) => selectedIds.includes(c.id)) && !allSelected;
  const selectedCount = selectedIds.length;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someSelected;
    }
  }, [someSelected]);

  const toggleRow = (id: string, checked: boolean) => {
    setSelectedIds((prev) =>
      checked ? [...prev, id] : prev.filter((x) => x !== id),
    );
  };

  const toggleAll = () => {
    if (allSelected) {
      const pageIds = new Set(categories.map((c) => c.id));
      setSelectedIds((prev) => prev.filter((id) => !pageIds.has(id)));
    } else {
      const pageIds = categories.map((c) => c.id);
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const openSingleDeleteModal = (category: Category) => {
    setDeleteError(null);
    setDeleteTarget({ kind: "single", category });
  };

  const openBulkDeleteModal = () => {
    if (selectedIds.length === 0) return;
    setDeleteError(null);
    setDeleteTarget({ kind: "bulk", ids: [...selectedIds] });
  };

  const closeDeleteModal = () => {
    if (isDeleting) return;
    setDeleteTarget(null);
    setDeleteError(null);
  };

  const handleSingleDelete = async (id: string) => {
    setIsDeleting(true);
    setDeleteError(null);
    try {
      const result = await deleteCategoryAction(id);
      if (!result.success) {
        setDeleteError(result.error || "Failed to delete category");
        return;
      }
      showToast("Deleted", "Category deleted successfully", "success");
      setDeleteTarget(null);
      setSelectedIds((prev) => prev.filter((cid) => cid !== id));
      await fetchCategories();
    } catch (err: unknown) {
      setDeleteError(
        (err instanceof Error ? err.message : null) ||
          "Failed to delete category",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const handleBulkDelete = async (ids: string[]) => {
    setIsDeleting(true);
    setDeleteError(null);
    try {
      const result = await deleteCategoriesBulkAction(ids);
      if (!result.success) {
        setDeleteError(result.error || "Failed to delete categories");
        return;
      }

      if (result.deletedCount && result.deletedCount > 0) {
        showToast(
          "Deleted",
          `${result.deletedCount} ${
            result.deletedCount === 1 ? "category" : "categories"
          } deleted successfully`,
          "success",
        );
      }

      if (result.skipped && result.skipped.length > 0) {
        showToast(
          "Some categories skipped",
          `${result.skipped.map((s) => s.name).join(", ")} still have products and were not deleted.`,
          "warning",
        );
      }

      setDeleteTarget(null);
      setSelectedIds(result.skipped?.map((s) => s.id) || []);
      await fetchCategories();
    } catch (err: unknown) {
      setDeleteError(
        (err instanceof Error ? err.message : null) ||
          "Failed to delete categories",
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
      handleSingleDelete(deleteTarget.category.id);
    }
  };

  if (loading) {
    return (
      <PageLoader message="Loading categories..." className="min-h-[360px]" />
    );
  }

  if (error) {
    return (
      <CatalogErrorState
        title="Could not load categories"
        message={error}
        onRetry={fetchCategories}
      />
    );
  }

  const emptyState = searchQuery ? (
    <CatalogEmptyState
      icon={<LayersIcon className="w-5 h-5" strokeWidth={1.6} />}
      title="No matching categories"
      description={`No categories matched "${searchQuery}".`}
    />
  ) : (
    <div className="flex flex-col items-center justify-center text-center py-10 px-4">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/illustrations/add-product.svg"
        alt=""
        aria-hidden="true"
        width={800}
        height={739}
        className="w-full max-w-[200px] sm:max-w-[240px] h-auto"
      />
      <h3 className="dash-section-title mt-5">No categories yet</h3>
      <p className="dash-body-sm mt-1 max-w-sm">
        Group your products into categories to make browsing effortless.
      </p>
      {onCreateCategory && (
        <button
          type="button"
          onClick={onCreateCategory}
          className="dash-btn-primary shadow-none h-9 px-4 inline-flex items-center gap-1.5 mt-4"
        >
          <PlusIcon className="w-4 h-4" strokeWidth={1.75} />
          <span>New category</span>
        </button>
      )}
    </div>
  );

  const iconBtnClass =
    "w-8 h-8 inline-flex items-center justify-center rounded-[8px] text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]";

  return (
    <div className="flex flex-col">
      <CatalogBulkBar
        selectedCount={selectedCount}
        singularLabel="category"
        pluralLabel="categories"
        onClear={() => setSelectedIds([])}
        onDelete={openBulkDeleteModal}
        isDeleting={isDeleting}
      />

      {/* Mobile List */}
      <div className="md:hidden divide-y divide-[var(--dash-border)]">
        {categories.length === 0
          ? emptyState
          : categories.map((category) => {
              const storefrontHref = categoryStorefrontUrl(category.slug);
              return (
                <div
                  key={category.id}
                  className="flex items-center gap-2 px-3 py-3 hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150"
                >
                  <div className="flex items-center justify-center w-9 h-10 shrink-0">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(category.id)}
                      onChange={(e) => toggleRow(category.id, e.target.checked)}
                      aria-label={`Select ${category.name}`}
                      className={dashCheckboxClass}
                    />
                  </div>

                  <div className="flex-1 flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-[10px] bg-[var(--dash-surface-subtle)] ring-1 ring-black/10 shrink-0 overflow-hidden flex items-center justify-center">
                      {category.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={category.image}
                          alt={category.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <LayersIcon
                          className="w-4 h-4 text-[var(--dash-ink-muted)]"
                          strokeWidth={1.6}
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13.5px] font-medium tracking-[-0.01em] text-[var(--dash-ink)] truncate">
                        {category.name}
                      </p>
                      <p className="text-[12px] tabular-nums text-[var(--dash-ink-tertiary)] mt-0.5">
                        {category.product_count ?? 0}{" "}
                        {(category.product_count ?? 0) === 1 ? "item" : "items"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    {storefrontHref && (
                      <a
                        href={storefrontHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`View category ${category.name}`}
                        className="w-9 h-9 inline-flex items-center justify-center rounded-[8px] text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] transition-colors"
                      >
                        <ArrowUpRightIcon className="w-4 h-4" strokeWidth={1.6} />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => onEditCategory(category)}
                      aria-label={`Edit category ${category.name}`}
                      className="w-9 h-9 inline-flex items-center justify-center rounded-[8px] text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
                    >
                      <EditIcon className="w-4 h-4" strokeWidth={1.6} />
                    </button>
                    <button
                      type="button"
                      onClick={() => openSingleDeleteModal(category)}
                      aria-label={`Delete category ${category.name}`}
                      className="w-9 h-9 inline-flex items-center justify-center rounded-[8px] text-[var(--dash-danger)] hover:bg-[var(--dash-danger-soft)] active:scale-[0.96] transition-[background-color,transform] duration-150"
                    >
                      <Trash2Icon className="w-4 h-4" strokeWidth={1.6} />
                    </button>
                  </div>
                </div>
              );
            })}
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block overflow-x-auto">
        {categories.length === 0 ? (
          emptyState
        ) : (
          <table className="w-full min-w-[700px] border-collapse">
            <thead>
              <tr className="bg-[var(--dash-surface-subtle)] border-b border-[var(--dash-border)]">
                <th className="w-12 px-4 py-3 text-left">
                  <input
                    ref={selectAllRef}
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleAll}
                    aria-label="Select all categories"
                    className={dashCheckboxClass}
                  />
                </th>
                <th className="py-3 px-4 text-left dash-overline">Category</th>
                <th className="py-3 px-4 text-left dash-overline">Products</th>
                <th className="py-3 px-4 text-left dash-overline">Storefront</th>
                <th className="py-3 px-4 text-right dash-overline">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--dash-border)]">
              {categories.map((category) => {
                const storefrontHref = categoryStorefrontUrl(category.slug);
                const count = category.product_count ?? 0;
                return (
                  <tr
                    key={category.id}
                    className="group hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150"
                  >
                    <td className="w-12 px-4 py-3.5">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(category.id)}
                        onChange={(e) =>
                          toggleRow(category.id, e.target.checked)
                        }
                        aria-label={`Select ${category.name}`}
                        className={dashCheckboxClass}
                      />
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-[8px] bg-[var(--dash-surface-subtle)] ring-1 ring-black/10 shrink-0 overflow-hidden flex items-center justify-center">
                          {category.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={category.image}
                              alt={category.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <LayersIcon
                              className="w-4 h-4 text-[var(--dash-ink-muted)]"
                              strokeWidth={1.6}
                            />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[13.5px] font-medium tracking-[-0.01em] text-[var(--dash-ink)] truncate max-w-[260px]">
                            {category.name}
                          </p>
                          {category.description && (
                            <p className="text-[12px] text-[var(--dash-ink-tertiary)] truncate max-w-[320px]">
                              {category.description}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[var(--dash-surface-inset)] text-[12px] font-medium tabular-nums text-[var(--dash-ink-secondary)]">
                        {count} {count === 1 ? "item" : "items"}
                      </span>
                    </td>

                    <td className="px-4 py-3.5">
                      {storefrontHref ? (
                        <a
                          href={storefrontHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`View ${category.name} on storefront`}
                          className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[var(--dash-ink-secondary)] hover:text-[var(--dash-brand)] transition-colors"
                        >
                          <span>View</span>
                          <ArrowUpRightIcon
                            className="w-3.5 h-3.5"
                            strokeWidth={1.75}
                          />
                        </a>
                      ) : (
                        <span className="text-[12.5px] text-[var(--dash-ink-muted)]">
                          —
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onEditCategory(category)}
                          aria-label={`Edit category ${category.name}`}
                          className={iconBtnClass}
                        >
                          <EditIcon className="w-4 h-4" strokeWidth={1.6} />
                        </button>
                        <button
                          type="button"
                          onClick={() => openSingleDeleteModal(category)}
                          aria-label={`Delete category ${category.name}`}
                          className="w-8 h-8 inline-flex items-center justify-center rounded-[8px] text-[var(--dash-danger)] hover:bg-[var(--dash-danger-soft)] active:scale-[0.96] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-danger)]"
                        >
                          <Trash2Icon className="w-4 h-4" strokeWidth={1.6} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {categories.length > 0 && (
        <CatalogPagination
          page={categoryPage}
          totalPages={totalPages}
          totalItems={categoryTotal}
          itemsPerPage={itemsPerPage}
          onPageChange={setCategoryPage}
          onItemsPerPageChange={(newSize) => {
            setItemsPerPage(newSize);
            setCategoryPage(1);
          }}
        />
      )}

      <ConfirmationModal
        isOpen={!!deleteTarget}
        onClose={closeDeleteModal}
        onConfirm={confirmDelete}
        title={
          deleteTarget?.kind === "bulk"
            ? "Delete categories"
            : "Delete category"
        }
        description={
          deleteTarget?.kind === "bulk" ? (
            <>
              Are you sure you want to delete{" "}
              <span className="font-semibold text-[var(--dash-ink)]">
                {deleteTarget.ids.length}
              </span>{" "}
              {deleteTarget.ids.length === 1 ? "category" : "categories"}?
              Categories that still contain products will be skipped.
            </>
          ) : (
            <>
              Are you sure you want to delete{" "}
              <span className="font-semibold text-[var(--dash-ink)]">
                {deleteTarget?.category.name}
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

export default CategoriesTab;
