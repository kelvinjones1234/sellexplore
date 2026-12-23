"use client";

import React from "react";
import {
  InstagramIcon,
  LinkedinIcon,
  MessageCircleIcon,
  TwitterIcon,
} from "@/src/components/icons";
import {
  buildSocialLinkOS2Settings,
  resolveSocialPlatformHref,
  SOCIAL_PLATFORM_METAS,
  type SocialPlatformId,
  type SocialPlatformMeta,
} from "./social-links-config";
import type { StorefrontStoreData } from "@/src/templates/template.types";

export { buildSocialLinkOS2Settings, resolveSocialPlatformHref };
export type { SocialPlatformId, SocialPlatformMeta };

function FacebookGlyph({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
    </svg>
  );
}

function TikTokGlyph({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5" />
    </svg>
  );
}

export interface SocialPlatformDef extends SocialPlatformMeta {
  Icon: React.ComponentType<{ className?: string }>;
}

const PLATFORM_ICONS: Record<
  SocialPlatformId,
  React.ComponentType<{ className?: string }>
> = {
  instagram: InstagramIcon,
  whatsapp: MessageCircleIcon,
  twitter: TwitterIcon,
  facebook: FacebookGlyph,
  tiktok: TikTokGlyph,
  linkedin: LinkedinIcon,
};

export const SOCIAL_PLATFORMS: readonly SocialPlatformDef[] =
  SOCIAL_PLATFORM_METAS.map((meta) => ({
    ...meta,
    Icon: PLATFORM_ICONS[meta.id],
  }));

export interface StorefrontSocialLinksProps {
  settings: Record<string, unknown>;
  storeData: StorefrontStoreData;
  isDesignMode?: boolean;
  className?: string;
  iconClassName?: string;
  linkClassName?: string;
}

export function StorefrontSocialLinks({
  settings,
  storeData,
  isDesignMode = false,
  className = "flex items-center gap-2",
  iconClassName = "w-[18px] h-[18px]",
  linkClassName = "min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-full hover:opacity-75 active:scale-[0.96] transition-[opacity,transform,color] duration-150",
}: StorefrontSocialLinksProps) {
  if (settings.showSocials === false) return null;

  const storeSocials =
    storeData.socialLinks &&
    typeof storeData.socialLinks === "object" &&
    !Array.isArray(storeData.socialLinks)
      ? (storeData.socialLinks as Record<string, unknown>)
      : undefined;

  const configured = SOCIAL_PLATFORMS.map((platform) => ({
    ...platform,
    href: resolveSocialPlatformHref(
      platform.id,
      settings[platform.settingKey],
      storeSocials?.[platform.id],
    ),
  })).filter((entry) => entry.href.length > 0);

  if (!isDesignMode) {
    if (configured.length === 0) return null;
    return (
      <div className={className}>
        {configured.map(({ id, label, href, Icon }) => (
          <a
            key={id}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={label}
            className={linkClassName}
          >
            <Icon className={iconClassName} />
          </a>
        ))}
      </div>
    );
  }

  const previewItems =
    configured.length > 0
      ? configured
      : SOCIAL_PLATFORMS.filter(
          (p) =>
            p.id === "instagram" || p.id === "whatsapp" || p.id === "twitter",
        ).map((p) => ({ ...p, href: "" }));

  return (
    <div className={className}>
      {previewItems.map(({ id, label, href, Icon }) => (
        <span
          key={id}
          title={
            href ? `${label}: ${href}` : `Add ${label} URL in Footer settings`
          }
          aria-label={label}
          className={`${linkClassName} cursor-default ${href ? "" : "opacity-55"}`}
        >
          <Icon className={iconClassName} />
        </span>
      ))}
    </div>
  );
}
