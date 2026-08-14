"use client";

import React, { useState } from "react";
import { ChevronDownIcon, EditIcon, ImageIcon, PlusIcon, Trash2Icon, XIcon } from "@/src/components/icons";
import FloatingLabelInput from "@/src/components/FloatingLabelInput";
import FloatingLabelTextarea from "@/src/components/FloatingLabelTextarea";
import FloatingLabelSelect from "@/src/components/FloatingLabelSelect";
import OptionModal from "./AddOptionModal";
import { ProductFormValues, ProductOption, CategoryResponse, ImageData } from "./AddProductForm";

const ProductDetailEditor = ({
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
}: {
  products: ProductFormValues[];
  currentIndex: number;
  setThumbnail: (productIndex: number, imageIndex: number) => void;
  removeProduct: (index: number) => void;
  updateDetail: (
    field: keyof ProductFormValues["details"],
    value: ProductFormValues["details"][keyof ProductFormValues["details"]],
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
}) => {
  const currentProduct = products[currentIndex];
  
  // UX: Keep primary sections open, but close Extras by default to reduce fatigue
  const [isPricingOpen, setIsPricingOpen] = useState(true);
  const [isQuantityOpen, setIsQuantityOpen] = useState(true);
  const [isOptionsOpen, setIsOptionsOpen] = useState(true);
  const [isExtraOpen, setIsExtraOpen] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);

  if (!currentProduct) return null;

  const thumbnailPreview =
    currentProduct.images[currentProduct.thumbnailIndex]?.preview;
  const quantityImage = currentProduct.images[0]?.preview;

  const openModal = () => setIsModalOpen(true);
  const closeModal = () => setIsModalOpen(false);

  const handleSaveOption = (option: ProductOption) => {
    if (currentProduct.details.options?.length > 0) {
      updateOption(0, option);
    } else {
      addOption(option);
    }
    closeModal();
  };

  return (
    // Added pb-28 so the sticky footer doesn't overlap content
    <div className="relative max-w-xl mx-auto h-full flex flex-col pb-28">
      <div className="px-4 sm:px-6 pt-6 sm:pt-8 flex-1">
        
        {/* 1. Header: Destructive Action moved out of reading path */}
        <div className="flex justify-between items-start mb-6">
          <div>
            <h2 className="font-semibold text-lg text-[var(--color-text-primary)]">
              Product Details
            </h2>
            <p className="text-sm text-[var(--color-text-muted)] mt-1">
              Item {currentIndex + 1} of {products.length}
            </p>
          </div>
          <button
            onClick={() => {
              if(window.confirm("Are you sure you want to remove this product?")) {
                removeProduct(currentIndex);
              }
            }}
            className="text-[var(--color-danger)] p-2 -mr-2 hover:bg-[var(--color-danger)]/10 rounded-full transition-colors flex items-center justify-center cursor-pointer"
            title="Remove Product"
            aria-label="Remove Product"
          >
            <Trash2Icon className="w-5 h-5" />
          </button>
        </div>

        {/* Thumbnail Hero */}
        <div className="flex justify-center mb-6">
          {thumbnailPreview ? (
            <img
              src={thumbnailPreview}
              alt="Product Cover"
              className="w-28 h-28 object-cover rounded-2xl shadow-md border border-[var(--color-border-default)]"
            />
          ) : (
            <div className="w-28 h-28 bg-[var(--color-bg-surface)] border-2 border-dashed border-[var(--color-border-default)] rounded-2xl flex flex-col items-center justify-center text-[var(--color-text-muted)]">
              <ImageIcon className="w-8 h-8 mb-1 opacity-50" />
              <span className="text-[10px] font-medium uppercase tracking-wider">No Cover</span>
            </div>
          )}
        </div>

        {/* 2. Image Gallery & Upload */}
        <div className="flex items-center gap-3 overflow-x-auto pb-4 pt-2 px-1 scrollbar-hide">
          {currentProduct.images.map((img: ImageData, idx: number) => (
            <div
              key={idx}
              className="relative flex-shrink-0 group cursor-pointer"
              onClick={() => setThumbnail(currentIndex, idx)}
            >
              <img
                src={img.preview}
                alt={`Product visual ${idx + 1}`}
                className={`w-16 h-16 rounded-xl object-cover border-2 transition-all ${
                  currentProduct.thumbnailIndex === idx
                    ? "border-[var(--color-brand-primary)]"
                    : "border-transparent hover:border-[var(--color-border-strong)]"
                }`}
              />
              {/* UX: Clear "Cover" Badge instead of confusing Checkmark */}
              {currentProduct.thumbnailIndex === idx && (
                <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 bg-[var(--color-brand-primary)] text-white px-2 py-0.5 rounded-full text-[9px] font-bold tracking-wide shadow-sm z-10 pointer-events-none">
                  COVER
                </div>
              )}
              {/* UX: Larger touch target for the delete button */}
              <button
                onClick={(e) => {
                  e.stopPropagation(); 
                  removeImage(currentIndex, idx);
                }}
                className="absolute -top-2 -right-2 p-1.5 bg-[var(--color-bg-surface)] text-[var(--color-danger)] hover:bg-[var(--color-danger)] hover:text-white border border-[var(--color-border-default)] flex items-center justify-center rounded-full cursor-pointer shadow-sm transition-colors z-10 opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                title="Remove image"
                aria-label="Remove image"
              >
                <XIcon className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
          
          <button
            onClick={() => addMoreImagesRef.current?.click()}
            aria-label="Add more images"
            className="w-16 h-16 flex-shrink-0 border-2 border-dashed border-[var(--color-border-strong)] rounded-xl flex flex-col items-center justify-center text-[var(--color-text-secondary)] cursor-pointer transition-colors hover:border-[var(--color-brand-primary)] hover:text-[var(--color-brand-primary)] hover:bg-[var(--color-brand-primary)]/5"
          >
            <PlusIcon className="w-5 h-5 mb-0.5" />
            <span className="text-[10px] font-medium">Add</span>
          </button>
        </div>
        
        <input
          type="file"
          multiple
          accept="image/*"
          onChange={(e) => handleSelectFiles(e, currentIndex)}
          className="hidden"
          ref={addMoreImagesRef}
        />

        {/* Form Details */}
        <div className="mt-6 flex flex-col gap-5">
          <FloatingLabelInput
            type="text"
            name="product name"
            placeholder="Product Name"
            value={currentProduct.details.name}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              updateDetail("name", e.target.value)
            }
          />

          <FloatingLabelSelect
            name="category"
            options={categories.map((cat: CategoryResponse) => ({
              value: cat.id,
              label: cat.name,
              image: cat.image || undefined,
            }))}
            value={currentProduct.details.category}
            onChange={(val) => updateDetail("category", val as string)}
            placeholder="Select category"
          />

          <FloatingLabelTextarea
            placeholder="Product Description"
            value={currentProduct.details.description}
            onChange={(e) => updateDetail("description", e.target.value)}
          />

          {/* Pricing Section */}
          <div className="border border-[var(--color-border-strong)] rounded-2xl overflow-hidden">
            <button
              onClick={() => setIsPricingOpen(!isPricingOpen)}
              className="w-full px-4 py-3.5 text-left text-sm text-[var(--color-text-primary)] font-semibold flex justify-between items-center cursor-pointer bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-secondary)] transition-colors"
            >
              Pricing
              <ChevronDownIcon
                className={`w-5 h-5 transition-transform duration-200 ${isPricingOpen ? "rotate-180" : ""}`}
              />
            </button>
            {isPricingOpen && (
              <div className="px-4 pb-4 space-y-3 pt-1 border-t border-[var(--color-border-strong)]">
                <FloatingLabelInput
                  type="text"
                  name="price"
                  placeholder="Price (NGN)"
                  value={currentProduct.details.price}
                  onChange={(e) => updateDetail("price", e.target.value)}
                />
                <FloatingLabelInput
                  type="text"
                  name="discount price"
                  placeholder="Discount Price (Optional)"
                  value={currentProduct.details.discountPrice}
                  onChange={(e) => updateDetail("discountPrice", e.target.value)}
                />
              </div>
            )}
          </div>

          {/* Quantity Section */}
          <div className="border border-[var(--color-border-strong)] rounded-2xl overflow-hidden">
            <button
              onClick={() => setIsQuantityOpen(!isQuantityOpen)}
              className="w-full px-4 py-3.5 text-left text-sm text-[var(--color-text-primary)] font-semibold flex justify-between items-center cursor-pointer bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-secondary)] transition-colors"
            >
              Inventory
              <ChevronDownIcon
                className={`w-5 h-5 transition-transform duration-200 ${isQuantityOpen ? "rotate-180" : ""}`}
              />
            </button>
            {isQuantityOpen && (
              <div className="px-4 pb-4 pt-1 border-t border-[var(--color-border-strong)]">
                <div className="flex items-center justify-between mt-2">
                  <div className="flex items-center gap-3">
                    {quantityImage ? (
                      <img
                        src={quantityImage}
                        alt="Quantity visual"
                        className="w-10 h-10 object-cover rounded-lg border border-[var(--color-border-default)]"
                      />
                    ) : (
                      <div className="w-10 h-10 bg-[var(--color-bg-secondary)] rounded-lg flex items-center justify-center border border-[var(--color-border-default)]">
                        <ImageIcon className="w-4 h-4 text-[var(--color-text-muted)]" />
                      </div>
                    )}
                    
                    {/* 3. Scalable Quantity Input */}
                    <div className="flex items-center border border-[var(--color-border-strong)] rounded-xl overflow-hidden h-10">
                      <button
                        onClick={() =>
                          updateDetail("quantity", Math.max(0, Number(currentProduct.details.quantity) - 1).toString())
                        }
                        className="w-10 h-full flex items-center justify-center bg-[var(--color-bg-secondary)] hover:bg-[var(--color-border-default)] text-lg font-bold transition-colors cursor-pointer"
                        aria-label="Decrease quantity"
                      >
                        -
                      </button>
                      <input
                        type="number"
                        min="0"
                        value={currentProduct.details.quantity}
                        onChange={(e) => {
                          const val = Math.max(0, parseInt(e.target.value) || 0);
                          updateDetail("quantity", val.toString());
                        }}
                        className="w-14 h-full text-center text-sm font-medium bg-transparent border-none focus:ring-0 p-0 m-0 [-moz-appearance:_textfield] [&::-webkit-outer-spin-button]:m-0 [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:m-0 [&::-webkit-inner-spin-button]:appearance-none"
                        aria-label="Product quantity"
                      />
                      <button
                        onClick={() =>
                          updateDetail("quantity", (Number(currentProduct.details.quantity) + 1).toString())
                        }
                        className="w-10 h-full flex items-center justify-center bg-[var(--color-bg-secondary)] hover:bg-[var(--color-border-default)] text-lg font-bold transition-colors cursor-pointer"
                        aria-label="Increase quantity"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="text-sm font-medium text-[var(--color-text-primary)] cursor-pointer" htmlFor="availability-toggle">
                      Always in stock
                    </label>
                    <button
                      id="availability-toggle"
                      role="switch"
                      aria-checked={currentProduct.details.availability}
                      onClick={() => updateDetail("availability", !currentProduct.details.availability)}
                      className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors cursor-pointer ${
                        currentProduct.details.availability
                          ? "bg-[var(--color-brand-primary)]"
                          : "bg-[var(--color-border-default)] dark:bg-[var(--color-border-strong)]"
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded-full shadow-sm transform transition-transform duration-200 ${
                          currentProduct.details.availability
                            ? "translate-x-5 bg-white"
                            : "translate-x-0 bg-white"
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Options Section */}
          <div className="border border-[var(--color-border-strong)] rounded-2xl overflow-hidden">
            <button
              onClick={() => setIsOptionsOpen(!isOptionsOpen)}
              className="w-full px-4 py-3.5 text-left text-sm text-[var(--color-text-primary)] font-semibold flex justify-between items-center cursor-pointer bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-secondary)] transition-colors"
            >
              Variants & Options
              <ChevronDownIcon
                className={`w-5 h-5 transition-transform duration-200 ${isOptionsOpen ? "rotate-180" : ""}`}
              />
            </button>
            {isOptionsOpen && (
              <div className="px-4 pb-4 pt-1 border-t border-[var(--color-border-strong)]">
                <div className="space-y-3 mt-2">
                  {currentProduct.details.options?.map((option, idx) => (
                    <div
                      key={idx}
                      className="p-3 bg-[var(--color-bg-secondary)]/50 rounded-xl border border-[var(--color-border-default)]"
                    >
                      <div className="flex items-start justify-between mb-2">
                        <span className="text-sm font-medium text-[var(--color-text-primary)]">
                          {option.template_name ? `Template: ${option.template_name}` : "Custom Options"}
                        </span>
                        <div className="flex gap-3">
                          <button
                            onClick={openModal}
                            className="text-[var(--color-text-secondary)] hover:text-[var(--color-brand-primary)] transition-colors cursor-pointer"
                            aria-label="Edit option"
                          >
                            <EditIcon className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => removeOption(idx)}
                            className="text-[var(--color-text-secondary)] hover:text-[var(--color-danger)] transition-colors cursor-pointer"
                            aria-label="Remove option"
                          >
                            <Trash2Icon className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      
                      {/* 4. Options Chips visualization */}
                      <div className="flex flex-wrap gap-1.5">
                        {option.options.map((opt, i) => {
                          const [name, price] = opt.includes(":") ? opt.split(":") : [opt, ""];
                          return (
                            <span key={i} className="inline-flex items-center px-2.5 py-1 rounded-md bg-white dark:bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] text-xs font-medium text-[var(--color-text-primary)] shadow-sm">
                              {name} {price && <span className="ml-1 text-[var(--color-text-muted)] font-normal">(+₦{price})</span>}
                            </span>
                          );
                        })}
                      </div>
                      
                      {option.note?.note && (
                        <p className="text-xs text-[var(--color-text-muted)] mt-2 bg-white dark:bg-[var(--color-bg-surface)] p-2 rounded-lg border border-[var(--color-border-strong)]">
                          <span className="font-medium">Note:</span> {option.note.note}
                        </p>
                      )}
                    </div>
                  ))}
                  <button
                    onClick={openModal}
                    className="w-full bg-[var(--color-bg-secondary)] hover:bg-[var(--color-border-default)] text-[var(--color-text-primary)] py-2.5 rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-2 cursor-pointer border border-transparent hover:border-[var(--color-border-strong)]"
                  >
                    {currentProduct.details.options?.length > 0 ? (
                      <>
                        <EditIcon className="w-4 h-4" /> Replace Option Set
                      </>
                    ) : (
                      <>
                        <PlusIcon className="w-4 h-4" /> Add Options
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Extras Section */}
          <div className="border border-[var(--color-border-strong)] rounded-2xl overflow-hidden">
            <button
              onClick={() => setIsExtraOpen(!isExtraOpen)}
              className="w-full px-4 py-3.5 text-left text-sm text-[var(--color-text-primary)] font-semibold flex justify-between items-center cursor-pointer bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-secondary)] transition-colors"
            >
              Extra Product Info
              <ChevronDownIcon
                className={`w-5 h-5 transition-transform duration-200 ${isExtraOpen ? "rotate-180" : ""}`}
              />
            </button>
            {isExtraOpen && (
              <div className="px-4 pb-4 pt-3 border-t border-[var(--color-border-strong)]">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
                  {/* Toggles properly formatted for a11y */}
                  {[
                    { key: "recent", label: "Recent" },
                    { key: "hot_deal", label: "Hot deal" },
                    { key: "featured", label: "Featured" }
                  ].map(({ key, label }) => (
                    <div key={key} className="flex items-center justify-between sm:flex-col sm:items-start sm:gap-2 p-3 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-secondary)]/30">
                      <label className="text-sm font-medium text-[var(--color-text-primary)] cursor-pointer" htmlFor={`toggle-${key}`}>
                        {label}
                      </label>
                      <button
                        id={`toggle-${key}`}
                        role="switch"
                        aria-checked={Boolean(currentProduct.details[key as keyof typeof currentProduct.details])}
                        onClick={() => updateDetail(key as keyof ProductFormValues["details"], !currentProduct.details[key as keyof typeof currentProduct.details])}
                        className={`w-10 h-5 flex items-center rounded-full p-1 transition-colors cursor-pointer ${
                          currentProduct.details[key as keyof typeof currentProduct.details]
                            ? "bg-[var(--color-brand-primary)]"
                            : "bg-[var(--color-border-strong)]"
                        }`}
                      >
                        <span
                          className={`w-3.5 h-3.5 rounded-full shadow-sm transform transition-transform duration-200 ${
                            currentProduct.details[key as keyof typeof currentProduct.details]
                              ? "translate-x-4 bg-white"
                              : "translate-x-0 bg-white"
                          }`}
                        />
                      </button>
                    </div>
                  ))}
                </div>

                <FloatingLabelTextarea
                  placeholder="Additional Specs or SEO Meta (Optional)"
                  value={currentProduct.details.extraInfo}
                  onChange={(e) => updateDetail("extraInfo", e.target.value)}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      <OptionModal
        isOpen={isModalOpen}
        onClose={closeModal}
        onSave={handleSaveOption}
        initialOption={
          currentProduct.details.options?.length > 0
            ? currentProduct.details.options[0]
            : null
        }
      />

      {/* 5. Sticky Action Footer */}
      <div className="fixed sm:absolute bottom-0 left-0 right-0 p-4 z-20">
        <div className="max-w-xl mx-auto">
          {/* Progress Indicator */}
          <div className="w-full h-1.5 bg-[var(--color-bg-secondary)] rounded-full mb-3 overflow-hidden">
            <div
              className="h-full bg-[var(--color-brand-primary)] rounded-full transition-all duration-300 ease-out"
              style={{ width: `${((currentIndex + 1) / products.length) * 100}%` }}
            />
          </div>
          
          <div className="flex gap-3">
            {currentIndex === 0 ? (
              <button
                onClick={goBackToSelection}
                className="flex-1 px-4 py-3.5 bg-[var(--color-border-strong)] hover:bg-[var(--color-bg-surface)] text-[var(--color-text-primary)] rounded-xl text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-brand-primary)] focus-visible:outline-offset-2"
              >
                Back to Selection
              </button>
            ) : (
              <button
                onClick={prevProduct}
                className="flex-1 px-4 py-3.5 bg-[var(--color-border-strong)] hover:bg-[var(--color-bg-surface)] text-[var(--color-text-primary)] rounded-xl text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-brand-primary)] focus-visible:outline-offset-2"
              >
                Previous Product
              </button>
            )}

            <button
              onClick={nextProduct}
              className="flex-1 px-4 py-3.5 bg-[var(--color-brand-primary)] hover:bg-[var(--color-brand-hover)] text-white rounded-xl text-sm font-semibold transition-all cursor-pointer shadow-sm hover:shadow-md focus-visible:outline-2 focus-visible:outline-[var(--color-brand-primary)] focus-visible:outline-offset-2"
            >
              {currentIndex === products.length - 1 ? "Complete Setup" : "Next Product"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProductDetailEditor;



