import Link from "next/link";
import { PackageIcon } from "@/src/components/icons";
import { getStoreUrl } from "@/src/lib/site";
import {
  DEFAULT_STOREFRONT_SURFACE_COPY,
  type StorefrontSurfaceCopy,
} from "@/src/templates/storefront-surface-settings";

interface ProductUnavailablePageProps {
  storeName: string;
  storeSlug: string;
  themeStyles?: Record<string, string>;
  surfaceCopy?: Partial<StorefrontSurfaceCopy>;
}

export default function ProductUnavailablePage({
  storeName,
  storeSlug,
  themeStyles,
  surfaceCopy: surfaceCopyProp,
}: ProductUnavailablePageProps) {
  const copy = { ...DEFAULT_STOREFRONT_SURFACE_COPY, ...surfaceCopyProp };

  return (
    <div
      style={themeStyles}
      className="min-h-[70vh] flex flex-col items-center justify-center px-6 py-16 bg-[var(--brand-bg,#f2f4f5)] text-[var(--brand-text,#0f0e0d)] font-sans antialiased"
    >
      <div className="w-full max-w-md rounded-[20px] bg-[var(--brand-surface,#ffffff)] border border-[var(--brand-border,rgba(15,14,13,0.08))] shadow-[0_4px_16px_rgba(15,14,13,0.05)] p-7 sm:p-8 text-center">
        <div className="w-12 h-12 rounded-full bg-[#fef2f2] border border-[rgba(200,50,50,0.22)] text-[#c83232] flex items-center justify-center mx-auto">
          <PackageIcon className="w-5 h-5" strokeWidth={1.75} />
        </div>

        <h1 className="mt-5 text-[20px] font-semibold tracking-[-0.03em] text-[var(--brand-text,#0f0e0d)]">
          {copy.unavailableHeading}
        </h1>

        <p className="mt-2 text-[14px] leading-[1.5] text-[var(--brand-text-secondary,#6e6a68)]">
          {copy.unavailableBody ? (
            copy.unavailableBody
          ) : (
            <>
              This product from{" "}
              <span className="font-medium text-[var(--brand-text,#0f0e0d)]">
                {storeName}
              </span>{" "}
              is currently unavailable on Riff.
            </>
          )}
        </p>

        <div className="mt-6 flex items-center justify-center gap-2.5 flex-wrap">
          <a
            href={getStoreUrl(storeSlug)}
            style={{
              backgroundColor: "var(--brand-primary, #BC5633)",
              color: "var(--brand-on-primary, #FFFFFF)",
            }}
            className="inline-flex items-center justify-center h-10 px-5 rounded-full hover:opacity-90 text-[13px] font-medium active:scale-[0.96] transition-[opacity,transform] duration-150"
          >
            Back to {storeName}
          </a>
          <Link
            href="/explore"
            className="inline-flex items-center justify-center h-10 px-5 rounded-full bg-[var(--brand-surface,#ffffff)] border border-[var(--brand-border,#ebebeb)] hover:opacity-85 text-[var(--brand-text,#0f0e0d)] text-[13px] font-medium active:scale-[0.96] transition-[opacity,transform] duration-150"
          >
            Explore marketplace
          </Link>
        </div>
      </div>
    </div>
  );
}
