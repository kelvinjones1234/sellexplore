// src/app/layout.tsx
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Inter, DM_Sans, Plus_Jakarta_Sans } from "next/font/google";

import { Providers } from "../context/Providers";
import { ToastProvider } from "../context/ToastContext";

function siteUrl(): string {
  const domain = process.env.NEXT_PUBLIC_SITE_DOMAIN || "sellexplore.com";
  return domain.startsWith("http") ? domain : `https://${domain}`;
}

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: "SellExplore | Sell Online Without a Website",
    template: "%s | SellExplore",
  },
  description:
    "Create a free online store in minutes. Sell to customers across Nigeria with payment links, order tracking, and built-in delivery.",
  applicationName: "SellExplore",
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    siteName: "SellExplore",
    title: "SellExplore | Sell Online Without a Website",
    description:
      "Create a free online store in minutes. Sell to customers across Nigeria with payment links, order tracking, and built-in delivery.",
  },
};

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-dmsans" });
const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  weight: ["500", "600", "700"],
});

export const viewport: Viewport = {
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
      itemScope
      itemType="https://schema.org/WebSite"
    >
      <head>
        <link rel="dns-prefetch" href="https://www.google-analytics.com" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;500;600;700;800;900&family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body
        itemScope
        itemType="https://schema.org/WebPage"
        className="font-inter"
        suppressHydrationWarning
      >
        {/* Providers is a Client Component, making it safe to run Contexts */}
        <Providers>
          <ToastProvider>
            {children}
          </ToastProvider>
        </Providers>
      </body>
    </html>
  );
}