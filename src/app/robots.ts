import type { MetadataRoute } from "next";
import {
  AI_SEARCH_USER_AGENTS,
  ROBOTS_DISALLOW_PATHS,
  SITE_URL,
} from "@/src/lib/seo/config";

export default function robots(): MetadataRoute.Robots {
  const disallow = [...ROBOTS_DISALLOW_PATHS];

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow,
      },
      ...AI_SEARCH_USER_AGENTS.map((userAgent) => ({
        userAgent,
        allow: "/",
        disallow,
      })),
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
