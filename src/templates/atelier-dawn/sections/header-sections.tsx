"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { MenuIcon, XIcon } from "@/src/components/icons";
import { RegistryIcon } from "@/src/builder/registry-icon";
import { useOptionalStorefrontCheckout } from "@/src/components/checkout/StorefrontCheckoutProvider";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import { useOS2Editor } from "@/src/storefront-core/os2/editor-context";
import {
  OS2EditableButton,
  OS2EditableText,
} from "@/src/storefront-core/os2/editable-primitives";
import type { OS2Scope, OS2SectionRenderProps } from "@/src/templates/os2.types";

export function AnnouncementBarSection({
  settings,
  storeSlug,
}: OS2SectionRenderProps) {
  const { isDesignMode, onNavigateInEditor } = useOS2Editor();
  const resolveHref = useStorefrontHref(storeSlug);
  const text =
    typeof settings.text === "string" && settings.text.trim()
      ? settings.text
      : "Complimentary delivery on curated orders this week";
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

  const content = (
    <span className="text-[11px] @sm:text-xs font-medium tracking-[-0.01em] truncate">
      {text}
    </span>
  );

  return (
    <div
      className="w-full min-w-0 overflow-hidden py-2 px-4 text-center flex items-center justify-center"
      style={{ backgroundColor, color: textColor }}
    >
      {linkHref ? (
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
  storeData,
  storeSlug,
  navigation,
}: OS2SectionRenderProps) {
  const { isDesignMode, onNavigateInEditor, onSelectTarget } = useOS2Editor();
  const resolveHref = useStorefrontHref(storeSlug);
  const checkout = useOptionalStorefrontCheckout();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const sticky = settings.sticky !== false;
  const showLogo = settings.showLogo !== false;
  const showBrandText = settings.showBrandText !== false;
  const showCartButton = settings.showCartButton !== false;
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
  const ctaLabel =
    typeof settings.ctaLabel === "string" ? settings.ctaLabel.trim() : "";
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
  const logoUrl = typeof storeData.logo === "string" ? storeData.logo : "";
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

  return (
    <header
      className={`${sticky ? "sticky top-[var(--preview-banner-height,0px)] z-30" : "relative z-20"} w-full border-b border-[var(--brand-border,#e5e7eb)]`}
      style={{
        backgroundColor,
        color: textColor,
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

          <Link
            href={resolveHref("/")}
            onClick={(e) => {
              if (isDesignMode) {
                e.preventDefault();
                e.stopPropagation();
                onSelectTarget?.({ scope, sectionId });
                return;
              }
              setMobileMenuOpen(false);
            }}
            className="flex items-center gap-2 @sm:gap-2.5 min-w-0 flex-1 @md:flex-initial"
          >
            {showLogo && logoUrl ? (
              <img
                src={logoUrl}
                alt={brandLabel}
                className="w-8 h-8 object-cover shrink-0 outline outline-1 outline-[var(--brand-border,#e5e7eb)]"
                style={{ borderRadius: "var(--brand-radius, 0.75rem)" }}
              />
            ) : null}
            {showBrandText || (!showLogo || !logoUrl) ? (
              <OS2EditableText
                value={brandLabel}
                rawValue={
                  typeof settings.brandText === "string"
                    ? settings.brandText
                    : brandLabel
                }
                as="span"
                scope={scope}
                sectionId={sectionId}
                settingKey="brandText"
                className="text-base @sm:text-lg font-semibold tracking-[-0.03em] truncate block min-w-0"
                style={{ fontFamily: "var(--font-heading, inherit)" }}
              />
            ) : null}
          </Link>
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
          {ctaLabel ? (
            <OS2EditableButton
              label={ctaLabel}
              href={ctaHref}
              scope={scope}
              sectionId={sectionId}
              labelSettingKey="ctaLabel"
              defaultIconName={ctaIconName}
              defaultIconSize={14}
              className="hidden @sm:inline-flex items-center justify-center gap-1.5 h-9 px-3.5 text-xs font-semibold border border-[var(--brand-border-strong,#d1d5db)] hover:bg-[var(--brand-surface-hover,#f2f4f5)] active:scale-[0.96] transition-transform duration-150"
              style={{ borderRadius: "var(--brand-radius, 0.75rem)" }}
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
                backgroundColor: "var(--co-brand, var(--brand-primary, #bc5633))",
                color: "var(--co-brand-fg, var(--color-on-brand, #ffffff))",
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
    </header>
  );
}
