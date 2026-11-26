"use client";
import React from "react";
import PublicNavbar from "@/src/templates/default-template/storefront/layout/public-navbar";
import { useBuilderStore } from "@/src/builder/store/use-builder-store";

// The builder canvas renders the same storefront navbar as production, with
// navigation links and storefront drawers/modals disabled in builder mode so
// nothing inside the template preview navigates away or opens checkout UI.
export default function CanvasLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const storeName = useBuilderStore((state) => state.storeInfo.storeName);
  const logoUrl = useBuilderStore((state) => state.storeInfo.logo);
  const navigation = useBuilderStore((state) => state.navigation);
  const selectedSectionId = useBuilderStore((state) => state.selectedSectionId);
  const setSelectedSectionId = useBuilderStore(
    (state) => state.setSelectedSectionId,
  );
  const setSelectedBlockId = useBuilderStore(
    (state) => state.setSelectedBlockId,
  );
  const setIsEditingText = useBuilderStore((state) => state.setIsEditingText);

  return (
    <div className="flex-1 flex flex-col w-full relative">
      <PublicNavbar
        storeName={storeName || "My Store"}
        logoUrl={logoUrl || undefined}
        navItems={navigation}
        isBuilder={true}
        isBuilderSelected={selectedSectionId === "navbar-1"}
        onBuilderSelect={() => {
          setSelectedSectionId("navbar-1");
          setSelectedBlockId(null);
          setIsEditingText(false);
        }}
      />
      {children}
    </div>
  );
}