import Sidebar from "./components/DesktopSidebar";
import DashboardNavbar from "./components/navbar/DashboardNavbar";
import { PublicThemeProvider } from "@/src/context/PublicThemeProvider"; // Update path/name if you renamed it

export default function PrivateLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <PublicThemeProvider>
      <div className="flex h-screen bg-[var(--color-bg-primary)] text-[var(--color-text-primary)]">
        {/* Sidebar */}
        <div className="hidden md:flex w-[220px] border-r border-[var(--color-border-strong)] bg-[var(--color-bg-surface)]">
          <Sidebar />
        </div>

        {/* Main content */}
        <main className="flex-1 flex flex-col min-w-0 overflow-hidden bg-[var(--color-bg-secondary)]">
          <DashboardNavbar />
          <hr className="border-[var(--color-border-strong)] shrink-0" />
          <div className="flex-1 overflow-auto">{children}</div>
        </main>
      </div>
    </PublicThemeProvider>
  );
}
