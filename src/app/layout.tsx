// src/app/layout.tsx
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Inter, DM_Sans } from "next/font/google";

import { Providers } from "../context/Providers";
import { ToastProvider } from "../context/ToastContext";

export const metadata: Metadata = {
};

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-dmsans" });

export const viewport: Viewport = {
  // ... your viewport stays the same
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html 
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${dmSans.variable}`}
      itemScope
      itemType="https://schema.org/WebSite"
    >
      <head>
        <link rel="dns-prefetch" href="https://www.google-analytics.com" />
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