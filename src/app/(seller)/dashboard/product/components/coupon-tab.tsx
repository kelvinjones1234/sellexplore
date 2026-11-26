"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  EditIcon,
  PlusIcon,
  TagIcon,
  Trash2Icon,
} from "@/src/components/icons";
import ConfirmationModal from "@/src/components/confirmation-modal";
import PageLoader from "@/src/components/page-loader";
import { useToast } from "@/src/context/toast-context";
import {
  getCouponsAction,
  deleteCouponAction,
  deleteCouponsBulkAction,
  type CouponDTO,
} from "@/src/actions/coupon.actions";
import {
  CatalogBulkBar,
  CatalogEmptyState,
  CatalogErrorState,
  CatalogPagination,
  dashCheckboxClass,
} from "./catalog-primitives";

type Coupon = CouponDTO;

type DeleteTarget =
  | { kind: "single"; coupon: Coupon }
  | { kind: "bulk"; ids: string[] };

interface CouponsTabProps {
  itemsPerPage: number;
  setItemsPerPage: React.Dispatch<React.SetStateAction<number>>;
  searchQuery: string;
  refreshSignal?: number;
  onTotalChange?: (total: number) => void;
  onEditCoupon: (coupon: Coupon) => void;
  onCreateCoupon?: () => void;
}

const CouponsTab: React.FC<CouponsTabProps> = ({
  itemsPerPage,
  setItemsPerPage,
  searchQuery,
  refreshSignal,
  onTotalChange,
  onEditCoupon,
  onCreateCoupon,
}) => {
  const { showToast } = useToast();

  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState<number>(1);
  const [prevSearch, setPrevSearch] = useState(searchQuery);
  const [refreshTick, setRefreshTick] = useState(0);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [total, setTotal] = useState<number>(0);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const selectAllRef = useRef<HTMLInputElement>(null);

  if (prevSearch !== searchQuery) {
    setPrevSearch(searchQuery);
    setPage(1);
  }

  const requestKey = `${page}|${searchQuery}|${itemsPerPage}|${refreshSignal ?? 0}|${refreshTick}`;
  const loading = loadedKey !== requestKey;

  const allSelected =
    coupons.length > 0 && coupons.every((c) => selectedIds.includes(c.id));
  const someSelected =
    coupons.some((c) => selectedIds.includes(c.id)) && !allSelected;
  const selectedCount = selectedIds.length;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someSelected;
    }
  }, [someSelected]);

  const fetchCoupons = useCallback(async () => {
    setRefreshTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const data = await getCouponsAction(page, searchQuery, itemsPerPage);
        if (cancelled) return;
        setCoupons(data.results || []);
        setTotal(data.count || 0);
        onTotalChange?.(data.count || 0);
        setError(null);
      } catch (err: unknown) {
        if (cancelled) return;
        const errorMessage =
          err instanceof Error ? err.message : "Failed to fetch coupons";
        setError(errorMessage);
        showToast("Error", errorMessage, "error");
      } finally {
        if (!cancelled) setLoadedKey(requestKey);
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [
    page,
    searchQuery,
    itemsPerPage,
    showToast,
    refreshSignal,
    refreshTick,
    requestKey,
    onTotalChange,
  ]);

  const handleDeleteCoupon = async (id: string) => {
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await deleteCouponAction(id);
      setCoupons((prev) => prev.filter((c) => c.id !== id));
      const nextTotal = Math.max(0, total - 1);
      setTotal(nextTotal);
      onTotalChange?.(nextTotal);
      setSelectedIds((prev) => prev.filter((cid) => cid !== id));
      setDeleteTarget(null);
      showToast("Deleted", "Coupon deleted successfully", "success");
    } catch (err: unknown) {
      setDeleteError(
        err instanceof Error ? err.message : "Failed to delete coupon",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const toggleRow = (id: string, checked: boolean) => {
    setSelectedIds((prev) =>
      checked ? [...prev, id] : prev.filter((cid) => cid !== id),
    );
  };

  const toggleAll = () => {
    if (allSelected) {
      const pageIds = new Set(coupons.map((c) => c.id));
      setSelectedIds((prev) => prev.filter((id) => !pageIds.has(id)));
    } else {
      const pageIds = coupons.map((c) => c.id);
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const openSingleDeleteModal = (coupon: Coupon) => {
    setDeleteError(null);
    setDeleteTarget({ kind: "single", coupon });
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

  const handleBulkDelete = async (ids: string[]) => {
    setIsDeleting(true);
    setDeleteError(null);
    try {
      const result = await deleteCouponsBulkAction(ids);
      if (!result.success) {
        setDeleteError(result.error || "Failed to delete coupons");
        return;
      }
      showToast(
        "Deleted",
        `${result.deletedCount} ${
          result.deletedCount === 1 ? "coupon" : "coupons"
        } deleted successfully`,
        "success",
      );
      setDeleteTarget(null);
      setSelectedIds([]);
      await fetchCoupons();
    } catch (err: unknown) {
      setDeleteError(
        err instanceof Error ? err.message : "Failed to delete coupons",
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
      handleDeleteCoupon(deleteTarget.coupon.id);
    }
  };

  const formatDate = (date: string) =>
    new Date(date).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });

  const formatDiscount = (coupon: Coupon) => {
    if (coupon.discount_amount) {
      const amt = parseFloat(coupon.discount_amount);
      return `NGN ${amt.toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;
    }
    return `${coupon.discount_percentage}% off`;
  };

  const totalPages = Math.ceil(total / itemsPerPage);

  if (loading) {
    return (
      <PageLoader message="Loading coupons..." className="min-h-[360px]" />
    );
  }

  if (error) {
    return (
      <CatalogErrorState
        title="Could not load coupons"
        message={error}
        onRetry={fetchCoupons}
      />
    );
  }

  const emptyState = searchQuery ? (
    <CatalogEmptyState
      icon={<TagIcon className="w-5 h-5" strokeWidth={1.6} />}
      title="No matching coupons"
      description={`No promo codes matched "${searchQuery}".`}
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
      <h3 className="dash-section-title mt-5">No coupons yet</h3>
      <p className="dash-body-sm mt-1 max-w-sm">
        Create a discount code to reward repeat buyers or run promotions.
      </p>
      {onCreateCoupon && (
        <button
          type="button"
          onClick={onCreateCoupon}
          className="dash-btn-primary shadow-none h-9 px-4 inline-flex items-center gap-1.5 mt-4"
        >
          <PlusIcon className="w-4 h-4" strokeWidth={1.75} />
          <span>Create coupon</span>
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
        singularLabel="coupon"
        pluralLabel="coupons"
        onClear={() => setSelectedIds([])}
        onDelete={openBulkDeleteModal}
        isDeleting={isDeleting}
      />

      {/* Mobile List */}
      <div className="md:hidden divide-y divide-[var(--dash-border)]">
        {coupons.length === 0
          ? emptyState
          : coupons.map((coupon) => (
              <div
                key={coupon.id}
                className="flex items-start gap-2 px-3 py-3.5 hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150"
              >
                <div className="flex items-center justify-center w-9 h-9 shrink-0 mt-0.5">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(coupon.id)}
                    onChange={(e) => toggleRow(coupon.id, e.target.checked)}
                    aria-label={`Select ${coupon.code}`}
                    className={dashCheckboxClass}
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-[12.5px] font-semibold px-2 py-0.5 rounded-[6px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[var(--dash-ink)]">
                      {coupon.code}
                    </span>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${
                        coupon.is_active
                          ? "bg-[var(--dash-success-soft)] text-[var(--dash-success)] border border-[var(--dash-success-border)]"
                          : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-tertiary)] border border-[var(--dash-border)]"
                      }`}
                    >
                      {coupon.is_active ? "Active" : "Inactive"}
                    </span>
                  </div>

                  <p className="text-[13px] font-medium tabular-nums text-[var(--dash-ink)] mt-1.5">
                    {formatDiscount(coupon)}
                  </p>

                  <p className="text-[12px] text-[var(--dash-ink-tertiary)] tabular-nums mt-0.5">
                    {formatDate(coupon.valid_from)} –{" "}
                    {formatDate(coupon.valid_until)}
                  </p>

                  <p className="text-[11.5px] text-[var(--dash-ink-muted)] tabular-nums mt-0.5">
                    {coupon.usage_limit != null
                      ? `${coupon.usage_count}/${coupon.usage_limit} used`
                      : `${coupon.usage_count} used`}
                    {" · "}
                    {coupon.products.length}{" "}
                    {coupon.products.length === 1 ? "product" : "products"}
                  </p>
                </div>

                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onEditCoupon(coupon)}
                    aria-label={`Edit coupon ${coupon.code}`}
                    className="w-9 h-9 inline-flex items-center justify-center rounded-[8px] text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
                  >
                    <EditIcon className="w-4 h-4" strokeWidth={1.6} />
                  </button>
                  <button
                    type="button"
                    onClick={() => openSingleDeleteModal(coupon)}
                    aria-label={`Delete coupon ${coupon.code}`}
                    className="w-9 h-9 inline-flex items-center justify-center rounded-[8px] text-[var(--dash-danger)] hover:bg-[var(--dash-danger-soft)] active:scale-[0.96] transition-[background-color,transform] duration-150"
                  >
                    <Trash2Icon className="w-4 h-4" strokeWidth={1.6} />
                  </button>
                </div>
              </div>
            ))}
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block overflow-x-auto">
        {coupons.length === 0 ? (
          emptyState
        ) : (
          <table className="w-full min-w-[820px] border-collapse">
            <thead>
              <tr className="bg-[var(--dash-surface-subtle)] border-b border-[var(--dash-border)]">
                <th className="w-12 px-4 py-3 text-left">
                  <input
                    ref={selectAllRef}
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleAll}
                    aria-label="Select all coupons"
                    className={dashCheckboxClass}
                  />
                </th>
                <th className="py-3 px-4 text-left dash-overline">Code</th>
                <th className="py-3 px-4 text-left dash-overline">Discount</th>
                <th className="py-3 px-4 text-left dash-overline">Valid from</th>
                <th className="py-3 px-4 text-left dash-overline">Valid until</th>
                <th className="py-3 px-4 text-left dash-overline">Usage</th>
                <th className="py-3 px-4 text-left dash-overline">Products</th>
                <th className="py-3 px-4 text-left dash-overline">Status</th>
                <th className="py-3 px-4 text-right dash-overline">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--dash-border)]">
              {coupons.map((coupon) => (
                <tr
                  key={coupon.id}
                  className="hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150"
                >
                  <td className="w-12 px-4 py-3.5">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(coupon.id)}
                      onChange={(e) => toggleRow(coupon.id, e.target.checked)}
                      aria-label={`Select ${coupon.code}`}
                      className={dashCheckboxClass}
                    />
                  </td>

                  <td className="px-4 py-3.5">
                    <span className="font-mono text-[12.5px] font-semibold px-2 py-0.5 rounded-[6px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[var(--dash-ink)]">
                      {coupon.code}
                    </span>
                  </td>

                  <td className="px-4 py-3.5">
                    <span className="text-[13.5px] font-medium tabular-nums text-[var(--dash-ink)]">
                      {formatDiscount(coupon)}
                    </span>
                  </td>

                  <td className="px-4 py-3.5">
                    <span className="text-[13px] tabular-nums text-[var(--dash-ink-secondary)]">
                      {formatDate(coupon.valid_from)}
                    </span>
                  </td>

                  <td className="px-4 py-3.5">
                    <span className="text-[13px] tabular-nums text-[var(--dash-ink-secondary)]">
                      {formatDate(coupon.valid_until)}
                    </span>
                  </td>

                  <td className="px-4 py-3.5">
                    <span className="text-[13px] tabular-nums text-[var(--dash-ink-secondary)]">
                      {coupon.usage_limit != null
                        ? `${coupon.usage_count}/${coupon.usage_limit}`
                        : `${coupon.usage_count} used`}
                    </span>
                  </td>

                  <td className="px-4 py-3.5">
                    <span className="text-[13px] tabular-nums text-[var(--dash-ink-tertiary)]">
                      {coupon.products.length}
                    </span>
                  </td>

                  <td className="px-4 py-3.5">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11.5px] font-medium ${
                        coupon.is_active
                          ? "bg-[var(--dash-success-soft)] text-[var(--dash-success)] border border-[var(--dash-success-border)]"
                          : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-tertiary)] border border-[var(--dash-border)]"
                      }`}
                    >
                      {coupon.is_active ? "Active" : "Inactive"}
                    </span>
                  </td>

                  <td className="px-4 py-3.5 text-right">
                    <div className="flex justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => onEditCoupon(coupon)}
                        aria-label={`Edit coupon ${coupon.code}`}
                        className={iconBtnClass}
                      >
                        <EditIcon className="w-4 h-4" strokeWidth={1.6} />
                      </button>
                      <button
                        type="button"
                        onClick={() => openSingleDeleteModal(coupon)}
                        aria-label={`Delete coupon ${coupon.code}`}
                        className="w-8 h-8 inline-flex items-center justify-center rounded-[8px] text-[var(--dash-danger)] hover:bg-[var(--dash-danger-soft)] active:scale-[0.96] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-danger)]"
                      >
                        <Trash2Icon className="w-4 h-4" strokeWidth={1.6} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {coupons.length > 0 && (
        <CatalogPagination
          page={page}
          totalPages={totalPages}
          totalItems={total}
          itemsPerPage={itemsPerPage}
          onPageChange={setPage}
          onItemsPerPageChange={(newSize) => {
            setItemsPerPage(newSize);
            setPage(1);
          }}
        />
      )}

      <ConfirmationModal
        isOpen={!!deleteTarget}
        onClose={closeDeleteModal}
        onConfirm={confirmDelete}
        title={
          deleteTarget?.kind === "bulk" ? "Delete coupons" : "Delete coupon"
        }
        description={
          deleteTarget?.kind === "bulk" ? (
            <>
              Are you sure you want to delete{" "}
              <span className="font-semibold text-[var(--dash-ink)]">
                {deleteTarget.ids.length}
              </span>{" "}
              {deleteTarget.ids.length === 1 ? "coupon" : "coupons"}? This
              action cannot be undone.
            </>
          ) : (
            <>
              Are you sure you want to delete{" "}
              <span className="font-semibold font-mono text-[var(--dash-ink)]">
                {deleteTarget?.coupon.code}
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

export default CouponsTab;
