// src/app/layout.tsx
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Inter, DM_Sans, Plus_Jakarta_Sans } from "next/font/google";

import { Providers } from "../context/providers";
import { ToastProvider } from "../context/toast-context";

import {
  canonicalUrl,
  INDEX_ROBOTS,
  SITE_NAME,
  SITE_URL,
} from "../lib/seo/config";
import {
  buildFallbackOgImage,
  DEFAULT_OG_IMAGE_PATH,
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
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_NG",
    url: canonicalUrl("/"),
    title: ROOT_TITLE_DEFAULT,
    description: ROOT_META_DESCRIPTION,
    images: [defaultOgImage],
  },
  twitter: {
    card: "summary_large_image",
    title: ROOT_TITLE_DEFAULT,
    description: ROOT_META_DESCRIPTION,
    images: [canonicalUrl(DEFAULT_OG_IMAGE_PATH)],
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
  themeColor: "#130e30",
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
