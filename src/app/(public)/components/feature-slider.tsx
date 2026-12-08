"use client";

interface FeatureItem {
  id: string;
  pain: string;
  solution: string;
}

const FEATURES: FeatureItem[] = [
  {
    id: "live-stock",
    pain: "“Still available?”",
    solution: "Live stock sync",
  },
  {
    id: "paystack-t1",
    pain: "“Send your aza”",
    solution: "Paystack T+1 bank payouts",
  },
  {
    id: "wholesale-clone",
    pain: "“Sorry, it finished”",
    solution: "60s wholesale catalog clone",
  },
  {
    id: "status-dots",
    pain: "45 status slides",
    solution: "One clean store link",
  },
  {
    id: "google-explore",
    pain: "Empty storefront",
    solution: "Found on Google & Explore",
  },
  {
    id: "whatsapp-checkout",
    pain: "Messy chat orders",
    solution: "1-tap WhatsApp checkout",
  },
];

interface FeatureSliderProps {
  isPaused?: boolean;
}

function FeaturePill({ feature }: { feature: FeatureItem }) {
  return (
    <div className="shrink-0 py-2 pl-3 pr-4 sm:py-2.5 sm:pl-3.5 sm:pr-4.5 flex items-center gap-2 sm:gap-2.5 tabular-nums">
      <span
        className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[var(--color-brand-primary)] shrink-0"
        aria-hidden="true"
      />
      <span className="type-caption italic text-[var(--color-muted-gray)] whitespace-nowrap">
        {feature.pain}
      </span>
      <span
        className="text-[var(--color-brand-primary)] text-xs font-semibold leading-none select-none"
        aria-hidden="true"
      >
        →
      </span>
      <span className="type-body-sm font-semibold whitespace-nowrap">
        {feature.solution}
      </span>
    </div>
  );
}

export default function FeatureSlider({
  isPaused = false,
}: FeatureSliderProps) {
  return (
    <div
      className="relative w-full overflow-hidden py-3 sm:py-4"
      role="region"
      aria-label="Key platform highlights"
    >
      <style>{`
        @keyframes riff-marquee {
          0% {
            transform: translate3d(0, 0, 0);
          }
          100% {
            transform: translate3d(-50%, 0, 0);
          }
        }
        .riff-marquee-track {
          animation: riff-marquee 34s linear infinite;
          will-change: transform;
        }
        .riff-marquee-track:hover,
        .riff-marquee-track:focus-within,
        .riff-marquee-track[data-paused="true"] {
          animation-play-state: paused;
        }
        @media (prefers-reduced-motion: reduce) {
          .riff-marquee-scroller {
            overflow-x: auto;
            -webkit-overflow-scrolling: touch;
          }
          .riff-marquee-track {
            animation: none;
            will-change: auto;
          }
          .riff-marquee-clone {
            display: none;
          }
        }
      `}</style>

      {/* Dark Orange Band Edge Fades */}
      <div
        className="pointer-events-none absolute inset-y-0 left-0 w-10 sm:w-24 bg-gradient-to-r from-[var(--color-hero-dark-orange)] to-transparent z-10"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-y-0 right-0 w-10 sm:w-24 bg-gradient-to-l from-[var(--color-hero-dark-orange)] to-transparent z-10"
        aria-hidden="true"
      />

      <div className="riff-marquee-scroller no-scrollbar">
        <div
          className="flex w-max riff-marquee-track"
          data-paused={isPaused ? "true" : "false"}
        >
          {/* Primary Track */}
          <div className="flex shrink-0 items-center gap-2.5 sm:gap-3 pr-2.5 sm:pr-3">
            {FEATURES.map((feature) => (
              <FeaturePill key={feature.id} feature={feature} />
            ))}
          </div>

          {/* Seamless Duplicate Track (hidden from screen readers & reduced-motion) */}
          <div
            className="riff-marquee-clone flex shrink-0 items-center gap-2.5 sm:gap-3 pr-2.5 sm:pr-3"
            aria-hidden="true"
          >
            {FEATURES.map((feature) => (
              <FeaturePill key={`dup-${feature.id}`} feature={feature} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
