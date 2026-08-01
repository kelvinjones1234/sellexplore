"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  MoreHorizontal,
  ExternalLink,
  Link as LinkIcon,
  Edit,
  Trash2,
  Copy,
  Star,
} from "lucide-react";

import { Product } from "../types";

interface ProductActionsProps {
  product: Product;
  variant: "mobile" | "desktop";
  onDelete: (input: Product | string[]) => Promise<void>; // Updated from number[] to string[]
  onDuplicate: (product: Product) => Promise<void>;
  onOpenDeleteModal: (product: Product) => void;
  onOpenEditModal: (product: Product) => void;
}

const ProductActions = ({
  product,
  variant,
  onDelete,
  onDuplicate, // Destructure here
  onOpenDeleteModal,
  onOpenEditModal,
}: ProductActionsProps) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(event.target as Node) &&
        buttonRef.current &&
        !buttonRef.current.contains(event.target as Node)
      ) {
        setIsMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const [isAvailable, setIsAvailable] = useState(product.availability);
  const toggleAvailability = () => {
    setIsAvailable(!isAvailable);
    console.log(`Toggled availability for ${product.name}`);
  };

  const handleEdit = () => {
    onOpenEditModal(product);
    setIsMenuOpen(false);
  };

  const handleDelete = () => {
    onOpenDeleteModal(product);
    setIsMenuOpen(false);
  };

  const handleDuplicate = () => {
    onDuplicate(product);
    setIsMenuOpen(false);
  };

  const mobileMenuContent = (
    <>
      <button className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-[var(--color-bg-secondary)] rounded-lg text-sm text-[var(--color-text-secondary)] transition-colors">
        <Star className="w-4 h-4" /> Feature Item
      </button>
      <button className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-[var(--color-bg-secondary)] rounded-lg text-sm text-[var(--color-text-secondary)] transition-colors">
        <LinkIcon className="w-4 h-4" /> Copy Link
      </button>
      <button
        onClick={handleEdit}
        className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-[var(--color-bg-secondary)] rounded-lg text-sm text-[var(--color-text-secondary)] transition-colors"
      >
        <Edit className="w-4 h-4" /> Edit Item
      </button>
      {/* WIRED UP DUPLICATE BUTTON */}
      <button
        onClick={handleDuplicate}
        className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-[var(--color-bg-secondary)] rounded-lg text-sm text-[var(--color-text-secondary)] transition-colors"
      >
        <Copy className="w-4 h-4" /> Duplicate Item
      </button>
      <button className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-[var(--color-bg-secondary)] rounded-lg text-sm text-[var(--color-text-secondary)] transition-colors">
        <ExternalLink className="w-4 h-4" /> Share Item
      </button>
      <div className="border-t border-[var(--color-border-default)] my-1" />
      <button
        onClick={handleDelete}
        className="w-full flex items-center gap-3 px-3 py-2 text-left text-red-500 hover:bg-red-50 rounded-lg text-sm font-medium transition-colors"
      >
        <Trash2 className="w-4 h-4" /> Delete Item
      </button>
      <div className="border-t border-[var(--color-border-default)] my-1" />

      <div className="flex items-center justify-between p-4 bg-[var(--color-bg-secondary)] rounded-xl border border-[var(--color-border-default)] gap-4">
        <div className="flex-1">
          <h4 className="font-medium text-[var(--color-heading)]">Available</h4>
        </div>

        <button
          type="button"
          onClick={toggleAvailability}
          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--color-brand-primary)] focus:ring-offset-2 ${
            isAvailable
              ? "bg-[var(--color-brand-primary)]"
              : "bg-[var(--color-border-default)]"
          }`}
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
              isAvailable ? "translate-x-6" : "translate-x-1"
            }`}
          />
        </button>
      </div>
    </>
  );

  const desktopMoreMenuContent = (
    <>
      <button className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-[var(--color-bg-secondary)] rounded-lg text-sm font-medium transition-colors">
        <Star className="w-4 h-4" /> Feature Item
      </button>
      <button className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-[var(--color-bg-secondary)] rounded-lg text-sm font-medium transition-colors">
        <LinkIcon className="w-4 h-4" /> Copy Link
      </button>
      <button className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-[var(--color-bg-secondary)] rounded-lg text-sm font-medium transition-colors">
        <ExternalLink className="w-4 h-4" /> Share Item
      </button>
    </>
  );

  if (variant === "mobile") {
    return (
      <div className="relative" ref={menuRef}>
        <button
          ref={buttonRef}
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          className="p-2 hover:bg-[var(--color-border-secondary)] rounded-full transition-colors"
        >
          <MoreHorizontal className="w-5 h-5 text-[var(--color-text-secondary)]" />
        </button>
        {isMenuOpen && (
          <div className="absolute top-full right-0 mt-2 z-20 w-56 bg-[var(--color-bg-primary)] rounded-xl shadow-lg border border-[var(--color-border-default)] p-2">
            <div className="space-y-1">{mobileMenuContent}</div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex items-center justify-end gap-1">
      <button
        title="Edit"
        onClick={handleEdit}
        className="p-2 hover:bg-[var(--color-border-secondary)] rounded-full transition-colors"
      >
        <Edit className="w-4 h-4 text-[var(--color-text-secondary)]" />
      </button>
      {/* WIRED UP DUPLICATE BUTTON */}
      <button
        title="Duplicate"
        onClick={handleDuplicate}
        className="p-2 hover:bg-[var(--color-border-secondary)] rounded-full transition-colors"
      >
        <Copy className="w-4 h-4 text-[var(--color-text-secondary)]" />
      </button>
      <button
        title="Delete"
        onClick={handleDelete}
        className="p-2 hover:bg-red-50 rounded-full transition-colors"
      >
        <Trash2 className="w-4 h-4 text-red-500" />
      </button>
      <div className="relative" ref={menuRef}>
        <button
          ref={buttonRef}
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          title="More actions"
          className="p-2 hover:bg-[var(--color-border-secondary)] rounded-full transition-colors"
        >
          <MoreHorizontal className="w-5 h-5 text-[var(--color-text-secondary)]" />
        </button>
        {isMenuOpen && (
          <div className="absolute top-full right-0 mt-2 z-20 w-56 bg-[var(--color-bg-primary)] rounded-xl shadow-sm border border-[var(--color-border-default)] p-2">
            <div className="space-y-1">{desktopMoreMenuContent}</div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ProductActions;
