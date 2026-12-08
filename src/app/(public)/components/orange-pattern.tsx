import Image from "next/image";
import Link from "next/link";
import { ChevronRightIcon } from "@/src/components/icons";

const OrangePattern = () => {
  return (
    <section
      className="!mt-0 relative lg:-ml-24 lg:pl-24 py-14 sm:py-20 md:py-[96px]"
      style={{ backgroundColor: "var(--color-warm-sand)" }}
    >
      <div className="max-w-[1200px] mx-auto px-3 sm:px-6 lg:px-8">
        <div className="card-elevated p-5 sm:p-10 lg:p-12 grid grid-cols-[auto_1fr] md:grid-cols-12 md:grid-rows-[auto_auto] gap-x-3 gap-y-5 sm:gap-x-6 md:gap-x-10 md:gap-y-0 items-center">
          <div className="col-span-2 md:col-span-7 md:col-start-1 md:row-start-1 flex flex-col items-start text-left">
            <h2 className="type-display max-w-[920px] uppercase text-[clamp(1.75rem,1rem+3.5vw,3.75rem)] font-extrabold leading-[0.94] tracking-[-0.045em] text-[var(--color-hero-dark-orange)] text-balance">
              Launch your store in{" "}
              <span className="text-[var(--color-brand-primary)]">
                5 minutes
              </span>
            </h2>
            <p className="mt-3 sm:mt-4 type-body-lg max-w-[500px] text-[var(--color-slate-ink)]">
              Keep selling on WhatsApp, Instagram, and X — while SellExplore
              handles orders, payments, and stock.
            </p>
          </div>

          <Link
            href="/signup"
            className="col-start-1 row-start-2 justify-self-start md:col-span-7 md:col-start-1 md:row-start-2 md:self-start md:mt-5 btn-brand-pill h-11 sm:h-12 px-5 sm:px-6 type-body font-medium hover:bg-[var(--color-brand-hover)] inline-flex items-center justify-center gap-1.5 whitespace-nowrap group active:scale-[0.96] transition-[transform,background-color] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand-primary)] focus-visible:ring-offset-2"
          >
            <span>Start selling free</span>
            <ChevronRightIcon
              className="w-4 h-4 group-hover:translate-x-0.5 transition-transform duration-150"
              strokeWidth={2}
            />
          </Link>

          <div className="col-start-2 row-start-2 justify-self-end md:col-span-5 md:col-start-8 md:row-start-1 md:row-span-2 md:justify-self-center flex justify-center">
            <Image
              src="/patternimage.png"
              alt="SellExplore brand pattern"
              height={280}
              width={280}
              className="object-contain w-[100px] sm:w-[132px] md:w-full md:max-w-[260px] h-auto"
            />
          </div>
        </div>
      </div>
    </section>
  );
};

export default OrangePattern;
