import React from "react";
import PublicNavbar from "./public-navbar";

// ✅ Define the props this layout expects to receive
interface StorefrontLayoutProps {
  children: React.ReactNode;
  storeName?: string;
  logoUrl?: string;
  navItems?: { label: string; href: string }[];
}

export default function StorefrontLayout({
  children,
  storeName = "My Store", 
  logoUrl, 
  navItems = [],
}: StorefrontLayoutProps) {
  return (
    <div className="flex-1 flex flex-col w-full relative">
      {/* ✅ Pass the received props into the Navbar */}
      <PublicNavbar
        storeName={storeName}
        logoUrl={logoUrl}
        navItems={navItems}
      />
      
      {children}
    </div>
  );
} 