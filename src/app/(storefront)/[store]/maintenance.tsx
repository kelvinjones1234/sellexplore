import Image from "next/image";
import {
  DEFAULT_STOREFRONT_SURFACE_COPY,
  type StorefrontSurfaceCopy,
} from "@/src/templates/storefront-surface-settings";

interface MaintenancePageProps {
  storeName: string;
  logo: string | null;
  contactEmail: string | null;
  phone: string | null;
  message?: string | null;
  themeStyles: Record<string, string>;
  surfaceCopy?: Partial<StorefrontSurfaceCopy>;
}

export default function MaintenancePage({
  storeName,
  logo,
  contactEmail,
  phone,
  message,
  themeStyles,
  surfaceCopy: surfaceCopyProp,
}: MaintenancePageProps) {
  const contact = contactEmail || phone;
  const copy = { ...DEFAULT_STOREFRONT_SURFACE_COPY, ...surfaceCopyProp };

  return (
    <div
      style={themeStyles}
      className="template-light min-h-screen flex flex-col items-center justify-center px-6 py-16 bg-[var(--color-bg-primary)] text-[var(--color-text-primary)] font-sans antialiased"
    >
      <div className="flex flex-col items-center text-center max-w-md">
        <div className="relative w-16 h-16 mb-8 animate-fade-in">
          {logo ? (
            <Image
              src={logo}
              alt={storeName}
              fill
              className="object-contain"
              sizes="64px"
            />
          ) : (
            <div
              className="w-full h-full rounded-2xl flex items-center justify-center text-white font-semibold text-xl"
              style={{ backgroundColor: themeStyles["--color-brand-primary"] }}
            >
              {storeName.charAt(0).toUpperCase()}
            </div>
          )}
        </div>

        <h1 className="text-2xl font-semibold tracking-tight text-[var(--color-text-primary)]">
          {copy.maintenanceHeading}
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-[var(--color-text-secondary)]">
          {message ? (
            message
          ) : (
            <>
              <span className="font-medium text-[var(--color-text-primary)]">
                {storeName}
              </span>{" "}
              is temporarily undergoing maintenance. Please check back shortly.
            </>
          )}
        </p>

        {contact && (
          <p className="mt-6 text-xs text-[var(--color-text-secondary)]">
            {copy.maintenanceContactPrefix}{" "}
            <span className="font-medium text-[var(--color-brand-primary)]">
              {contact}
            </span>
          </p>
        )}

        <div className="mt-10 flex items-center gap-2 text-xs text-[var(--color-text-muted)]">
          <span
            className="w-1.5 h-1.5 rounded-full animate-pulse"
            style={{ backgroundColor: themeStyles["--color-brand-primary"] }}
          />
          {copy.maintenanceStatusBadge}
        </div>
      </div>

      <style>{`
        @keyframes fadeIn {
          from {
            opacity: 0;
            transform: translateY(8px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .animate-fade-in {
          animation: fadeIn 0.6s cubic-bezier(0.23, 1, 0.32, 1) both;
        }
      `}</style>
    </div>
  );
}
