"use client";

import React, { useEffect, useState } from "react";
import { ShoppingBagIcon } from "@/src/components/icons";
import { DESIGN_WIDTH, HERO_TYPE_SCALE } from "@/src/storefront-core/design-constants";
import {
  MobileLayoutStyles,
  normalizeBackgroundAnimation,
  paddingYClass,
} from "@/src/storefront-core/layout-utils";
import {
  extractOverlayProps,
  renderOverlay,
} from "@/src/storefront-core/overlay-presets";
import {
  canvasToLayoutShape,
  OS2CanvasButton,
  OS2CanvasText,
} from "@/src/storefront-core/os2/canvas-primitives";
import {
  OS2ImageEditBadge,
  useOS2ImageEditTrigger,
} from "@/src/storefront-core/os2/editable-image";
import type { OS2SectionRenderProps } from "@/src/templates/os2.types";

const ALIGN_MAP = {
  start: {
    mobile: {
      container: "items-start text-left",
      button: "items-start",
      margin: "mr-auto",
    },
    desktop: {
      container: "@md:items-start @md:text-left",
      button: "@md:items-center @md:justify-start",
      margin: "@md:mr-auto",
    },
  },
  left: {
    mobile: {
      container: "items-start text-left",
      button: "items-start",
      margin: "mr-auto",
    },
    desktop: {
      container: "@md:items-start @md:text-left",
      button: "@md:items-center @md:justify-start",
      margin: "@md:mr-auto",
    },
  },
  center: {
    mobile: {
      container: "items-center text-center",
      button: "items-center",
      margin: "mx-auto",
    },
    desktop: {
      container: "@md:items-center @md:text-center",
      button: "@md:items-center @md:justify-center",
      margin: "@md:mx-auto",
    },
  },
  right: {
    mobile: {
      container: "items-end text-right",
      button: "items-end",
      margin: "ml-auto",
    },
    desktop: {
      container: "@md:items-end @md:text-right",
      button: "@md:items-center @md:justify-end",
      margin: "@md:ml-auto",
    },
  },
  end: {
    mobile: {
      container: "items-end text-right",
      button: "items-end",
      margin: "ml-auto",
    },
    desktop: {
      container: "@md:items-end @md:text-right",
      button: "@md:items-center @md:justify-end",
      margin: "@md:ml-auto",
    },
  },
} as const;

const DEFAULT_HERO_BG =
  "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&q=80&w=1600";

export function HeroBannerSection({
  sectionId,
  scope,
  settings,
  canvas,
  storeSlug,
  isDesignMode,
}: OS2SectionRenderProps) {
  const { invScale, isActiveImageTarget, openImageEditor } =
    useOS2ImageEditTrigger({
      scope,
      sectionId,
      settingKey: "backgroundImages",
      label: "Hero Background",
      mode: "multi",
      maxImages: 3,
      allowAnimation: true,
      fallbackUrl: DEFAULT_HERO_BG,
    });
  const height =
    typeof settings.height === "string" && settings.height
      ? settings.height
      : "h-[85vh] min-h-[500px]";
  const paddingY =
    typeof settings.paddingY === "string" ? settings.paddingY : "normal";
  const rawPosition = settings.position ?? "start";
  const posConfig: { desktop?: string; mobile?: string } =
    typeof rawPosition === "string"
      ? { desktop: rawPosition }
      : typeof rawPosition === "object" && rawPosition !== null
        ? (rawPosition as { desktop?: string; mobile?: string })
        : { desktop: "start" };
  const dKey = (
    posConfig.desktop && posConfig.desktop in ALIGN_MAP
      ? posConfig.desktop
      : "left"
  ) as keyof typeof ALIGN_MAP;
  const mKey = (
    posConfig.mobile && posConfig.mobile in ALIGN_MAP ? posConfig.mobile : dKey
  ) as keyof typeof ALIGN_MAP;

  const containerAlign = `${ALIGN_MAP[mKey].mobile.container} ${ALIGN_MAP[dKey].desktop.container}`;
  const buttonAlign = `${ALIGN_MAP[mKey].mobile.button} ${ALIGN_MAP[dKey].desktop.button}`;
  const textMargin = `${ALIGN_MAP[mKey].mobile.margin} ${ALIGN_MAP[dKey].desktop.margin}`;

  const images =
    Array.isArray(settings.backgroundImages) &&
    settings.backgroundImages.length > 0
      ? (settings.backgroundImages as string[])
      : typeof settings.backgroundImage === "string" && settings.backgroundImage
        ? [settings.backgroundImage]
        : [DEFAULT_HERO_BG];

  const animationStyle = normalizeBackgroundAnimation(
    settings.backgroundAnimation,
    "crossfade",
  );
  const heroBgColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor
      ? settings.backgroundColor
      : undefined;
  const heroHeadline =
    typeof settings.headline === "string" && settings.headline.trim()
      ? settings.headline.trim()
      : "Elevate Your Lifestyle";
  const heroSubheading =
    typeof settings.subheading === "string" && settings.subheading.trim()
      ? settings.subheading.trim()
      : "Experience the perfect blend of style and quality with our curated essentials.";
  const primaryCtaLabel =
    typeof settings.primaryCtaLabel === "string" && settings.primaryCtaLabel.trim()
      ? settings.primaryCtaLabel.trim()
      : "Shop Collection";
  const primaryCtaHref =
    typeof settings.primaryCtaHref === "string" && settings.primaryCtaHref.trim()
      ? settings.primaryCtaHref.trim()
      : "/categories";
  const showSecondaryCta = settings.showSecondaryCta !== false;
  const secondaryCtaLabel =
    typeof settings.secondaryCtaLabel === "string" && settings.secondaryCtaLabel.trim()
      ? settings.secondaryCtaLabel.trim()
      : "Learn More";
  const secondaryCtaHref =
    typeof settings.secondaryCtaHref === "string" && settings.secondaryCtaHref.trim()
      ? settings.secondaryCtaHref.trim()
      : "/about";
  const heroOverlay = extractOverlayProps(settings, {
    defaultStyle: "frosted-glass",
    defaultOpacity: 55,
    defaultBlur: 8,
  });

  const [currentIndex, setCurrentIndex] = useState(0);
  const safeIndex = images.length > 0 ? currentIndex % images.length : 0;

  useEffect(() => {
    if (images.length <= 1 || animationStyle === "none") return;
    const timer = setInterval(
      () => setCurrentIndex((prev) => (prev + 1) % images.length),
      5000,
    );
    return () => clearInterval(timer);
  }, [images.length, animationStyle]);

  const headlineId = `${sectionId}-headline`;
  const subheadingId = `${sectionId}-subheading`;
  const btn1Id = `${sectionId}-button-1`;
  const btn2Id = `${sectionId}-button-2`;
  const layout = canvasToLayoutShape(canvas);

  return (
    <section
      data-os2-image-trigger={isDesignMode ? "true" : undefined}
      onClick={isDesignMode ? (e) => openImageEditor(e, true) : undefined}
      style={heroBgColor ? { backgroundColor: heroBgColor } : undefined}
      className={`group/os2img relative w-full ${height} overflow-hidden @container ${
        isDesignMode ? "cursor-pointer" : ""
      } ${
        isActiveImageTarget ? "ring-2 ring-[#BC5633] ring-inset" : ""
      } ${
        images.length > 0
          ? "bg-black text-white"
          : "bg-[var(--color-bg-surface)] text-[var(--color-text-primary)]"
      }`}
    >
      {isDesignMode && (
        <OS2ImageEditBadge
          position="top-right"
          hasImage={images.length > 0}
          isActive={isActiveImageTarget}
          invScale={invScale}
          onClick={(e) => openImageEditor(e, false)}
        />
      )}
      <div className="absolute inset-0 z-0 pointer-events-none">
        {images.length > 0 && (
          <div className="absolute inset-0 bg-black">
            {images.map((img, idx) => {
              const isActive = idx === safeIndex;
              const isKenBurns = animationStyle === "ken-burns";
              return (
                <img
                  key={`${img}-${idx}`}
                  src={img}
                  alt={`Hero ${idx + 1}`}
                  decoding="async"
                  className="absolute inset-0 object-cover w-full h-full"
                  style={{
                    opacity: isActive ? 1 : 0,
                    ...(isKenBurns
                      ? {
                          transform: isActive ? "scale(1.1)" : "scale(1)",
                          transition: "opacity 1s ease-in-out, transform 6s ease-out",
                        }
                      : {
                          transition: "opacity 1s ease-in-out",
                        }),
                    zIndex: isActive ? 1 : 0,
                  }}
                />
              );
            })}
          </div>
        )}
        {renderOverlay(heroOverlay, {
          brandColor: "var(--color-brand-primary, #BC5633)",
        })}
      </div>

      <div className="relative z-20 h-full w-full flex items-center justify-center overflow-hidden">
        <div
          className="@container flex flex-col justify-center"
          style={{
            width: "100%",
            maxWidth: DESIGN_WIDTH,
            flexShrink: 0,
          }}
        >
          <div
            data-layout-frame="hero"
            className={`relative w-full max-w-[var(--layout-frame-width)] px-4 mx-auto flex flex-col justify-center ${paddingYClass(paddingY)} ${containerAlign} transition-[padding] duration-300`}
          >
            <div className="max-w-3xl w-full min-w-0 pointer-events-none">
              <div className={`mb-6 flex flex-col min-w-0 ${containerAlign} pointer-events-auto`}>
                <OS2CanvasText
                  id={headlineId}
                  canvas={canvas}
                  as="h1"
                  defaultText={heroHeadline}
                  className={`${HERO_TYPE_SCALE.headline} break-words max-w-full`}
                  style={{
                    color: "#f8fafc",
                    fontFamily: "var(--font-heading, inherit)",
                    fontWeight: "bold",
                  }}
                  defaults={{ fontWeight: "bold" }}
                  resizable={true}
                  minWidth={200}
                  maxWidth={900}
                />
              </div>
              <div className={`mb-[4rem] flex flex-col min-w-0 ${containerAlign} pointer-events-auto`}>
                <OS2CanvasText
                  id={subheadingId}
                  canvas={canvas}
                  as="p"
                  defaultText={heroSubheading}
                  className={`${HERO_TYPE_SCALE.subheading} ${textMargin} break-words max-w-full`}
                  style={{
                    color: "#cbd5e1",
                    fontFamily: "var(--font-body, inherit)",
                    fontWeight: "normal",
                  }}
                  defaults={{ fontWeight: "normal" }}
                  resizable={true}
                  minWidth={150}
                  maxWidth={700}
                />
              </div>
              <div
                className={`flex flex-col @md:flex-row @md:flex-wrap gap-4 @md:gap-5 ${buttonAlign} pointer-events-auto`}
              >
                <OS2CanvasButton
                  id={btn1Id}
                  canvas={canvas}
                  defaultText={primaryCtaLabel}
                  defaultHref={primaryCtaHref}
                  storeSlug={storeSlug}
                  defaultIconName="shopping-bag"
                  icon={<ShoppingBagIcon className="shrink-0 w-5 h-5" />}
                  iconPosition="left"
                  className="flex items-center justify-center gap-2 min-h-[44px] max-w-full px-6 @sm:px-10 py-3.5 @sm:py-4 rounded-full transition-[transform,box-shadow,background-color,color] duration-200 shadow-md pointer-events-auto"
                  style={{
                    color: "var(--co-brand-fg, #ffffff)",
                    backgroundColor: "var(--co-brand, var(--brand-primary, #f97316))",
                    fontFamily: "var(--font-body, inherit)",
                    fontWeight: "600",
                  }}
                  resizable={true}
                  minWidth={120}
                  maxWidth={400}
                />
                {showSecondaryCta && (
                  <OS2CanvasButton
                    id={btn2Id}
                    canvas={canvas}
                    defaultText={secondaryCtaLabel}
                    defaultHref={secondaryCtaHref}
                    storeSlug={storeSlug}
                    className="flex items-center justify-center gap-2 min-h-[44px] max-w-full px-6 @sm:px-10 py-3.5 @sm:py-4 rounded-full transition-[transform,box-shadow,background-color,color] duration-200 shadow-md pointer-events-auto"
                    style={{
                      color: "var(--co-brand-fg, #ffffff)",
                      backgroundColor: "var(--co-brand, var(--brand-primary, #f97316))",
                      fontFamily: "var(--font-body, inherit)",
                      fontWeight: "600",
                    }}
                    resizable={true}
                    minWidth={120}
                    maxWidth={400}
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {!isDesignMode && (
        <MobileLayoutStyles
          layout={layout}
          ids={[headlineId, subheadingId, btn1Id, btn2Id]}
        />
      )}
    </section>
  );
}
