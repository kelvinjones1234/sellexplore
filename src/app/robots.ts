import type { MetadataRoute } from "next";
import { getApexUrl } from "@/src/lib/site";

export default function robots(): MetadataRoute.Robots {
  const apexUrl = getApexUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/dashboard",
          "/admin",
          "/onboarding",
          "/api",
          "/signin",
          "/signup",
          "/password-recovery",
        ],
      },
    ],
    sitemap: `${apexUrl}/sitemap.xml`,
  };
}
