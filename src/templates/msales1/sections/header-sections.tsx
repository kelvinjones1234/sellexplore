"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronDownIcon,
  ChevronRightIcon,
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

const DRAWER_FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--brand-primary,#0070D5)]";
const DRAWER_CTA_FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary,#0070D5)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--brand-surface,#FFFFFF)]";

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
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const mobileDrawerRef = useRef<HTMLElement | null>(null);
  const mobileCloseButtonRef = useRef<HTMLButtonElement | null>(null);

  const closeMobileMenu = useCallback((restoreFocus = false) => {
    setMobileOpen(false);
    setMobileCatsOpen(false);
    if (restoreFocus) {
      menuButtonRef.current?.focus({ preventScroll: true });
    }
  }, []);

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

  const normalizeRoute = (value: string) =>
    value.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  const isRouteActive = (href: string) =>
    normalizeRoute(resolveHref(href)) === normalizedPath;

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
    if (isDesignMode || !mobileOpen) return undefined;
    const timer = window.setTimeout(() => {
      mobileCloseButtonRef.current?.focus({ preventScroll: true });
    }, 40);
    return () => window.clearTimeout(timer);
  }, [isDesignMode, mobileOpen]);

  useEffect(() => {
    if (isDesignMode || (!searchOpen && !mobileOpen && !categoriesOpen)) {
      return undefined;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setCategoriesOpen(false);
        if (mobileOpen) closeMobileMenu(true);
        setSearchOpen(false);
        return;
      }
      if (e.key !== "Tab" || !mobileOpen) return;
      const container = mobileDrawerRef.current;
      if (!container) return;
      const focusables = Array.from(
        container.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter(
        (el) => !el.closest("[inert]") && el.getClientRects().length > 0,
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isDesignMode, searchOpen, mobileOpen, categoriesOpen, closeMobileMenu]);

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
              ref={menuButtonRef}
              type="button"
              aria-label="Open menu"
              aria-haspopup="dialog"
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav-drawer"
              onClick={() => {
                if (!isDesignMode) setMobileOpen(true);
              }}
              className={`-ml-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[4px] transition-opacity duration-150 hover:opacity-75 active:scale-[0.96] @lg:hidden cursor-pointer ${DRAWER_FOCUS_RING}`}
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
      {!isDesignMode && (
        <div
          aria-hidden={!mobileOpen}
          inert={!mobileOpen}
          className={`fixed inset-0 z-[60] transition-[visibility] duration-200 ${
            mobileOpen ? "visible" : "invisible pointer-events-none"
          }`}
        >
          <div
            aria-hidden="true"
            onClick={() => closeMobileMenu(true)}
            className={`absolute inset-0 bg-black/50 transition-opacity duration-200 ease-out motion-reduce:transition-none ${
              mobileOpen ? "opacity-100" : "opacity-0"
            }`}
          />
          <aside
            id="mobile-nav-drawer"
            ref={mobileDrawerRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="mobile-menu-title"
            style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
            className={`absolute left-0 top-0 flex h-[100dvh] w-4/5 max-w-xs flex-col bg-[var(--brand-surface,#FFFFFF)] text-[var(--brand-text,#303233)] shadow-[0_16px_32px_rgba(0,0,0,0.18)] transition-transform duration-200 ease-out motion-reduce:transition-none ${
              mobileOpen ? "translate-x-0" : "-translate-x-full"
            }`}
          >
            <div className="flex h-16 shrink-0 items-center justify-between gap-3 px-5">
              <span
                id="mobile-menu-title"
                className="truncate text-[16px] font-semibold tracking-[-0.02em]"
              >
                {brandLabel}
              </span>
              <button
                ref={mobileCloseButtonRef}
                type="button"
                aria-label="Close menu"
                onClick={() => closeMobileMenu(true)}
                className={`-mr-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-[background-color,transform] duration-150 hover:bg-[var(--brand-surface-subtle,#EDEDED)] active:scale-[0.96] cursor-pointer ${DRAWER_FOCUS_RING}`}
              >
                <XIcon className="h-5 w-5" />
              </button>
            </div>

            <nav
              aria-label="Mobile navigation"
              className="flex-1 overflow-y-auto overscroll-contain px-3 py-3 text-[14px] font-medium"
            >
              <div className="space-y-0.5">
                {navLinks.map((item, idx) => {
                  const active = isRouteActive(item.href);
                  return (
                    <Link
                      key={`${item.href}-${idx}`}
                      href={resolveHref(item.href)}
                      aria-current={active ? "page" : undefined}
                      onClick={() => closeMobileMenu()}
                      className={`group flex min-h-[48px] items-center justify-between gap-3 rounded-[4px] px-3 py-2.5 transition-[background-color,color] duration-150 ${DRAWER_FOCUS_RING} ${
                        active
                          ? "bg-[var(--brand-surface-subtle,#F2F4F5)] text-[var(--brand-primary,#0070D5)]"
                          : "hover:bg-[var(--brand-surface-subtle,#F2F4F5)] hover:text-[var(--brand-primary,#0070D5)]"
                      }`}
                    >
                      <span className="truncate">{item.label}</span>
                      <ChevronRightIcon
                        className={`h-4 w-4 shrink-0 transition-[color,transform] duration-150 ${
                          active
                            ? "text-[var(--brand-primary,#0070D5)]"
                            : "text-[var(--brand-text-muted,#6C7073)] group-hover:translate-x-0.5 group-hover:text-[var(--brand-primary,#0070D5)]"
                        }`}
                      />
                    </Link>
                  );
                })}

                {showCategoriesDropdown && categories.length > 0 ? (
                  <div>
                    <button
                      type="button"
                      aria-expanded={mobileCatsOpen}
                      aria-controls="mobile-categories-panel"
                      onClick={() => setMobileCatsOpen((v) => !v)}
                      className={`group flex min-h-[48px] w-full items-center justify-between gap-3 rounded-[4px] px-3 py-2.5 text-left transition-[background-color,color] duration-150 cursor-pointer ${DRAWER_FOCUS_RING} ${
                        mobileCatsOpen
                          ? "bg-[var(--brand-surface-subtle,#F2F4F5)] text-[var(--brand-primary,#0070D5)]"
                          : "hover:bg-[var(--brand-surface-subtle,#F2F4F5)] hover:text-[var(--brand-primary,#0070D5)]"
                      }`}
                    >
                      <span className="truncate">{categoriesLabel}</span>
                      <span className="flex shrink-0 items-center gap-1.5">
                        <span className="text-[11px] font-normal tabular-nums text-[var(--brand-text-muted,#6C7073)]">
                          {categories.length}
                        </span>
                        <ChevronDownIcon
                          className={`h-4 w-4 transition-transform duration-200 ease-out ${
                            mobileCatsOpen ? "rotate-180" : ""
                          }`}
                        />
                      </span>
                    </button>
                    <div
                      id="mobile-categories-panel"
                      aria-hidden={!mobileCatsOpen}
                      inert={!mobileCatsOpen}
                      className={`grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none ${
                        mobileCatsOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                      }`}
                    >
                      <div className="overflow-hidden">
                        <div className="mb-1 ml-3 mt-0.5 space-y-0.5 border-l border-[var(--brand-border,#EDEDED)] pl-2 text-[13px] font-normal">
                          <Link
                            href={resolveHref("/categories")}
                            aria-current={
                              isRouteActive("/categories") ? "page" : undefined
                            }
                            onClick={() => closeMobileMenu()}
                            className={`flex min-h-[44px] items-center rounded-r-[4px] px-3 py-2 transition-[background-color,color] duration-150 ${DRAWER_FOCUS_RING} ${
                              isRouteActive("/categories")
                                ? "bg-[var(--brand-surface-subtle,#F2F4F5)] font-medium text-[var(--brand-primary,#0070D5)]"
                                : "hover:bg-[var(--brand-surface-subtle,#F2F4F5)] hover:text-[var(--brand-primary,#0070D5)]"
                            }`}
                          >
                            <span className="truncate">{allProductsLabel}</span>
                          </Link>
                          {categories.map((cat) => {
                            const catHref = `/categories/${cat.slug}`;
                            const active = isRouteActive(catHref);
                            return (
                              <Link
                                key={cat.id}
                                href={resolveHref(catHref)}
                                aria-current={active ? "page" : undefined}
                                onClick={() => closeMobileMenu()}
                                className={`flex min-h-[44px] items-center rounded-r-[4px] px-3 py-2 transition-[background-color,color] duration-150 ${DRAWER_FOCUS_RING} ${
                                  active
                                    ? "bg-[var(--brand-surface-subtle,#F2F4F5)] font-medium text-[var(--brand-primary,#0070D5)]"
                                    : "hover:bg-[var(--brand-surface-subtle,#F2F4F5)] hover:text-[var(--brand-primary,#0070D5)]"
                                }`}
                              >
                                <span className="truncate">{cat.name}</span>
                              </Link>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            </nav>

            {showCartButton ? (
              <div
                className="shrink-0 border-t border-[var(--brand-border,#EDEDED)] bg-[var(--brand-surface,#FFFFFF)] px-5 pt-4"
                style={{
                  paddingBottom: "max(20px, env(safe-area-inset-bottom))",
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    closeMobileMenu();
                    checkout?.openCart();
                  }}
                  className={`flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full px-5 py-2.5 text-[14px] font-medium transition-[opacity,transform] duration-150 hover:opacity-90 active:scale-[0.96] cursor-pointer ${DRAWER_CTA_FOCUS_RING}`}
                  style={{
                    backgroundColor: "var(--brand-primary, #0070D5)",
                    color: "var(--brand-on-primary, #FFFFFF)",
                  }}
                >
                  <ShoppingBagIcon className="h-[18px] w-[18px] shrink-0" />
                  <span className="truncate">{mobileBagLabel}</span>
                  {itemCount > 0 ? (
                    <span
                      className="ml-0.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-semibold tabular-nums"
                      style={{
                        backgroundColor: "var(--brand-on-primary, #FFFFFF)",
                        color: "var(--brand-primary, #0070D5)",
                      }}
                    >
                      {itemCount}
                    </span>
                  ) : null}
                </button>
              </div>
            ) : null}
          </aside>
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
