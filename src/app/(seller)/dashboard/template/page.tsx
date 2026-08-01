"use client";

import React, { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import FloatingLabelInput from "@/src/components/FloatingLabelInput";

// ── Dummy Data ──
interface Template {
  id: string;
  name: string;
  category: string;
  thumbnail: string;
  isPro?: boolean;
  isNew?: boolean;
}

const TEMPLATE_CATEGORIES = [
  {
    id: "inspired",
    title: "Inspired by your designs",
    templates: [
      { id: "1", name: "Modern Marketplace", category: "Ecommerce", thumbnail: "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&q=80&w=400&h=500", isPro: false },
      { id: "2", name: "Minimal Boutique", category: "Fashion", thumbnail: "https://images.unsplash.com/photo-1472851294608-062f824d29cc?auto=format&fit=crop&q=80&w=400&h=500", isPro: true },
      { id: "3", name: "Bold Landing", category: "SaaS", thumbnail: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&q=80&w=400&h=500", isNew: true },
      { id: "4", name: "Fresh Grocery", category: "Food", thumbnail: "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=400&h=500" },
      { id: "5", name: "Tech Store", category: "Electronics", thumbnail: "https://images.unsplash.com/photo-1550009158-9ebf69173e03?auto=format&fit=crop&q=80&w=400&h=500", isPro: true },
      { id: "6", name: "Cozy Home", category: "Interior", thumbnail: "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&q=80&w=400&h=500" },
    ],
  },
  {
    id: "discover",
    title: "Discover templates",
    templates: [
      { id: "7", name: "Digital Proposal", category: "Business", thumbnail: "https://images.unsplash.com/photo-1554224155-6726b3ff858f?auto=format&fit=crop&q=80&w=400&h=500", isPro: true },
      { id: "8", name: "Hiring Banner", category: "HR", thumbnail: "https://images.unsplash.com/photo-1521791136064-7986c2920216?auto=format&fit=crop&q=80&w=400&h=500" },
      { id: "9", name: "Content Carousel", category: "Social", thumbnail: "https://images.unsplash.com/photo-1611162617474-5b21e879e113?auto=format&fit=crop&q=80&w=400&h=500", isNew: true },
      { id: "10", name: "Resume Pro", category: "Personal", thumbnail: "https://images.unsplash.com/photo-1586281380349-632531db7ed4?auto=format&fit=crop&q=80&w=400&h=500" },
      { id: "11", name: "Event Invite", category: "Events", thumbnail: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&q=80&w=400&h=500", isPro: true },
      { id: "12", name: "Portfolio Dark", category: "Creative", thumbnail: "https://images.unsplash.com/photo-1558655146-9f40138edfeb?auto=format&fit=crop&q=80&w=400&h=500" },
    ],
  },
  {
    id: "new",
    title: "New arrivals",
    templates: [
      { id: "13", name: "AI Product", category: "Tech", thumbnail: "https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&q=80&w=400&h=500", isNew: true },
      { id: "14", name: "Summer Sale", category: "Retail", thumbnail: "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&q=80&w=400&h=500", isNew: true },
      { id: "15", name: "Wellness Spa", category: "Health", thumbnail: "https://images.unsplash.com/photo-1544161515-4ab6ce6db874?auto=format&fit=crop&q=80&w=400&h=500" },
      { id: "16", name: "Coffee Shop", category: "Food", thumbnail: "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&q=80&w=400&h=500", isPro: true },
    ],
  },
];

const ALL_TEMPLATES = TEMPLATE_CATEGORIES.flatMap((c) => c.templates);

// ── Components ──

export default function TemplateGalleryPage() {
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");

  const filtered = query.trim()
    ? ALL_TEMPLATES.filter(
        (t) =>
          t.name.toLowerCase().includes(query.toLowerCase()) ||
          t.category.toLowerCase().includes(query.toLowerCase()),
      )
    : null;

  return (
    <div className="min-h-screen bg-[var(--color-bg-primary)]">
      {/* Header */}
      <header className="sticky top-0 z-40 w-full bg-[var(--color-bg-primary)] border-b border-[var(--color-border-default)]">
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
                {["all", "Ecommerce", "Fashion", "Business", "Food", "Tech", "Creative"].map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setActiveCategory(cat)}
                    className={`
                      px-3 py-1 rounded-full text-[10px] font-bold whitespace-nowrap transition-all border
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
              {TEMPLATE_CATEGORIES.map((category) => (
                <CarouselSection
                  key={category.id}
                  title={category.title}
                  templates={category.templates.filter(
                    (t) => activeCategory === "all" || t.category === activeCategory,
                  )}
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
        <h2 className="text-sm font-bold text-[var(--color-text-primary)] tracking-tight">
          {title}
        </h2>
        <div className="flex items-center gap-2">
          <button
            onClick={() => scroll("left")}
            className="w-7 h-7 rounded-full bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] flex items-center justify-center text-[var(--color-text-secondary)] hover:border-[var(--color-brand-primary)] hover:text-[var(--color-brand-primary)] transition-all"
          >
            <ChevronLeft size={14} />
          </button>
          <button
            onClick={() => scroll("right")}
            className="w-7 h-7 rounded-full bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] flex items-center justify-center text-[var(--color-text-secondary)] hover:border-[var(--color-brand-primary)] hover:text-[var(--color-brand-primary)] transition-all"
          >
            <ChevronRight size={14} />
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
        {/* Mobile-only spacer so last card doesn't touch the right edge */}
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
    // Route to your builder page with the selected template ID
    router.push(`/dashboard/template/${template.id}`);
  };

  return (
    <div className="group cursor-pointer" onClick={handleUseTemplate}>
      {/* Thumbnail */}
      <div className="relative aspect-[4/5] rounded-xl overflow-hidden bg-[var(--color-bg-secondary)] border border-[var(--color-border-default)] group-hover:border-[var(--color-brand-primary)]/40 group-hover:shadow-lg transition-all">
        <img
          src={template.thumbnail}
          alt={template.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          loading="lazy"
        />

        {/* Overlay gradient */}
        <div className={`absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent transition-opacity ${isNavigating ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`} />

        {/* Badges */}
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

        {/* Hover action */}
        <div className={`absolute bottom-0 left-0 right-0 p-2 transition-transform ${isNavigating ? 'translate-y-0' : 'translate-y-full group-hover:translate-y-0'}`}>
          <button 
            disabled={isNavigating}
            className="w-full flex items-center justify-center gap-2 py-1.5 rounded-lg bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] text-[10px] font-bold shadow-lg disabled:opacity-80"
          >
            {isNavigating ? (
              <>
                <Loader2 size={12} className="animate-spin" />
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
        <h3 className="text-[11px] font-bold text-[var(--color-text-primary)] leading-tight truncate group-hover:text-[var(--color-brand-primary)] transition-colors">
          {template.name}
        </h3>
        <p className="text-[10px] text-[var(--color-text-muted)] mt-0.5 font-medium">
          {template.category}
        </p>
      </div>
    </div>
  );
}