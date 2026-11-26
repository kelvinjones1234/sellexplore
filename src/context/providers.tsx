// src/context/Providers.tsx
"use client";

import { SessionProvider } from "next-auth/react";
import { CartProvider } from "./cart-context";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider refetchOnWindowFocus={false}>
      {/* ThemeProvider has been removed from here */}
      <CartProvider>{children}</CartProvider>
    </SessionProvider>
  );
}
