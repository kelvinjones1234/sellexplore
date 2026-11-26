"use client";

import React from "react";
import { CatalogModal } from "@/src/app/(seller)/dashboard/product/components/catalog-primitives";

interface CustomerSummary {
  id?: string | number;
  name: string;
  phone?: string;
  email?: string | null;
  address?: string | null;
  totalPurchases?: number;
  purchaseVolume?: string;
  orders?: number;
  purchases?: number;
  volume?: number;
}

interface CustomerInformationModalProps {
  isOpen: boolean;
  onClose: () => void;
  customer: CustomerSummary | null;
  zIndexClass?: string;
}

function formatCurrency(value: number) {
  if (!Number.isFinite(value)) return "NGN 0.00";
  return `NGN ${value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

const CustomerInformationModal: React.FC<CustomerInformationModalProps> = ({
  isOpen,
  onClose,
  customer,
  zIndexClass = "z-50",
}) => {
  if (!customer) return null;

  const purchaseCount = customer.totalPurchases ?? customer.orders ?? customer.purchases ?? 0;
  const formattedVolume =
    customer.purchaseVolume ||
    (customer.volume !== undefined
      ? formatCurrency(customer.volume)
      : "NGN 0.00");

  const detailRows = [
    { label: "Name", value: customer.name || "Not specified" },
    { label: "Phone", value: customer.phone || "Not specified", tabular: true },
    { label: "Email", value: customer.email || "Not specified" },
    { label: "Address", value: customer.address || "Not specified" },
  ];

  return (
    <CatalogModal
      isOpen={isOpen}
      onClose={onClose}
      title="Customer profile"
      subtitle={customer.name || "Guest customer"}
      maxWidth="sm"
      zIndexClass={zIndexClass}
      footer={
        <button
          type="button"
          onClick={onClose}
          className="dash-btn-secondary shadow-none h-9 px-4"
        >
          Close
        </button>
      }
    >
      <div className="space-y-4">
        <div className="rounded-[12px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] grid grid-cols-2 divide-x divide-[var(--dash-border)]">
          <div className="p-3.5">
            <span className="dash-overline block">Purchases</span>
            <p className="text-[18px] font-semibold tracking-[-0.025em] tabular-nums text-[var(--dash-ink)] mt-1">
              {purchaseCount.toLocaleString()}
            </p>
          </div>
          <div className="p-3.5 min-w-0">
            <span className="dash-overline block">Purchase volume</span>
            <p className="text-[18px] font-semibold tracking-[-0.025em] tabular-nums text-[var(--dash-ink)] mt-1 truncate">
              {formattedVolume}
            </p>
          </div>
        </div>

        <div className="rounded-[12px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] divide-y divide-[var(--dash-border)]">
          {detailRows.map((row) => (
            <div
              key={row.label}
              className="flex items-start justify-between gap-4 px-3.5 py-3"
            >
              <span className="text-[12.5px] font-medium text-[var(--dash-ink-tertiary)] shrink-0">
                {row.label}
              </span>
              <span
                className={`text-[13px] font-medium text-[var(--dash-ink)] text-right break-words min-w-0 ${
                  row.tabular ? "tabular-nums" : ""
                }`}
              >
                {row.value}
              </span>
            </div>
          ))}
        </div>
      </div>
    </CatalogModal>
  );
};

export default CustomerInformationModal;
