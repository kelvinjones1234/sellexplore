// src/context/PublicThemeProvider.tsx
"use client";

import { ThemeProvider } from "next-themes";

export function PublicThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      {children}
    </ThemeProvider>
  );
}