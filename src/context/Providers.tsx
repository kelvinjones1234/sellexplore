// src/context/Providers.tsx
"use client";

import { SessionProvider } from "next-auth/react";
import { BookmarkProvider } from "./BookmarkContext";
import { CartProvider } from "./CartContext";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      {/* ThemeProvider has been removed from here */}
      <BookmarkProvider>
        <CartProvider>{children}</CartProvider>
      </BookmarkProvider>
    </SessionProvider>
  );
}