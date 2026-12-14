import type { MetadataRoute } from "next";
import { RIFF_BRAND_ASSETS, RIFF_BRAND_COLORS } from "@/src/lib/brand/logo";
import { LEGAL_NAME, SITE_NAME } from "@/src/lib/seo/config";
import { ROOT_META_DESCRIPTION } from "@/src/lib/seo/metadata";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${LEGAL_NAME} — Instant Storefronts & Wholesale`,
    short_name: SITE_NAME,
    description: ROOT_META_DESCRIPTION,
    start_url: "/",
    display: "standalone",
    background_color: "#f2f4f5",
    theme_color: RIFF_BRAND_COLORS.orange,
    icons: [
      {
        src: RIFF_BRAND_ASSETS.icon192,
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: RIFF_BRAND_ASSETS.icon512,
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: RIFF_BRAND_ASSETS.iconMaskable192,
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: RIFF_BRAND_ASSETS.iconMaskable512,
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: RIFF_BRAND_ASSETS.iconSvg,
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
