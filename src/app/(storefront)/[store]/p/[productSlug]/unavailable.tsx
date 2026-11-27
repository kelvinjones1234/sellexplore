import Link from "next/link";
import { PackageIcon } from "@/src/components/icons";
import { getStoreUrl } from "@/src/lib/site";

interface ProductUnavailablePageProps {
  storeName: string;
  storeSlug: string;
}

export default function ProductUnavailablePage({
  storeName,
  storeSlug,
}: ProductUnavailablePageProps) {
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center px-6 py-16 bg-[#f2f4f5] text-[#0f0e0d] font-sans antialiased">
      <div className="w-full max-w-md rounded-[20px] bg-white border border-[rgba(15,14,13,0.08)] shadow-[0_4px_16px_rgba(15,14,13,0.05)] p-7 sm:p-8 text-center">
        <div className="w-12 h-12 rounded-full bg-[#fef2f2] border border-[rgba(200,50,50,0.22)] text-[#c83232] flex items-center justify-center mx-auto">
          <PackageIcon className="w-5 h-5" strokeWidth={1.75} />
        </div>

        <h1 className="mt-5 text-[20px] font-semibold tracking-[-0.03em] text-[#0f0e0d]">
          Product Unavailable
        </h1>

        <p className="mt-2 text-[14px] leading-[1.5] text-[#6e6a68]">
          This product from{" "}
          <span className="font-medium text-[#0f0e0d]">{storeName}</span> is
          currently unavailable on SellExplore.
        </p>

        <div className="mt-6 flex items-center justify-center gap-2.5 flex-wrap">
          <a
            href={getStoreUrl(storeSlug)}
            className="inline-flex items-center justify-center h-10 px-5 rounded-full bg-[#BC5633] hover:bg-[#A34828] text-white text-[13px] font-medium active:scale-[0.96] transition-[background-color,transform] duration-150"
          >
            Back to {storeName}
          </a>
          <Link
            href="/explore"
            className="inline-flex items-center justify-center h-10 px-5 rounded-full bg-white border border-[#ebebeb] hover:bg-[#f2f4f5] text-[#0f0e0d] text-[13px] font-medium active:scale-[0.96] transition-[background-color,transform] duration-150"
          >
            Explore marketplace
          </Link>
        </div>
      </div>
    </div>
  );
}
