"use client";

import React, { useState, useEffect } from "react";
import { Loader2Icon, XIcon } from "@/src/components/icons";
import { useToast } from "@/src/context/ToastContext";
import FloatingLabelInput from "@/src/components/FloatingLabelInput";
import { getProductsForCouponAction } from "@/src/actions/coupon.actions";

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

  // Load products from Server Action when the modal opens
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

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 text-[var(--color-text-secondary)] flex items-center justify-center z-[9999]">
      <div className="bg-[var(--color-bg-surface)] rounded-3xl shadow-xl w-11/12 max-w-lg max-h-[80vh] flex flex-col animate-in fade-in-0 zoom-in-95">
        <div className="flex-shrink-0 justify-between items-center p-6 border-b border-[var(--color-border-strong)]">
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-semibold text-[var(--color-text-primary)]">
              Select Products for Coupon
            </h3>
            <button
              onClick={onClose}
              className="p-1 rounded-full hover:bg-[var(--color-bg-secondary)] border border-[var(--color-border-strong)] transition"
              aria-label="Close modal"
            >
              <XIcon className="w-5 h-5 text-[var(--color-text-secondary)]" />
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-4">
          <div className="relative mb-4">
            <FloatingLabelInput
              type="text"
              name="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products..."
            />
          </div>
          <div className="flex-1 overflow-y-auto">
            {loading ? (
              <div className="h-40 flex items-center justify-center">
                <Loader2Icon className="w-8 h-8 animate-spin text-[var(--color-primary)]" />
              </div>
            ) : error ? (
              <p className="text-center text-sm text-red-500 py-6">{error}</p>
            ) : filteredProducts.length > 0 ? (
              filteredProducts.map((p, idx) => {
                const isFirst = idx === 0;
                const isLast = idx === filteredProducts.length - 1;

                return (
                  <label
                    key={p.id}
                    className={`flex items-center justify-between py-4 px-3 border border-[var(--color-border-default)] cursor-pointer hover:bg-[var(--color-bg-secondary)] 
                      ${isFirst ? "rounded-t-xl" : ""} 
                      ${isLast ? "rounded-b-xl" : ""} 
                      ${!isLast ? "border-b-0" : ""}`}
                  >
                    <span className="text-sm text-[var(--color-text-primary)] font-medium">
                      {p.name}
                    </span>
                    <input
                      type="checkbox"
                      checked={selected.includes(p.id)}
                      onChange={() => handleToggle(p.id)}
                      className="h-4 w-4 accent-[var(--color-brand-primary)]"
                    />
                  </label>
                );
              })
            ) : (
              <p className="text-center text-sm text-[var(--color-text-muted)] py-6">
                No products found
              </p>
            )}
          </div>
          <div className="mt-6 flex justify-end gap-4">
            <button
              onClick={onClose}
              className="px-4 py-2 bg-[var(--color-bg-secondary)] hover:bg-[var(--color-bg-primary)] text-[var(--color-primary)] rounded-lg text-sm transition"
              aria-label="Cancel"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-4 py-2 hover:bg-[var(--color-brand-hover)] bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] rounded-lg text-sm transition disabled:opacity-50 flex items-center gap-2"
            >
              {saving && <Loader2Icon className="w-4 h-4 animate-spin" />}
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProductCouponModal;
