"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  EditIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
  TruckIcon,
  UsersIcon,
  XIcon,
} from "@/src/components/icons";
import FloatingLabelInput from "@/src/components/FloatingLabelInput";
import PageLoader from "@/src/components/PageLoader";
import ConfirmationModal from "@/src/components/ConfirmationModal";
import {
  createCustomerAction,
  deleteCustomerAction,
  getCustomersAction,
  updateCustomerAction,
} from "@/src/actions/order.actions";
import { useToast } from "@/src/context/ToastContext";
import {
  CatalogEmptyState,
  CatalogErrorState,
  CatalogPagination,
} from "../../../product/components/CatalogPrimitives";
import { Customer } from "../../types";
import CustomerInformationModal from "./CustomerInformationModal";
import EditCustomerModal from "./EditCustomerModal";

const SEGMENT_TABS = [
  { value: "all", label: "All" },
  { value: "with-orders", label: "With orders" },
  { value: "repeat", label: "Repeat buyers" },
] as const;

type SegmentValue = (typeof SEGMENT_TABS)[number]["value"];
const VALID_SEGMENTS = new Set<string>(SEGMENT_TABS.map((t) => t.value));

function formatCurrency(value: number) {
  if (!Number.isFinite(value)) return "NGN 0.00";
  return `NGN ${value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

const CustomersPage: React.FC = () => {
  const { showToast } = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const segmentParam = searchParams.get("segment");
  const activeSegment: SegmentValue =
    segmentParam && VALID_SEGMENTS.has(segmentParam)
      ? (segmentParam as SegmentValue)
      : "all";

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [searchTerm, setSearchTerm] = useState("");
  const [refreshTick, setRefreshTick] = useState(0);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(
    null,
  );
  const [isInfoModalOpen, setIsInfoModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"create" | "edit">("edit");

  const [customerToDelete, setCustomerToDelete] = useState<Customer | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const requestKey = `${searchTerm}|${refreshTick}`;
  const loading = loadedKey !== requestKey;

  const handleSegmentChange = useCallback(
    (segment: SegmentValue) => {
      const params = new URLSearchParams(searchParams.toString());
      if (segment === "all") {
        params.delete("segment");
      } else {
        params.set("segment", segment);
      }
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, {
        scroll: false,
      });
      setCurrentPage(1);
    },
    [pathname, router, searchParams],
  );

  const handleSearchChange = useCallback((value: string) => {
    setSearchTerm(value);
    setCurrentPage(1);
  }, []);

  const retryFetch = useCallback(() => {
    setRefreshTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const data = await getCustomersAction(searchTerm);
        if (cancelled) return;
        setCustomers(data);
        setError(null);
      } catch (err: unknown) {
        if (cancelled) return;
        const message =
          (err instanceof Error ? err.message : null) ||
          "Failed to load customers.";
        setError(message);
      } finally {
        if (!cancelled) {
          setLoadedKey(requestKey);
        }
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [searchTerm, requestKey]);

  const openCreateModal = () => {
    setSelectedCustomer(null);
    setModalMode("create");
    setIsEditModalOpen(true);
  };

  const openEditModal = (customer: Customer) => {
    setSelectedCustomer(customer);
    setModalMode("edit");
    setIsEditModalOpen(true);
  };

  const handleSaveCustomer = async (data: {
    name: string;
    phone: string;
    email: string;
    address: string;
  }) => {
    setIsSaving(true);
    try {
      if (modalMode === "create") {
        await createCustomerAction(data);
        showToast("Added", "Customer added successfully", "success");
        setIsEditModalOpen(false);
        setRefreshTick((t) => t + 1);
      } else if (selectedCustomer) {
        const updated = await updateCustomerAction(selectedCustomer.id, data);
        setCustomers((prev) =>
          prev.map((customer) =>
            customer.id === selectedCustomer.id
              ? {
                  ...customer,
                  name: updated.name,
                  phone: updated.phone,
                  email: updated.email,
                  address: updated.address,
                }
              : customer,
          ),
        );
        showToast("Updated", "Customer updated successfully", "success");
        setIsEditModalOpen(false);
      }
    } catch (err: unknown) {
      showToast(
        "Error",
        (err instanceof Error ? err.message : null) ||
          "Failed to save customer",
        "error",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const openDeleteModal = (customer: Customer) => {
    setDeleteError(null);
    setCustomerToDelete(customer);
  };

  const closeDeleteModal = () => {
    if (isDeleting) return;
    setCustomerToDelete(null);
    setDeleteError(null);
  };

  const confirmDelete = async () => {
    if (!customerToDelete) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await deleteCustomerAction(customerToDelete.id);
      setCustomers((prev) =>
        prev.filter((customer) => customer.id !== customerToDelete.id),
      );
      showToast("Deleted", "Customer deleted successfully", "success");
      setCustomerToDelete(null);
    } catch (err: unknown) {
      setDeleteError(
        (err instanceof Error ? err.message : null) ||
          "Failed to delete customer",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const segmentCounts = useMemo(
    () => ({
      all: customers.length,
      "with-orders": customers.filter((c) => c.purchases > 0).length,
      repeat: customers.filter((c) => c.purchases > 1).length,
    }),
    [customers],
  );

  const filteredCustomers = useMemo(() => {
    const query = searchTerm.toLowerCase();
    return customers.filter((customer) => {
      if (activeSegment === "with-orders" && customer.purchases <= 0) {
        return false;
      }
      if (activeSegment === "repeat" && customer.purchases <= 1) {
        return false;
      }
      if (!query) return true;
      return (
        customer.name.toLowerCase().includes(query) ||
        (customer.phone || "").toLowerCase().includes(query) ||
        (customer.email || "").toLowerCase().includes(query)
      );
    });
  }, [customers, activeSegment, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filteredCustomers.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedCustomers = filteredCustomers.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );

  const renderEmptyState = () => {
    if (searchTerm) {
      return (
        <CatalogEmptyState
          icon={<UsersIcon className="w-5 h-5" strokeWidth={1.6} />}
          title="No matching customers"
          description={`No customers matched "${searchTerm}". Try searching by name, phone, or email.`}
          action={
            <button
              type="button"
              onClick={() => handleSearchChange("")}
              className="dash-btn-secondary shadow-none h-9 px-4"
            >
              Clear search
            </button>
          }
        />
      );
    }

    if (activeSegment !== "all" && customers.length > 0) {
      return (
        <CatalogEmptyState
          icon={<UsersIcon className="w-5 h-5" strokeWidth={1.6} />}
          title="No customers in this view"
          description="No customers currently match this purchase segment."
          action={
            <button
              type="button"
              onClick={() => handleSegmentChange("all")}
              className="dash-btn-secondary shadow-none h-9 px-4"
            >
              View all customers
            </button>
          }
        />
      );
    }

    return (
      <CatalogEmptyState
        icon={<UsersIcon className="w-5 h-5" strokeWidth={1.6} />}
        title="No customers yet"
        description="Add a customer manually or they will be saved automatically on first checkout."
        action={
          <button
            type="button"
            onClick={openCreateModal}
            className="dash-btn-primary shadow-none h-9 px-4 inline-flex items-center gap-1.5"
          >
            <PlusIcon className="w-4 h-4" strokeWidth={1.75} />
            <span>Add customer</span>
          </button>
        }
      />
    );
  };

  return (
    <div className="mx-auto w-full max-w-[1160px] px-3 sm:px-6 lg:px-8 py-5 md:py-8 space-y-5">
      {/* Page Header */}
      <section className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3.5">
        <div className="min-w-0">
          <p className="dash-overline">Sales &amp; audience</p>
          <h1 className="dash-title mt-1">Customers</h1>
          <p className="dash-body-sm mt-1">
            View customer profiles, purchase history, and contact details.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/dashboard/order"
            className="dash-btn-secondary shadow-none h-9 px-3.5 inline-flex items-center gap-1.5"
          >
            <TruckIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
            <span>Orders</span>
          </Link>
          <button
            type="button"
            onClick={openCreateModal}
            className="dash-btn-primary shadow-none h-9 px-4 inline-flex items-center justify-center gap-1.5"
          >
            <PlusIcon className="w-4 h-4" strokeWidth={1.75} />
            <span>Add customer</span>
          </button>
        </div>
      </section>

      {/* Customers Workbench Card */}
      <section className="dash-card shadow-none overflow-hidden">
        {/* Segment Tabs + Search Toolbar */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 px-3 sm:px-4 pt-2 pb-2.5 md:py-0 border-b border-[var(--dash-border)] bg-[var(--dash-surface)]">
          <div
            role="tablist"
            aria-label="Customer segments"
            className="flex items-center gap-1 overflow-x-auto no-scrollbar -mx-1 px-1"
          >
            {SEGMENT_TABS.map((tab) => {
              const isActive = activeSegment === tab.value;
              const count = segmentCounts[tab.value];
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleSegmentChange(tab.value)}
                  className={`relative inline-flex items-center gap-2 px-3 py-3 text-[13px] font-medium tracking-[-0.01em] whitespace-nowrap border-b-2 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--dash-brand)] ${
                    isActive
                      ? "border-[var(--dash-brand)] text-[var(--dash-ink)]"
                      : "border-transparent text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                  }`}
                >
                  <span>{tab.label}</span>
                  {count > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[11px] font-medium tabular-nums leading-none ${
                        isActive
                          ? "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)]"
                          : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-tertiary)]"
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-64 lg:w-72 md:py-2 shrink-0">
            <FloatingLabelInput
              type="search"
              name="customer-search"
              value={searchTerm}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Search customers..."
              aria-label="Search customers"
              icon={<SearchIcon strokeWidth={1.6} />}
              className="pr-8 [&::-webkit-search-cancel-button]:hidden"
            />
            {searchTerm && (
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
        </div>

        {/* Customers Content */}
        {loading ? (
          <PageLoader
            message="Loading customers..."
            className="min-h-[360px]"
          />
        ) : error ? (
          <CatalogErrorState
            title="Could not load customers"
            message={error}
            onRetry={retryFetch}
          />
        ) : filteredCustomers.length === 0 ? (
          renderEmptyState()
        ) : (
          <>
            {/* Mobile List */}
            <div className="md:hidden divide-y divide-[var(--dash-border)]">
              {paginatedCustomers.map((customer) => (
                <div
                  key={customer.id}
                  className="flex items-center gap-2 px-3.5 py-3.5 hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCustomer(customer);
                      setIsInfoModalOpen(true);
                    }}
                    className="flex items-center gap-3 flex-1 min-w-0 text-left rounded-[10px] active:scale-[0.99] transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
                  >
                    <div className="w-10 h-10 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] flex items-center justify-center text-[13px] font-semibold text-[var(--dash-ink-secondary)] shrink-0">
                      {(customer.name || "?").charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13.5px] font-medium tracking-[-0.01em] text-[var(--dash-ink)] truncate">
                        {customer.name}
                      </p>
                      <p className="text-[12px] tabular-nums text-[var(--dash-ink-tertiary)] mt-0.5 truncate">
                        {customer.phone || "No phone"}
                      </p>
                      <div className="flex items-center gap-2 mt-1 text-[11.5px] tabular-nums text-[var(--dash-ink-tertiary)]">
                        <span>
                          {customer.purchases}{" "}
                          {customer.purchases === 1 ? "order" : "orders"}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-[var(--dash-ink-secondary)]">
                          {formatCurrency(customer.volume)}
                        </span>
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(customer)}
                      aria-label={`Edit ${customer.name}`}
                      className="w-8 h-8 rounded-[8px] inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
                    >
                      <EditIcon className="w-4 h-4" strokeWidth={1.6} />
                    </button>
                    <button
                      type="button"
                      onClick={() => openDeleteModal(customer)}
                      aria-label={`Delete ${customer.name}`}
                      className="w-8 h-8 rounded-[8px] inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-danger)] hover:bg-[var(--dash-danger-soft)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
                    >
                      <Trash2Icon className="w-4 h-4" strokeWidth={1.6} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse">
                <thead>
                  <tr className="bg-[var(--dash-surface-subtle)] border-b border-[var(--dash-border)]">
                    <th className="py-3 px-4 text-left dash-overline">
                      Customer
                    </th>
                    <th className="py-3 px-4 text-left dash-overline">Phone</th>
                    <th className="py-3 px-4 text-left dash-overline">
                      Orders
                    </th>
                    <th className="py-3 px-4 text-right dash-overline">
                      Volume
                    </th>
                    <th className="py-3 px-4 text-right dash-overline">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--dash-border)]">
                  {paginatedCustomers.map((customer) => (
                    <tr
                      key={customer.id}
                      role="button"
                      tabIndex={0}
                      aria-label={`View profile for ${customer.name}`}
                      onClick={() => {
                        setSelectedCustomer(customer);
                        setIsInfoModalOpen(true);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedCustomer(customer);
                          setIsInfoModalOpen(true);
                        }
                      }}
                      className="group hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--dash-brand)]"
                    >
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-[8px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] flex items-center justify-center text-[12.5px] font-semibold text-[var(--dash-ink-secondary)] shrink-0">
                            {(customer.name || "?").charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="text-[13.5px] font-medium tracking-[-0.01em] text-[var(--dash-ink)] group-hover:text-[var(--dash-brand)] transition-colors truncate max-w-[220px]">
                              {customer.name}
                            </p>
                            {customer.email && (
                              <p className="text-[12px] text-[var(--dash-ink-tertiary)] mt-0.5 truncate max-w-[220px]">
                                {customer.email}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="text-[13px] tabular-nums text-[var(--dash-ink-secondary)]">
                          {customer.phone || "—"}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="text-[13.5px] font-medium tabular-nums text-[var(--dash-ink-secondary)]">
                          {customer.purchases.toLocaleString()}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap text-right">
                        <span className="text-[13.5px] font-medium tabular-nums text-[var(--dash-ink)]">
                          {formatCurrency(customer.volume)}
                        </span>
                      </td>

                      <td
                        className="px-4 py-3.5 whitespace-nowrap text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(customer)}
                            aria-label={`Edit ${customer.name}`}
                            className="w-8 h-8 rounded-[8px] inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
                          >
                            <EditIcon className="w-4 h-4" strokeWidth={1.6} />
                          </button>
                          <button
                            type="button"
                            onClick={() => openDeleteModal(customer)}
                            aria-label={`Delete ${customer.name}`}
                            className="w-8 h-8 rounded-[8px] inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-danger)] hover:bg-[var(--dash-danger-soft)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
                          >
                            <Trash2Icon className="w-4 h-4" strokeWidth={1.6} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <CatalogPagination
              selectId="customers-items-per-page"
              page={safePage}
              totalPages={totalPages}
              totalItems={filteredCustomers.length}
              itemsPerPage={pageSize}
              onPageChange={setCurrentPage}
              onItemsPerPageChange={(newSize) => {
                setPageSize(newSize);
                setCurrentPage(1);
              }}
            />
          </>
        )}
      </section>

      <CustomerInformationModal
        isOpen={isInfoModalOpen}
        onClose={() => setIsInfoModalOpen(false)}
        customer={selectedCustomer}
      />

      <EditCustomerModal
        key={`${modalMode}-${selectedCustomer?.id ?? "new"}-${isEditModalOpen}`}
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        onSave={handleSaveCustomer}
        initialData={modalMode === "edit" ? selectedCustomer : null}
        mode={modalMode}
        isSubmitting={isSaving}
      />

      <ConfirmationModal
        isOpen={!!customerToDelete}
        onClose={closeDeleteModal}
        onConfirm={confirmDelete}
        title="Delete customer"
        description={
          <>
            Are you sure you want to delete{" "}
            <span className="font-semibold text-[var(--dash-ink)]">
              {customerToDelete?.name}
            </span>
            ? This action cannot be undone.
          </>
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

export default CustomersPage;
