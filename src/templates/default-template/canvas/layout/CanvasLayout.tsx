"use client";
import React from "react";
import CanvasNavbar from "./CanvasNavbar";

export default function CanvasLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex-1 flex flex-col w-full relative">
      <CanvasNavbar />
      {children}
    </div>
  );
}
