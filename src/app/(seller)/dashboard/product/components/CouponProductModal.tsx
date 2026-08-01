"use client";

import React, { useState, useEffect } from "react";
import { X, Loader2 } from "lucide-react";
import { useToast } from "@/src/context/ToastContext";
import FloatingLabelInput from "@/src/components/FloatingLabelInput";

// TODO: Import your Server Action here
// import { getProductsForCouponAction } from "@/app/actions/product.actions";

interface Product {
  id: string; // Updated to string for cuid
  name: string;
}

interface CouponProductsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (selectedProducts: string[]) => Promise<void>; // Updated to string[]
  initialSelected?: string[]; // Updated to string[]
}

const CouponProductsModal: React.FC<CouponProductsModalProps> = ({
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

  // Sync state if initialSelected changes while modal is open
  useEffect(() => {
    setSelected(initialSelected);
  }, [initialSelected, isOpen]);

  // Load products from Server Action
  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;

    const fetchProducts = async () => {
      setLoading(true);
      setError(null);

      try {
        // TODO: Replace with your actual server action call
        // const prods = await getProductsForCouponAction();
        // if (isMounted) setProducts(prods || []);
      } catch (err: any) {
        if (isMounted) setError(err.message || "Failed to fetch products");
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchProducts();

    // Cleanup to prevent memory leaks/state updates on unmounted component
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
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-[var(--color-bg)] rounded-xl p-6 max-w-lg w-full max-h-[80vh] flex flex-col">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-[var(--color-heading)]">
            Select Products for Coupon
          </h3>
          <button
            onClick={onClose}
            className="p-1 hover:bg-[var(--color-bg-secondary)] rounded-full"
          >
            <X className="w-5 h-5 text-[var(--color-text-muted)]" />
          </button>
        </div>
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
              <Loader2 className="w-8 h-8 animate-spin text-[var(--color-primary)]" />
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
                  className={`flex items-center justify-between py-4 px-3 border border-[var(--color-border)] cursor-pointer hover:bg-[var(--color-bg-secondary)] 
                    ${isFirst ? "rounded-t-xl" : ""} 
                    ${isLast ? "rounded-b-xl" : ""} 
                    ${!isLast ? "border-b-0" : ""}`}
                >
                  <span className="text-sm text-[var(--color-text)] font-medium">
                    {p.name}
                  </span>
                  <input
                    type="checkbox"
                    checked={selected.includes(p.id)}
                    onChange={() => handleToggle(p.id)}
                    className="h-4 w-4 accent-[var(--color-primary)]"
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
        <div className="flex justify-end gap-3 mt-6">
          <button
            onClick={onClose}
            className="px-4 py-2 border border-[var(--color-border)] text-[var(--color-text)] rounded-lg font-medium hover:bg-[var(--color-bg-secondary)] transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 bg-[var(--color-primary)] text-white rounded-lg font-medium hover:bg-[var(--color-primary-hover)] transition-colors disabled:opacity-50 flex items-center gap-2"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default CouponProductsModal;
