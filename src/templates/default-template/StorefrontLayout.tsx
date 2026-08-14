import React from "react";
import NavbarUI from "./public/NavbarUI";

// ✅ Define the props this layout expects to receive
interface StorefrontLayoutProps {
  children: React.ReactNode;
  storeName: string;
  logoUrl?: string;
  navItems: { label: string; href: string }[];
}

export default function StorefrontLayout({
  children,
  storeName, 
  logoUrl, 
  navItems,
}: StorefrontLayoutProps) {
  return (
    <div className="flex-1 flex flex-col w-full relative">
      {/* ✅ Pass the received props into the Navbar */}
      <NavbarUI
        storeName={storeName}
        logoUrl={logoUrl}
        navItems={navItems}
      />
      
      {children}
    </div>
  );
} 