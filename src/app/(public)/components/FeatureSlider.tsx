import React from "react";

interface Feature {
  id: number;
  title: string;
  description: string;
}

const features: Feature[] = [
  { id: 1, title: "5-Min Setup", description: "No code required" },
  { id: 2, title: "Google Indexed", description: "Built for search" },
  { id: 3, title: "Verified Payouts", description: "Cards & transfers" },
  { id: 4, title: "Explore Discovery", description: "Reach new buyers" },
  { id: 5, title: "Auto Inventory", description: "Stock stays synced" },
  { id: 6, title: "Instant Invoices", description: "Get paid in chat" },
];

export default function FeatureSlider() {
  const duplicatedFeatures = [...features, ...features];

  return (
    <div className="relative w-full overflow-hidden py-3 sm:py-4">
      <style>{`
        @keyframes marquee {
          0% {
            transform: translateX(0%);
          }
          100% {
            transform: translateX(-50%);
          }
        }
        .animate-marquee {
          animation: marquee 28s linear infinite;
        }
        .animate-marquee:hover {
          animation-play-state: paused;
        }
        @media (prefers-reduced-motion: reduce) {
          .animate-marquee {
            animation: none;
          }
        }
      `}</style>

      {/* Canvas Mist Edge Fades */}
      <div
        className="pointer-events-none absolute inset-y-0 left-0 w-8 sm:w-20 bg-gradient-to-r from-[var(--color-canvas-mist)] to-transparent z-10"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-y-0 right-0 w-8 sm:w-20 bg-gradient-to-l from-[var(--color-canvas-mist)] to-transparent z-10"
        aria-hidden="true"
      />

      <div className="flex w-max animate-marquee">
        {duplicatedFeatures.map((feature, index) => (
          <div
            key={`${feature.id}-${index}`}
            className="pill-control mx-1.5 sm:mx-2 flex-shrink-0 py-1.5 pl-2.5 pr-3.5 sm:py-2 sm:pl-3 sm:pr-4 flex items-center gap-2 sm:gap-2.5"
          >
            <span
              className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[var(--color-brand-primary)] shrink-0"
              aria-hidden="true"
            />
            <span className="type-body-sm font-medium text-ink whitespace-nowrap">
              {feature.title}
            </span>
            <span className="type-caption text-[var(--color-muted-gray)] whitespace-nowrap">
              {feature.description}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
