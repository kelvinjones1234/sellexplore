"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRightIcon } from "@/src/components/icons";
import { CatalogModal } from "@/src/app/(seller)/dashboard/product/components/catalog-primitives";
import CustomerInformationModal from "@/src/app/(seller)/dashboard/order/customers/components/customer-information-modal";
import { OrderListItem } from "@/src/app/(seller)/dashboard/order/order.types";

interface CartDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  cart: OrderListItem | null;
}

const STATUS_META: Record<
  string,
  { label: string; dot: string; badge: string }
> = {
  pending: {
    label: "Pending",
    dot: "bg-[var(--dash-warning)]",
    badge:
      "bg-[var(--dash-warning-soft)] text-[var(--dash-warning)] border border-[var(--dash-warning)]/20",
  },
  processing: {
    label: "Processing",
    dot: "bg-[var(--dash-brand)]",
    badge:
      "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] border border-[var(--dash-brand-border)]",
  },
  fulfilled: {
    label: "Fulfilled",
    dot: "bg-[var(--dash-success)]",
    badge:
      "bg-[var(--dash-success-soft)] text-[var(--dash-success)] border border-[var(--dash-success-border)]",
  },
  cancelled: {
    label: "Cancelled",
    dot: "bg-[var(--dash-danger)]",
    badge:
      "bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border border-[var(--dash-danger)]/20",
  },
  abandoned: {
    label: "Abandoned",
    dot: "bg-[var(--dash-ink-muted)]",
    badge:
      "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-tertiary)] border border-[var(--dash-border)]",
  },
};

function formatCurrency(value: string | number) {
  const numeric = typeof value === "string" ? parseFloat(value) : value;
  if (isNaN(numeric)) return "NGN 0.00";
  return `NGN ${numeric.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

const CartDetailsModal: React.FC<CartDetailsModalProps> = ({
  isOpen,
  onClose,
  cart,
}) => {
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);

  if (!cart) return null;

  const formattedDate = new Date(cart.createdAt).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

  const customerName = cart.customer?.name || "Guest checkout";
  const customerPhone = cart.customer?.phone || "No phone provided";
  const customerInitial = customerName.charAt(0).toUpperCase();
  const statusInfo = STATUS_META[cart.status];

  return (
    <>
      <CatalogModal
        isOpen={isOpen}
        onClose={onClose}
        title="Cart details"
        subtitle={`Ref ${cart.reference || cart.id.slice(0, 8)}`}
        maxWidth="sm"
        footer={
          <>
            <button
              type="button"
              onClick={onClose}
              className="dash-btn-secondary shadow-none h-9 px-4"
            >
              Close
            </button>
            <Link
              href={`/dashboard/order/${cart.id}`}
              className="dash-btn-primary shadow-none h-9 px-4 inline-flex items-center gap-1.5"
            >
              <span>View order</span>
              <ArrowRightIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
            </Link>
          </>
        }
      >
        <div className="space-y-4">
          {/* Customer card */}
          <div className="rounded-[12px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-[10px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] flex items-center justify-center text-[13px] font-semibold text-[var(--dash-ink)] shrink-0">
                {customerInitial}
              </div>
              <div className="min-w-0">
                <p className="text-[13.5px] font-medium text-[var(--dash-ink)] truncate">
                  {customerName}
                </p>
                <p className="text-[12px] tabular-nums text-[var(--dash-ink-tertiary)] truncate">
                  {customerPhone}
                </p>
              </div>
            </div>

            {cart.customer && (
              <button
                type="button"
                onClick={() => setIsCustomerModalOpen(true)}
                className="dash-btn-secondary shadow-none h-8 px-3 text-[12px] shrink-0"
              >
                Profile
              </button>
            )}
          </div>

          {/* Metadata rows */}
          <div className="rounded-[12px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] divide-y divide-[var(--dash-border)]">
            <div className="flex items-center justify-between gap-4 px-3.5 py-3">
              <span className="text-[12.5px] font-medium text-[var(--dash-ink-tertiary)]">
                Status
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-medium ${
                  statusInfo?.badge ||
                  "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-tertiary)] border border-[var(--dash-border)]"
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    statusInfo?.dot || "bg-[var(--dash-ink-muted)]"
                  }`}
                />
                {statusInfo?.label || cart.status}
              </span>
            </div>

            <div className="flex items-center justify-between gap-4 px-3.5 py-3">
              <span className="text-[12.5px] font-medium text-[var(--dash-ink-tertiary)]">
                Items
              </span>
              <span className="text-[13px] font-medium tabular-nums text-[var(--dash-ink)]">
                {cart.itemsCount} {cart.itemsCount === 1 ? "item" : "items"}
              </span>
            </div>

            <div className="flex items-center justify-between gap-4 px-3.5 py-3">
              <span className="text-[12.5px] font-medium text-[var(--dash-ink-tertiary)]">
                Delivery area
              </span>
              <span className="text-[13px] font-medium text-[var(--dash-ink)] text-right truncate">
                {cart.deliveryArea?.location || "Not specified"}
              </span>
            </div>

            <div className="flex items-center justify-between gap-4 px-3.5 py-3">
              <span className="text-[12.5px] font-medium text-[var(--dash-ink-tertiary)]">
                Total
              </span>
              <span className="text-[13.5px] font-semibold tabular-nums text-[var(--dash-ink)]">
                {formatCurrency(cart.total)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-4 px-3.5 py-3">
              <span className="text-[12.5px] font-medium text-[var(--dash-ink-tertiary)]">
                Last updated
              </span>
              <span className="text-[12.5px] tabular-nums text-[var(--dash-ink-secondary)]">
                {formattedDate}
              </span>
            </div>
          </div>
        </div>
      </CatalogModal>

      {cart.customer && (
        <CustomerInformationModal
          isOpen={isCustomerModalOpen}
          onClose={() => setIsCustomerModalOpen(false)}
          customer={cart.customer}
          zIndexClass="z-[60]"
        />
      )}
    </>
  );
};

export default CartDetailsModal;
