// src/app/(public)/layout.tsx
import PublicNavbar from "./components/PublicNavbar";
import { PublicThemeProvider } from "@/src/context/PublicThemeProvider"; // Adjust path if needed

export default function GeneralLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <PublicThemeProvider>
      <div className="min-h-screen flex flex-col">
        <header className="px-3 fixed w-full top-5 z-30">
          <PublicNavbar /> 
        </header>
        <main>{children}</main>
      </div>
    </PublicThemeProvider>
  );
}