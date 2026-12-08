"use client";

import React, { useState } from "react";
import {
  CheckIcon,
  ChevronDownIcon,
  EditIcon,
  ImageIcon,
  MinusIcon,
  PlusIcon,
  Trash2Icon,
  XIcon,
} from "@/src/components/icons";
import ConfirmationModal from "@/src/components/confirmation-modal";
import FloatingLabelInput from "@/src/components/floating-label-input";
import FloatingLabelTextarea from "@/src/components/floating-label-textarea";
import {
  DashSwitch,
} from "@/src/app/(seller)/dashboard/product/components/catalog-primitives";
import FancySelect from "./fancy-select";
import OptionModal from "./add-option-modal";
import type {
  ProductFormValues,
  ProductOption,
  CategoryResponse,
  ImageData,
} from "./add-product.types";

interface ProductDetailEditorProps {
  products: ProductFormValues[];
  currentIndex: number;
  setThumbnail: (productIndex: number, imageIndex: number) => void;
  removeProduct: (index: number) => void;
  updateDetail: <K extends keyof ProductFormValues["details"]>(
    field: K,
    value: ProductFormValues["details"][K],
  ) => void;
  addOption: (option: ProductOption) => void;
  updateOption: (index: number, option: ProductOption) => void;
  removeOption: (index: number) => void;
  nextProduct: () => void;
  prevProduct: () => void;
  goBackToSelection: () => void;
  addMoreImagesRef: React.RefObject<HTMLInputElement | null>;
  handleSelectFiles: (
    e: React.ChangeEvent<HTMLInputElement>,
    productIndex?: number,
  ) => void;
  categories: CategoryResponse[];
  removeImage: (productIndex: number, imageIndex: number) => void;
  isPublishing?: boolean;
}

const ProductDetailEditor: React.FC<ProductDetailEditorProps> = ({
  products,
  currentIndex,
  setThumbnail,
  removeProduct,
  updateDetail,
  addOption,
  updateOption,
  removeOption,
  nextProduct,
  prevProduct,
  goBackToSelection,
  addMoreImagesRef,
  handleSelectFiles,
  categories,
  removeImage,
  isPublishing = false,
}) => {
  const currentProduct = products[currentIndex];

  const [isPricingOpen, setIsPricingOpen] = useState(true);
  const [isQuantityOpen, setIsQuantityOpen] = useState(true);
  const [isOptionsOpen, setIsOptionsOpen] = useState(true);
  const [isExtraOpen, setIsExtraOpen] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [optionModalSession, setOptionModalSession] = useState(0);
  const [isRemoveConfirmOpen, setIsRemoveConfirmOpen] = useState(false);

  const openOptionModal = () => {
    setOptionModalSession((s) => s + 1);
    setIsModalOpen(true);
  };

  if (!currentProduct) return null;

  const thumbnailPreview =
    currentProduct.images[currentProduct.thumbnailIndex]?.preview;

  const handleSaveOption = (option: ProductOption) => {
    if (currentProduct.details.options?.length > 0) {
      updateOption(0, option);
    } else {
      addOption(option);
    }
    setIsModalOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Header Card */}
      <section className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="dash-overline tabular-nums">
            Product {currentIndex + 1} of {products.length}
          </p>
          <h2 className="dash-section-title mt-0.5">
            {currentProduct.details.name.trim() || "Product details"}
          </h2>
          <p className="dash-body-sm mt-1">
            Set pricing, inventory, and variants before publishing to your
            store.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsRemoveConfirmOpen(true)}
          aria-label="Remove product draft"
          title="Remove product draft"
          className="relative shrink-0 inline-flex items-center justify-center sm:gap-1.5 w-9 h-9 sm:w-auto sm:h-9 sm:ps-3.5 sm:pe-4 rounded-full bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] text-[13px] font-medium text-[var(--dash-danger)] hover:bg-[var(--dash-danger-soft)] hover:border-[var(--dash-danger-border)] active:scale-[0.96] transition-[background-color,border-color,transform] duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-danger)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--dash-canvas)] after:content-[''] after:absolute after:-inset-1 sm:after:inset-0"
        >
          <Trash2Icon
            aria-hidden="true"
            className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0"
            strokeWidth={1.75}
          />
          <span className="hidden sm:inline">Remove</span>
        </button>
      </section>

      {products.length > 1 && (
        <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${products.length}, minmax(0, 1fr))` }}>
          {products.map((_, idx) => (
            <div
              key={idx}
              className={`h-1.5 rounded-full transition-colors duration-200 ${
                idx <= currentIndex
                  ? "bg-[var(--dash-brand)]"
                  : "bg-[var(--dash-surface-inset)]"
              }`}
            />
          ))}
        </div>
      )}

      {/* Media Gallery Card */}
      <section className="dash-card shadow-none p-4 md:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="dash-section-title">Product images</h2>
            <p className="dash-caption mt-0.5">
              Tap any thumbnail to choose the cover photo
            </p>
          </div>
          {thumbnailPreview && (
            <div className="w-12 h-12 rounded-[10px] overflow-hidden ring-1 ring-black/10 shrink-0 hidden sm:block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={thumbnailPreview}
                alt="Cover preview"
                className="w-full h-full object-cover"
              />
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 overflow-x-auto pt-2.5 pb-1.5 px-1.5 -mx-1.5">
          {currentProduct.images.map((img: ImageData, idx: number) => {
            const isCover = currentProduct.thumbnailIndex === idx;
            return (
              <div key={idx} className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setThumbnail(currentIndex, idx)}
                  aria-label={`Select image ${idx + 1} as cover`}
                  className={`w-16 h-16 rounded-[10px] overflow-hidden block transition-colors duration-150 ${
                    isCover
                      ? "border-[1.5px] border-[var(--dash-brand)]"
                      : "border border-[var(--dash-border-strong)] hover:border-[var(--dash-ink-tertiary)]"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.preview}
                    alt={`Product visual ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>

                {isCover && (
                  <span className="absolute bottom-1 left-1 right-1 text-center rounded-full bg-[var(--dash-brand)] text-white text-[9.5px] font-semibold tracking-wide py-0.5 pointer-events-none inline-flex items-center justify-center gap-0.5">
                    <CheckIcon className="w-2.5 h-2.5" strokeWidth={2.5} />
                    Cover
                  </span>
                )}

                {currentProduct.images.length > 0 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeImage(currentIndex, idx);
                    }}
                    aria-label={`Remove image ${idx + 1}`}
                    className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] text-[var(--dash-danger)] hover:bg-[var(--dash-danger)] hover:text-white flex items-center justify-center transition-colors"
                  >
                    <XIcon className="w-3 h-3" strokeWidth={2} />
                  </button>
                )}
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => addMoreImagesRef.current?.click()}
            aria-label="Add more images"
            className="w-16 h-16 shrink-0 rounded-[10px] border border-dashed border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] hover:border-[var(--dash-brand)] hover:bg-[var(--dash-brand-soft)]/40 text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-brand)] flex flex-col items-center justify-center gap-0.5 transition-colors"
          >
            <PlusIcon className="w-4 h-4" strokeWidth={1.75} />
            <span className="text-[10.5px] font-medium">Add</span>
          </button>
        </div>

        {!thumbnailPreview && (
          <div className="p-4 rounded-[10px] border border-dashed border-[var(--dash-border)] flex items-center gap-2 text-[var(--dash-ink-muted)] text-[12.5px]">
            <ImageIcon className="w-4 h-4" strokeWidth={1.6} />
            <span>No cover image selected</span>
          </div>
        )}

        <input
          type="file"
          multiple
          accept="image/*"
          onChange={(e) => handleSelectFiles(e, currentIndex)}
          className="hidden"
          ref={addMoreImagesRef}
        />
      </section>

      {/* Core Info Card */}
      <section className="dash-card shadow-none p-4 md:p-5 space-y-4">
        <h2 className="dash-section-title">Basic information</h2>

        <FloatingLabelInput
          id="add-product-name"
          type="text"
          name="product name"
          placeholder="Product name"
          aria-required="true"
          value={currentProduct.details.name}
          onChange={(e) => updateDetail("name", e.target.value)}
        />

        <FancySelect
          name="add-product-category"
          floatingLabel="Category"
          options={categories.map((cat: CategoryResponse) => ({
            value: cat.id,
            label: cat.name,
          }))}
          value={currentProduct.details.category}
          onChange={(val) => updateDetail("category", val)}
          margin="mb-0"
        />

        <FloatingLabelTextarea
          id="add-product-description"
          rows={3}
          placeholder="Description"
          value={currentProduct.details.description}
          onChange={(e) => updateDetail("description", e.target.value)}
        />
      </section>

      {/* Pricing Card */}
      <section className="dash-card shadow-none overflow-hidden">
        <button
          type="button"
          onClick={() => setIsPricingOpen(!isPricingOpen)}
          aria-expanded={isPricingOpen}
          className="w-full px-4 md:px-5 py-3.5 text-left flex items-center justify-between hover:bg-[var(--dash-surface-subtle)] transition-colors"
        >
          <span className="dash-section-title">Pricing</span>
          <ChevronDownIcon
            strokeWidth={1.6}
            className={`w-4 h-4 text-[var(--dash-ink-tertiary)] transition-transform duration-150 ${
              isPricingOpen ? "rotate-180" : ""
            }`}
          />
        </button>
        {isPricingOpen && (
          <div className="px-4 md:px-5 pb-5 pt-3.5 border-t border-[var(--dash-border)] grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FloatingLabelInput
              id="add-price"
              type="text"
              inputMode="decimal"
              name="price"
              placeholder="Price (NGN)"
              aria-required="true"
              value={currentProduct.details.price}
              onChange={(e) => updateDetail("price", e.target.value)}
              className="tabular-nums"
            />
            <div className="space-y-1.5">
              <FloatingLabelInput
                id="add-discount-price"
                type="text"
                inputMode="decimal"
                name="discount price"
                placeholder="Sale price (NGN)"
                value={currentProduct.details.discountPrice}
                onChange={(e) => updateDetail("discountPrice", e.target.value)}
                className="tabular-nums"
              />
              <p className="text-[12px] text-[var(--dash-ink-tertiary)]">
                Optional markdown price
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Inventory Card */}
      <section className="dash-card shadow-none overflow-hidden">
        <button
          type="button"
          onClick={() => setIsQuantityOpen(!isQuantityOpen)}
          aria-expanded={isQuantityOpen}
          className="w-full px-4 md:px-5 py-3.5 text-left flex items-center justify-between hover:bg-[var(--dash-surface-subtle)] transition-colors"
        >
          <span className="dash-section-title">Inventory</span>
          <ChevronDownIcon
            strokeWidth={1.6}
            className={`w-4 h-4 text-[var(--dash-ink-tertiary)] transition-transform duration-150 ${
              isQuantityOpen ? "rotate-180" : ""
            }`}
          />
        </button>
        {isQuantityOpen && (
          <div className="px-4 md:px-5 pb-5 pt-3.5 border-t border-[var(--dash-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <span className="block text-[12.5px] font-medium text-[var(--dash-ink-secondary)]">
                Stock quantity
              </span>
              <div className="inline-flex items-center rounded-[10px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] p-0.5">
                <button
                  type="button"
                  onClick={() =>
                    updateDetail(
                      "quantity",
                      Math.max(
                        0,
                        Number(currentProduct.details.quantity) - 1,
                      ).toString(),
                    )
                  }
                  aria-label="Decrease quantity"
                  className="w-8 h-8 rounded-[8px] inline-flex items-center justify-center text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-[background-color,transform] duration-150"
                >
                  <MinusIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
                <input
                  type="number"
                  min="0"
                  value={currentProduct.details.quantity}
                  onChange={(e) => {
                    const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                    updateDetail("quantity", val.toString());
                  }}
                  aria-label="Product quantity"
                  className="w-14 h-8 text-center text-[14px] font-semibold tabular-nums text-[var(--dash-ink)] bg-transparent border-none focus:outline-none [-moz-appearance:_textfield] [&::-webkit-outer-spin-button]:m-0 [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:m-0 [&::-webkit-inner-spin-button]:appearance-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    updateDetail(
                      "quantity",
                      (Number(currentProduct.details.quantity) + 1).toString(),
                    )
                  }
                  aria-label="Increase quantity"
                  className="w-8 h-8 rounded-[8px] inline-flex items-center justify-center text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-[background-color,transform] duration-150"
                >
                  <PlusIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-3">
              <div>
                <p className="text-[13px] font-medium text-[var(--dash-ink)]">
                  Always in stock
                </p>
                <p className="text-[12px] text-[var(--dash-ink-tertiary)]">
                  Keep product available to buy
                </p>
              </div>
              <DashSwitch
                id="availability-toggle"
                checked={currentProduct.details.availability}
                onChange={() =>
                  updateDetail(
                    "availability",
                    !currentProduct.details.availability,
                  )
                }
                ariaLabel="Toggle always in stock"
              />
            </div>
          </div>
        )}
      </section>

      {/* Options Card */}
      <section className="dash-card shadow-none overflow-hidden">
        <button
          type="button"
          onClick={() => setIsOptionsOpen(!isOptionsOpen)}
          aria-expanded={isOptionsOpen}
          className="w-full px-4 md:px-5 py-3.5 text-left flex items-center justify-between hover:bg-[var(--dash-surface-subtle)] transition-colors"
        >
          <span className="dash-section-title">Variants &amp; options</span>
          <ChevronDownIcon
            strokeWidth={1.6}
            className={`w-4 h-4 text-[var(--dash-ink-tertiary)] transition-transform duration-150 ${
              isOptionsOpen ? "rotate-180" : ""
            }`}
          />
        </button>
        {isOptionsOpen && (
          <div className="px-4 md:px-5 pb-5 pt-3.5 border-t border-[var(--dash-border)] space-y-3">
            {currentProduct.details.options?.map((option, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="dash-item-title">
                    {option.template_name
                      ? `Template: ${option.template_name}`
                      : "Custom options"}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={openOptionModal}
                      aria-label="Edit option"
                      className="w-7 h-7 rounded-[7px] inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface)] transition-colors"
                    >
                      <EditIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeOption(idx)}
                      aria-label="Remove option"
                      className="w-7 h-7 rounded-[7px] inline-flex items-center justify-center text-[var(--dash-danger)] hover:bg-[var(--dash-danger-soft)] transition-colors"
                    >
                      <Trash2Icon className="w-3.5 h-3.5" strokeWidth={1.6} />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {option.options.map((opt, i) => {
                    const [name, price] = opt.includes(":")
                      ? opt.split(":")
                      : [opt, ""];
                    return (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--dash-surface)] border border-[var(--dash-border)] text-[12px] font-medium text-[var(--dash-ink)]"
                      >
                        <span>{name}</span>
                        {price && (
                          <span className="text-[11px] tabular-nums text-[var(--dash-brand)]">
                            +NGN {price}
                          </span>
                        )}
                      </span>
                    );
                  })}
                </div>

                {option.note?.note && (
                  <p className="text-[12px] text-[var(--dash-ink-tertiary)] bg-[var(--dash-surface)] px-2.5 py-2 rounded-[8px] border border-[var(--dash-border)]">
                    <span className="font-medium text-[var(--dash-ink-secondary)]">
                      Note:
                    </span>{" "}
                    {option.note.note}
                  </p>
                )}
              </div>
            ))}

            <button
              type="button"
              onClick={openOptionModal}
              className="dash-btn-secondary h-9 px-4 inline-flex items-center gap-1.5"
            >
              {currentProduct.details.options?.length > 0 ? (
                <>
                  <EditIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Replace option set</span>
                </>
              ) : (
                <>
                  <PlusIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Add options</span>
                </>
              )}
            </button>
          </div>
        )}
      </section>

      {/* Extra Info Card */}
      <section className="dash-card shadow-none overflow-hidden">
        <button
          type="button"
          onClick={() => setIsExtraOpen(!isExtraOpen)}
          aria-expanded={isExtraOpen}
          className="w-full px-4 md:px-5 py-3.5 text-left flex items-center justify-between hover:bg-[var(--dash-surface-subtle)] transition-colors"
        >
          <span className="dash-section-title">Extra product info</span>
          <ChevronDownIcon
            strokeWidth={1.6}
            className={`w-4 h-4 text-[var(--dash-ink-tertiary)] transition-transform duration-150 ${
              isExtraOpen ? "rotate-180" : ""
            }`}
          />
        </button>
        {isExtraOpen && (
          <div className="px-4 md:px-5 pb-5 pt-3.5 border-t border-[var(--dash-border)] space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(
                [
                  { key: "recent", label: "Recent" },
                  { key: "hot_deal", label: "Hot deal" },
                  { key: "featured", label: "Featured" },
                ] as const
              ).map(({ key, label }) => (
                <div
                  key={key}
                  className="flex items-center justify-between p-3 rounded-[10px] border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)]"
                >
                  <label
                    htmlFor={`toggle-${key}`}
                    className="text-[13px] font-medium text-[var(--dash-ink)] cursor-pointer"
                  >
                    {label}
                  </label>
                  <DashSwitch
                    id={`toggle-${key}`}
                    checked={Boolean(currentProduct.details[key])}
                    onChange={() =>
                      updateDetail(key, !currentProduct.details[key])
                    }
                    ariaLabel={`Toggle ${label}`}
                  />
                </div>
              ))}
            </div>

            <FloatingLabelTextarea
              id="add-extra-info"
              rows={3}
              placeholder="Additional specs or notes (optional)"
              value={currentProduct.details.extraInfo}
              onChange={(e) => updateDetail("extraInfo", e.target.value)}
            />
          </div>
        )}
      </section>

      <OptionModal
        key={optionModalSession}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveOption}
        initialOption={
          currentProduct.details.options?.length > 0
            ? currentProduct.details.options[0]
            : null
        }
      />

      <ConfirmationModal
        isOpen={isRemoveConfirmOpen}
        onClose={() => setIsRemoveConfirmOpen(false)}
        onConfirm={() => {
          setIsRemoveConfirmOpen(false);
          removeProduct(currentIndex);
        }}
        title="Remove product draft"
        description="Remove this item from your current upload batch? Uploaded details for this item will be discarded."
        confirmText="Remove"
        cancelText="Cancel"
        icon={<Trash2Icon className="w-4 h-4" strokeWidth={1.75} />}
      />

      {/* Action Footer Card */}
      <div className="dash-card shadow-none px-4 md:px-5 py-3.5 flex items-center justify-between gap-3">
        <span className="dash-caption tabular-nums min-w-0">
          <span className="sm:hidden">
            {currentIndex + 1} / {products.length}
          </span>
          <span className="hidden sm:inline">
            {currentIndex === products.length - 1
              ? `Product ${currentIndex + 1} of ${products.length} · Ready to publish`
              : `Product ${currentIndex + 1} of ${products.length}`}
          </span>
        </span>

        <div className="flex items-center justify-end gap-2 shrink-0">
          {currentIndex === 0 ? (
            <button
              type="button"
              onClick={goBackToSelection}
              disabled={isPublishing}
              className="dash-btn-secondary h-9 px-3 sm:px-4 whitespace-nowrap disabled:opacity-50"
            >
              Back to media
            </button>
          ) : (
            <button
              type="button"
              onClick={prevProduct}
              disabled={isPublishing}
              className="dash-btn-secondary h-9 px-3 sm:px-4 whitespace-nowrap disabled:opacity-50"
            >
              Previous product
            </button>
          )}

          <button
            type="button"
            onClick={nextProduct}
            disabled={isPublishing}
            className="dash-btn-primary shadow-none h-9 px-3 sm:px-4 whitespace-nowrap disabled:opacity-50"
          >
            {isPublishing
              ? "Publishing..."
              : currentIndex === products.length - 1
                ? "Publish product"
                : "Next product"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ProductDetailEditor;
