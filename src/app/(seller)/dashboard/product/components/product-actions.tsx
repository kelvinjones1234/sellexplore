"use client";

import React, { useState, useRef, useEffect, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  CopyIcon,
  EditIcon,
  EyeIcon,
  LinkIcon,
  MoreHorizontalIcon,
  Trash2Icon,
} from "@/src/components/icons";
import { useToast } from "@/src/context/toast-context";
import { getProductUrl } from "@/src/lib/site";
import { Product } from "../product.types";
import { useIsClient } from "./catalog-primitives";

interface ProductActionsProps {
  product: Product;
  variant: "mobile" | "desktop";
  storeSlug?: string | null;
  onDelete: (input: Product | string[]) => Promise<void>;
  onDuplicate: (product: Product) => Promise<void>;
  onOpenDeleteModal: (product: Product) => void;
  onOpenEditModal: (product: Product) => void;
}

const MENU_WIDTH = 204;
const MENU_MARGIN = 8;

interface MenuPosition {
  top: number;
  left: number;
}

const ProductActions = ({
  product,
  variant,
  storeSlug,
  onDuplicate,
  onOpenDeleteModal,
  onOpenEditModal,
}: ProductActionsProps) => {
  const router = useRouter();
  const { showToast } = useToast();

  const isMounted = useIsClient();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [shouldRender, setShouldRender] = useState(false);
  const [menuPosition, setMenuPosition] = useState<MenuPosition | null>(null);

  if (isMenuOpen && !shouldRender) {
    setShouldRender(true);
  }

  const isExiting = !isMenuOpen && shouldRender;

  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuElRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isMenuOpen && shouldRender) {
      const timer = setTimeout(() => {
        setShouldRender(false);
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [isMenuOpen, shouldRender]);

  useEffect(() => {
    if (!isMenuOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        menuElRef.current &&
        !menuElRef.current.contains(event.target as Node) &&
        buttonRef.current &&
        !buttonRef.current.contains(event.target as Node)
      ) {
        setIsMenuOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsMenuOpen(false);
      }
    };

    const close = () => setIsMenuOpen(false);

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [isMenuOpen]);

  const toggleMenu = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isMenuOpen) {
      setIsMenuOpen(false);
      return;
    }

    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;

    const estimatedHeight = variant === "mobile" ? 240 : 110;
    const openUp = rect.top >= estimatedHeight + MENU_MARGIN;

    setMenuPosition({
      left: Math.max(MENU_MARGIN, rect.right - MENU_WIDTH),
      top: openUp
        ? rect.top - estimatedHeight - MENU_MARGIN
        : rect.bottom + MENU_MARGIN,
    });

    setIsMenuOpen(true);
  };

  useLayoutEffect(() => {
    if (!shouldRender || !menuElRef.current || !buttonRef.current) return;

    const menuHeight = menuElRef.current.offsetHeight;
    const rect = buttonRef.current.getBoundingClientRect();

    const left = Math.max(
      MENU_MARGIN,
      Math.min(
        window.innerWidth - MENU_WIDTH - MENU_MARGIN,
        rect.right - MENU_WIDTH,
      ),
    );

    let openUp = rect.top >= rect.bottom + menuHeight + MENU_MARGIN * 2;
    if (openUp && rect.top < menuHeight + MENU_MARGIN) openUp = false;
    if (!openUp && window.innerHeight - rect.bottom < menuHeight + MENU_MARGIN) {
      openUp = true;
    }

    const top = openUp
      ? Math.max(MENU_MARGIN, rect.top - menuHeight - MENU_MARGIN)
      : rect.bottom + MENU_MARGIN;

    setMenuPosition({ top, left });
  }, [shouldRender]);

  const handleViewDetails = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsMenuOpen(false);
    router.push(`/dashboard/product/${product.id}`);
  };

  const handleCopyLink = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsMenuOpen(false);

    if (!storeSlug || !product.slug) {
      showToast(
        "Link unavailable",
        "Publish your store or save this product to generate a public link.",
        "error",
      );
      return;
    }

    const targetUrl = getProductUrl(storeSlug, product.slug);

    try {
      await navigator.clipboard.writeText(targetUrl);
      showToast("Link copied", "Product link copied to clipboard", "success");
    } catch {
      showToast("Copy failed", "Could not copy link to clipboard", "error");
    }
  };

  const handleEdit = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsMenuOpen(false);
    onOpenEditModal(product);
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsMenuOpen(false);
    onOpenDeleteModal(product);
  };

  const handleDuplicate = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsMenuOpen(false);
    onDuplicate(product);
  };

  const menuItemClass =
    "w-full flex items-center gap-2.5 px-3 py-2 text-left rounded-[8px] text-[13px] font-medium text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] hover:text-[var(--dash-ink)] transition-colors duration-150 focus-visible:outline-none focus-visible:bg-[var(--dash-surface-subtle)]";

  const mobileMenuContent = (
    <>
      <button type="button" onClick={handleViewDetails} className={menuItemClass}>
        <EyeIcon className="w-4 h-4 text-[var(--dash-ink-tertiary)]" strokeWidth={1.6} />
        <span>View details</span>
      </button>
      <button type="button" onClick={handleEdit} className={menuItemClass}>
        <EditIcon className="w-4 h-4 text-[var(--dash-ink-tertiary)]" strokeWidth={1.6} />
        <span>Edit product</span>
      </button>
      <button type="button" onClick={handleDuplicate} className={menuItemClass}>
        <CopyIcon className="w-4 h-4 text-[var(--dash-ink-tertiary)]" strokeWidth={1.6} />
        <span>Duplicate</span>
      </button>
      <button type="button" onClick={handleCopyLink} className={menuItemClass}>
        <LinkIcon className="w-4 h-4 text-[var(--dash-ink-tertiary)]" strokeWidth={1.6} />
        <span>Copy link</span>
      </button>

      <div className="border-t border-[var(--dash-border)] my-1" />

      <button
        type="button"
        onClick={handleDelete}
        className="w-full flex items-center gap-2.5 px-3 py-2 text-left rounded-[8px] text-[13px] font-medium text-[var(--dash-danger)] hover:bg-[var(--dash-danger-soft)] transition-colors duration-150 focus-visible:outline-none focus-visible:bg-[var(--dash-danger-soft)]"
      >
        <Trash2Icon className="w-4 h-4" strokeWidth={1.6} />
        <span>Delete product</span>
      </button>
    </>
  );

  const desktopMoreMenuContent = (
    <>
      <button type="button" onClick={handleViewDetails} className={menuItemClass}>
        <EyeIcon className="w-4 h-4 text-[var(--dash-ink-tertiary)]" strokeWidth={1.6} />
        <span>View details</span>
      </button>
      <button type="button" onClick={handleCopyLink} className={menuItemClass}>
        <LinkIcon className="w-4 h-4 text-[var(--dash-ink-tertiary)]" strokeWidth={1.6} />
        <span>Copy link</span>
      </button>
    </>
  );

  const menuContainer = (content: React.ReactNode) =>
    isMounted && shouldRender && menuPosition
      ? createPortal(
          <div
            ref={menuElRef}
            role="menu"
            className={`fixed z-[70] w-[204px] bg-[var(--dash-surface)] rounded-[12px] shadow-none border border-[var(--dash-border)] p-1.5 transition-[opacity,transform] duration-150 ease-out origin-top-right ${
              isExiting ? "opacity-0 scale-95" : "opacity-100 scale-100"
            }`}
            style={{ top: menuPosition.top, left: menuPosition.left }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="space-y-0.5">{content}</div>
          </div>,
          document.body,
        )
      : null;

  const iconBtnClass =
    "w-8 h-8 inline-flex items-center justify-center rounded-[8px] text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]";

  if (variant === "mobile") {
    return (
      <>
        <button
          ref={buttonRef}
          type="button"
          onClick={toggleMenu}
          aria-label={`Actions for ${product.name}`}
          aria-expanded={isMenuOpen}
          className="w-10 h-10 inline-flex items-center justify-center rounded-[10px] text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
        >
          <MoreHorizontalIcon className="w-4 h-4" strokeWidth={1.75} />
        </button>
        {menuContainer(mobileMenuContent)}
      </>
    );
  }

  return (
    <div className="flex items-center justify-end gap-1">
      <button
        type="button"
        title="Edit product"
        aria-label={`Edit ${product.name}`}
        onClick={handleEdit}
        className={iconBtnClass}
      >
        <EditIcon className="w-4 h-4" strokeWidth={1.6} />
      </button>

      <button
        type="button"
        title="Duplicate product"
        aria-label={`Duplicate ${product.name}`}
        onClick={handleDuplicate}
        className={iconBtnClass}
      >
        <CopyIcon className="w-4 h-4" strokeWidth={1.6} />
      </button>

      <button
        type="button"
        title="Delete product"
        aria-label={`Delete ${product.name}`}
        onClick={handleDelete}
        className="w-8 h-8 inline-flex items-center justify-center rounded-[8px] text-[var(--dash-danger)] hover:bg-[var(--dash-danger-soft)] active:scale-[0.96] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-danger)]"
      >
        <Trash2Icon className="w-4 h-4" strokeWidth={1.6} />
      </button>

      <button
        ref={buttonRef}
        type="button"
        onClick={toggleMenu}
        title="More actions"
        aria-label={`More actions for ${product.name}`}
        aria-expanded={isMenuOpen}
        className={iconBtnClass}
      >
        <MoreHorizontalIcon className="w-4 h-4" strokeWidth={1.75} />
      </button>

      {menuContainer(desktopMoreMenuContent)}
    </div>
  );
};

export default ProductActions;
