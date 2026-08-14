import React from "react";

export default function DefaultThemeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex-1 flex flex-col w-full relative">
      {/* 
        This is now a clean canvas.  
        No Navbars, no Footers, no isPublic checks.
      */}
      {children}
    </div>
  );
}
