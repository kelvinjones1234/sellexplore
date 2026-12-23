"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MenuIcon, SearchIcon, XIcon } from "@/src/components/icons";
import { RegistryIcon } from "@/src/builder/registry-icon";
import { useOptionalStorefrontCheckout } from "@/src/components/checkout/StorefrontCheckoutProvider";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import { RIFF_BRAND_ASSETS } from "@/src/lib/brand/logo";
import { mapProduct } from "@/src/storefront-core/catalog";
import { formatNaira } from "@/src/storefront-core/product";
import { MobileLayoutStyles } from "@/src/storefront-core/layout-utils";
import {
  canvasToLayoutShape,
  OS2CanvasButton,
  OS2CanvasText,
} from "@/src/storefront-core/os2/canvas-primitives";
import { OS2EditableImage } from "@/src/storefront-core/os2/editable-image";
import { useOS2Editor } from "@/src/storefront-core/os2/editor-context";
import type { OS2Scope, OS2SectionRenderProps } from "@/src/templates/os2.types";

export function AnnouncementBarSection({
  sectionId,
  settings,
  canvas,
  storeSlug,
}: OS2SectionRenderProps) {
  const { isDesignMode, onNavigateInEditor } = useOS2Editor();
  const resolveHref = useStorefrontHref(storeSlug);
  const messages = useMemo(() => {
    const first =
      typeof settings.text === "string" && settings.text.trim()
        ? settings.text.trim()
        : "Complimentary delivery on curated orders this week";
    const second = typeof settings.text2 === "string" ? settings.text2.trim() : "";
    const third = typeof settings.text3 === "string" ? settings.text3.trim() : "";
    return [first, second, third].filter((m) => m.length > 0);
  }, [settings.text, settings.text2, settings.text3]);

  const [activeIdx, setActiveIdx] = useState(0);
  useEffect(() => {
    if (isDesignMode || messages.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIdx((i) => (i + 1) % messages.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [isDesignMode, messages.length]);

  const safeIdx = activeIdx < messages.length ? activeIdx : 0;
  const text = messages[safeIdx];
  const linkHref =
    typeof settings.linkHref === "string" && settings.linkHref.trim()
      ? settings.linkHref.trim()
      : "";
  const backgroundColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor
      ? settings.backgroundColor
      : "var(--brand-text, #0F0E0D)";
  const textColor =
    typeof settings.textColor === "string" && settings.textColor
      ? settings.textColor
      : "var(--brand-bg, #FFFFFF)";
  const iconName =
    typeof settings.icon === "string" && settings.icon && settings.icon !== "none"
      ? settings.icon
      : "";
  const paddingYClass =
    settings.paddingY === "compact"
      ? "py-1.5"
      : settings.paddingY === "spacious"
        ? "py-3"
        : "py-2";

  const textNodeId = `${sectionId}-text`;
  const content = (
    <span className="inline-flex items-center gap-1.5 max-w-full">
      {iconName ? (
        <RegistryIcon
          name={iconName}
          fallback="sparkles"
          className="w-3.5 h-3.5 shrink-0"
          strokeWidth={1.75}
        />
      ) : null}
      <OS2CanvasText
        id={textNodeId}
        canvas={canvas}
        as="span"
        label="Announcement"
        defaultText={text}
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
      className={`w-full min-w-0 overflow-hidden ${paddingYClass} px-4 text-center flex items-center justify-center`}
      style={{ backgroundColor, color: textColor }}
    >
      {isDesignMode ? (
        <div className="inline-flex items-center max-w-full">{content}</div>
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

function AtelierEditableNavLink({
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
      title={
        isEditing
          ? undefined
          : "Click to select header · Double-click to rename link"
      }
      className="text-sm font-medium opacity-85 hover:opacity-100 transition-opacity"
    >
      <span
        ref={spanRef}
        contentEditable={isEditing}
        suppressContentEditableWarning
        data-os2-inline-editing={isEditing ? "true" : undefined}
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
        className={
          isEditing
            ? "outline-2 outline-dashed outline-[#BC5633] outline-offset-2 cursor-text select-text rounded-sm px-1"
            : ""
        }
      >
        {label}
      </span>
    </Link>
  );
}

export function HeaderNavbarSection({
  sectionId,
  scope,
  settings,
  canvas,
  storeData,
  storeSlug,
  navigation,
  catalog,
}: OS2SectionRenderProps) {
  const { isDesignMode, onNavigateInEditor } = useOS2Editor();
  const resolveHref = useStorefrontHref(storeSlug);
  const router = useRouter();
  const checkout = useOptionalStorefrontCheckout();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (searchOpen && !isDesignMode) {
      searchInputRef.current?.focus();
    }
  }, [searchOpen, isDesignMode]);

  useEffect(() => {
    if (!searchOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSearchOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [searchOpen]);

  const sticky = settings.sticky !== false;
  const showLogo = settings.showLogo !== false;
  const logoHeight =
    typeof settings.logoHeight === "number" &&
    Number.isFinite(settings.logoHeight)
      ? Math.min(56, Math.max(20, settings.logoHeight))
      : 32;
  const borderWidth =
    settings.borderWidth === "0px" || settings.borderWidth === "2px"
      ? settings.borderWidth
      : "1px";
  const showSearch = settings.showSearch !== false;
  const searchPlaceholder =
    typeof settings.searchPlaceholder === "string" &&
    settings.searchPlaceholder.trim()
      ? settings.searchPlaceholder.trim()
      : "Search products...";
  const showBrandText = settings.showBrandText === true;
  const showCartButton = settings.showCartButton !== false;
  const showCta = settings.showCta !== false;
  const navAlignment =
    settings.navAlignment === "left" || settings.navAlignment === "right"
      ? settings.navAlignment
      : "center";
  const backgroundColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor
      ? settings.backgroundColor
      : "var(--brand-bg, #ffffff)";
  const textColor =
    typeof settings.textColor === "string" && settings.textColor
      ? settings.textColor
      : "var(--brand-text, #0f0e0d)";
  const borderColor =
    typeof settings.borderColor === "string" && settings.borderColor
      ? settings.borderColor
      : undefined;
  const cartIconName =
    typeof settings.cartIcon === "string" && settings.cartIcon
      ? settings.cartIcon
      : "shopping-cart";
  const cartButtonRadius =
    typeof settings.cartButtonRadius === "string" && settings.cartButtonRadius
      ? settings.cartButtonRadius
      : "var(--brand-radius, 0.75rem)";
  const cartButtonBgColor =
    typeof settings.cartButtonBgColor === "string" &&
    settings.cartButtonBgColor.trim()
      ? settings.cartButtonBgColor.trim()
      : "var(--co-brand, var(--brand-primary, #bc5633))";
  const cartButtonTextColor =
    typeof settings.cartButtonTextColor === "string" &&
    settings.cartButtonTextColor.trim()
      ? settings.cartButtonTextColor.trim()
      : "var(--co-brand-fg, var(--color-on-brand, #ffffff))";
  const ctaLabel =
    showCta && typeof settings.ctaLabel === "string"
      ? settings.ctaLabel.trim()
      : "";

  const allProducts = useMemo(
    () => (catalog?.products ?? []).map(mapProduct),
    [catalog?.products],
  );

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return allProducts
      .filter((p) => {
        const nameMatch = p.name.toLowerCase().includes(q);
        const catMatch = (p.category ?? "").toLowerCase().includes(q);
        return nameMatch || catMatch;
      })
      .slice(0, 6);
  }, [allProducts, searchQuery]);
  const ctaHref =
    typeof settings.ctaHref === "string" && settings.ctaHref.trim()
      ? settings.ctaHref.trim()
      : "/categories";
  const ctaIconName =
    typeof settings.ctaIcon === "string" &&
    settings.ctaIcon &&
    settings.ctaIcon !== "none"
      ? settings.ctaIcon
      : undefined;

  const storeName = storeData.store_name || "My Store";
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
  const count = isDesignMode ? 0 : (checkout?.itemCount ?? 0);

  const navItems =
    navigation.length > 0
      ? navigation
      : [
          { label: "Home", href: "/" },
          { label: "Categories", href: "/categories" },
          { label: "About", href: "/about" },
        ];

  const handleNavClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    href: string,
  ) => {
    if (isDesignMode) {
      e.preventDefault();
      onNavigateInEditor?.(href);
    }
    setMobileMenuOpen(false);
  };

  const navAlignClass =
    navAlignment === "left"
      ? "flex-1 justify-start pl-4 @lg:pl-8"
      : navAlignment === "right"
        ? "flex-1 justify-end pr-4 @lg:pr-8"
        : "justify-center";

  const brandNodeId = `${sectionId}-brand`;
  const ctaNodeId = `${sectionId}-cta`;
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
          imgClassName="w-auto max-w-[160px] object-contain shrink-0"
          imgStyle={{
            height: `${logoHeight}px`,
            maxHeight: "calc(var(--navbar-height, 64px) - 12px)",
          }}
        />
      ) : null}
      {showBrandText || (!showLogo || !effectiveLogoUrl) ? (
        <OS2CanvasText
          id={brandNodeId}
          canvas={canvas}
          as="span"
          label="Brand Name"
          defaultText={brandLabel}
          display="inline-block"
          resizable={false}
          movable={false}
          className="text-base @sm:text-lg font-semibold tracking-[-0.03em] truncate block min-w-0 whitespace-nowrap"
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
    <header
      className={`${sticky && !isDesignMode ? "sticky top-[var(--preview-banner-height,0px)] z-30" : "relative z-20"} w-full border-[var(--brand-border,#e5e7eb)]`}
      style={{
        backgroundColor,
        color: textColor,
        borderBottomWidth: borderWidth,
        borderBottomStyle: borderWidth === "0px" ? "none" : "solid",
        ...(borderColor ? { borderColor } : {}),
      }}
    >
      <div
        className="mx-auto px-3 @sm:px-6 flex items-center justify-between gap-2 @sm:gap-4 min-w-0"
        style={{
          maxWidth: "var(--os2-container-max, 1200px)",
          minHeight: "var(--navbar-height, 64px)",
        }}
      >
        <div className="flex items-center gap-2 @sm:gap-2.5 min-w-0 flex-1 @md:flex-initial">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            className="@md:hidden min-w-[44px] min-h-[44px] -ml-1.5 rounded-full inline-flex items-center justify-center hover:bg-[var(--brand-surface-hover,#f2f4f5)] active:scale-[0.96] transition-transform shrink-0"
          >
            {mobileMenuOpen ? (
              <XIcon className="w-5 h-5" strokeWidth={1.6} />
            ) : (
              <MenuIcon className="w-5 h-5" strokeWidth={1.6} />
            )}
          </button>

          {isDesignMode ? (
            <div className="flex items-center gap-2 @sm:gap-2.5 min-w-0 flex-1 @md:flex-initial cursor-default select-none">
              {logoContent}
            </div>
          ) : (
            <Link
              href={resolveHref("/")}
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2 @sm:gap-2.5 min-w-0 flex-1 @md:flex-initial"
            >
              {logoContent}
            </Link>
          )}
        </div>

        <nav className={`hidden @md:flex items-center gap-6 ${navAlignClass}`}>
          {navItems.map((item, idx) =>
            isDesignMode ? (
              <AtelierEditableNavLink
                key={`${item.label}-${item.href}-${idx}`}
                label={item.label}
                resolvedHref={resolveHref(item.href)}
                index={idx}
                scope={scope}
                sectionId={sectionId}
              />
            ) : (
              <Link
                key={`${item.label}-${item.href}-${idx}`}
                href={resolveHref(item.href)}
                onClick={(e) => handleNavClick(e, item.href)}
                className="text-sm font-medium opacity-80 hover:opacity-100 transition-opacity whitespace-nowrap"
              >
                {item.label}
              </Link>
            ),
          )}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {showSearch ? (
            <button
              type="button"
              onClick={() => {
                if (!isDesignMode) {
                  setSearchOpen((prev) => !prev);
                  setMobileMenuOpen(false);
                }
              }}
              aria-label={searchOpen ? "Close search" : "Search products"}
              className="min-w-[44px] min-h-[44px] @sm:min-w-[38px] @sm:min-h-[38px] rounded-full inline-flex items-center justify-center hover:bg-[var(--brand-surface-hover,#f2f4f5)] active:scale-[0.96] transition-transform cursor-pointer shrink-0"
            >
              {searchOpen ? (
                <XIcon className="w-4 h-4" strokeWidth={1.75} />
              ) : (
                <SearchIcon className="w-4 h-4" strokeWidth={1.75} />
              )}
            </button>
          ) : null}

          {ctaLabel ? (
            <OS2CanvasButton
              id={ctaNodeId}
              canvas={canvas}
              label="Action Button"
              defaultText={ctaLabel}
              defaultHref={ctaHref}
              storeSlug={storeSlug}
              defaultIconName={ctaIconName}
              defaultIconSize={14}
              className="hidden @sm:inline-flex items-center justify-center gap-1.5 h-9 px-3.5 text-xs font-semibold border border-[var(--brand-border-strong,#d1d5db)] hover:bg-[var(--brand-surface-hover,#f2f4f5)] active:scale-[0.96] transition-transform duration-150"
              style={{
                borderRadius: "var(--brand-radius, 0.75rem)",
                color: textColor,
                fontWeight: "600",
              }}
              resizable={true}
              minWidth={80}
              maxWidth={260}
            />
          ) : null}

          {showCartButton ? (
            <button
              type="button"
              onClick={() => {
                if (!isDesignMode) {
                  checkout?.openCart();
                }
              }}
              aria-label="Open cart"
              className="inline-flex items-center justify-center gap-2 min-h-[44px] @sm:min-h-0 @sm:h-10 px-3.5 text-xs font-semibold active:scale-[0.96] transition-[opacity,transform] duration-150 hover:opacity-90 cursor-pointer shrink-0"
              style={{
                backgroundColor: cartButtonBgColor,
                color: cartButtonTextColor,
                borderRadius: cartButtonRadius,
              }}
            >
              {cartIconName !== "none" ? (
                <RegistryIcon
                  name={cartIconName}
                  fallback="shopping-cart"
                  className="w-4 h-4 shrink-0"
                  strokeWidth={1.75}
                />
              ) : null}
              <span className="tabular-nums">{count}</span>
            </button>
          ) : (
            <span className="w-4" />
          )}
        </div>
      </div>

      {searchOpen && !isDesignMode && (
        <div
          className="border-t border-[var(--brand-border,#e5e7eb)] px-3 @sm:px-6 py-3"
          style={{ backgroundColor }}
        >
          <div
            className="mx-auto space-y-2.5"
            style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const q = searchQuery.trim();
                setSearchOpen(false);
                router.push(
                  resolveHref(
                    q ? `/categories?q=${encodeURIComponent(q)}` : "/categories",
                  ),
                );
              }}
              className="flex items-center gap-2 border border-[var(--brand-border-strong,#d1d5db)] bg-[var(--brand-surface,#ffffff)] px-3 min-h-[44px]"
              style={{ borderRadius: "var(--brand-radius, 0.75rem)" }}
            >
              <SearchIcon className="w-4 h-4 opacity-55 shrink-0" />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="w-full bg-transparent text-base @sm:text-sm outline-none text-[var(--brand-text,#0f0e0d)]"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="text-xs font-medium opacity-70 hover:opacity-100 cursor-pointer shrink-0"
                >
                  Clear
                </button>
              ) : null}
            </form>

            {searchQuery.trim() && (
              <div className="divide-y divide-[var(--brand-border,#e5e7eb)] border border-[var(--brand-border,#e5e7eb)] bg-[var(--brand-surface,#ffffff)] text-[var(--brand-text,#0f0e0d)] overflow-hidden" style={{ borderRadius: "var(--brand-radius, 0.75rem)" }}>
                {searchResults.length > 0 ? (
                  <>
                    {searchResults.map((p) => (
                      <Link
                        key={p.id}
                        href={resolveHref(`/p/${p.slug || p.id}`)}
                        onClick={() => setSearchOpen(false)}
                        className="flex items-center gap-3 px-3 py-2.5 hover:bg-[var(--brand-surface-hover,#f2f4f5)] transition-colors"
                      >
                        {p.image ? (
                          <img
                            src={p.image}
                            alt={p.name}
                            className="w-10 h-10 object-cover rounded shrink-0 bg-[var(--brand-surface-subtle,#f2f4f5)]"
                          />
                        ) : (
                          <span className="w-10 h-10 rounded shrink-0 bg-[var(--brand-surface-subtle,#f2f4f5)]" />
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium truncate">
                            {p.name}
                          </span>
                          {p.category ? (
                            <span className="block text-[11px] opacity-60 truncate">
                              {p.category}
                            </span>
                          ) : null}
                        </span>
                        <span className="text-xs font-semibold tabular-nums shrink-0">
                          {formatNaira(p.discount_price ?? p.price)}
                        </span>
                      </Link>
                    ))}
                    <Link
                      href={resolveHref(
                        `/categories?q=${encodeURIComponent(searchQuery.trim())}`,
                      )}
                      onClick={() => setSearchOpen(false)}
                      className="block px-3 py-2.5 text-center text-xs font-semibold hover:bg-[var(--brand-surface-hover,#f2f4f5)]"
                      style={{ color: "var(--brand-primary, #bc5633)" }}
                    >
                      View all results for &ldquo;{searchQuery.trim()}&rdquo;
                    </Link>
                  </>
                ) : (
                  <p className="px-3 py-4 text-center text-xs opacity-65">
                    No products match &ldquo;{searchQuery.trim()}&rdquo;.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {mobileMenuOpen && (
        <div
          className="@md:hidden border-t border-[var(--brand-border,#e5e7eb)] px-3 py-3 space-y-1"
          style={borderColor ? { borderColor } : undefined}
        >
          {navItems.map((item, idx) => (
            <Link
              key={`mob-${item.label}-${item.href}-${idx}`}
              href={resolveHref(item.href)}
              onClick={(e) => handleNavClick(e, item.href)}
              className="flex items-center min-h-[44px] px-3 rounded-xl text-sm font-medium hover:bg-[var(--brand-surface-hover,#f2f4f5)]"
            >
              {item.label}
            </Link>
          ))}
        </div>
      )}
      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={[brandNodeId, ctaNodeId]}
        />
      )}
    </header>
  );
}
