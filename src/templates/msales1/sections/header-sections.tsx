"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronDownIcon,
  MenuIcon,
  SearchIcon,
  ShoppingBagIcon,
  XIcon,
} from "@/src/components/icons";
import { useOptionalStorefrontCheckout } from "@/src/components/checkout/StorefrontCheckoutProvider";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import { RIFF_BRAND_ASSETS } from "@/src/lib/brand/logo";
import { mapProduct } from "@/src/storefront-core/catalog";
import { resolveStoreCategories } from "@/src/storefront-core/dynamic-sources";
import { MobileLayoutStyles } from "@/src/storefront-core/layout-utils";
import {
  canvasToLayoutShape,
  OS2CanvasText,
  OS2InlineSettingText,
} from "@/src/storefront-core/os2/canvas-primitives";
import { OS2EditableImage } from "@/src/storefront-core/os2/editable-image";
import {
  sanitizeBuilderUrl,
  useOS2Editor,
} from "@/src/storefront-core/os2/editor-context";
import { PREVIEW_SAMPLE_PRODUCTS } from "@/src/storefront-core/preview-sample-catalog";
import { formatNaira } from "@/src/storefront-core/product";
import type { OS2SectionRenderProps } from "@/src/templates/os2.types";
import { MSales1CompareModal } from "./compare-modal";
import { pickMSales1FallbackImage } from "./studio-styles";

export function AnnouncementBarSection({
  sectionId,
  settings,
  canvas,
  storeSlug,
}: OS2SectionRenderProps) {
  const { isDesignMode, linksDisabled = true, onNavigateInEditor } = useOS2Editor();
  const isEditMode = isDesignMode && linksDisabled;
  const resolveHref = useStorefrontHref(storeSlug);

  const messages = useMemo(() => {
    const raw = [settings.text, settings.text2];
    const filtered = raw
      .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
      .map((v) => v.trim());
    return filtered.length > 0
      ? filtered
      : ["Complimentary delivery on curated orders this week"];
  }, [settings.text, settings.text2]);

  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (isDesignMode || messages.length <= 1) return undefined;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % messages.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [isDesignMode, messages.length]);

  const currentMessage = messages[index % messages.length];
  const linkHref =
    typeof settings.linkHref === "string"
      ? sanitizeBuilderUrl(settings.linkHref)
      : "";
  const backgroundColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor.trim()
      ? settings.backgroundColor.trim()
      : "#161A21";
  const textColor =
    typeof settings.textColor === "string" && settings.textColor.trim()
      ? settings.textColor.trim()
      : "#FFFFFF";

  const textNodeId = `${sectionId}-text`;
  const inner = (
    <OS2CanvasText
      id={textNodeId}
      canvas={canvas}
      as="span"
      label="Announcement"
      defaultText={currentMessage}
      display="inline-block"
      resizable={false}
      movable={false}
      className="text-[12px] font-medium tracking-[0.01em] text-center whitespace-nowrap truncate"
      style={{ color: textColor }}
    />
  );

  return (
    <div
      className="w-full min-w-0 px-4 py-2 flex items-center justify-center overflow-hidden"
      style={{ backgroundColor, color: textColor }}
    >
      {!isEditMode && linkHref ? (
        <Link
          href={resolveHref(linkHref)}
          onClick={(e) => {
            if (isDesignMode) {
              e.preventDefault();
              if (!linksDisabled) onNavigateInEditor?.(linkHref);
            }
          }}
          className="hover:opacity-80 transition-opacity duration-150 max-w-full"
        >
          {inner}
        </Link>
      ) : (
        <div className="max-w-full">{inner}</div>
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

export function HeaderNavbarSection({
  sectionId,
  scope,
  settings,
  canvas,
  storeData,
  catalog,
  storeSlug,
  navigation,
  isPreview,
}: OS2SectionRenderProps) {
  const resolveHref = useStorefrontHref(storeSlug);
  const pathname = usePathname() || "/";
  const {
    isDesignMode,
    linksDisabled = true,
    activePageKey,
    canvasVisualScale = 1,
    onNavigateInEditor,
    onUpdateNavItem,
  } = useOS2Editor();
  const isEditMode = isDesignMode && linksDisabled;
  const isInteractiveBuilder = isDesignMode && !linksDisabled;
  const isScrollBehaviorActive = !isDesignMode || isInteractiveBuilder;
  const checkout = useOptionalStorefrontCheckout();
  const itemCount = checkout?.itemCount ?? 0;

  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileCatsOpen, setMobileCatsOpen] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const headerRef = useRef<HTMLElement | null>(null);
  const catCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const isSticky = settings.sticky !== false;
  const transparentOverHero = settings.transparentOverHero !== false;
  const showLogo = settings.showLogo !== false;
  const showBrandText = settings.showBrandText === true;
  const showCategoriesDropdown = settings.showCategoriesDropdown !== false;
  const showSearch = settings.showSearch !== false;
  const showCartButton = settings.showCartButton !== false;

  const logoHeight =
    typeof settings.logoHeight === "number" && Number.isFinite(settings.logoHeight)
      ? Math.min(56, Math.max(20, settings.logoHeight))
      : 28;
  const categoriesLabel =
    typeof settings.categoriesLabel === "string" && settings.categoriesLabel.trim()
      ? settings.categoriesLabel.trim()
      : "Categories";
  const allProductsLabel =
    typeof settings.allProductsLabel === "string" && settings.allProductsLabel.trim()
      ? settings.allProductsLabel.trim()
      : "All Products";
  const searchPlaceholder =
    typeof settings.searchPlaceholder === "string" &&
    settings.searchPlaceholder.trim()
      ? settings.searchPlaceholder.trim()
      : "Search products, categories...";
  const searchEmptyText =
    typeof settings.searchEmptyText === "string" && settings.searchEmptyText.trim()
      ? settings.searchEmptyText.trim()
      : "No matching products found.";
  const buyLabel =
    typeof settings.buyLabel === "string" && settings.buyLabel.trim()
      ? settings.buyLabel.trim()
      : "Buy";
  const mobileBagLabel =
    typeof settings.mobileBagLabel === "string" && settings.mobileBagLabel.trim()
      ? settings.mobileBagLabel.trim()
      : "Open Bag";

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

  const homeHref = resolveHref("/");
  const normalizedPath = pathname.replace(/\/+$/, "") || "/";
  const normalizedHome = homeHref.replace(/\/+$/, "") || "/";
  const isHomeRoute = isDesignMode
    ? activePageKey === "home"
    : normalizedPath === "/" ||
      normalizedPath === normalizedHome ||
      Boolean(storeSlug && normalizedPath === `/${storeSlug}`);

  const effectiveScrolled = isScrollBehaviorActive && scrolled;
  const shouldOverlayHero =
    isScrollBehaviorActive && transparentOverHero && isHomeRoute;
  const isPinnedOnScroll = isScrollBehaviorActive && isSticky && effectiveScrolled;

  const isOverlayTransparent =
    shouldOverlayHero && !effectiveScrolled && !categoriesOpen;

  const backgroundColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor.trim()
      ? settings.backgroundColor.trim()
      : "#FFFFFF";
  const textColor =
    typeof settings.textColor === "string" && settings.textColor.trim()
      ? settings.textColor.trim()
      : "#303233";
  const borderColor =
    typeof settings.borderColor === "string" && settings.borderColor.trim()
      ? settings.borderColor.trim()
      : "#EDEDED";

  const navLinks = useMemo(() => {
    if (Array.isArray(navigation) && navigation.length > 0) {
      return navigation;
    }
    return [
      { label: "Home", href: "/" },
      { label: "Catalog", href: "/categories" },
      { label: "About", href: "/about" },
    ];
  }, [navigation]);

  const categories = useMemo(
    () => resolveStoreCategories(catalog, isPreview || isDesignMode),
    [catalog, isPreview, isDesignMode],
  );

  const searchableProducts = useMemo(() => {
    const raw = catalog?.products ?? [];
    if (raw.length > 0) {
      return raw.map((item) => ({
        ...mapProduct(item),
        description: item.description ?? "",
      }));
    }
    if (isPreview) {
      return PREVIEW_SAMPLE_PRODUCTS.map((item, idx) => ({
        ...item,
        image: pickMSales1FallbackImage(idx),
        description: "",
      }));
    }
    return [];
  }, [catalog, isPreview]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = !q
      ? searchableProducts.slice(0, 6)
      : searchableProducts.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            (p.category ?? "").toLowerCase().includes(q) ||
            p.description.toLowerCase().includes(q),
        );
    return list.slice(0, 8);
  }, [searchableProducts, searchQuery]);

  useEffect(() => {
    if (!isScrollBehaviorActive) {
      if (headerRef.current) {
        headerRef.current.style.removeProperty("top");
      }
      return undefined;
    }

    if (!isDesignMode) {
      const onScroll = () => setScrolled(window.scrollY > 24);
      onScroll();
      window.addEventListener("scroll", onScroll, { passive: true });
      return () => window.removeEventListener("scroll", onScroll);
    }

    // Builder Interactive Mode: track scroll on the studio workspace container
    // and pin the navbar at the workspace's top edge relative to its SectionFrame.
    const headerEl = headerRef.current;
    const workspace = headerEl?.closest<HTMLElement>(
      '[data-builder-workspace="true"]',
    );
    const anchorEl =
      headerEl?.closest<HTMLElement>("[data-section-id]") ??
      headerEl?.closest<HTMLElement>("#builder-canvas");
    if (!headerEl || !workspace || !anchorEl) return undefined;

    const scale = Math.max(0.01, canvasVisualScale || 1);
    const syncBuilderScroll = () => {
      const wsRect = workspace.getBoundingClientRect();
      const anchorRect = anchorEl.getBoundingClientRect();
      const offsetInCanvasPx = Math.max(
        0,
        Math.round((wsRect.top - anchorRect.top) / scale),
      );
      const nextScrolled = offsetInCanvasPx > 24;
      setScrolled((prev) => (prev === nextScrolled ? prev : nextScrolled));
      if (isSticky && nextScrolled) {
        headerEl.style.top = `${offsetInCanvasPx}px`;
      } else {
        headerEl.style.removeProperty("top");
      }
    };

    syncBuilderScroll();
    workspace.addEventListener("scroll", syncBuilderScroll, { passive: true });
    window.addEventListener("resize", syncBuilderScroll, { passive: true });
    return () => {
      workspace.removeEventListener("scroll", syncBuilderScroll);
      window.removeEventListener("resize", syncBuilderScroll);
      headerEl.style.removeProperty("top");
    };
  }, [isScrollBehaviorActive, isDesignMode, isSticky, canvasVisualScale, activePageKey]);

  useEffect(() => {
    if (searchOpen) {
      const t = window.setTimeout(() => searchInputRef.current?.focus(), 60);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [searchOpen]);

  useEffect(() => {
    if (isDesignMode || (!searchOpen && !mobileOpen && !categoriesOpen)) {
      return undefined;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setCategoriesOpen(false);
        setMobileOpen(false);
        setSearchOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isDesignMode, searchOpen, mobileOpen, categoriesOpen]);

  useEffect(() => {
    if (isDesignMode || (!searchOpen && !mobileOpen)) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isDesignMode, searchOpen, mobileOpen]);

  useEffect(() => {
    return () => {
      if (catCloseTimer.current) clearTimeout(catCloseTimer.current);
    };
  }, []);

  const openCategories = useCallback(() => {
    if (catCloseTimer.current) clearTimeout(catCloseTimer.current);
    setCategoriesOpen(true);
  }, []);

  const scheduleCloseCategories = useCallback(() => {
    if (catCloseTimer.current) clearTimeout(catCloseTimer.current);
    catCloseTimer.current = setTimeout(() => setCategoriesOpen(false), 140);
  }, []);

  const cancelCloseCategories = useCallback(() => {
    if (catCloseTimer.current) clearTimeout(catCloseTimer.current);
  }, []);

  const handleLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    href: string,
    after?: () => void,
  ) => {
    after?.();
    if (isDesignMode) {
      e.preventDefault();
      if (!linksDisabled) onNavigateInEditor?.(href);
    }
  };

  const brandNodeId = `${sectionId}-brand`;
  const logoContent = (
    <span className="flex items-center gap-2.5 min-w-0">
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
          imgClassName={`w-auto max-w-[140px] object-contain ${
            isOverlayTransparent ? "brightness-0 invert" : ""
          }`}
          imgStyle={{
            height: `${logoHeight}px`,
            maxHeight: "calc(var(--navbar-height, 64px) - 16px)",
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
          className="text-[16px] font-semibold tracking-[-0.02em] whitespace-nowrap truncate max-w-[150px] @sm:max-w-[220px]"
          style={{
            color: isOverlayTransparent ? "#FFFFFF" : textColor,
            fontFamily: "var(--font-heading, inherit)",
          }}
          defaults={{ fontWeight: "600" }}
        />
      ) : null}
    </span>
  );

  const headerPositionClass = isPinnedOnScroll
    ? isInteractiveBuilder
      ? "absolute left-0 right-0"
      : "fixed left-0 right-0"
    : shouldOverlayHero
      ? "relative -mb-16"
      : "relative";

  return (
    <>
      {isPinnedOnScroll && !shouldOverlayHero ? (
        <div aria-hidden="true" className="h-16 w-full shrink-0" />
      ) : null}
      <header
        ref={headerRef}
        data-scrolled={effectiveScrolled ? "true" : "false"}
        className={`${headerPositionClass} z-40 h-16 w-full border-b transition-[background-color,color,border-color,box-shadow] duration-200 ease-out`}
        style={{
          ...(isPinnedOnScroll && !isInteractiveBuilder
            ? { top: "var(--preview-banner-height, 0px)" }
            : {}),
          backgroundColor: isOverlayTransparent ? "transparent" : backgroundColor,
          color: isOverlayTransparent ? "#FFFFFF" : textColor,
          borderColor: isOverlayTransparent ? "transparent" : borderColor,
          boxShadow: isPinnedOnScroll
            ? "0 2px 12px rgba(15, 14, 13, 0.06)"
            : undefined,
        }}
      >
        <div
          className="mx-auto flex h-full items-center justify-between px-4 @lg:px-6"
          style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
        >
          {/* Left: Hamburger + Brand + Desktop Links */}
          <div className="flex items-center gap-4 @lg:gap-8 min-w-0">
            <button
              type="button"
              aria-label="Open menu"
              onClick={() => {
                if (!isDesignMode) setMobileOpen(true);
              }}
              className="-ml-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[4px] transition-opacity duration-150 hover:opacity-75 active:scale-[0.96] @lg:hidden cursor-pointer"
            >
              <MenuIcon className="h-5 w-5" />
            </button>

            <Link
              href={homeHref}
              onClick={(e) => handleLinkClick(e, "/")}
              aria-label={`${brandLabel} Home`}
              className="flex shrink-0 items-center focus:outline-none"
            >
              {logoContent}
            </Link>

            <nav
              aria-label="Primary Navigation"
              className="hidden items-center gap-6 @lg:flex"
            >
              {navLinks.map((item, idx) => {
                const isCatalogSlot =
                  showCategoriesDropdown &&
                  categories.length > 0 &&
                  (item.href === "/categories" ||
                    item.label.toLowerCase() === "categories" ||
                    item.label.toLowerCase() === "catalog");

                if (isCatalogSlot) {
                  return (
                    <div
                      key={`${item.href}-${idx}`}
                      className="relative"
                      onMouseEnter={() => {
                        if (!isEditMode) openCategories();
                      }}
                      onMouseLeave={() => {
                        if (!isEditMode) scheduleCloseCategories();
                      }}
                    >
                      <button
                        type="button"
                        aria-haspopup="true"
                        aria-expanded={categoriesOpen}
                        onClick={() => {
                          if (isDesignMode) {
                            if (!linksDisabled) onNavigateInEditor?.("/categories");
                          } else {
                            setCategoriesOpen((v) => !v);
                          }
                        }}
                        className="relative inline-flex items-center gap-1 py-5 text-[14px] font-medium transition-colors duration-150 hover:text-[var(--brand-primary,#0070D5)] cursor-pointer"
                        style={
                          isOverlayTransparent
                            ? { color: "#FFFFFF" }
                            : undefined
                        }
                      >
                        <OS2InlineSettingText
                          scope={scope}
                          sectionId={sectionId}
                          settingKey="categoriesLabel"
                          value={item.label || categoriesLabel}
                          fallback={categoriesLabel}
                          label="Categories Label"
                          onCommit={(next) => {
                            if (Array.isArray(navigation) && navigation[idx]) {
                              onUpdateNavItem?.(idx, { label: next });
                            }
                          }}
                        />
                        <ChevronDownIcon
                          className={`h-3.5 w-3.5 transition-transform duration-200 ${
                            categoriesOpen ? "rotate-180" : ""
                          }`}
                        />
                      </button>

                      {!isEditMode && (
                        <div
                          onMouseEnter={cancelCloseCategories}
                          className={`absolute left-1/2 top-full w-64 -translate-x-1/2 pt-1 transition-[opacity,transform] duration-150 ${
                            categoriesOpen
                              ? "visible translate-y-0 opacity-100"
                              : "pointer-events-none invisible -translate-y-1 opacity-0"
                          }`}
                        >
                          <div className="overflow-hidden rounded-[4px] border border-[var(--brand-border,#EDEDED)] bg-[var(--brand-surface,#FFFFFF)] py-2 text-[var(--brand-text,#303233)] shadow-[0_8px_16px_rgba(0,0,0,0.1)]">
                            <Link
                              href={resolveHref("/categories")}
                              onClick={(e) => {
                                setCategoriesOpen(false);
                                if (isDesignMode) {
                                  e.preventDefault();
                                  onNavigateInEditor?.("/categories");
                                }
                              }}
                              className="block border-b border-[var(--brand-border,#EDEDED)] px-4 py-2 text-[13px] font-semibold text-[var(--brand-primary,#0070D5)] transition-colors duration-150 hover:bg-[var(--brand-surface-subtle,#F2F4F5)]"
                            >
                              {allProductsLabel} &rsaquo;
                            </Link>
                            {categories.slice(0, 8).map((cat) => (
                              <Link
                                key={cat.id}
                                href={resolveHref(`/categories/${cat.slug}`)}
                                onClick={(e) => {
                                  setCategoriesOpen(false);
                                  if (isDesignMode) {
                                    e.preventDefault();
                                    onNavigateInEditor?.(`/categories/${cat.slug}`);
                                  }
                                }}
                                className="block px-4 py-2.5 transition-colors duration-150 hover:bg-[var(--brand-surface-subtle,#F2F4F5)]"
                              >
                                <span className="block text-[14px] font-medium">
                                  {cat.name}
                                </span>
                                {cat.description ? (
                                  <span className="block truncate text-[12px] text-[var(--brand-text-muted,#6C7073)]">
                                    {cat.description}
                                  </span>
                                ) : null}
                              </Link>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                }

                const safeNavHref = sanitizeBuilderUrl(item.href) || "/";
                const navLinkClass =
                  "relative py-5 text-[14px] font-medium whitespace-nowrap transition-colors duration-150 hover:opacity-75";
                return (
                  <Link
                    key={`${item.href}-${idx}`}
                    href={resolveHref(safeNavHref)}
                    draggable={isEditMode ? false : undefined}
                    onClick={(e) => handleLinkClick(e, safeNavHref)}
                    className={navLinkClass}
                  >
                    <OS2InlineSettingText
                      scope={scope}
                      sectionId={sectionId}
                      settingKey={`nav-${idx}`}
                      value={item.label}
                      fallback="Link"
                      label="Navigation Link"
                      onCommit={(next) => onUpdateNavItem?.(idx, { label: next })}
                    />
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Right: Search + Signal Blue Buy Pill */}
          <div className="flex items-center gap-2 @sm:gap-3 shrink-0">
            {showSearch ? (
              <button
                type="button"
                aria-label="Search products"
                onClick={() => {
                  if (!isDesignMode) setSearchOpen(true);
                }}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full transition-opacity duration-150 hover:opacity-75 active:scale-[0.96] cursor-pointer"
              >
                <SearchIcon className="h-5 w-5" />
              </button>
            ) : null}

            {showCartButton ? (
              <button
                type="button"
                aria-label={`Open bag (${itemCount} items)`}
                onClick={() => {
                  if (!isDesignMode) checkout?.openCart();
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 @sm:px-5 py-2 text-[13px] @sm:text-[14px] font-medium transition-[opacity,transform] duration-150 hover:opacity-90 active:scale-[0.96] cursor-pointer"
                style={{
                  backgroundColor: "var(--brand-primary, #0070D5)",
                  color: "var(--brand-on-primary, #FFFFFF)",
                }}
              >
                <ShoppingBagIcon className="h-4 w-4 shrink-0" />
                <OS2InlineSettingText
                  scope={scope}
                  sectionId={sectionId}
                  settingKey="buyLabel"
                  value={buyLabel}
                  fallback="Buy"
                  label="Buy Button Label"
                />
                {itemCount > 0 ? (
                  <span
                    className="ml-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[11px] font-semibold tabular-nums"
                    style={{
                      backgroundColor: "var(--brand-on-primary, #FFFFFF)",
                      color: "var(--brand-primary, #0070D5)",
                    }}
                  >
                    {itemCount}
                  </span>
                ) : null}
              </button>
            ) : null}
          </div>
        </div>
      </header>

      {/* Mobile Drawer */}
      {!isDesignMode && mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
          className="fixed inset-0 z-[60]"
        >
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />
          <div className="absolute bottom-0 left-0 top-0 flex w-4/5 max-w-xs flex-col bg-[var(--brand-surface,#FFFFFF)] text-[var(--brand-text,#303233)] shadow-[0_16px_32px_rgba(0,0,0,0.18)]">
            <div className="flex h-16 items-center justify-between border-b border-[var(--brand-border,#EDEDED)] px-5">
              <span className="truncate text-[16px] font-semibold tracking-[-0.02em]">
                {brandLabel}
              </span>
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setMobileOpen(false)}
                className="inline-flex h-11 w-11 items-center justify-center rounded-full hover:bg-[var(--brand-surface-subtle,#EDEDED)] active:scale-[0.96] transition-[background-color,transform] duration-150"
              >
                <XIcon className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 text-[14px] font-medium">
              {navLinks.map((item, idx) => (
                <Link
                  key={`${item.href}-${idx}`}
                  href={resolveHref(item.href)}
                  onClick={() => setMobileOpen(false)}
                  className="block border-b border-[var(--brand-border,#EDEDED)] py-3 transition-colors duration-150 hover:text-[var(--brand-primary,#0070D5)]"
                >
                  {item.label}
                </Link>
              ))}

              {showCategoriesDropdown && categories.length > 0 ? (
                <div className="border-b border-[var(--brand-border,#EDEDED)] py-3">
                  <button
                    type="button"
                    aria-expanded={mobileCatsOpen}
                    onClick={() => setMobileCatsOpen((v) => !v)}
                    className="flex w-full items-center justify-between transition-colors duration-150 hover:text-[var(--brand-primary,#0070D5)]"
                  >
                    <span>{categoriesLabel}</span>
                    <ChevronDownIcon
                      className={`h-4 w-4 transition-transform duration-200 ${
                        mobileCatsOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {mobileCatsOpen ? (
                    <div className="mt-2 space-y-1 border-l border-[var(--brand-border,#EDEDED)] pl-3 text-[13px] font-normal">
                      {categories.map((cat) => (
                        <Link
                          key={cat.id}
                          href={resolveHref(`/categories/${cat.slug}`)}
                          onClick={() => {
                            setMobileCatsOpen(false);
                            setMobileOpen(false);
                          }}
                          className="block py-2 transition-colors duration-150 hover:text-[var(--brand-primary,#0070D5)]"
                        >
                          {cat.name}
                        </Link>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
            {showCartButton ? (
              <div className="border-t border-[var(--brand-border,#EDEDED)] p-5">
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    checkout?.openCart();
                  }}
                  className="min-h-[44px] w-full rounded-full py-2.5 text-[14px] font-medium active:scale-[0.96] transition-[opacity,transform] duration-150"
                  style={{
                    backgroundColor: "var(--brand-primary, #0070D5)",
                    color: "var(--brand-on-primary, #FFFFFF)",
                  }}
                >
                  {mobileBagLabel} {itemCount > 0 ? `(${itemCount})` : ""}
                </button>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Full-Screen Live Search Modal */}
      {!isDesignMode && searchOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Search store catalog"
          className="fixed inset-0 z-[80] overflow-y-auto bg-[var(--brand-surface,#FFFFFF)] text-[var(--brand-text,#000000)]"
        >
          <div className="mx-auto max-w-[800px] px-5 pt-12 @sm:pt-16 pb-12">
            <div className="mb-6 flex items-center gap-3">
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className="min-h-[46px] w-full rounded-[4px] border border-[var(--brand-border-strong,#CCCCCC)] bg-[var(--brand-surface,#FFFFFF)] px-4 py-3 text-[16px] @sm:text-[14px] text-[var(--brand-text,#000000)] placeholder:text-[var(--brand-text-muted,#6C7073)] focus:border-[var(--brand-primary,#0070D5)] focus:outline-none"
              />
              <button
                type="button"
                aria-label="Close search"
                onClick={() => {
                  setSearchOpen(false);
                  setSearchQuery("");
                }}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-[var(--brand-surface-subtle,#EDEDED)] active:scale-[0.96] transition-[background-color,transform] duration-150"
              >
                <XIcon className="h-5 w-5" />
              </button>
            </div>

            <div className="divide-y divide-[var(--brand-border,#EDEDED)]">
              {searchResults.length === 0 ? (
                <p className="py-10 text-center text-[14px] text-[var(--brand-text-muted,#6C7073)]">
                  {searchEmptyText}
                </p>
              ) : (
                searchResults.map((product, idx) => {
                  const effective =
                    product.discount_price !== null &&
                    product.discount_price > 0 &&
                    product.discount_price < product.price
                      ? product.discount_price
                      : product.price;
                  return (
                    <Link
                      key={product.id}
                      href={resolveHref(`/p/${product.slug || product.id}`)}
                      onClick={() => {
                        setSearchOpen(false);
                        setSearchQuery("");
                      }}
                      className="flex items-center gap-4 py-3.5 transition-colors duration-150 hover:text-[var(--brand-primary,#0070D5)]"
                    >
                      <img
                        src={product.image || pickMSales1FallbackImage(idx)}
                        alt={product.name}
                        className="h-12 w-12 shrink-0 rounded-[4px] object-cover outline outline-1 outline-black/10"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-semibold">
                          {product.name}
                        </p>
                        <p className="truncate text-[12px] text-[var(--brand-text-muted,#6C7073)]">
                          {product.category || "Catalog"}
                        </p>
                      </div>
                      <span className="shrink-0 text-[13px] font-medium tabular-nums">
                        {formatNaira(effective)} &rsaquo;
                      </span>
                    </Link>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Side-by-Side Live Product Comparison Modal */}
      <MSales1CompareModal
        storeSlug={storeSlug}
        catalog={catalog}
        isPreview={isPreview}
      />

      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={[brandNodeId]}
        />
      )}
    </>
  );
}
