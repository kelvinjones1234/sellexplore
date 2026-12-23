"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MenuIcon, SearchIcon, XIcon } from "@/src/components/icons";
import { RegistryIcon } from "@/src/builder/registry-icon";
import { useOptionalStorefrontCheckout } from "@/src/components/checkout/StorefrontCheckoutProvider";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import { RIFF_BRAND_ASSETS } from "@/src/lib/brand/logo";
import { buildProductPath } from "@/src/lib/site";
import { mapProduct } from "@/src/storefront-core/catalog";
import { formatNaira } from "@/src/storefront-core/product";
import { MobileLayoutStyles } from "@/src/storefront-core/layout-utils";
import {
  canvasToLayoutShape,
  OS2CanvasButton,
  OS2CanvasIcon,
  OS2CanvasText,
} from "@/src/storefront-core/os2/canvas-primitives";
import { OS2EditableImage } from "@/src/storefront-core/os2/editable-image";
import { useOS2Editor } from "@/src/storefront-core/os2/editor-context";
import type { StoreCatalogData } from "@/src/actions/store-catalog.actions";
import type {
  OS2CanvasLayoutOverlay,
  OS2Scope,
  OS2SectionRenderProps,
} from "@/src/templates/os2.types";

export function AnnouncementBarSection({
  sectionId,
  settings,
  canvas,
  storeSlug,
}: OS2SectionRenderProps) {
  const { isDesignMode, onNavigateInEditor } = useOS2Editor();
  const resolveHref = useStorefrontHref(storeSlug);
  const messages = useMemo(() => {
    const list = [settings.text, settings.text2, settings.text3]
      .filter((m): m is string => typeof m === "string" && m.trim().length > 0)
      .map((m) => m.trim());
    return list.length > 0
      ? list
      : ["Free shipping on qualifying orders this week"];
  }, [settings.text, settings.text2, settings.text3]);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (isDesignMode || messages.length <= 1) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % messages.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [isDesignMode, messages.length]);

  const currentMessage = messages[index % messages.length];
  const linkHref =
    typeof settings.linkHref === "string" && settings.linkHref.trim()
      ? settings.linkHref.trim()
      : "";
  const iconName =
    typeof settings.icon === "string" && settings.icon && settings.icon !== "none"
      ? settings.icon
      : "";
  const padClass =
    settings.paddingY === "spacious"
      ? "py-3.5"
      : settings.paddingY === "normal"
        ? "py-2.5"
        : "py-2";
  const backgroundColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor
      ? settings.backgroundColor
      : "var(--brand-text, #0F0E0D)";
  const textColor =
    typeof settings.textColor === "string" && settings.textColor
      ? settings.textColor
      : "var(--brand-bg, #FFFFFF)";
  const textNodeId = `${sectionId}-text`;

  const content = (
    <span className="inline-flex items-center gap-2 max-w-full min-w-0">
      {iconName ? (
        <RegistryIcon name={iconName} className="w-3.5 h-3.5 shrink-0" strokeWidth={1.8} />
      ) : null}
      <OS2CanvasText
        id={textNodeId}
        canvas={canvas}
        as="span"
        label="Announcement"
        defaultText={currentMessage}
        display="inline-block"
        resizable={false}
        movable={false}
        className="text-[11px] @sm:text-xs font-medium tracking-[-0.01em] truncate whitespace-nowrap"
        style={{ color: textColor }}
      />
    </span>
  );

  return (
    <div
      className={`w-full min-w-0 overflow-hidden px-4 text-center flex items-center justify-center ${padClass}`}
      style={{ backgroundColor, color: textColor }}
    >
      {isDesignMode ? (
        content
      ) : linkHref ? (
        <Link
          href={resolveHref(linkHref)}
          onClick={(e) => {
            if (isDesignMode) {
              e.preventDefault();
              onNavigateInEditor?.(linkHref);
            }
          }}
          className="hover:opacity-85 transition-opacity inline-flex items-center max-w-full"
        >
          {content}
        </Link>
      ) : (
        content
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

interface NavItem {
  label: string;
  href: string;
  disabled?: boolean;
}

function EditableNavLink({
  label,
  index,
  scope,
  sectionId,
  textColor,
}: {
  label: string;
  index: number;
  scope: OS2Scope;
  sectionId: string;
  textColor: string;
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
    <span
      ref={spanRef}
      contentEditable={isEditing}
      suppressContentEditableWarning
      data-os2-inline-editing={isEditing ? "true" : undefined}
      title={
        isEditing
          ? undefined
          : "Click to select navbar · Double-click to rename link"
      }
      onClick={(e) => {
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
      onBlur={(e) => {
        if (isEditing) commit(e.currentTarget.textContent ?? "");
      }}
      onKeyDown={(e) => {
        if (!isEditing) return;
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          if (spanRef.current) spanRef.current.textContent = label;
          setIsEditing(false);
        } else if (e.key === "Enter") {
          e.preventDefault();
          e.stopPropagation();
          e.currentTarget.blur();
        }
      }}
      style={{ color: textColor }}
      className={`font-medium text-sm whitespace-nowrap select-none rounded-sm ${
        isEditing
          ? "outline-2 outline-dashed outline-[#BC5633] outline-offset-2 cursor-text select-text px-1"
          : "cursor-pointer hover:text-[#BC5633]"
      }`}
    >
      {label}
    </span>
  );
}

const Logo: React.FC<{
  sectionId: string;
  scope: OS2Scope;
  brandNodeId: string;
  canvas?: OS2CanvasLayoutOverlay;
  storeName: string;
  logoUrl?: string;
  fallbackLogoUrl?: string;
  logoHeight?: number;
  brandDisplay: "auto" | "logo-and-text" | "text-only";
  textColor: string;
  isBuilder?: boolean;
  storeSlug?: string;
}> = ({
  sectionId,
  scope,
  brandNodeId,
  canvas,
  storeName,
  logoUrl,
  fallbackLogoUrl,
  logoHeight = 40,
  brandDisplay,
  textColor,
  isBuilder = false,
  storeSlug,
}) => {
  const resolveHref = useStorefrontHref(storeSlug);
  const showLogoImg = Boolean(logoUrl) && brandDisplay !== "text-only";
  const showBrandText =
    !logoUrl ||
    brandDisplay === "logo-and-text" ||
    brandDisplay === "text-only";

  const logoContent = (
    <>
      {showLogoImg && logoUrl ? (
        <OS2EditableImage
          variant="logo"
          scope={scope}
          sectionId={sectionId}
          settingKey="logoUrl"
          label="Store Logo"
          fallbackUrl={fallbackLogoUrl}
          hint="Overrides your Store Settings logo for this theme."
          src={logoUrl}
          alt={`${storeName} Logo`}
          imgClassName="max-h-[calc(var(--navbar-height,64px)-12px)] w-auto object-contain shrink-0"
          imgStyle={{ height: `${logoHeight}px` }}
          onError={(e) => {
            if (e.currentTarget.dataset.fallbackApplied) return;
            e.currentTarget.dataset.fallbackApplied = "true";
            e.currentTarget.src = RIFF_BRAND_ASSETS.logoOrangeSvg;
          }}
        />
      ) : null}
      {showBrandText ? (
        <OS2CanvasText
          id={brandNodeId}
          canvas={canvas}
          as="span"
          label="Brand Name"
          defaultText={storeName}
          display="inline-block"
          resizable={false}
          movable={false}
          className="font-heading text-lg font-semibold tracking-tight whitespace-nowrap truncate max-w-[160px] @sm:max-w-[260px] @md:max-w-none"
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

  if (isBuilder) {
    return (
      <div className="flex items-center gap-2 cursor-default select-none min-w-0">
        {logoContent}
      </div>
    );
  }

  return (
    <Link href={resolveHref("/")} className="flex items-center gap-2 cursor-pointer min-w-0">
      {logoContent}
    </Link>
  );
};

const CartButton: React.FC<{
  count?: number;
  cartIconId: string;
  canvas?: OS2CanvasLayoutOverlay;
}> = ({ count = 0, cartIconId, canvas }) => {
  const checkout = useOptionalStorefrontCheckout();
  return (
    <button
      type="button"
      onClick={() => checkout?.openCart()}
      className="relative ml-1 rounded-lg inline-flex items-center justify-center hover:text-[var(--color-brand-primary)] transition-colors cursor-pointer"
      aria-label="Open cart"
    >
      <OS2CanvasIcon
        id={cartIconId}
        canvas={canvas}
        defaultIcon="shopping-cart"
        label="Cart Icon"
        defaultSize={20}
        defaultPadding={8}
        defaultBorderRadius="8px"
        movable={false}
        resizable={false}
      />
      {count > 0 && (
        <span
          className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 text-[10px] font-semibold tabular-nums rounded-full flex items-center justify-center pointer-events-none"
          style={{
            backgroundColor: "var(--co-brand, var(--color-brand-primary))",
            color: "var(--co-brand-fg, var(--color-on-brand, #ffffff))",
          }}
        >
          {count}
        </span>
      )}
    </button>
  );
};

const MobileNavbar: React.FC<{
  isOpen: boolean;
  toggleMenu: () => void;
  navItems: NavItem[];
  backgroundColor: string;
  textColor: string;
  borderColor: string;
  menuTitle?: string;
  storeSlug?: string;
}> = ({
  isOpen,
  toggleMenu,
  navItems,
  backgroundColor,
  textColor,
  borderColor,
  menuTitle = "Navigation",
  storeSlug,
}) => {
  const resolveHref = useStorefrontHref(storeSlug);
  return (
    <div
      className={`fixed z-[999] inset-0 transition-[opacity,visibility] duration-300 ${
        isOpen ? "visible opacity-100" : "invisible opacity-0"
      }`}
    >
      <div
        className="absolute inset-0 bg-[#0F0E0D] opacity-55"
        onClick={toggleMenu}
      />
      <div
        style={{
          backgroundColor,
          color: textColor,
          borderColor,
        }}
        className={`absolute top-0 right-0 h-full w-80 max-w-[85vw] border-l shadow-2xl transform transition-transform duration-300 ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex flex-col h-full">
          <div
            style={{ borderColor }}
            className="flex items-center justify-between pt-[1.6rem] pb-3 px-5 border-b"
          >
            <h2 className="text-sm font-semibold opacity-80">{menuTitle}</h2>
            <button
              type="button"
              onClick={toggleMenu}
              style={{ borderColor }}
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full border transition"
              aria-label="Close navigation menu"
            >
              <XIcon className="w-[18px] h-[18px]" />
            </button>
          </div>
          <nav className="flex-1 px-5 py-8 overflow-y-auto">
            <ul className="space-y-5">
              {navItems.map(({ label, href, disabled }, idx) => (
                <li key={`${href}-${idx}`}>
                  <Link
                    href={resolveHref(href)}
                    aria-disabled={disabled ? "true" : "false"}
                    onClick={(e) => {
                      if (disabled) e.preventDefault();
                      else toggleMenu();
                    }}
                    className={`block font-semibold text-sm hover:text-[var(--color-brand-primary)] transition-colors ${
                      disabled ? "opacity-40 cursor-not-allowed" : ""
                    }`}
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </div>
  );
};

const Nav: React.FC<{
  sectionId: string;
  scope: OS2Scope;
  canvas?: OS2CanvasLayoutOverlay;
  storeName: string;
  logoUrl?: string;
  fallbackLogoUrl?: string;
  logoHeight?: number;
  toggleMobileMenu: () => void;
  isSearchOpen: boolean;
  setIsSearchOpen: (val: boolean) => void;
  searchPlaceholder?: string;
  catalog?: StoreCatalogData | null;
  navItems: NavItem[];
  navGap?: string;
  cartCount: number;
  navAlignment: "left" | "center" | "right";
  brandDisplay: "auto" | "logo-and-text" | "text-only";
  showSearch: boolean;
  showCart: boolean;
  showCta: boolean;
  backgroundColor: string;
  textColor: string;
  borderRadius: string;
  isBuilder?: boolean;
  storeSlug?: string;
}> = ({
  sectionId,
  scope,
  canvas,
  storeName,
  logoUrl,
  fallbackLogoUrl,
  logoHeight = 40,
  toggleMobileMenu,
  isSearchOpen,
  setIsSearchOpen,
  searchPlaceholder = "Search products...",
  catalog,
  navItems,
  navGap = "normal",
  cartCount,
  navAlignment,
  brandDisplay,
  showSearch,
  showCart,
  showCta,
  backgroundColor,
  textColor,
  borderRadius,
  isBuilder = false,
  storeSlug,
}) => {
  const searchRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const resolveHref = useStorefrontHref(storeSlug);
  const [searchQuery, setSearchQuery] = useState("");

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || !catalog?.products?.length) return [];
    return catalog.products
      .map(mapProduct)
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.category ?? "").toLowerCase().includes(q),
      )
      .slice(0, 6);
  }, [catalog, searchQuery]);

  const navGapClass =
    navGap === "compact"
      ? "space-x-5"
      : navGap === "spacious"
        ? "space-x-10"
        : "space-x-8";

  const brandNodeId = `${sectionId}-brand`;
  const searchIconId = `${sectionId}-search-icon`;
  const cartIconId = `${sectionId}-cart-icon`;
  const ctaId = `${sectionId}-cta`;

  const justifyNavClass =
    navAlignment === "left"
      ? "justify-start @lg:pl-8"
      : navAlignment === "right"
        ? "justify-end @lg:pr-8"
        : "justify-center";

  return (
    <div
      className="relative flex items-center justify-between w-full px-4 @sm:px-6 gap-3"
      style={{ height: "var(--navbar-height, 64px)", color: textColor }}
    >
      <div
        aria-hidden={isSearchOpen || undefined}
        className={`min-w-0 flex-1 @md:flex-initial transition-opacity duration-150 ${
          isSearchOpen ? "opacity-0 pointer-events-none" : "opacity-100"
        }`}
      >
        <Logo
          sectionId={sectionId}
          scope={scope}
          brandNodeId={brandNodeId}
          canvas={canvas}
          storeName={storeName}
          logoUrl={logoUrl}
          fallbackLogoUrl={fallbackLogoUrl}
          logoHeight={logoHeight}
          brandDisplay={brandDisplay}
          textColor={textColor}
          isBuilder={isBuilder}
          storeSlug={storeSlug}
        />
      </div>

      <nav
        aria-hidden={isSearchOpen || undefined}
        className={`hidden @md:flex flex-1 ${justifyNavClass} items-center ${navGapClass} transition-opacity duration-150 ${
          isSearchOpen ? "opacity-0 pointer-events-none" : "opacity-100"
        }`}
      >
        {navItems.map(({ label, href }, idx) =>
          isBuilder ? (
            <EditableNavLink
              key={`${href}-${idx}`}
              label={label}
              index={idx}
              scope={scope}
              sectionId={sectionId}
              textColor={textColor}
            />
          ) : (
            <Link
              key={`${href}-${idx}`}
              href={resolveHref(href)}
              style={{ color: textColor }}
              className="hover:text-[var(--color-brand-primary)] font-medium text-sm transition-colors whitespace-nowrap"
            >
              {label}
            </Link>
          ),
        )}
      </nav>

      <div
        className={`flex items-center flex-shrink-0 transition-[opacity,transform] duration-150 ${
          isSearchOpen
            ? "opacity-0 pointer-events-none translate-x-4"
            : "opacity-100 translate-x-0"
        }`}
      >
        {isBuilder ? (
          <>
            {showSearch && (
              <div className="inline-flex items-center">
                <OS2CanvasIcon
                  id={searchIconId}
                  canvas={canvas}
                  defaultIcon="search"
                  label="Search Icon"
                  defaultSize={20}
                  defaultPadding={8}
                  defaultBorderRadius="8px"
                  movable={false}
                  resizable={false}
                />
              </div>
            )}

            {showCart && (
              <div className="ml-1 inline-flex items-center">
                <OS2CanvasIcon
                  id={cartIconId}
                  canvas={canvas}
                  defaultIcon="shopping-cart"
                  label="Cart Icon"
                  defaultSize={20}
                  defaultPadding={8}
                  defaultBorderRadius="8px"
                  movable={false}
                  resizable={false}
                />
              </div>
            )}

            {showCta && (
              <div className="hidden @sm:inline-flex items-center ml-2">
                <OS2CanvasButton
                  id={ctaId}
                  canvas={canvas}
                  defaultText="Shop Now"
                  defaultHref="/categories"
                  storeSlug={storeSlug}
                  defaultIconName="arrow-right"
                  defaultIconSize={15}
                  iconPosition="right"
                  movable={false}
                  resizable={false}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold shrink-0"
                  style={{
                    backgroundColor: "var(--co-brand, var(--color-brand-primary, #f97316))",
                    color: "var(--co-brand-fg, var(--color-on-brand, #ffffff))",
                    fontFamily: "var(--font-body, inherit)",
                    fontWeight: "600",
                  }}
                />
              </div>
            )}

            <span
              aria-hidden="true"
              className="@md:hidden ml-1 p-2 rounded-lg cursor-default select-none"
              style={{ color: textColor }}
            >
              <MenuIcon className="w-5 h-5" />
            </span>
          </>
        ) : (
          <>
            {showSearch && (
              <button
                type="button"
                aria-label="Open search"
                onClick={() => setIsSearchOpen(true)}
                className="rounded-lg inline-flex items-center justify-center hover:text-[var(--color-brand-primary)] transition-colors cursor-pointer"
              >
                <OS2CanvasIcon
                  id={searchIconId}
                  canvas={canvas}
                  defaultIcon="search"
                  label="Search Icon"
                  defaultSize={20}
                  defaultPadding={8}
                  defaultBorderRadius="8px"
                  movable={false}
                  resizable={false}
                />
              </button>
            )}

            {showCart && (
              <CartButton
                count={cartCount}
                cartIconId={cartIconId}
                canvas={canvas}
              />
            )}

            {showCta && (
              <div className="hidden @sm:inline-flex items-center ml-2">
                <OS2CanvasButton
                  id={ctaId}
                  canvas={canvas}
                  defaultText="Shop Now"
                  defaultHref="/categories"
                  storeSlug={storeSlug}
                  defaultIconName="arrow-right"
                  defaultIconSize={15}
                  iconPosition="right"
                  movable={false}
                  resizable={false}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold shrink-0"
                  style={{
                    backgroundColor: "var(--co-brand, var(--color-brand-primary, #f97316))",
                    color: "var(--co-brand-fg, var(--color-on-brand, #ffffff))",
                    fontFamily: "var(--font-body, inherit)",
                    fontWeight: "600",
                  }}
                />
              </div>
            )}

            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={toggleMobileMenu}
              style={{ color: textColor }}
              className="@md:hidden ml-1 min-w-[44px] min-h-[44px] inline-flex items-center justify-center hover:text-[var(--color-brand-primary)] rounded-lg transition-colors"
            >
              <MenuIcon className="w-5 h-5" />
            </button>
          </>
        )}
      </div>

      {!isBuilder && showSearch && isSearchOpen && (
        <div
          ref={searchRef}
          style={{ backgroundColor, color: textColor, borderRadius }}
          className="absolute inset-0 z-50 flex items-center px-4 @sm:px-6"
        >
          <form
            className="flex items-center w-full gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const q = searchQuery.trim();
              setIsSearchOpen(false);
              router.push(
                resolveHref(q ? `/categories?q=${encodeURIComponent(q)}` : "/categories"),
              );
            }}
          >
            <SearchIcon className="opacity-60 shrink-0 w-[18px] h-[18px]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setIsSearchOpen(false);
                  setSearchQuery("");
                }
              }}
              onBlur={() => setTimeout(() => setIsSearchOpen(false), 180)}
              style={{ color: textColor }}
              className="w-full bg-transparent border-none outline-none text-base @sm:text-sm placeholder:opacity-55 py-2"
            />
            {searchQuery ? (
              <button
                type="button"
                aria-label="Clear search"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setSearchQuery("")}
                className="text-xs font-medium opacity-70 hover:opacity-100 px-2"
              >
                Clear
              </button>
            ) : null}
            <button
              type="button"
              aria-label="Close search"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setIsSearchOpen(false);
                setSearchQuery("");
              }}
              className="p-1.5 rounded-full opacity-75 hover:opacity-100 transition-opacity"
            >
              <XIcon className="w-[18px] h-[18px]" />
            </button>
          </form>

          {searchQuery.trim().length > 0 && (
            <div
              onMouseDown={(e) => e.preventDefault()}
              className="absolute left-0 right-0 top-full mt-2 rounded-2xl border border-[var(--brand-border,#e5e7eb)] bg-[var(--brand-surface,#ffffff)] text-[var(--brand-text,#1f2937)] shadow-xl overflow-hidden z-50"
            >
              {searchResults.length > 0 ? (
                <ul className="divide-y divide-[var(--brand-border,#e5e7eb)] max-h-[60vh] overflow-y-auto">
                  {searchResults.map((item) => (
                    <li key={item.id}>
                      <Link
                        href={resolveHref(
                          item.slug ? buildProductPath(item.slug) : "/categories",
                        )}
                        onClick={() => {
                          setIsSearchOpen(false);
                          setSearchQuery("");
                        }}
                        className="flex items-center gap-3 px-4 py-2.5 hover:bg-[var(--brand-surface-hover,#f1f5f9)] transition-colors"
                      >
                        <div className="w-10 h-10 rounded-lg overflow-hidden bg-[var(--brand-surface-subtle,#f2f4f5)] shrink-0">
                          {item.image ? (
                            <img
                              src={item.image}
                              alt={item.name}
                              className="w-full h-full object-cover"
                            />
                          ) : null}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium truncate">{item.name}</p>
                          <p className="text-xs text-[var(--brand-text-muted,#6b7280)] tabular-nums">
                            {formatNaira(item.discount_price ?? item.price)}
                          </p>
                        </div>
                      </Link>
                    </li>
                  ))}
                  <li>
                    <Link
                      href={resolveHref(
                        `/categories?q=${encodeURIComponent(searchQuery.trim())}`,
                      )}
                      onClick={() => {
                        setIsSearchOpen(false);
                        setSearchQuery("");
                      }}
                      className="block px-4 py-2.5 text-center text-xs font-semibold text-[var(--color-brand-primary,#f97316)] hover:bg-[var(--brand-surface-hover,#f1f5f9)] transition-colors"
                    >
                      View all results for &ldquo;{searchQuery.trim()}&rdquo;
                    </Link>
                  </li>
                </ul>
              ) : (
                <p className="px-4 py-5 text-center text-sm text-[var(--brand-text-muted,#6b7280)]">
                  No products matching &ldquo;{searchQuery.trim()}&rdquo;
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export function HeaderNavbarSection({
  sectionId,
  scope,
  settings,
  canvas,
  storeData,
  catalog,
  storeSlug,
  navigation,
  isDesignMode,
}: OS2SectionRenderProps) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const checkout = useOptionalStorefrontCheckout();
  const {
    selectedTarget,
    hoveredTarget,
    canvasVisualScale = 1,
    onSelectTarget,
    onHoverTarget,
  } = useOS2Editor();

  const barStyle = settings.barStyle === "full" ? "full" : "floating";
  const backgroundColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor
      ? settings.backgroundColor
      : "var(--brand-bg, #ffffff)";
  const textColor =
    typeof settings.textColor === "string" && settings.textColor
      ? settings.textColor
      : "var(--brand-text, #1f2937)";
  const borderColor =
    typeof settings.borderColor === "string" && settings.borderColor
      ? settings.borderColor
      : "var(--brand-border, #e5e7eb)";
  const borderWidth =
    typeof settings.borderWidth === "string" && settings.borderWidth
      ? settings.borderWidth
      : "1px";
  const borderRadius =
    barStyle === "full"
      ? "0px"
      : typeof settings.borderRadius === "string" && settings.borderRadius
        ? settings.borderRadius
        : "9999px";
  const navAlignment =
    settings.navAlignment === "left" || settings.navAlignment === "right"
      ? settings.navAlignment
      : "center";
  const brandDisplay =
    settings.brandDisplay === "logo-and-text" ||
    settings.brandDisplay === "text-only"
      ? settings.brandDisplay
      : "auto";
  const showSearch = settings.showSearch !== false;
  const showCart = settings.showCart !== false;
  const showCta = settings.showCta === true;
  const isSticky = settings.sticky !== false;
  const logoHeight =
    typeof settings.logoHeight === "number" && Number.isFinite(settings.logoHeight)
      ? Math.min(56, Math.max(24, settings.logoHeight))
      : 40;
  const navGap = typeof settings.navGap === "string" ? settings.navGap : "normal";
  const searchPlaceholder =
    typeof settings.searchPlaceholder === "string" && settings.searchPlaceholder.trim()
      ? settings.searchPlaceholder.trim()
      : "Search products...";
  const mobileMenuTitle =
    typeof settings.mobileMenuTitle === "string" && settings.mobileMenuTitle.trim()
      ? settings.mobileMenuTitle.trim()
      : "Navigation";

  const cartCount = isDesignMode ? 0 : (checkout?.itemCount ?? 0);
  const storeName = storeData.store_name || "My Store";
  const storeLogo =
    typeof storeData.logo === "string" && storeData.logo.trim()
      ? storeData.logo.trim()
      : RIFF_BRAND_ASSETS.logoOrangeSvg;
  const customLogoUrl =
    typeof settings.logoUrl === "string" && settings.logoUrl.trim()
      ? settings.logoUrl.trim()
      : "";
  const effectiveLogoUrl = customLogoUrl || storeLogo;
  const navItems: NavItem[] =
    navigation.length > 0
      ? navigation
      : [
          { label: "Home", href: "/" },
          { label: "Categories", href: "/categories" },
          { label: "About", href: "/about" },
        ];

  const isSelected =
    isDesignMode &&
    selectedTarget?.scope === scope &&
    selectedTarget?.sectionId === sectionId;
  const isHovered =
    isDesignMode &&
    hoveredTarget?.scope === scope &&
    hoveredTarget?.sectionId === sectionId;
  const invScale =
    1 / Math.max(0.3, Math.min(2, canvasVisualScale || 1));

  const toggleMobileMenu = () => setIsMobileMenuOpen((prev) => !prev);
  const layout = canvasToLayoutShape(canvas);

  return (
    <>
      <div
        className={`${isDesignMode ? "absolute" : isSticky ? "fixed" : "relative"} left-0 w-full z-50 flex justify-center pointer-events-none @container ${
          barStyle === "floating" ? "px-4 @md:px-8" : "px-0"
        }`}
        style={{ top: isSticky || isDesignMode ? "var(--preview-banner-height, 0px)" : undefined }}
      >
        <header
          data-section-id={sectionId}
          data-os2-section={`${scope}:${sectionId}`}
          onMouseEnter={
            isDesignMode ? () => onHoverTarget?.({ scope, sectionId }) : undefined
          }
          onMouseLeave={
            isDesignMode ? () => onHoverTarget?.(null) : undefined
          }
          onClick={
            isDesignMode
              ? (e) => {
                  e.stopPropagation();
                  onSelectTarget?.({ scope, sectionId });
                }
              : undefined
          }
          style={{
            backgroundColor,
            color: textColor,
            borderRadius,
            ...(barStyle === "full"
              ? {
                  borderTop: "none",
                  borderLeft: "none",
                  borderRight: "none",
                  borderBottom:
                    borderWidth !== "0px"
                      ? `${borderWidth} solid ${borderColor}`
                      : "none",
                }
              : borderWidth !== "0px"
                ? { border: `${borderWidth} solid ${borderColor}` }
                : { border: "none" }),
          }}
          className={`relative w-full ${
            barStyle === "floating"
              ? "mt-4 @md:mt-6 max-w-[var(--layout-frame-width)] shadow-sm"
              : "mt-0 max-w-none shadow-xs"
          } ${isDesignMode || (showSearch && isSearchOpen) ? "overflow-visible" : "overflow-hidden"} transition-[box-shadow] pointer-events-auto ${
            isDesignMode
              ? isSelected
                ? "ring-2 ring-[#BC5633] ring-inset cursor-pointer"
                : isHovered
                  ? "ring-1 ring-[#332F2D] ring-inset cursor-pointer"
                  : "hover:ring-1 hover:ring-[#332F2D] cursor-pointer"
              : ""
          }`}
        >
          {isDesignMode && (isSelected || isHovered) && (
            <div
              onClick={(e) => e.stopPropagation()}
              style={{ transform: `scale(${invScale})` }}
              className={`absolute ${
                barStyle === "floating" ? "-top-3 left-5" : "top-2 left-2"
              } z-40 origin-top-left inline-flex items-center gap-1 rounded-full text-white px-2 py-0.5 shadow-sm border pointer-events-none ${
                isSelected
                  ? "bg-[#BC5633] border-[#A34828]"
                  : "bg-[#0F0E0D] border-[#332F2D]"
              }`}
            >
              <span className="text-[10.5px] font-semibold tracking-[-0.01em] whitespace-nowrap">
                Navigation Bar
              </span>
            </div>
          )}

          <Nav
            sectionId={sectionId}
            scope={scope}
            canvas={canvas}
            storeName={storeName}
            logoUrl={effectiveLogoUrl}
            fallbackLogoUrl={storeLogo}
            logoHeight={logoHeight}
            toggleMobileMenu={toggleMobileMenu}
            isSearchOpen={isSearchOpen}
            setIsSearchOpen={setIsSearchOpen}
            searchPlaceholder={searchPlaceholder}
            catalog={catalog}
            navItems={navItems}
            navGap={navGap}
            cartCount={cartCount}
            navAlignment={navAlignment}
            brandDisplay={brandDisplay}
            showSearch={showSearch}
            showCart={showCart}
            showCta={showCta}
            backgroundColor={backgroundColor}
            textColor={textColor}
            borderRadius={borderRadius}
            isBuilder={isDesignMode}
            storeSlug={storeSlug}
          />
        </header>
      </div>
      {!isDesignMode && (
        <>
          <MobileNavbar
            isOpen={isMobileMenuOpen}
            toggleMenu={toggleMobileMenu}
            navItems={navItems}
            backgroundColor={backgroundColor}
            textColor={textColor}
            borderColor={borderColor}
            menuTitle={mobileMenuTitle}
            storeSlug={storeSlug}
          />
          <MobileLayoutStyles
            layout={layout}
            ids={[
              `${sectionId}-brand`,
              `${sectionId}-search-icon`,
              `${sectionId}-cart-icon`,
              `${sectionId}-cta`,
            ]}
          />
        </>
      )}
    </>
  );
}
