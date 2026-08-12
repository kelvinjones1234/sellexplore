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
  return (
    <div
      className={`min-h-screen bg-[var(--color-bg-primary)] flex items-center justify-center ${className}`}
    >
      <div className="flex flex-col items-center gap-6">
        {/* Favicon with fade animation */}
        <div className="relative w-12 h-12">
          <Image
            src="/favicon.png"
            alt="Loading"
            fill
            sizes="48px"
            className="object-contain animate-fade-pulse"
            priority
          />
        </div>

        <span className="text-[var(--color-text-secondary)] font-medium text-sm tracking-wide">
          {message}
        </span>
      </div>

      <style jsx>{`
        @keyframes fade-pulse {
          0%,
          100% {
            opacity: 0.3;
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
      `}</style>
    </div>
  );
};

export default PageLoader;
