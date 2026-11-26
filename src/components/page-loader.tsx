"use client";

import React from "react";
import Image from "next/image";

interface LoaderProps {
  message?: string;
  className?: string;
}

const PageLoader: React.FC<LoaderProps> = ({
  message = "Loading store data...",
  className = "",
}) => {
  const heightClass = className.includes("min-h-")
    ? ""
    : "min-h-[calc(100vh-3.5rem)]";

  return (
    <div
      role="status"
      aria-live="polite"
      className={`${heightClass} bg-[var(--dash-canvas)] flex items-center justify-center ${className}`.trim()}
    >
      <div className="flex flex-col items-center gap-4">
        <div className="relative w-12 h-12">
          <Image
            src="/favicon.png"
            alt="SellExplore loading"
            fill
            sizes="48px"
            className="object-contain animate-fade-pulse"
            priority
          />
        </div>

        <span className="text-[13px] font-medium tracking-[-0.01em] text-[var(--dash-ink-tertiary)]">
          {message}
        </span>
      </div>

      <style jsx>{`
        @keyframes fade-pulse {
          0%,
          100% {
            opacity: 0.35;
            transform: scale(0.95);
          }
          50% {
            opacity: 1;
            transform: scale(1);
          }
        }

        .animate-fade-pulse {
          animation: fade-pulse 2s ease-in-out infinite;
        }

        @media (prefers-reduced-motion: reduce) {
          .animate-fade-pulse {
            animation: none;
            opacity: 1;
            transform: none;
          }
        }
      `}</style>
    </div>
  );
};

export default PageLoader;
