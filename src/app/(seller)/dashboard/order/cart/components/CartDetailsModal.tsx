"use client";

import React, { useState } from "react";
import { XIcon } from "@/src/components/icons";
import CustomerInformationModal from "../../customers/components/CustomerInformationModal";
import Link from "next/link";
import { OrderListItem } from "../../types";

interface CartDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  cart: OrderListItem | null;
}

const CartDetailsModal: React.FC<CartDetailsModalProps> = ({
  isOpen,
  onClose,
  cart,
}) => {
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);

  if (!isOpen || !cart) return null;

  const formattedDate = new Date(cart.createdAt).toLocaleString();

  const customerName = cart.customer?.name || "Unknown Customer";
  const customerPhone = cart.customer?.phone || "No phone provided";
  const customerInitial = customerName.charAt(0).toUpperCase();

  return (
    <>
      <div className="fixed inset-0 bg-black bg-opacity-50 text-[var(--color-text-secondary)] flex items-center justify-center z-50">
        <div className="bg-[var(--color-bg-surface)] rounded-3xl shadow-xl w-11/12 max-w-md max-h-[80vh] flex flex-col animate-in fade-in-0 zoom-in-95">
          <div className="flex-shrink-0 justify-between items-center p-6 border-b border-[var(--color-border-strong)]">
            <div className="flex justify-between items-center">
              <h2 className="text-md text-[var(--color-text-secondary)] font-semibold">
                Cart Details
              </h2>
              <button
                onClick={onClose}
                className="p-1 rounded-full hover:bg-[var(--color-bg-secondary)] border border-[var(--color-border-strong)] transition"
                aria-label="Close modal"
              >
                <XIcon className="w-5 h-5 text-[var(--color-text-secondary)]" />
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto px-6 py-4 text-sm">
            <div className="space-y-6 pb-6">
              {/* Customer Info */}
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <div className="w-10 h-10 bg-[var(--color-bg-secondary)] rounded-full flex items-center justify-center text-[var(--color-text-secondary)] text-sm font-medium">
                    {customerInitial}
                  </div>
                  <div className="ml-3">
                    <div className="text-sm font-semibold capitalize text-[var(--color-text-secondary)]">
                      {customerName}
                    </div>
                    <div className="text-xs text-[var(--color-text-secondary)]">
                      {customerPhone}
                    </div>
                  </div>
                </div>

                {cart.customer && (
                  <button
                    onClick={() => setIsCustomerModalOpen(true)}
                    className="text-[var(--color-brand-primary)] text-sm font-medium hover:text-[var(--color-brand-hover)] transition"
                  >
                    View Profile →
                  </button>
                )}
              </div>

              {/* Status */}
              <div className="flex items-center justify-between">
                <span className="text-[var(--color-text-primary)]">Status</span>
                <span className="px-2 py-1 text-xs font-semibold rounded-full bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)] capitalize">
                  {cart.status}
                </span>
              </div>

              {/* Location */}
              <div className="flex items-center justify-between">
                <span className="text-[var(--color-text-primary)]">
                  Location
                </span>
                <span className="text-[var(--color-text-secondary)]">
                  {cart.deliveryArea?.location || "Not specified"}
                </span>
              </div>

              {/* Total */}
              <div className="flex items-center justify-between">
                <span className="text-[var(--color-text-primary)]">Total</span>
                <span className="text-[var(--color-text-secondary)] tabular-nums">
                  NGN{" "}
                  {Number(cart.total).toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
              </div>

              {/* Last Update */}
              <div className="flex items-center justify-between">
                <span className="text-[var(--color-text-primary)]">
                  Last Update
                </span>
                <span className="text-[var(--color-text-secondary)]">
                  {formattedDate}
                </span>
              </div>

              {/* Order Link */}
              <div className="flex items-center justify-between">
                <span className="text-[var(--color-text-secondary)]">
                  Items Count: {cart.itemsCount}
                </span>
                <Link
                  href={`/dashboard/order/${cart.id}`}
                  className="text-[var(--color-brand-primary)] text-sm font-medium hover:text-[var(--color-brand-hover)] transition"
                >
                  View Order →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      {cart.customer && (
        <CustomerInformationModal
          isOpen={isCustomerModalOpen}
          onClose={() => setIsCustomerModalOpen(false)}
          customer={cart.customer}
        />
      )}
    </>
  );
};

export default CartDetailsModal;