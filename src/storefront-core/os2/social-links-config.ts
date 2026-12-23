import { sanitizeStorefrontUrl } from "@/src/templates/os2-normalizer";
import type { OS2SettingSchema } from "@/src/templates/os2.types";

export type SocialPlatformId =
  | "instagram"
  | "whatsapp"
  | "twitter"
  | "facebook"
  | "tiktok"
  | "linkedin";

export interface SocialPlatformMeta {
  id: SocialPlatformId;
  settingKey: string;
  label: string;
  placeholder: string;
}

export const SOCIAL_PLATFORM_METAS: readonly SocialPlatformMeta[] = [
  {
    id: "instagram",
    settingKey: "socialInstagram",
    label: "Instagram",
    placeholder: "https://instagram.com/yourstore",
  },
  {
    id: "whatsapp",
    settingKey: "socialWhatsapp",
    label: "WhatsApp",
    placeholder: "https://wa.me/2348000000000",
  },
  {
    id: "twitter",
    settingKey: "socialTwitter",
    label: "X (Twitter)",
    placeholder: "https://x.com/yourstore",
  },
  {
    id: "facebook",
    settingKey: "socialFacebook",
    label: "Facebook",
    placeholder: "https://facebook.com/yourstore",
  },
  {
    id: "tiktok",
    settingKey: "socialTiktok",
    label: "TikTok",
    placeholder: "https://tiktok.com/@yourstore",
  },
  {
    id: "linkedin",
    settingKey: "socialLinkedin",
    label: "LinkedIn",
    placeholder: "https://linkedin.com/company/yourstore",
  },
] as const;

export function buildSocialLinkOS2Settings(): OS2SettingSchema[] {
  return [
    {
      id: "showSocials",
      type: "checkbox",
      label: "Show social links",
      default: true,
    },
    ...SOCIAL_PLATFORM_METAS.map(
      (p): OS2SettingSchema => ({
        id: p.settingKey,
        type: "url",
        label: `${p.label} URL`,
        placeholder: p.placeholder,
        default: "",
      }),
    ),
  ];
}

export function resolveSocialPlatformHref(
  platformId: SocialPlatformId,
  settingVal: unknown,
  storeVal: unknown,
): string {
  const raw =
    typeof settingVal === "string" && settingVal.trim()
      ? settingVal.trim()
      : typeof storeVal === "string" && storeVal.trim()
        ? storeVal.trim()
        : "";
  if (!raw) return "";

  if (platformId === "whatsapp" && !/^https?:\/\//i.test(raw)) {
    const digits = raw.replace(/\D/g, "");
    if (digits.length >= 7) {
      return sanitizeStorefrontUrl(`https://wa.me/${digits}`, "");
    }
  }

  return sanitizeStorefrontUrl(raw, "");
}
