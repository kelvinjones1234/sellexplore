import type { Metadata } from "next";
import { NOINDEX_ROBOTS } from "@/src/lib/seo/config";

export const metadata: Metadata = {
  robots: NOINDEX_ROBOTS,
};

export default function SellerRootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return <>{children}</>;
}
