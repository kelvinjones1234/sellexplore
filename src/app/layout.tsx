// src/app/layout.tsx
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Inter, DM_Sans, Plus_Jakarta_Sans } from "next/font/google";

import { Providers } from "../context/providers";
import { ToastProvider } from "../context/toast-context";

import {
  RIFF_BRAND_ASSETS,
  RIFF_BRAND_COLORS,
} from "../lib/brand/logo";
import {
  canonicalUrl,
  INDEX_ROBOTS,
  SITE_NAME,
  SITE_URL,
} from "../lib/seo/config";
import {
  buildFallbackOgImage,
  ROOT_META_DESCRIPTION,
  ROOT_TITLE_DEFAULT,
  ROOT_TITLE_TEMPLATE,
} from "../lib/seo/metadata";

const googleVerification = process.env.GOOGLE_SITE_VERIFICATION?.trim();
const bingVerification = process.env.BING_SITE_VERIFICATION?.trim();

const verification: Metadata["verification"] | undefined =
  googleVerification || bingVerification
    ? {
        ...(googleVerification ? { google: googleVerification } : {}),
        ...(bingVerification
          ? { other: { "msvalidate.01": bingVerification } }
          : {}),
      }
    : undefined;

const defaultOgImage = buildFallbackOgImage(ROOT_TITLE_DEFAULT);

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: ROOT_TITLE_DEFAULT,
    template: ROOT_TITLE_TEMPLATE,
  },
  description: ROOT_META_DESCRIPTION,
  applicationName: SITE_NAME,
  robots: INDEX_ROBOTS,
  icons: {
    icon: [
      { url: RIFF_BRAND_ASSETS.iconSvg, type: "image/svg+xml" },
      { url: RIFF_BRAND_ASSETS.favicon48, sizes: "48x48", type: "image/png" },
      { url: RIFF_BRAND_ASSETS.favicon32, sizes: "32x32", type: "image/png" },
      { url: RIFF_BRAND_ASSETS.favicon16, sizes: "16x16", type: "image/png" },
      { url: RIFF_BRAND_ASSETS.icon192, sizes: "192x192", type: "image/png" },
    ],
    shortcut: [RIFF_BRAND_ASSETS.faviconIco],
    apple: [
      {
        url: RIFF_BRAND_ASSETS.appleTouchIcon,
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_NG",
    url: canonicalUrl("/"),
    title: ROOT_TITLE_DEFAULT,
    description: ROOT_META_DESCRIPTION,
    images: [{ ...defaultOgImage, type: "image/png" }],
  },
  twitter: {
    card: "summary_large_image",
    title: ROOT_TITLE_DEFAULT,
    description: ROOT_META_DESCRIPTION,
    images: [
      {
        url: canonicalUrl(RIFF_BRAND_ASSETS.twitterImage),
        width: 1200,
        height: 630,
        alt: ROOT_TITLE_DEFAULT,
      },
    ],
  },
  ...(verification ? { verification } : {}),
};

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-dmsans" });
const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
});

export const viewport: Viewport = {
  themeColor: RIFF_BRAND_COLORS.orange,
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${dmSans.variable} ${jakarta.variable}`}
    >
      <head>
        <link rel="dns-prefetch" href="https://www.google-analytics.com" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;500;600;700;800;900&family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-inter" suppressHydrationWarning>
        {/* Providers is a Client Component, making it safe to run Contexts */}
        <Providers>
          <ToastProvider>{children}</ToastProvider>
        </Providers>
      </body>
    </html>
  );
}
