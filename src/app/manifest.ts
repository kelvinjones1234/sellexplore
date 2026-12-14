import type { MetadataRoute } from "next";
import { LEGAL_NAME, SITE_NAME } from "@/src/lib/seo/config";
import { ROOT_META_DESCRIPTION } from "@/src/lib/seo/metadata";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${LEGAL_NAME} — Instant Storefronts & Wholesale`,
    short_name: SITE_NAME,
    description: ROOT_META_DESCRIPTION,
    start_url: "/",
    display: "standalone",
    background_color: "#130e30",
    theme_color: "#130e30",
    icons: [
      {
        src: "/favicon.png",
        sizes: "any",
        type: "image/png",
      },
    ],
  };
}
