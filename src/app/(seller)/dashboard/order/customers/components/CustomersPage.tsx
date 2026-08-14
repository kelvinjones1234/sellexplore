"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangleIcon, ChevronDownIcon, EditIcon, Loader2Icon, Trash2Icon, UsersIcon } from "@/src/components/icons";
import Link from "next/link";
import FloatingLabelInput from "@/src/components/FloatingLabelInput";
import PageLoader from "@/src/components/PageLoader";
import {
  getCustomersAction,
  createCustomerAction,
  updateCustomerAction,
  deleteCustomerAction,
} from "@/src/actions/order.actions";
import { Customer } from "../../types";
import { useToast } from "@/src/context/ToastContext";
import CustomerInformationModal from "./CustomerInformationModal";
import EditCustomerModal from "./EditCustomerModal";

function formatCurrency(value: number) {
  if (isNaN(value)) return "NGN 0.00";
  return `NGN ${value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

const CustomersPage: React.FC = () => {
  const { showToast } = useToast();
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [searchTerm, setSearchTerm] = useState("");
  const [customers, setCustomers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedCustomer, setSelectedCustomer] = useState<any | null>(null);
  const [isInfoModalOpen, setIsInfoModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getCustomersAction(searchTerm);
      setCustomers(data);
    } catch (err: unknown) {
      const message =
        (err instanceof Error ? err.message : null) || "Failed to fetch customers";
      setError(message);
      showToast("Error", message, "error");
    } finally {
      setLoading(false);
    }
  }, [searchTerm, showToast]);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, pageSize]);

  const handleAddCustomer = async () => {
    try {
      setActionLoading(true);
      const newCustomer = await createCustomerAction({
        name: "New Customer",
        phone: "",
      });
      setCustomers((prev) => [newCustomer, ...prev]);
      showToast("Success", "Customer added", "success");
    } catch (err: unknown) {
      showToast(
        "Error",
        (err instanceof Error ? err.message : null) || "Failed to add customer",
        "error",
      );
    } finally {
      setActionLoading(false);
    }
  };

  const handleUpdateCustomer = async (
    id: string,
    data: { name: string; phone: string; email: string; address: string },
  ) => {
    try {
      setActionLoading(true);
      const updated = await updateCustomerAction(id, data);
      setCustomers((prev) =>
        prev.map((customer) => (customer.id === id ? updated : customer)),
      );
      showToast("Success", "Customer updated", "success");
      setIsEditModalOpen(false);
    } catch (err: unknown) {
      showToast(
        "Error",
        (err instanceof Error ? err.message : null) || "Failed to update customer",
        "error",
      );
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteCustomer = async (id: string) => {
    try {
      setActionLoading(true);
      await deleteCustomerAction(id);
      setCustomers((prev) => prev.filter((customer) => customer.id !== id));
      showToast("Success", "Customer deleted", "success");
    } catch (err: unknown) {
      showToast(
        "Error",
        (err instanceof Error ? err.message : null) || "Failed to delete customer",
        "error",
      );
    } finally {
      setActionLoading(false);
    }
  };

  const filteredCustomers = customers.filter(
    (customer) =>
      customer.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      customer.phone.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  const totalPages = Math.max(1, Math.ceil(filteredCustomers.length / pageSize));
  const startItem = filteredCustomers.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, filteredCustomers.length);

  const paginatedCustomers = filteredCustomers.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  if (loading) {
    return <PageLoader message="Loading customers..." />;
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-24 px-4 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-500/10">
          <AlertTriangleIcon className="h-6 w-6 text-red-500" />
        </div>
        <div>
          <p className="text-[var(--color-text-primary)] font-medium mb-1">
            Couldn&apos;t load customers
          </p>
          <p className="text-[var(--color-text-secondary)] text-sm">{error}</p>
        </div>
        <button
          onClick={fetchCustomers}
          className="px-4 py-2 bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] rounded-lg text-sm font-medium hover:bg-[var(--color-brand-hover)] transition-colors"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)]">
      {/* Header */}
      <header className="store-settings sticky top-0 bg-[var(--color-bg-surface)] border-b border-[var(--color-border-default)] px-2 py-3 z-50">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
            <Link href="/dashboard/order">
              <span className="font-medium text-[var(--color-brand-primary)] hover:text-[var(--color-brand-hover)] transition-colors">
                Orders
              </span>
            </Link>
            <span>›</span>
            <span>Customers</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[var(--color-brand-primary)]">⚡</span>
            {/* <span className="text-sm font-medium text-[var(--color-text-secondary)]">
              Quick Actions
            </span> */}
            <ChevronDownIcon className="w-4 h-4 text-[var(--color-text-secondary)]" />
          </div>
        </div>
      </header>

      <div className="h-full flex flex-col">
        {/* Search and Filters */}
        <div className="flex justify-between items-center py-3 px-4 bg-[var(--color-bg-surface)]">
          <div className="text-[var(--color-text-primary)] font-medium">
            All Customers
          </div>
          <div className="flex justify-between items-center">
            <div className="flex gap-x-4 items-center">
              <div className="relative flex-1 max-w-md lg:block hidden">
                <FloatingLabelInput
                  type="text"
                  name="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search customers"
                />
              </div>
              <button
                onClick={handleAddCustomer}
                disabled={actionLoading}
                className="flex-shrink-0 flex items-center justify-center bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] text-sm font-medium hover:bg-[var(--color-brand-hover)] transition-colors rounded-lg px-4 py-2.5 active:scale-[0.98]"
              >
                {actionLoading ? (
                  <Loader2Icon className="w-4 h-4 animate-spin" />
                ) : (
                  "Add Customer"
                )}
              </button>
            </div>
          </div>
        </div>

        {filteredCustomers.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-16 text-[var(--color-text-muted)]">
            <UsersIcon className="w-8 h-8 opacity-20" />
            <p className="text-sm">No customers found.</p>
          </div>
        ) : (
          <>
            {/* Mobile List View */}
            <div className="md:hidden divide-y divide-[var(--color-border-strong)]">
              {paginatedCustomers.map((customer) => (
                <div
                  key={customer.id}
                  onClick={() => {
                    setSelectedCustomer(customer);
                    setIsInfoModalOpen(true);
                  }}
                  className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-[var(--color-bg-surface)] transition-colors"
                >
                  <div className="w-12 h-12 bg-[var(--color-brand-primary)] rounded-lg flex-shrink-0 flex items-center justify-center text-white text-sm font-medium">
                    {customer.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] md:text-sm font-medium text-[var(--color-text-primary)] truncate">
                      {customer.name}
                    </p>
                    <p className="text-[11px] md:text-xs tabular-nums text-[var(--color-text-secondary)] mt-0.5">
                      {customer.phone || "—"}
                    </p>
                    <div className="flex items-center gap-1.5 mt-1.5">
                      <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-medium text-[var(--color-text-secondary)]">
                        {customer.purchases} purchases
                      </span>
                      <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-medium text-[var(--color-text-secondary)]">
                        {formatCurrency(customer.volume)}
                      </span>
                    </div>
                  </div>
                  <div
                    className="flex items-center gap-4"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <EditIcon
                      className="w-4 h-4 text-[var(--color-text-secondary)] cursor-pointer hover:text-[var(--color-brand-primary)]"
                      onClick={() => {
                        setSelectedCustomer(customer);
                        setIsEditModalOpen(true);
                      }}
                    />
                    <Trash2Icon
                      className="w-4 h-4 text-[var(--color-text-secondary)] cursor-pointer hover:text-red-500"
                      onClick={() => {
                        if (
                          confirm(
                            `Are you sure you want to delete ${customer.name}?`,
                          )
                        ) {
                          handleDeleteCustomer(customer.id);
                        }
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto flex-1 bg-[var(--color-bg-primary)]">
              <table className="w-full min-w-[800px] border-separate border-spacing-0">
                <thead className="sticky top-0 z-10">
                  <tr>
                    <th className="text-left py-3 text-xs px-4 font-medium bg-[var(--color-bg-secondary)] uppercase tracking-wider text-[var(--color-text-primary)] border-b border-[var(--color-border-default)]">
                      Name
                    </th>
                    <th className="text-left py-3 text-xs px-4 font-medium bg-[var(--color-bg-secondary)] uppercase tracking-wider text-[var(--color-text-primary)] border-b border-[var(--color-border-default)]">
                      Phone
                    </th>
                    <th className="text-left py-3 text-xs px-4 font-medium bg-[var(--color-bg-secondary)] uppercase tracking-wider text-[var(--color-text-primary)] border-b border-[var(--color-border-default)]">
                      Purchases
                    </th>
                    <th className="text-left py-3 text-xs px-4 font-medium bg-[var(--color-bg-secondary)] uppercase tracking-wider text-[var(--color-text-primary)] border-b border-[var(--color-border-default)]">
                      Volume
                    </th>
                    <th className="text-right py-3 text-xs px-4 font-medium bg-[var(--color-bg-secondary)] uppercase tracking-wider text-[var(--color-text-primary)] border-b border-[var(--color-border-default)]">
                      Options
                    </th>
                  </tr>
                </thead>
                <tbody className="text-[var(--color-text-secondary)]">
                  {paginatedCustomers.map((customer) => (
                    <tr
                      key={customer.id}
                      className="hover:bg-[var(--color-bg-surface)] cursor-pointer transition-colors"
                      onClick={() => {
                        setSelectedCustomer(customer);
                        setIsInfoModalOpen(true);
                      }}
                    >
                      <td className="px-4 py-3 border-b border-[var(--color-border-default)]">
                        <div className="flex items-center">
                          <div className="w-10 h-10 bg-[var(--color-brand-primary)] rounded-md flex-shrink-0 flex items-center justify-center text-white text-sm font-medium">
                            {customer.name.charAt(0).toUpperCase()}
                          </div>
                          <div className="ml-3">
                            <div className="text-sm font-medium text-[var(--color-text-primary)]">
                              {customer.name}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3 border-b border-[var(--color-border-default)]">
                        <span className="text-sm text-[var(--color-text-secondary)] tabular-nums">
                          {customer.phone || "—"}
                        </span>
                      </td>
                      <td className="px-4 py-3 border-b border-[var(--color-border-default)]">
                        <span className="inline-flex px-2.5 py-0.5 rounded-full text-[10px] md:text-[11px] font-medium text-[var(--color-text-secondary)]">
                          {customer.purchases}
                        </span>
                      </td>
                      <td className="px-4 py-3 border-b border-[var(--color-border-default)]">
                        <span className="text-sm font-medium tabular-nums text-[var(--color-text-primary)]">
                          {formatCurrency(customer.volume)}
                        </span>
                      </td>

                      <td
                        className="px-4 py-3 border-b border-[var(--color-border-default)] text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-6">
                          <EditIcon
                            className="w-4 h-4 text-[var(--color-text-secondary)] cursor-pointer hover:text-[var(--color-brand-primary)]"
                            onClick={() => {
                              setSelectedCustomer(customer);
                              setIsEditModalOpen(true);
                            }}
                          />
                          <Trash2Icon
                            className="w-4 h-4 text-[var(--color-text-secondary)] cursor-pointer hover:text-red-500"
                            onClick={() => {
                              if (
                                confirm(
                                  `Are you sure you want to delete ${customer.name}?`,
                                )
                              ) {
                                handleDeleteCustomer(customer.id);
                              }
                            }}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="flex-none flex flex-col sm:flex-row justify-between items-center p-4 border-t border-[var(--color-border-default)] bg-[var(--color-bg-primary)] gap-4">
              <div className="flex items-center gap-2">
                <span className="text-xs text-[var(--color-text-secondary)]">
                  Rows per page:
                </span>
                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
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
                  onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1}
                  className="px-3 py-1.5 border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-secondary)] text-[var(--color-text-primary)] rounded text-xs disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  Previous
                </button>

                <span className="text-xs text-[var(--color-text-secondary)] px-2">
                  Page{" "}
                  <span className="font-medium text-[var(--color-text-primary)]">
                    {currentPage}
                  </span>{" "}
                  of{" "}
                  <span className="font-medium text-[var(--color-text-primary)]">
                    {totalPages}
                  </span>
                </span>

                <button
                  onClick={() =>
                    setCurrentPage((prev) => Math.min(prev + 1, totalPages))
                  }
                  disabled={currentPage === totalPages || totalPages === 0}
                  className="px-3 py-1.5 border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-secondary)] text-[var(--color-text-primary)] rounded text-xs disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}

        {/* Modals */}
        {selectedCustomer && (
          <CustomerInformationModal
            isOpen={isInfoModalOpen}
            onClose={() => setIsInfoModalOpen(false)}
            customer={selectedCustomer}
          />
        )}
        {selectedCustomer && (
          <EditCustomerModal
            isOpen={isEditModalOpen}
            onClose={() => setIsEditModalOpen(false)}
            onSave={(data) => handleUpdateCustomer(selectedCustomer.id, data)}
            initialData={selectedCustomer}
          />
        )}
      </div>
    </div>
  );
};

export default CustomersPage;