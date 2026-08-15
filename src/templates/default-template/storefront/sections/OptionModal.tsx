"use client";

import { useState } from "react";
import { MinusIcon, PlusIcon, XIcon } from "@/src/components/icons";
import { useCart } from "@/src/context/CartContext";
import { formatNaira, Product, ProductOption } from "../../shared/product";

interface OptionModalProps {
  onClose: () => void;
  options?: ProductOption[];
  basePrice?: number;
  product?: Product | null;
}

const OptionModal = ({
  onClose,
  options = [],
  basePrice = 0,
  product,
}: OptionModalProps) => {
  const { cart, addToCart, updateQuantity, removeFromCart } = useCart();
  const [optionQuantities, setOptionQuantities] = useState<{
    [key: string]: number;
  }>(() => {
    if (!product) return {};
    return cart
      .filter((item) => item.id === product.id)
      .reduce((acc, item) => {
        acc[item.selectedOption] = item.quantity;
        return acc;
      }, {} as { [key: string]: number });
  });

  const handleOptionToggle = (optionName: string) => {
    setOptionQuantities((prev) => {
      const newQuantities = { ...prev };
      if (newQuantities[optionName]) {
        delete newQuantities[optionName];
      } else {
        newQuantities[optionName] = 1;
      }
      return newQuantities;
    });
  };

  const incrementQuantity = (optionName: string) => {
    setOptionQuantities((prev) => ({
      ...prev,
      [optionName]: (prev[optionName] || 0) + 1,
    }));
  };

  const decrementQuantity = (optionName: string) => {
    setOptionQuantities((prev) => {
      const newQuantities = { ...prev };
      if (newQuantities[optionName] > 1) {
        newQuantities[optionName] -= 1;
      } else {
        delete newQuantities[optionName];
      }
      return newQuantities;
    });
  };

  const handleUpdateCart = () => {
    if (!product) return;

    const currentSelections = optionQuantities;
    const productItemsInCart = cart.filter((item) => item.id === product.id);

    Object.entries(currentSelections).forEach(([optionName, quantity]) => {
      const selectedOptionData = options.find((opt) => opt.name === optionName);
      const optionPrice =
        selectedOptionData && Number(selectedOptionData.price) > 0
          ? Number(selectedOptionData.price)
          : basePrice;

      const cartItemId = `${product.id}-${optionName}`;
      const existingItem = productItemsInCart.find(
        (item) => item.cartItemId === cartItemId,
      );

      if (existingItem) {
        if (existingItem.quantity !== quantity) {
          updateQuantity(cartItemId, quantity);
        }
      } else {
        addToCart({
          id: product.id,
          name: `${product.name} (${optionName})`,
          price: optionPrice,
          discount_price: null,
          selectedOption: optionName,
          quantity,
          image:
            (selectedOptionData?.image ?? null) ||
            product.images.find((img) => img.is_thumbnail)?.image ||
            product.images[0]?.image ||
            "/placeholder.png",
        });
      }
    });

    productItemsInCart.forEach((cartItem) => {
      if (!currentSelections[cartItem.selectedOption]) {
        removeFromCart(cartItem.cartItemId);
      }
    });

    onClose();
  };

  if (!product) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <div className="bg-[var(--color-bg-surface)] rounded-3xl w-full max-w-md mx-auto shadow-xl max-h-[80vh] flex flex-col">
        <div className="flex-shrink-0 p-6 pb-0">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold text-[var(--color-text-primary)]">
              Select Options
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

        <div className="flex-1 overflow-y-auto px-6 py-4">
          <div className="max-w-md mx-auto">
            {options && options.length > 0 ? (
              options.map((option: ProductOption, index) => {
                const isSelected = !!optionQuantities[option.name];
                const quantity = optionQuantities[option.name] || 1;
                const isFirst = index === 0;
                const isLast = index === options.length - 1;

                const displayPrice =
                  Number(option.price) > 0 ? Number(option.price) : basePrice;

                return (
                  <div
                    key={option.id || index}
                    className={`p-4 border border-[var(--color-border-default)] ${
                      isFirst ? "rounded-t-2xl" : ""
                    } ${isLast ? "rounded-b-2xl" : ""} ${
                      !isLast ? "border-b-0" : ""
                    }`}
                  >
                    <label className="flex items-center justify-between cursor-pointer">
                      <div className="flex items-center">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleOptionToggle(option.name)}
                          className="w-4 h-4 text-[var(--color-brand-primary)] border-[var(--color-border-strong)] focus:ring-[var(--color-brand-primary)] rounded"
                        />
                        <div className="ml-3">
                          <p className="text-sm font-medium text-[var(--color-text-primary)]">
                            {option.name}
                          </p>
                          <p className="text-xs text-[var(--color-text-secondary)]">
                            {formatNaira(displayPrice)}
                          </p>
                        </div>
                      </div>
                    </label>
                    {isSelected && (
                      <div className="mt-2 flex items-center justify-end">
                        <div className="flex items-center border border-[var(--color-border-strong)] rounded-full">
                          <button
                            onClick={() => decrementQuantity(option.name)}
                            className="p-2 text-[var(--color-text-primary)] hover:bg-[var(--color-brand-primary)] hover:text-[var(--color-on-brand)] rounded-l-full transition"
                            aria-label="Decrease quantity"
                          >
                            <MinusIcon className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-3 py-1 text-sm text-[var(--color-brand-primary)]">
                            {quantity}
                          </span>
                          <button
                            onClick={() => incrementQuantity(option.name)}
                            className="p-2 text-[var(--color-text-primary)] hover:bg-[var(--color-brand-primary)] hover:text-[var(--color-on-brand)] rounded-r-full transition"
                            aria-label="Increase quantity"
                          >
                            <PlusIcon className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            ) : (
              <div className="text-sm text-[var(--color-text-secondary)]">
                No options available for this product.
              </div>
            )}
          </div>
        </div>

        <div className="flex-shrink-0 p-6 pt-0">
          <div className="mt-6">
            <button
              onClick={handleUpdateCart}
              className="px-4 py-4 rounded-xl w-full text-sm text-[var(--color-on-brand)] bg-[var(--color-brand-primary)] font-semibold transition hover:bg-[var(--color-brand-hover)]"
            >
              Update Cart
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OptionModal;