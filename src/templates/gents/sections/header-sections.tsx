"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  MenuIcon,
  SearchIcon,
  ShoppingBagIcon,
  XIcon,
} from "@/src/components/icons";
import { useOptionalStorefrontCheckout } from "@/src/components/checkout/StorefrontCheckoutProvider";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import { RIFF_BRAND_ASSETS } from "@/src/lib/brand/logo";
import { mapProduct } from "@/src/storefront-core/catalog";
import { MobileLayoutStyles } from "@/src/storefront-core/layout-utils";
import {
  canvasToLayoutShape,
  OS2CanvasButton,
  OS2CanvasText,
} from "@/src/storefront-core/os2/canvas-primitives";
import { OS2EditableImage } from "@/src/storefront-core/os2/editable-image";
import { useOS2Editor } from "@/src/storefront-core/os2/editor-context";
import type { OS2Scope, OS2SectionRenderProps } from "@/src/templates/os2.types";
import { GentsProductCard } from "./product-card";

export function AnnouncementBarSection({
  sectionId,
  settings,
  canvas,
  storeSlug,
}: OS2SectionRenderProps) {
  const { isDesignMode, onNavigateInEditor } = useOS2Editor();
  const resolveHref = useStorefrontHref(storeSlug);

  const messages = useMemo(() => {
    const raw = [settings.text, settings.text2, settings.text3];
    const filtered = raw
      .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
      .map((v) => v.trim());
    return filtered.length > 0
      ? filtered
      : ["Complimentary delivery on orders over ₦100,000"];
  }, [settings.text, settings.text2, settings.text3]);

  const [index, setIndex] = useState(0);
  const autoRotate = settings.autoRotate === true;
  const showArrows = settings.showArrows !== false;
  const paddingYClass =
    settings.paddingY === "compact"
      ? "py-0.5"
      : settings.paddingY === "spacious"
        ? "py-2.5"
        : "py-1";

  useEffect(() => {
    if (isDesignMode || !autoRotate || messages.length <= 1) return undefined;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % messages.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [isDesignMode, autoRotate, messages.length]);

  const safeIndex = index % messages.length;
  const currentMessage = messages[safeIndex];
  const hasMultiple = messages.length > 1;

  const linkHref =
    typeof settings.linkHref === "string" && settings.linkHref.trim()
      ? settings.linkHref.trim()
      : "";
  const backgroundColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor
      ? settings.backgroundColor
      : "var(--brand-surface, #FFFFFF)";
  const textColor =
    typeof settings.textColor === "string" && settings.textColor
      ? settings.textColor
      : "var(--brand-text, #171717)";

  const goPrev = () => {
    setIndex((prev) => (prev - 1 + messages.length) % messages.length);
  };

  const goNext = () => {
    setIndex((prev) => (prev + 1) % messages.length);
  };

  const textNodeId = `${sectionId}-text`;
  const labelContent = (
    <OS2CanvasText
      id={textNodeId}
      canvas={canvas}
      as="span"
      label="Announcement"
      defaultText={currentMessage}
      display="inline-block"
      resizable={false}
      movable={false}
      className="block text-[9px] @sm:text-[10px] font-semibold tracking-[0.2em] uppercase text-center truncate px-2 whitespace-nowrap"
      style={{ color: textColor }}
    />
  );

  return (
    <div
      className={`w-full min-w-0 overflow-hidden border-b border-[var(--brand-border,#E5E7EB)] flex items-center justify-between ${paddingYClass} px-2 @md:px-8`}
      style={{ backgroundColor, color: textColor }}
    >
      {showArrows ? (
        <button
          type="button"
          onClick={goPrev}
          disabled={!hasMultiple}
          aria-label="Previous announcement"
          className={`min-w-[36px] min-h-[36px] inline-flex items-center justify-center shrink-0 transition-opacity duration-150 ${
            hasMultiple
              ? "hover:opacity-60 active:scale-[0.96] cursor-pointer"
              : "opacity-30 cursor-default"
          }`}
        >
          <ArrowLeftIcon className="w-3.5 h-3.5" />
        </button>
      ) : (
        <span className="w-4 shrink-0" />
      )}

      {isDesignMode ? (
        <div className="min-w-0 flex-1 inline-flex items-center justify-center">
          {labelContent}
        </div>
      ) : linkHref ? (
        <Link
          href={resolveHref(linkHref)}
          onClick={(e) => {
            if (isDesignMode) {
              e.preventDefault();
              onNavigateInEditor?.(linkHref);
            }
          }}
          className="min-w-0 flex-1 inline-flex items-center justify-center hover:opacity-75 transition-opacity duration-150"
        >
          {labelContent}
        </Link>
      ) : (
        <div className="min-w-0 flex-1 inline-flex items-center justify-center">
          {labelContent}
        </div>
      )}

      {showArrows ? (
        <button
          type="button"
          onClick={goNext}
          disabled={!hasMultiple}
          aria-label="Next announcement"
          className={`min-w-[36px] min-h-[36px] inline-flex items-center justify-center shrink-0 transition-opacity duration-150 ${
            hasMultiple
              ? "hover:opacity-60 active:scale-[0.96] cursor-pointer"
              : "opacity-30 cursor-default"
          }`}
        >
          <ArrowRightIcon className="w-3.5 h-3.5" />
        </button>
      ) : (
        <span className="w-4 shrink-0" />
      )}

      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={[textNodeId]}
        />
      )}
    </div>
  );
}

function GentsEditableNavLink({
  label,
  resolvedHref,
  index,
  scope,
  sectionId,
}: {
  label: string;
  resolvedHref: string;
  index: number;
  scope: OS2Scope;
  sectionId: string;
}) {
  const { onSelectTarget, onUpdateNavItem } = useOS2Editor();
  const [isEditing, setIsEditing] = useState(false);
  const spanRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (!isEditing || !spanRef.current) return;
    spanRef.current.textContent = label;
    spanRef.current.focus();
    const sel = window.getSelection();
    if (sel) {
      const range = document.createRange();
      range.selectNodeContents(spanRef.current);
      range.collapse(false);
      sel.removeAllRanges();
      sel.addRange(range);
    }
  }, [isEditing, label]);

  const commit = (raw: string) => {
    setIsEditing(false);
    const trimmed = raw.replace(/\r?\n+/g, " ").trim();
    if (!trimmed || trimmed === label) return;
    onUpdateNavItem?.(index, { label: trimmed });
  };

  return (
    <Link
      href={resolvedHref}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!isEditing) {
          onSelectTarget?.({ scope, sectionId });
        }
      }}
      onDoubleClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onSelectTarget?.({ scope, sectionId });
        setIsEditing(true);
      }}
      title="Double-click to rename link"
      className="text-[11px] font-medium uppercase tracking-[0.14em] hover:opacity-60 transition-opacity duration-150 whitespace-nowrap"
    >
      {isEditing ? (
        <span
          ref={spanRef}
          contentEditable
          suppressContentEditableWarning
          onClick={(e) => e.stopPropagation()}
          onBlur={(e) => commit(e.currentTarget.innerText)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              if (spanRef.current) spanRef.current.textContent = label;
              setIsEditing(false);
            } else if (e.key === "Enter") {
              e.preventDefault();
              e.currentTarget.blur();
            }
          }}
          className="outline-none cursor-text select-text min-w-[2ch] inline-block"
        >
          {label}
        </span>
      ) : (
        label
      )}
    </Link>
  );
}

export function HeaderNavbarSection({
  sectionId,
  scope,
  settings,
  canvas,
  storeData,
  catalog,
  storeSlug,
  navigation,
}: OS2SectionRenderProps) {
  const resolveHref = useStorefrontHref(storeSlug);
  const { isDesignMode, onNavigateInEditor } = useOS2Editor();
  const checkout = useOptionalStorefrontCheckout();
  const itemCount = checkout?.itemCount ?? 0;

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);

  const isSticky = settings.sticky !== false;
  const showLogo = settings.showLogo !== false;
  const logoHeight =
    typeof settings.logoHeight === "number" &&
    Number.isFinite(settings.logoHeight)
      ? Math.min(56, Math.max(20, settings.logoHeight))
      : 36;
  const navAlignment =
    settings.navAlignment === "center" ? "justify-center" : "justify-start";
  const showBrandText = settings.showBrandText === true;
  const showSearch = settings.showSearch !== false;
  const showCartButton = settings.showCartButton !== false;
  const searchLabel =
    typeof settings.searchLabel === "string" && settings.searchLabel.trim()
      ? settings.searchLabel.trim()
      : "Search";
  const bagLabel =
    typeof settings.bagLabel === "string" && settings.bagLabel.trim()
      ? settings.bagLabel.trim()
      : "Bag";
  const mobileMenuTitle =
    typeof settings.mobileMenuTitle === "string" &&
    settings.mobileMenuTitle.trim()
      ? settings.mobileMenuTitle.trim()
      : "Menu";
  const showCurrencyBadge = settings.showCurrencyBadge !== false;
  const currencyLabel =
    typeof settings.currencyLabel === "string" && settings.currencyLabel.trim()
      ? settings.currencyLabel.trim()
      : "NGN";
  const searchPlaceholder =
    typeof settings.searchPlaceholder === "string" &&
    settings.searchPlaceholder.trim()
      ? settings.searchPlaceholder.trim()
      : "SEARCH PRODUCTS, CATEGORIES...";
  const searchEmptyText =
    typeof settings.searchEmptyText === "string" &&
    settings.searchEmptyText.trim()
      ? settings.searchEmptyText.trim()
      : "No products found";
  const searchMinCharsText =
    typeof settings.searchMinCharsText === "string" &&
    settings.searchMinCharsText.trim()
      ? settings.searchMinCharsText.trim()
      : "Type at least 2 characters to search";
  const searchViewAllLabel =
    typeof settings.searchViewAllLabel === "string" &&
    settings.searchViewAllLabel.trim()
      ? settings.searchViewAllLabel.trim()
      : "View All";
  const showCta = settings.showCta === true;
  const ctaLabel =
    showCta && typeof settings.ctaLabel === "string"
      ? settings.ctaLabel.trim()
      : "";
  const ctaHref =
    typeof settings.ctaHref === "string" && settings.ctaHref.trim()
      ? settings.ctaHref.trim()
      : "/categories";

  const storeName =
    typeof storeData.store_name === "string" && storeData.store_name.trim()
      ? storeData.store_name.trim()
      : "Store";
  const brandLabel =
    typeof settings.brandText === "string" && settings.brandText.trim()
      ? settings.brandText.trim()
      : storeName;
  const storeLogo =
    typeof storeData.logo === "string" && storeData.logo.trim()
      ? storeData.logo.trim()
      : RIFF_BRAND_ASSETS.logoOrangeSvg;
  const customLogoUrl =
    typeof settings.logoUrl === "string" && settings.logoUrl.trim()
      ? settings.logoUrl.trim()
      : "";
  const effectiveLogoUrl = customLogoUrl || storeLogo;

  const backgroundColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor
      ? settings.backgroundColor
      : "var(--brand-bg, #FAFAFA)";
  const textColor =
    typeof settings.textColor === "string" && settings.textColor
      ? settings.textColor
      : "var(--brand-text, #171717)";
  const borderColor =
    typeof settings.borderColor === "string" && settings.borderColor
      ? settings.borderColor
      : "var(--brand-border, #E5E7EB)";

  const navLinks = useMemo(() => {
    if (Array.isArray(navigation) && navigation.length > 0) {
      return navigation;
    }
    return [
      { label: "Shop", href: "/" },
      { label: "Collections", href: "/categories" },
      { label: "About", href: "/about" },
    ];
  }, [navigation]);

  const allProducts = useMemo(() => {
    return (catalog?.products ?? []).map(mapProduct);
  }, [catalog]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    return allProducts
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.category ?? "").toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [allProducts, searchQuery]);

  useEffect(() => {
    if (isSearchOpen) {
      const timer = setTimeout(() => searchInputRef.current?.focus(), 60);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [isSearchOpen]);

  useEffect(() => {
    if (!isSearchOpen && !isMobileMenuOpen) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsSearchOpen(false);
        setIsMobileMenuOpen(false);
        setSearchQuery("");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isSearchOpen, isMobileMenuOpen]);

  useEffect(() => {
    if (isDesignMode || (!isMobileMenuOpen && !isSearchOpen)) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isDesignMode, isMobileMenuOpen, isSearchOpen]);

  const closeSearch = () => {
    setIsSearchOpen(false);
    setSearchQuery("");
  };

  const closeMobileMenu = () => setIsMobileMenuOpen(false);

  const handleLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    href: string,
    after?: () => void,
  ) => {
    after?.();
    if (isDesignMode) {
      e.preventDefault();
      onNavigateInEditor?.(href);
    }
  };

  const brandNodeId = `${sectionId}-brand`;
  const logoContent = (
    <>
      {showLogo && effectiveLogoUrl ? (
        <OS2EditableImage
          variant="logo"
          scope={scope}
          sectionId={sectionId}
          settingKey="logoUrl"
          label="Store Logo"
          fallbackUrl={storeLogo}
          hint="Overrides your Store Settings logo for this theme."
          src={effectiveLogoUrl}
          alt={brandLabel}
          onError={(e) => {
            if (e.currentTarget.dataset.fallbackApplied) return;
            e.currentTarget.dataset.fallbackApplied = "true";
            e.currentTarget.src = RIFF_BRAND_ASSETS.logoOrangeSvg;
          }}
          imgClassName="w-auto max-w-[160px] object-contain"
          imgStyle={{
            height: `${logoHeight}px`,
            maxHeight: "calc(var(--navbar-height, 64px) - 12px)",
          }}
        />
      ) : null}
      {showBrandText || !showLogo || !effectiveLogoUrl ? (
        <OS2CanvasText
          id={brandNodeId}
          canvas={canvas}
          as="span"
          label="Brand Name"
          defaultText={brandLabel}
          display="inline-block"
          resizable={false}
          movable={false}
          className="text-base @md:text-lg font-semibold uppercase tracking-[0.22em] whitespace-nowrap truncate max-w-[160px] @sm:max-w-[240px] @md:max-w-none"
          style={{
            display: "inline-block",
            whiteSpace: "nowrap",
            color: textColor,
            fontFamily: "var(--font-heading, inherit)",
            fontWeight: "600",
          }}
          defaults={{ fontWeight: "600" }}
        />
      ) : null}
    </>
  );

  return (
    <>
      <header
        className={`${isSticky ? "sticky top-0 z-40" : "relative z-30"} w-full border-b transition-colors duration-200`}
        style={{
          backgroundColor,
          color: textColor,
          borderColor,
        }}
      >
        <div
          className="mx-auto flex items-center justify-between px-4 @md:px-8 relative"
          style={{
            maxWidth: "var(--os2-container-max, 1280px)",
            minHeight: "var(--navbar-height, 64px)",
          }}
        >
          {/* LEFT: Mobile controls / Desktop links */}
          <div className="flex items-center justify-start flex-1 gap-1 @md:gap-6 min-w-0">
            <button
              type="button"
              onClick={() => {
                closeSearch();
                setIsMobileMenuOpen(true);
              }}
              aria-label="Open menu"
              className="@md:hidden min-w-[44px] min-h-[44px] -ml-2 inline-flex items-center justify-center hover:opacity-60 active:scale-[0.96] transition-[opacity,transform] duration-150 cursor-pointer"
            >
              <MenuIcon className="w-5 h-5" />
            </button>

            {showSearch ? (
              <button
                type="button"
                onClick={() => {
                  closeMobileMenu();
                  setIsSearchOpen((prev) => !prev);
                }}
                aria-label="Search products"
                className="@md:hidden min-w-[44px] min-h-[44px] inline-flex items-center justify-center hover:opacity-60 active:scale-[0.96] transition-[opacity,transform] duration-150 cursor-pointer"
              >
                <SearchIcon className="w-[18px] h-[18px]" />
              </button>
            ) : null}

            <nav
              aria-label="Main navigation"
              className={`hidden @md:flex flex-wrap items-center gap-x-5 gap-y-1.5 min-w-0 ${navAlignment}`}
            >
              {navLinks.map((item, idx) => {
                const resolvedHref = resolveHref(item.href);
                if (isDesignMode) {
                  return (
                    <GentsEditableNavLink
                      key={`${item.href}-${idx}`}
                      label={item.label}
                      resolvedHref={resolvedHref}
                      index={idx}
                      scope={scope}
                      sectionId={sectionId}
                    />
                  );
                }
                return (
                  <Link
                    key={`${item.href}-${idx}`}
                    href={resolvedHref}
                    className="text-[11px] font-medium uppercase tracking-[0.14em] hover:opacity-60 transition-opacity duration-150 whitespace-nowrap"
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* CENTER: Logo / Wordmark */}
          <div className="flex items-center justify-center px-2 shrink-0">
            {isDesignMode ? (
              <div className="inline-flex items-center justify-center gap-2 cursor-default select-none">
                {logoContent}
              </div>
            ) : (
              <Link
                href={resolveHref("/")}
                onClick={(e) => handleLinkClick(e, "/", closeSearch)}
                className="inline-flex items-center justify-center gap-2 hover:opacity-75 transition-opacity duration-150"
              >
                {logoContent}
              </Link>
            )}
          </div>

          {/* RIGHT: Desktop Search + CTA + Bag */}
          <div className="flex items-center justify-end flex-1 gap-1 @md:gap-4 min-w-0">
            {ctaLabel ? (
              <OS2CanvasButton
                id={`${sectionId}-cta`}
                canvas={canvas}
                label="Action Link"
                defaultText={ctaLabel}
                defaultHref={ctaHref}
                storeSlug={storeSlug}
                className="hidden @lg:inline-flex items-center min-h-[36px] px-3 border border-current text-[10px] font-semibold uppercase tracking-[0.14em] hover:opacity-70 transition-opacity whitespace-nowrap"
                style={{ color: textColor, fontWeight: "600" }}
                resizable={false}
                movable={false}
              />
            ) : null}

            {showSearch ? (
              <button
                type="button"
                onClick={() => {
                  closeMobileMenu();
                  setIsSearchOpen((prev) => !prev);
                }}
                aria-label="Toggle search"
                className="hidden @md:inline-flex items-center gap-1.5 min-h-[40px] px-2 text-[11px] font-medium uppercase tracking-[0.14em] hover:opacity-60 active:scale-[0.96] transition-[opacity,transform] duration-150 cursor-pointer"
              >
                <SearchIcon className="w-4 h-4 shrink-0" />
                <span className="hidden @lg:inline">{searchLabel}</span>
              </button>
            ) : null}

            {showCartButton ? (
              <button
                type="button"
                onClick={() => {
                  closeSearch();
                  if (!isDesignMode) {
                    checkout?.openCart();
                  }
                }}
                aria-label={`Open shopping bag${itemCount > 0 ? ` (${itemCount} items)` : ""}`}
                className="relative min-w-[44px] min-h-[44px] -mr-2 @md:mr-0 inline-flex items-center justify-center gap-1.5 @md:px-2 text-[11px] font-medium uppercase tracking-[0.14em] hover:opacity-60 active:scale-[0.96] transition-[opacity,transform] duration-150 cursor-pointer"
              >
                <span className="relative inline-flex items-center justify-center">
                  <ShoppingBagIcon className="w-5 h-5 @md:w-4 @md:h-4" />
                  {itemCount > 0 ? (
                    <span
                      className="absolute -right-2 -top-2 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full text-[9px] font-semibold tabular-nums"
                      style={{
                        backgroundColor: "var(--brand-text, #171717)",
                        color: "var(--brand-bg, #FFFFFF)",
                      }}
                    >
                      {itemCount > 99 ? "99+" : itemCount}
                    </span>
                  ) : null}
                </span>
                <span className="hidden @lg:inline">{bagLabel}</span>
              </button>
            ) : null}
          </div>
        </div>

        {/* SLIDE-DOWN LIVE SEARCH PANEL */}
        {isSearchOpen ? (
          <div
            className="absolute top-full left-0 w-full border-t border-b shadow-xl z-40"
            style={{
              backgroundColor: "var(--brand-surface, #FFFFFF)",
              borderColor: "var(--brand-border, #E5E7EB)",
              color: "var(--brand-text, #171717)",
            }}
          >
            <div
              className="mx-auto px-4 @md:px-8 py-4 border-b border-[var(--brand-border,#EBEBEB)] flex items-center gap-3"
              style={{ maxWidth: "var(--os2-container-max, 1280px)" }}
            >
              <SearchIcon className="w-5 h-5 text-[var(--brand-text-muted,#787574)] shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label="Search store products"
                className="w-full min-h-[40px] bg-transparent text-base @md:text-sm font-semibold uppercase tracking-[0.14em] placeholder:text-[var(--brand-text-muted,#9CA3AF)] focus:outline-none"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--brand-text-muted,#787574)] hover:text-[var(--brand-text,#171717)] px-2 min-h-[40px] cursor-pointer"
                >
                  Clear
                </button>
              ) : null}
              <button
                type="button"
                onClick={closeSearch}
                aria-label="Close search"
                className="min-w-[44px] min-h-[44px] -mr-2 inline-flex items-center justify-center border-l border-[var(--brand-border,#E5E7EB)] hover:opacity-60 active:scale-[0.96] transition-[opacity,transform] duration-150 cursor-pointer shrink-0"
              >
                <XIcon className="w-5 h-5" />
              </button>
            </div>

            <div
              className="mx-auto px-4 @md:px-8 py-6 max-h-[60vh] overflow-y-auto"
              style={{ maxWidth: "var(--os2-container-max, 1280px)" }}
            >
              {searchQuery.trim().length < 2 ? (
                <p className="py-10 text-center text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--brand-text-muted,#787574)]">
                  {searchMinCharsText}
                </p>
              ) : searchResults.length > 0 ? (
                <div>
                  <div className="flex items-center justify-between gap-4 mb-5">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--brand-text-muted,#787574)] truncate">
                      Results for &ldquo;{searchQuery.trim()}&rdquo;
                    </span>
                    <Link
                      href={resolveHref("/categories")}
                      onClick={(e) => handleLinkClick(e, "/categories", closeSearch)}
                      className="text-[10px] font-semibold uppercase tracking-[0.16em] border-b border-current pb-0.5 hover:opacity-60 transition-opacity shrink-0"
                    >
                      {searchViewAllLabel}
                    </Link>
                  </div>
                  <div className="grid grid-cols-2 @md:grid-cols-4 gap-3 @md:gap-5">
                    {searchResults.map((product) => (
                      <GentsProductCard
                        key={product.id}
                        product={product}
                        storeSlug={storeSlug}
                        onAfterAction={closeSearch}
                      />
                    ))}
                  </div>
                </div>
              ) : (
                <div className="py-10 flex flex-col items-center justify-center gap-3 text-[var(--brand-text-muted,#787574)]">
                  <SearchIcon className="w-5 h-5 opacity-50" />
                  <span className="text-[10px] font-semibold uppercase tracking-[0.18em]">
                    {searchEmptyText}
                  </span>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </header>

      {/* Solid Scrim for Search */}
      {isSearchOpen ? (
        <div
          aria-hidden="true"
          onClick={closeSearch}
          className="fixed inset-0 bg-black/50 z-30"
        />
      ) : null}

      {/* Mobile Drawer Scrim & Slide-Out Menu */}
      {isMobileMenuOpen ? (
        <>
          <div
            aria-hidden="true"
            onClick={closeMobileMenu}
            className="fixed inset-0 bg-black/50 z-50 @md:hidden"
          />
          <aside
            aria-label="Mobile navigation menu"
            className="fixed top-0 left-0 h-[100dvh] w-[85vw] max-w-[320px] z-50 flex flex-col shadow-2xl border-r @md:hidden"
            style={{
              backgroundColor: "var(--brand-bg, #FAFAFA)",
              color: "var(--brand-text, #171717)",
              borderColor: "var(--brand-border, #E5E7EB)",
            }}
          >
            <div
              className="flex items-center justify-between px-6 h-16 border-b shrink-0"
              style={{
                backgroundColor: "var(--brand-surface, #FFFFFF)",
                borderColor: "var(--brand-border, #E5E7EB)",
              }}
            >
              <span className="text-xs font-semibold uppercase tracking-[0.2em]">
                {mobileMenuTitle}
              </span>
              <button
                type="button"
                onClick={closeMobileMenu}
                aria-label="Close menu"
                className="min-w-[44px] min-h-[44px] -mr-3 inline-flex items-center justify-center hover:opacity-60 active:scale-[0.96] transition-[opacity,transform] duration-150 cursor-pointer"
              >
                <XIcon className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-6 py-4 flex flex-col">
              {navLinks.map((item, idx) => (
                <Link
                  key={`${item.href}-${idx}`}
                  href={resolveHref(item.href)}
                  onClick={(e) => handleLinkClick(e, item.href, closeMobileMenu)}
                  className="flex items-center justify-between min-h-[52px] border-b border-[var(--brand-border,#EBEBEB)] group"
                >
                  <span className="text-[11px] font-semibold uppercase tracking-[0.18em] group-hover:opacity-60 transition-opacity">
                    {item.label}
                  </span>
                  <ArrowRightIcon className="w-3.5 h-3.5 text-[var(--brand-text-muted,#9CA3AF)] group-hover:text-current transition-colors" />
                </Link>
              ))}
            </nav>

            <div
              className="px-6 py-5 border-t shrink-0 flex items-center justify-between"
              style={{
                backgroundColor: "var(--brand-surface, #FFFFFF)",
                borderColor: "var(--brand-border, #E5E7EB)",
              }}
            >
              <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--brand-text-muted,#787574)] truncate pr-2">
                {storeName}
              </span>
              {showCurrencyBadge ? (
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[var(--brand-text-muted,#787574)]">
                    Currency
                  </span>
                  <span className="text-[10px] font-semibold uppercase tracking-[0.16em]">
                    {currencyLabel}
                  </span>
                </div>
              ) : null}
            </div>
          </aside>
        </>
      ) : null}

      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={[brandNodeId]}
        />
      )}
    </>
  );
}
