import Link from "next/link";
import { ArrowRightIcon } from "@/src/components/icons";

export interface LegalSection {
  id: string;
  title: string;
  paragraphs: readonly string[];
  bullets?: readonly string[];
}

export interface LegalPageShellProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  lastUpdated: string;
  sections: readonly LegalSection[];
  siblingLink: {
    label: string;
    href: string;
    description: string;
  };
}

export function LegalPageShell({
  eyebrow,
  title,
  subtitle,
  lastUpdated,
  sections,
  siblingLink,
}: LegalPageShellProps) {
  return (
    <div className="py-6 sm:py-12 lg:py-16">
      <div className="max-w-[1200px] mx-auto px-3 sm:px-6 lg:px-8">
        {/* Header */}
        <header className="max-w-[720px] mb-6 sm:mb-10">
          <div className="inline-flex items-center py-1.5 mb-3.5 sm:mb-4">
            
            <span className="text-[12px] font-medium tracking-[-0.014em] text-[var(--color-muted-gray)]">
              {eyebrow} · Updated {lastUpdated}
            </span>
          </div>

          <h1 className="text-[clamp(1.75rem,1.25rem+2vw,2.75rem)] font-semibold leading-[1.08] tracking-[-0.045em] text-[var(--color-ink-black)] text-balance">
            {title}
          </h1>

          <p className="mt-3 sm:mt-4 text-[14px] sm:text-[16px] leading-[1.55] tracking-[-0.015em] text-[var(--color-muted-gray)] text-pretty">
            {subtitle}
          </p>
        </header>

        {/* Mobile Quick Jump Rail (compact single-row horizontal scroll) */}
        <nav
          aria-label="Quick section jump"
          className="lg:hidden mb-5 -mx-3 px-3 overflow-x-auto no-scrollbar"
        >
          <div className="flex items-center gap-2 w-max">
            {sections.map((section, idx) => (
              <a
                key={section.id}
                href={`#${section.id}`}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-full bg-[var(--color-pure-white)] text-[12px] font-medium tracking-[-0.014em] text-[var(--color-slate-ink)] whitespace-nowrap active:scale-[0.96] transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand-primary)]"
              >
                <span className="text-[11px] tabular-nums text-[var(--color-muted-gray)]">
                  {String(idx + 1).padStart(2, "0")}
                </span>
                <span>{section.title}</span>
              </a>
            ))}
          </div>
        </nav>

        {/* Main Grid: Desktop Sticky Contents + Document */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-start">
          {/* Desktop Sticky Table of Contents */}
          <nav
            aria-label="Table of contents"
            className="hidden lg:block lg:col-span-4 lg:sticky lg:top-8 rounded-[24px] bg-[var(--color-pure-white)] p-6"
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--color-muted-gray)] mb-3">
              On this page
            </p>
            <ol className="space-y-1">
              {sections.map((section, idx) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="flex items-baseline gap-2.5 min-h-[38px] py-2 px-3 -mx-3 rounded-[12px] text-[13px] font-medium tracking-[-0.014em] text-[var(--color-slate-ink)] hover:bg-[var(--color-canvas-mist)] hover:text-[var(--color-ink-black)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand-primary)]"
                  >
                    <span className="text-[11px] tabular-nums text-[var(--color-muted-gray)] shrink-0">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <span className="truncate">{section.title}</span>
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          {/* Document Body */}
          <div className="lg:col-span-8 space-y-3 sm:space-y-4">
            <article className="space-y-7 sm:space-y-9">
              {sections.map((section, idx) => (
                <section
                  key={section.id}
                  id={section.id}
                  className="scroll-mt-8"
                >
                  <div className="flex items-baseline gap-2.5 mb-2.5 sm:mb-3">
                    <span className="text-[12px] font-semibold tabular-nums text-[var(--color-brand-primary)] shrink-0">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <h2 className="text-[16px] sm:text-[19px] font-semibold leading-[1.25] tracking-[-0.03em] text-[var(--color-ink-black)] text-balance">
                      {section.title}
                    </h2>
                  </div>

                  <div className="space-y-3 text-[14px] sm:text-[15px] leading-[1.62] tracking-[-0.015em] text-[var(--color-slate-ink)] text-pretty">
                    {section.paragraphs.map((paragraph, pIdx) => (
                      <p key={pIdx}>{paragraph}</p>
                    ))}
                  </div>

                  {section.bullets && section.bullets.length > 0 && (
                    <ul className="mt-3.5 space-y-2 pl-4 list-disc marker:text-[var(--color-brand-primary)] text-[14px] sm:text-[15px] leading-[1.58] tracking-[-0.015em] text-[var(--color-slate-ink)]">
                      {section.bullets.map((bullet, bIdx) => (
                        <li key={bIdx} className="pl-1 text-pretty">
                          {bullet}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              ))}
            </article>

            {/* Sibling Legal Link Card */}
            <div className="rounded-[20px] md:rounded-[28px] bg-[var(--color-pure-white)] p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[15px] sm:text-[16px] font-semibold tracking-[-0.02em] text-[var(--color-ink-black)]">
                  {siblingLink.label}
                </p>
                <p className="mt-1 text-[13px] sm:text-[14px] leading-[1.45] text-[var(--color-muted-gray)] text-pretty">
                  {siblingLink.description}
                </p>
              </div>
              <Link
                href={siblingLink.href}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-full bg-[var(--color-canvas-mist)] text-[13px] font-semibold tracking-[-0.014em] text-[var(--color-ink-black)] hover:bg-[#e6e9eb] active:scale-[0.96] transition-[background-color,transform] shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand-primary)]"
              >
                <span>Read {siblingLink.label}</span>
                <ArrowRightIcon className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
