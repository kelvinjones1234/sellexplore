"use client";

import React, { useCallback, useEffect, useState } from "react";
import { MapPin, ChevronDown, ShoppingCart, AlertTriangle } from "lucide-react";
import Link from "next/link";
import FloatingLabelInput from "@/src/components/FloatingLabelInput";
import PageLoader from "@/src/components/PageLoader";
import { getOrdersAction } from "@/src/actions/order.actions";
import { useToast } from "@/src/context/ToastContext";
import { OrderListItem } from "../../types";
import CartDetailsModal from "./CartDetailsModal";

const statusColors: Record<string, { bg: string; text: string }> = {
  pending: { bg: "bg-yellow-100 text-yellow-800", text: "text-yellow-600" },
  processing: { bg: "bg-blue-100 text-blue-800", text: "text-blue-600" },
  fulfilled: { bg: "bg-emerald-100 text-emerald-800", text: "text-emerald-600" },
  cancelled: { bg: "bg-red-100 text-red-800", text: "text-red-600" },
  abandoned: { bg: "bg-gray-100 text-gray-800", text: "text-gray-600" },
};

const Main: React.FC = () => {
  const { showToast } = useToast();
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [searchTerm, setSearchTerm] = useState("");
  const [orders, setOrders] = useState<OrderListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<OrderListItem | null>(null);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getOrdersAction({
        page: currentPage,
        pageSize,
        search: searchTerm,
      });
      setOrders(data.results);
      setTotal(data.count);
    } catch (err: any) {
      setError(err.message || "Failed to fetch orders");
      showToast("Error", err.message || "Failed to fetch orders", "error");
    } finally {
      setLoading(false);
    }
  }, [currentPage, pageSize, searchTerm, showToast]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, pageSize]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const startItem = total === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, total);

  const openDetails = (order: OrderListItem) => {
    setSelectedOrder(order);
    setIsDetailsModalOpen(true);
  };

  if (loading) {
    return <PageLoader message="Loading carts..." />;
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-24 px-4 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-500/10">
          <AlertTriangle className="h-6 w-6 text-red-500" />
        </div>
        <div>
          <p className="text-[var(--color-text-primary)] font-medium mb-1">
            Couldn&apos;t load carts
          </p>
          <p className="text-[var(--color-text-secondary)] text-sm">{error}</p>
        </div>
        <button
          onClick={fetchOrders}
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
      <header className="sticky top-0 bg-[var(--color-bg-primary)] border-b border-[var(--color-border-default)] px-4 py-3 z-10">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
            <Link href="/dashboard/order">
              <span className="font-medium text-[var(--color-brand-primary)] hover:text-[var(--color-brand-hover)] transition-colors">
                Orders
              </span>
            </Link>
            <span>›</span>
            <span>Carts</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[var(--color-brand-primary)]">⚡</span>
            <span className="text-sm font-medium">Quick Actions</span>
            <ChevronDown className="w-4 h-4" />
          </div>
        </div>
      </header>

      <div className="h-full flex flex-col">
        {/* Search */}
        <div className="flex justify-between items-center py-3 px-4 bg-[var(--color-bg-surface)]">
          <div className="font-medium">All Carts</div>
          <div className="relative flex-1 max-w-md hidden lg:block">
            <FloatingLabelInput
              type="text"
              name="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search carts"
            />
          </div>
        </div>

        {orders.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-16 text-[var(--color-text-muted)]">
            <ShoppingCart className="w-8 h-8 opacity-20" />
            <p className="text-sm">No carts found.</p>
          </div>
        ) : (
          <>
            {/* Mobile List View */}
            <div className="md:hidden divide-y divide-[var(--color-border-strong)]">
              {orders.map((order) => (
                <div
                  key={order.id}
                  onClick={() => openDetails(order)}
                  className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-[var(--color-bg-surface)] transition-colors"
                >
                  <div className="w-12 h-12 bg-[var(--color-brand-primary)] rounded-lg flex-shrink-0 flex items-center justify-center text-white text-sm font-medium">
                    {order.customer?.name
                      ? order.customer.name.charAt(0).toUpperCase()
                      : "?"}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] md:text-sm font-medium text-[var(--color-text-primary)] truncate capitalize">
                      {order.customer?.name || "Unknown"}
                    </p>
                    <p className="text-[11px] md:text-xs tabular-nums text-[var(--color-text-secondary)] mt-0.5">
                      {Number(order.total).toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </p>
                    <div className="flex items-center gap-1.5 mt-1.5">
                      <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-medium bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)] border border-[var(--color-border-default)]">
                        {order.itemsCount} items
                      </span>
                    </div>
                  </div>
                  <span
                    className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] md:text-[11px] font-medium ${
                      statusColors[order.status]?.bg ||
                      "bg-gray-100 text-gray-800"
                    }`}
                  >
                    {order.status}
                  </span>
                </div>
              ))}
            </div>

            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto flex-1 bg-[var(--color-bg-primary)]">
              <table className="w-full min-w-[800px] border-separate border-spacing-0">
                <thead className="sticky top-0 z-10">
                  <tr>
                    <th className="text-left py-3 text-xs px-4 font-medium bg-[var(--color-bg-secondary)] uppercase tracking-wider text-[var(--color-text-primary)] border-b border-[var(--color-border-default)]">
                      Customer
                    </th>
                    <th className="text-left py-3 text-xs px-4 font-medium bg-[var(--color-bg-secondary)] uppercase tracking-wider text-[var(--color-text-primary)] border-b border-[var(--color-border-default)]">
                      Items
                    </th>
                    <th className="text-left py-3 text-xs px-4 font-medium bg-[var(--color-bg-secondary)] uppercase tracking-wider text-[var(--color-text-primary)] border-b border-[var(--color-border-default)]">
                      Location
                    </th>
                    <th className="text-left py-3 text-xs px-4 font-medium bg-[var(--color-bg-secondary)] uppercase tracking-wider text-[var(--color-text-primary)] border-b border-[var(--color-border-default)]">
                      Total
                    </th>
                    <th className="text-left py-3 text-xs px-4 font-medium bg-[var(--color-bg-secondary)] uppercase tracking-wider text-[var(--color-text-primary)] border-b border-[var(--color-border-default)]">
                      Status
                    </th>
                    <th className="text-right py-3 text-xs px-4 font-medium bg-[var(--color-bg-secondary)] uppercase tracking-wider text-[var(--color-text-primary)] border-b border-[var(--color-border-default)]">
                      Date
                    </th>
                  </tr>
                </thead>
                <tbody className="text-[var(--color-text-secondary)]">
                  {orders.map((order) => (
                    <tr
                      key={order.id}
                      onClick={() => openDetails(order)}
                      className="hover:bg-[var(--color-bg-surface)] cursor-pointer transition-colors"
                    >
                      <td className="px-4 py-3 border-b border-[var(--color-border-default)]">
                        <div className="flex items-center">
                          <div className="w-10 h-10 bg-[var(--color-brand-primary)] rounded-md flex-shrink-0 flex items-center justify-center text-white text-sm font-medium">
                            {order.customer?.name
                              ? order.customer.name.charAt(0).toUpperCase()
                              : "?"}
                          </div>
                          <div className="ml-3">
                            <div className="text-sm font-medium text-[var(--color-text-primary)] capitalize">
                              {order.customer?.name || "Unknown"}
                            </div>
                            <div className="text-xs text-[var(--color-text-muted)]">
                              {order.customer?.phone || "No phone"}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3 border-b border-[var(--color-border-default)]">
                        <span className="inline-flex px-2.5 py-0.5 rounded-full text-[10px] md:text-[11px] font-medium bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)] border border-[var(--color-border-default)]">
                          {order.itemsCount} items
                        </span>
                      </td>

                      <td className="px-4 py-3 border-b border-[var(--color-border-default)]">
                        <div className="flex items-center">
                          <MapPin className="w-4 h-4 mr-2" />
                          {order.deliveryArea?.location || "Not specified"}
                        </div>
                      </td>

                      <td className="px-4 py-3 border-b border-[var(--color-border-default)]">
                        <span className="text-sm font-medium tabular-nums text-[var(--color-text-primary)]">
                          {Number(order.total).toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                      </td>

                      <td className="px-4 py-3 border-b border-[var(--color-border-default)]">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] md:text-[11px] font-medium ${
                            statusColors[order.status]?.bg ||
                            "bg-gray-100 text-gray-800"
                          }`}
                        >
                          {order.status}
                        </span>
                      </td>

                      <td className="px-4 py-3 border-b border-[var(--color-border-default)] text-right text-xs text-[var(--color-text-secondary)] tabular-nums">
                        {new Date(order.createdAt).toLocaleString("en-US", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          hour: "numeric",
                          minute: "numeric",
                          hour12: true,
                        })}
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

        {/* Modal */}
        {selectedOrder && (
          <CartDetailsModal
            isOpen={isDetailsModalOpen}
            onClose={() => setIsDetailsModalOpen(false)}
            cart={selectedOrder}
          />
        )}
      </div>
    </div>
  );
};

export default Main;
