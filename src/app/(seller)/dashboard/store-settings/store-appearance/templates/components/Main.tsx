"use client";

import React, { useState, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, Loader2Icon } from "@/src/components/icons";
import FloatingLabelInput from "@/src/components/FloatingLabelInput";
import Link from "next/link";

// ── Types ──
interface Template {
  id: string;
  name: string;
  category: string;
  thumbnail: string;
  isPro?: boolean;
  isNew?: boolean;
}

interface Props {
  initialTemplates: Template[];
}

// ── Components ──
export default function TemplateGalleryClient({ initialTemplates }: Props) {
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");

  // Dynamically extract unique categories for the pills
  const uniqueCategories = useMemo(() => {
    const categories = new Set(initialTemplates.map((t) => t.category));
    return ["all", ...Array.from(categories)];
  }, [initialTemplates]);

  // Dynamically group templates for the carousel sections
  const groupedTemplates = useMemo(() => {
    const groups: Record<string, Template[]> = {};
    initialTemplates.forEach((t) => {
      if (!groups[t.category]) groups[t.category] = [];
      groups[t.category].push(t);
    });

    return Object.entries(groups).map(([categoryName, templates]) => ({
      id: categoryName,
      title: `${categoryName} Templates`,
      templates,
    }));
  }, [initialTemplates]);

  const filtered = query.trim()
    ? initialTemplates.filter(
        (t) =>
          t.name.toLowerCase().includes(query.toLowerCase()) ||
          t.category.toLowerCase().includes(query.toLowerCase()),
      )
    : null;

  return (
    <div className="min-h-screen bg-[var(--color-bg-secondary)]">
      <div className="store-settings sticky top-0 bg-[var(--color-bg-surface)] border-b border-[var(--color-border-default)] px-2 py-3 z-50">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
            <Link href="/dashboard/order">
              <span className="font-medium text-[var(--color-brand-primary)] hover:text-[var(--color-brand-hover)] transition-colors">
                Dashboard
              </span>
            </Link>
            <span>›</span>
            <span>Carts</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[var(--color-brand-primary)]">⚡</span>
            {/* <span className="text-sm font-medium">Quick Actions</span> */}
            <ChevronDownIcon className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* Header */}
      <header className="sticky top-0 z-40 w-full bg-[var(--color-bg-surface)] border-b border-[var(--color-border-default)]">
        <div className="w-full max-w-[1400px] mx-auto px-3 sm:px-6 py-3">
          {/* Row 1: Logo + Search (Centered) */}
          <div className="flex items-center justify-center gap-3">
            <div className="w-full max-w-xl relative group">
              <FloatingLabelInput
                name="template-search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search templates"
                margin="w-full"
              />
              {query && (
                <button
                  onClick={() => setQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] text-[10px] z-10 font-medium"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Row 2: Category Pills */}
          {!filtered && (
            <div className="flex justify-center mt-3">
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 max-w-full">
                {uniqueCategories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setActiveCategory(cat)}
                    className={`
                      px-3 py-1 rounded-full text-[10px] font-bold whitespace-nowrap border
                      ${
                        activeCategory === cat
                          ? "bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] border-[var(--color-brand-primary)]"
                          : "bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)] border-[var(--color-border-default)] hover:border-[var(--color-brand-primary)]/50"
                      }
                    `}
                  >
                    {cat === "all" ? "All templates" : cat}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Content */}
      <main className="pl-3 sm:px-6 py-6 pb-24">
        <AnimatePresence mode="wait">
          {filtered ? (
            <motion.div
              key="search-results"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
            >
              <div className="flex items-center justify-between mb-4 pr-3 sm:px-0">
                <h2 className="text-sm font-bold text-[var(--color-text-primary)]">
                  Results for "{query}"
                </h2>
                <span className="text-[10px] text-[var(--color-text-muted)] font-medium">
                  {filtered.length} found
                </span>
              </div>

              {filtered.length === 0 ? (
                <div className="py-20 text-center">
                  <p className="text-sm text-[var(--color-text-muted)]">
                    No templates found
                  </p>
                  <button
                    onClick={() => setQuery("")}
                    className="mt-2 text-[11px] text-[var(--color-brand-primary)] font-bold hover:underline"
                  >
                    Clear search
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 pr-3 sm:px-0">
                  {filtered.map((t) => (
                    <TemplateCard key={t.id} template={t} />
                  ))}
                </div>
              )}
            </motion.div>
          ) : (
            <motion.div
              key="browse"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="space-y-8"
            >
              {groupedTemplates
                .filter(
                  (group) =>
                    activeCategory === "all" || group.id === activeCategory,
                )
                .map((category) => (
                  <CarouselSection
                    key={category.id}
                    title={category.title}
                    templates={category.templates}
                  />
                ))}
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

// ── Carousel Section ──
function CarouselSection({
  title,
  templates,
}: {
  title: string;
  templates: Template[];
}) {
  if (templates.length === 0) return null;

  const scrollRef = useRef<HTMLDivElement>(null);

  const scroll = (dir: "left" | "right") => {
    if (!scrollRef.current) return;
    const amount = window.innerWidth < 640 ? 280 : 320;
    scrollRef.current.scrollBy({
      left: dir === "left" ? -amount : amount,
      behavior: "smooth",
    });
  };

  return (
    <section>
      <div className="flex items-center justify-between mb-3 pr-3 sm:px-0">
        <h2 className="text-sm font-bold text-[var(--color-brand-primary)] tracking-tight">
          {title}
        </h2>
        <div className="flex items-center gap-2">
          <button
            onClick={() => scroll("left")}
            className="w-7 h-7 rounded-full bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] flex items-center justify-center text-[var(--color-text-secondary)] hover:border-[var(--color-brand-primary)] hover:text-[var(--color-brand-primary)]"
          >
            <ChevronLeftIcon className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => scroll("right")}
            className="w-7 h-7 rounded-full bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] flex items-center justify-center text-[var(--color-text-secondary)] hover:border-[var(--color-brand-primary)] hover:text-[var(--color-brand-primary)]"
          >
            <ChevronRightIcon className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="flex gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-2 scroll-pl-3"
      >
        {templates.map((template) => (
          <div
            key={template.id}
            className="snap-start shrink-0 w-[160px] sm:w-[200px]"
          >
            <TemplateCard template={template} />
          </div>
        ))}
        <div className="shrink-0 w-3 sm:hidden" />
      </div>
    </section>
  );
}

// ── Template Card ──
function TemplateCard({ template }: { template: Template }) {
  const router = useRouter();
  const [isNavigating, setIsNavigating] = useState(false);

  const handleUseTemplate = () => {
    setIsNavigating(true);
    router.push(`/dashboard/template/${template.id}`);
  };

  return (
    <div className="group cursor-pointer" onClick={handleUseTemplate}>
      {/* Thumbnail */}
      <div className="relative aspect-[4/5] rounded-xl overflow-hidden bg-[var(--color-bg-secondary)] border border-[var(--color-border-default)] group-hover:border-[var(--color-brand-primary)]/40 group-hover:shadow-lg transition-shadow duration-200">
        <img
          src={template.thumbnail}
          alt={template.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          loading="lazy"
        />

        <div
          className={`absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent transition-opacity duration-200 ${isNavigating ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`}
        />

        <div className="absolute top-2 left-2 flex flex-col gap-1">
          {template.isNew && (
            <span className="px-1.5 py-0.5 rounded-md bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] text-[9px] font-bold tracking-wide uppercase">
              New
            </span>
          )}
          {template.isPro && (
            <span className="px-1.5 py-0.5 rounded-md bg-[var(--color-accent)] text-[var(--color-on-accent)] text-[9px] font-bold tracking-wide uppercase">
              Pro
            </span>
          )}
        </div>

        <div
          className={`absolute bottom-0 left-0 right-0 p-2 transition-transform duration-200 ${isNavigating ? "translate-y-0" : "translate-y-full group-hover:translate-y-0"}`}
        >
          <button
            disabled={isNavigating}
            className="w-full flex items-center justify-center gap-2 py-1.5 rounded-lg bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] text-[10px] font-bold shadow-lg disabled:opacity-80"
          >
            {isNavigating ? (
              <>
                <Loader2Icon className="animate-spin w-3 h-3" />
                Loading...
              </>
            ) : (
              "Use template"
            )}
          </button>
        </div>
      </div>

      {/* Meta */}
      <div className="mt-2 px-0.5">
        <h3 className="text-[11px] font-bold text-[var(--color-text-primary)] leading-tight truncate group-hover:text-[var(--color-brand-primary)]">
          {template.name}
        </h3>
        <p className="text-[10px] text-[var(--color-text-muted)] mt-0.5 font-medium">
          {template.category}
        </p>
      </div>
    </div>
  );
}
