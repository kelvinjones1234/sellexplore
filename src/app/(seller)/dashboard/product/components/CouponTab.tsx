"use client";

import React, { useState, useEffect, useRef } from "react";
import { Trash2, Edit, Package } from "lucide-react";
import { useToast } from "@/src/context/ToastContext"; // Adjusted import path
import CouponModal from "./AddCouponModal";
import ConfirmationModal from "@/src/components/ConfirmationModal";
import PageLoader from "@/src/components/PageLoader";
import {
  getCouponsAction,
  getCouponAction,
  deleteCouponAction,
  deleteCouponsBulkAction,
  type CouponDTO,
} from "@/src/actions/coupon.actions";

type Coupon = CouponDTO;

type DeleteTarget =
  | { kind: "single"; coupon: Coupon }
  | { kind: "bulk"; ids: string[] };

interface CouponsTabProps {
  itemsPerPage: number;
  setItemsPerPage: React.Dispatch<React.SetStateAction<number>>;
  searchQuery: string;
  refreshSignal?: number;
}

const CouponsTab: React.FC<CouponsTabProps> = ({
  itemsPerPage,
  setItemsPerPage,
  searchQuery,
  refreshSignal,
}) => {
  const { showToast } = useToast();

  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState<number>(1);
  const [total, setTotal] = useState<number>(0);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [selectedCoupon, setSelectedCoupon] = useState<Coupon | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const selectAllRef = useRef<HTMLInputElement>(null);

  const checkboxClass =
    "h-4 w-4 rounded border-[var(--color-border-default)] bg-[var(--color-bg-surface)] accent-[var(--color-brand-primary)] cursor-pointer focus:ring-1 focus:ring-[var(--color-brand-primary)] focus:outline-none";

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

  const fetchCoupons = async () => {
    try {
      const data = await getCouponsAction(page, searchQuery, itemsPerPage);
      setCoupons(data.results || []);
      setTotal(data.count || 0);
      setError(null);
    } catch (err: unknown) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to fetch coupons";
      setError(errorMessage);
      showToast("Error", errorMessage, "error");
    } finally {
      setLoading(false);
    }
  };

  const fetchCouponForEdit = async (id: string) => {
    try {
      const coupon = await getCouponAction(id);
      setSelectedCoupon(coupon);
      setIsModalOpen(true);
    } catch (err: unknown) {
      showToast(
        "Error",
        err instanceof Error ? err.message : "Failed to fetch coupon details",
        "error",
      );
    }
  };

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const data = await getCouponsAction(page, searchQuery, itemsPerPage);
        if (cancelled) return;
        setCoupons(data.results || []);
        setTotal(data.count || 0);
        setError(null);
      } catch (err: unknown) {
        if (cancelled) return;
        const errorMessage =
          err instanceof Error ? err.message : "Failed to fetch coupons";
        setError(errorMessage);
        showToast("Error", errorMessage, "error");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [page, searchQuery, itemsPerPage, showToast, refreshSignal]);

  const handleSaveCoupon = async () => {
    try {
      // The modal already persists via the server actions; refresh to stay in sync.
      await fetchCoupons();
      showToast(
        "Success",
        selectedCoupon
          ? "Coupon updated successfully!"
          : "Coupon created successfully!",
        "success",
      );
    } catch (err: unknown) {
      showToast(
        "Error",
        err instanceof Error ? err.message : "Failed to save coupon",
        "error",
      );
    }
  };

  const handleDeleteCoupon = async (id: string) => {
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await deleteCouponAction(id);
      setCoupons((prev) => prev.filter((c) => c.id !== id));
      setTotal((prev) => prev - 1);
      setSelectedIds((prev) => prev.filter((cid) => cid !== id));
      setDeleteTarget(null);
      showToast("Success", "Coupon deleted successfully!", "success");
    } catch (err: unknown) {
      setDeleteError(
        err instanceof Error ? err.message : "Failed to delete coupon",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  // --- Selection Handlers ---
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

  const clearSelection = () => setSelectedIds([]);

  // --- Delete Handlers ---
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

  const confirmDelete = () => {
    if (!deleteTarget) return;
    if (deleteTarget.kind === "bulk") {
      handleBulkDelete(deleteTarget.ids);
    } else {
      handleDeleteCoupon(deleteTarget.coupon.id);
    }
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

  const formatDate = (date: string) => {
    return new Date(date).toLocaleString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatDiscount = (coupon: Coupon) => {
    return coupon.discount_amount
      ? `${parseFloat(coupon.discount_amount).toFixed(2)}`
      : `${coupon.discount_percentage}%`;
  };

  const totalPages = Math.ceil(total / itemsPerPage);

  if (loading) {
    return <PageLoader message="Loading coupons..." className="min-h-[60vh]" />;
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-24 px-4 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-500/10">
          <Package className="h-6 w-6 text-[var(--color-danger)]" />
        </div>
        <div>
          <p className="text-[var(--color-text-primary)] font-medium mb-1">
            Couldn&apos;t load coupons
          </p>
          <p className="text-[var(--color-text-secondary)] text-sm">{error}</p>
        </div>
        <button
          onClick={fetchCoupons}
          className="px-4 py-2 bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] rounded-lg text-sm font-medium hover:bg-[var(--color-brand-hover)] transition-colors"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div>
      {/* Bulk Selection Toolbar */}
      {selectedCount > 0 && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[var(--color-bg-surface)] border-b border-[var(--color-border-default)]">
          <span className="text-sm text-[var(--color-text-secondary)]">
            <span className="font-medium text-[var(--color-text-primary)]">
              {selectedCount}
            </span>{" "}
            {selectedCount === 1 ? "coupon selected" : "coupons selected"}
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
              <Trash2 className="w-3.5 h-3.5" />
              Bulk Delete
            </button>
          </div>
        </div>
      )}

      <div className="md:hidden divide-y divide-[var(--color-border-strong)]">
        {coupons.length > 0 ? (
          coupons.map((coupon) => (
            <div
              key={coupon.id}
              className="flex items-center justify-between px-4 py-4"
            >
              <input
                type="checkbox"
                checked={selectedIds.includes(coupon.id)}
                onChange={(e) => toggleRow(coupon.id, e.target.checked)}
                aria-label={`Select ${coupon.code}`}
                className={`${checkboxClass} mr-3`}
              />
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <div className="text-xs">
                  <p className="font-medium text-[var(--color-text-primary)]">
                    {coupon.code}
                  </p>
                  <p className="text-[var(--color-text-secondary)] tabular-nums">
                    {formatDiscount(coupon)}
                  </p>
                  <p className="text-[var(--color-text-secondary)]">
                    Valid: {formatDate(coupon.valid_from)} -{" "}
                    {formatDate(coupon.valid_until)}
                  </p>
                </div>
              </div>
              <div className="flex flex-col items-end gap-1">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => fetchCouponForEdit(coupon.id)}
                    className="p-1.5 hover:bg-[var(--color-bg-surface)] rounded-md transition-colors text-[var(--color-text-secondary)]"
                  >
                    <Edit className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => openSingleDeleteModal(coupon)}
                    className="p-1.5 hover:bg-red-500/10 rounded-md transition-colors text-red-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <span
                  className={`inline-flex px-2 py-0.5 rounded-full text-[10px] md:text-[11px] font-medium border ${
                    coupon.is_active
                      ? "bg-[var(--color-success)]/10 text-[var(--color-success)] border-[var(--color-border-strong)]"
                      : "bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)] border-[var(--color-border-default)]"
                  }`}
                >
                  {coupon.is_active ? "Active" : "Inactive"}
                </span>
              </div>
            </div>
          ))
        ) : (
          <EmptyState />
        )}
      </div>

      <div className="hidden md:block overflow-x-auto flex-1 bg-[var(--color-bg-primary)]">
        <table className="w-full min-w-[800px] border-separate border-spacing-0">
          <thead className="sticky top-0 z-10">
            <tr>
              <th className="sticky left-0 z-30 w-12 px-4 py-3 text-left bg-[var(--color-bg-secondary)] border-b border-r border-[var(--color-border-default)]">
                <input
                  ref={selectAllRef}
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleAll}
                  aria-label="Select all coupons"
                  className={checkboxClass}
                />
              </th>
              <th className="text-left py-3 text-xs px-4 font-medium bg-[var(--color-bg-secondary)] uppercase tracking-wider text-[var(--color-text-primary)] border-b border-[var(--color-border-default)]">
                Code
              </th>
              <th className="text-left py-3 text-xs px-4 font-medium bg-[var(--color-bg-secondary)] uppercase tracking-wider text-[var(--color-text-primary)] border-b border-[var(--color-border-default)]">
                Discount
              </th>
              <th className="text-left py-3 text-xs px-4 font-medium bg-[var(--color-bg-secondary)] uppercase tracking-wider text-[var(--color-text-primary)] border-b border-[var(--color-border-default)]">
                Valid From
              </th>
              <th className="text-left py-3 text-xs px-4 font-medium bg-[var(--color-bg-secondary)] uppercase tracking-wider text-[var(--color-text-primary)] border-b border-[var(--color-border-default)]">
                Valid Until
              </th>
              <th className="text-left py-3 text-xs px-4 font-medium bg-[var(--color-bg-secondary)] uppercase tracking-wider text-[var(--color-text-primary)] border-b border-[var(--color-border-default)]">
                Products
              </th>
              <th className="text-left py-3 text-xs px-4 font-medium bg-[var(--color-bg-secondary)] uppercase tracking-wider text-[var(--color-text-primary)] border-b border-[var(--color-border-default)]">
                Status
              </th>
              <th className="text-right py-3 text-xs px-4 font-medium bg-[var(--color-bg-secondary)] uppercase tracking-wider text-[var(--color-text-primary)] border-b border-[var(--color-border-default)]">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="text-[var(--color-text-secondary)]">
            {coupons.length > 0 ? (
              coupons.map((coupon) => (
                <tr
                  key={coupon.id}
                  className="hover:bg-[var(--color-bg-surface)] group transition-colors"
                >
                  <td className="sticky left-0 z-20 w-12 px-4 py-4 bg-[var(--color-bg-primary)] group-hover:bg-[var(--color-bg-surface)] border-b border-r border-[var(--color-border-default)]">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(coupon.id)}
                      onChange={(e) =>
                        toggleRow(coupon.id, e.target.checked)
                      }
                      aria-label={`Select ${coupon.code}`}
                      className={checkboxClass}
                    />
                  </td>
                  <td className="px-4 py-4 border-b border-[var(--color-border-default)]">
                    <span className="text-sm font-medium text-[var(--color-text-primary)]">
                      {coupon.code}
                    </span>
                  </td>
                  <td className="px-4 py-4 border-b border-[var(--color-border-default)]">
                    <span className="text-sm tabular-nums">
                      {formatDiscount(coupon)}
                    </span>
                  </td>
                  <td className="px-4 py-4 border-b border-[var(--color-border-default)]">
                    <span className="text-sm">
                      {formatDate(coupon.valid_from)}
                    </span>
                  </td>
                  <td className="px-4 py-4 border-b border-[var(--color-border-default)]">
                    <span className="text-sm">
                      {formatDate(coupon.valid_until)}
                    </span>
                  </td>
                  <td className="px-4 py-4 border-b border-[var(--color-border-default)]">
                    <span className="inline-flex px-2.5 py-0.5 rounded-full text-[10px] md:text-[11px] font-medium bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)] border border-[var(--color-border-default)]">
                      {coupon.products.length}
                    </span>
                  </td>
                  <td className="px-4 py-4 border-b border-[var(--color-border-default)]">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded-full text-[10px] md:text-[11px] font-medium border ${
                        coupon.is_active
                          ? "bg-[var(--color-success)]/10 text-[var(--color-success)] border-[var(--color-success)]/20"
                          : "bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)] border-[var(--color-border-default)]"
                      }`}
                    >
                      {coupon.is_active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-4 py-4 border-b border-[var(--color-border-default)] text-right">
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={() => fetchCouponForEdit(coupon.id)}
                        className="p-1.5 hover:bg-[var(--color-bg-surface)] rounded-md transition-colors text-[var(--color-text-secondary)]"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => openSingleDeleteModal(coupon)}
                        className="p-1.5 hover:bg-red-500/10 rounded-md transition-colors text-red-500"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td
                  colSpan={8}
                  className="px-4 py-16 text-center text-[var(--color-text-muted)] border-b border-[var(--color-border-default)]"
                >
                  <EmptyState />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col sm:flex-row justify-between items-center p-4 border-t border-[var(--color-border-default)] bg-[var(--color-bg-primary)] gap-4">
        {/* Items per page selector */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-[var(--color-text-secondary)]">
            Items per page:
          </span>
          <select
            value={itemsPerPage}
            onChange={(e) => {
              const newSize = Number(e.target.value);
              setItemsPerPage(newSize);
              setPage(1);
            }}
            className="border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] rounded px-2 py-1 text-xs text-[var(--color-text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-brand-primary)]"
          >
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </select>
        </div>

        {/* Pagination controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
            disabled={page === 1}
            className="px-3 py-1.5 border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-secondary)] text-[var(--color-text-primary)] rounded text-xs disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            Previous
          </button>

          <span className="text-xs text-[var(--color-text-secondary)] px-2">
            Page{" "}
            <span className="font-medium text-[var(--color-text-primary)]">
              {page}
            </span>{" "}
            of{" "}
            <span className="font-medium text-[var(--color-text-primary)]">
              {totalPages || 1}
            </span>
          </span>

          <button
            onClick={() => setPage((prev) => Math.min(prev + 1, totalPages))}
            disabled={page === totalPages || totalPages === 0}
            className="px-3 py-1.5 border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-secondary)] text-[var(--color-text-primary)] rounded text-xs disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            Next
          </button>
        </div>
      </div>

      <CouponModal
        key={selectedCoupon?.id ?? "create"}
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setSelectedCoupon(null);
        }}
        onSave={handleSaveCoupon}
        coupon={selectedCoupon}
      />

      <ConfirmationModal
        isOpen={!!deleteTarget}
        onClose={closeDeleteModal}
        onConfirm={confirmDelete}
        title={deleteTarget?.kind === "bulk" ? "Delete Coupons" : "Delete Coupon"}
        description={
          deleteTarget?.kind === "bulk" ? (
            <>
              Are you sure you want to delete{" "}
              <span className="font-medium text-[var(--color-text-primary)]">
                {deleteTarget.ids.length}
              </span>{" "}
              {deleteTarget.ids.length === 1 ? "coupon" : "coupons"}? This
              action is irreversible and cannot be undone.
            </>
          ) : (
            <>
              Are you sure you want to delete{" "}
              <span className="font-medium text-[var(--color-text-primary)]">
                {deleteTarget?.coupon.code}
              </span>
              ? This action is irreversible and cannot be undone.
            </>
          )
        }
        confirmText="Delete"
        cancelText="Cancel"
        variant="danger"
        isLoading={isDeleting}
        error={deleteError}
        icon={<Trash2 className="w-5 h-5" />}
      />
    </div>
  );
};

export default CouponsTab;

const EmptyState: React.FC = () => (
  <div className="flex flex-col items-center justify-center gap-2 py-12 text-[var(--color-text-muted)]">
    <Package className="w-8 h-8 opacity-20" />
    <p className="text-sm">No coupons found.</p>
  </div>
);
