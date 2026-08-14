import React from "react";
import NavbarCanvas from "./private/NavbarCanvas";

export default function BuilderLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex-1 flex flex-col w-full relative">
      <NavbarCanvas />
      {children}
    </div>
  );
}
