"use client";

import React, { useState, useEffect } from "react";
import { PackageIcon, SearchIcon, XIcon } from "@/src/components/icons";
import FloatingLabelInput from "@/src/components/floating-label-input";
import PageLoader from "@/src/components/page-loader";
import { useToast } from "@/src/context/toast-context";
import { getProductsForCouponAction } from "@/src/actions/coupon.actions";
import {
  CatalogEmptyState,
  CatalogModal,
  dashCheckboxClass,
} from "./catalog-primitives";

interface Product {
  id: string;
  name: string;
}

interface ProductCouponModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (selectedProducts: string[]) => Promise<void>;
  initialSelected?: string[];
}

const ProductCouponModal: React.FC<ProductCouponModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialSelected = [],
}) => {
  const { showToast } = useToast();

  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string[]>(initialSelected);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;

    const fetchProducts = async () => {
      setLoading(true);
      setError(null);

      try {
        const prods = await getProductsForCouponAction();
        if (isMounted) setProducts(prods || []);
      } catch (err: unknown) {
        if (isMounted)
          setError(
            err instanceof Error ? err.message : "Failed to fetch products",
          );
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchProducts();

    return () => {
      isMounted = false;
    };
  }, [isOpen]);

  const handleToggle = (id: string) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((pid) => pid !== id) : [...prev, id],
    );
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(selected);
      onClose();
    } catch (err) {
      console.error("Save failed", err);
      showToast("Error", "Failed to save product selection", "error");
    } finally {
      setSaving(false);
    }
  };

  const filteredProducts = products.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <CatalogModal
      isOpen={isOpen}
      onClose={onClose}
      title="Select products"
      subtitle={`${selected.length} ${
        selected.length === 1 ? "product" : "products"
      } selected`}
      maxWidth="md"
      zIndexClass="z-[60]"
      disableClose={saving}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="dash-btn-secondary h-9 px-4 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="dash-btn-primary shadow-none h-9 px-4 disabled:opacity-60"
          >
            {saving ? "Saving..." : `Apply (${selected.length})`}
          </button>
        </>
      }
    >
      <div className="space-y-3.5">
        <div className="relative">
          <FloatingLabelInput
            type="search"
            name="coupon-product-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products"
            aria-label="Search products for coupon"
            icon={<SearchIcon strokeWidth={1.6} />}
            className="pr-9 [&::-webkit-search-cancel-button]:hidden"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear product search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 inline-flex items-center justify-center rounded-full text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] transition-colors"
            >
              <XIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          )}
        </div>

        {loading ? (
          <PageLoader
            message="Loading products..."
            className="min-h-[180px] bg-transparent"
          />
        ) : error ? (
          <div className="p-3 rounded-[10px] bg-[var(--dash-danger-soft)] border border-[var(--dash-danger)]/20 text-[12.5px] text-[var(--dash-danger)]">
            {error}
          </div>
        ) : filteredProducts.length > 0 ? (
          <div className="rounded-[10px] border border-[var(--dash-border)] divide-y divide-[var(--dash-border)] overflow-hidden">
            {filteredProducts.map((p) => {
              const isChecked = selected.includes(p.id);
              return (
                <label
                  key={p.id}
                  className={`flex items-center justify-between gap-3 px-3.5 py-3 cursor-pointer transition-colors duration-150 ${
                    isChecked
                      ? "bg-[var(--dash-brand-soft)]/50"
                      : "hover:bg-[var(--dash-surface-subtle)]"
                  }`}
                >
                  <span className="text-[13.5px] font-medium text-[var(--dash-ink)] truncate">
                    {p.name}
                  </span>
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => handleToggle(p.id)}
                    className={dashCheckboxClass}
                  />
                </label>
              );
            })}
          </div>
        ) : (
          <CatalogEmptyState
            icon={<PackageIcon className="w-5 h-5" strokeWidth={1.6} />}
            title="No products found"
            description="Try a different search term or add products first."
          />
        )}
      </div>
    </CatalogModal>
  );
};

export default ProductCouponModal;
