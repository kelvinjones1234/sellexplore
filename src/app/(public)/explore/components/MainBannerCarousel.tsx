"use client";
import React, { useState, useEffect, useCallback, useMemo } from "react";

const MainBannerCarousel = ({
  banners,
}: {
  banners: Array<{
    image: string;
    heading: string;
    text: string;
  }>;
}) => {
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(true);

  // Memoize banners length to avoid recalculating
  const bannersLength = useMemo(() => banners.length, [banners.length]);

  // Memoize current banner to avoid array access on every render
  const currentBanner = useMemo(
    () => banners[currentImageIndex],
    [banners, currentImageIndex]
  );

  // Memoize progress bar width calculation
  const progressWidth = useMemo(
    () => `${((currentImageIndex + 1) / bannersLength) * 100}%`,
    [currentImageIndex, bannersLength]
  );

  useEffect(() => {
    if (!isAutoPlaying || bannersLength <= 1) return;

    const interval = setInterval(() => {
      setCurrentImageIndex((prevIndex) => (prevIndex + 1) % bannersLength);
    }, 4000);

    return () => clearInterval(interval);
  }, [bannersLength, isAutoPlaying]);

  // Memoize navigation functions to prevent unnecessary re-renders
  const goToSlide = useCallback((index: number) => {
    setCurrentImageIndex(index);
  }, []);

  const goToPrevious = useCallback(() => {
    setCurrentImageIndex((prevIndex) =>
      prevIndex === 0 ? bannersLength - 1 : prevIndex - 1
    );
  }, [bannersLength]);

  const goToNext = useCallback(() => {
    setCurrentImageIndex((prevIndex) => (prevIndex + 1) % bannersLength);
  }, [bannersLength]);

  // Memoize mouse event handlers
  const handleMouseEnter = useCallback(() => {
    setIsAutoPlaying(false);
  }, []);

  const handleMouseLeave = useCallback(() => {
    setIsAutoPlaying(true);
  }, []);

  // Memoize the background image URL to avoid string concatenation on every render
  const getBackgroundImageUrl = useCallback((imagePath: string) => {
    return `url(${imagePath})`;
  }, []);

  // Early return if no banners
  if (!banners || bannersLength === 0) {
    return null;
  }

  return (
    <div className="">
      <div
        className="relative w-full h-64 mx-auto sm:h-72 lg:h-80 rounded-[3rem] mt-6 overflow-hidden shadow-2xl group"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        {/* Main Image Container */}
        <div className="relative w-full h-full">
          {banners.map((banner, index) => (
            <div
              key={index}
              className={`absolute inset-0 transition-all duration-700 ease-in-out transform ${
                index === currentImageIndex
                  ? "opacity-100 scale-100"
                  : "opacity-0 scale-105"
              }`}
            >
              <div
                className="w-full h-full bg-cover bg-center bg-no-repeat"
                style={{
                  backgroundImage: getBackgroundImageUrl(banner.image),
                }}
              />
              {/* Gradient Overlay */}
              <div className="absolute inset-0 bg-gradient-to-r from-black/40 via-transparent to-black/40" />
            </div>
          ))}
        </div>

        {/* Content Overlay */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-center text-white px-4">
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-2 drop-shadow-lg">
              {currentBanner?.heading}
            </h2>
            <p className="text-sm sm:text-base lg:text-lg opacity-90 drop-shadow-md">
              {currentBanner?.text}
            </p>
          </div>
        </div>

        {/* Navigation Arrows - Only show if more than 1 banner */}
        {bannersLength > 1 && (
          <>
            <button
              onClick={goToPrevious}
              className="absolute left-4 top-1/2 transform -translate-y-1/2 bg-white/20 hover:bg-white/30 backdrop-blur-sm rounded-full p-2 transition-all duration-300 opacity-0 group-hover:opacity-100"
              aria-label="Previous image"
            >
              <svg
                className="w-6 h-6 text-white"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 19l-7-7 7-7"
                />
              </svg>
            </button>

            <button
              onClick={goToNext}
              className="absolute right-4 top-1/2 transform -translate-y-1/2 bg-white/20 hover:bg-white/30 backdrop-blur-sm rounded-full p-2 transition-all duration-300 opacity-0 group-hover:opacity-100"
              aria-label="Next image"
            >
              <svg
                className="w-6 h-6 text-white"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 5l7 7-7 7"
                />
              </svg>
            </button>
          </>
        )}

        {/* Dot Indicators - Only show if more than 1 banner */}
        {bannersLength > 1 && (
          <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 flex space-x-2">
            {banners.map((_, index) => (
              <button
                key={index}
                onClick={() => goToSlide(index)}
                className={`w-3 h-3 rounded-full transition-all duration-300 ${
                  index === currentImageIndex
                    ? "bg-white scale-110"
                    : "bg-white/50 hover:bg-white/70"
                }`}
                aria-label={`Go to slide ${index + 1}`}
              />
            ))}
          </div>
        )}

        {/* Progress Bar - Only show if more than 1 banner */}
        {bannersLength > 1 && (
          <div className="absolute bottom-0 left-0 w-full h-1 bg-white/20">
            <div
              className="h-full bg-white transition-all duration-300 ease-linear"
              style={{
                width: progressWidth,
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default MainBannerCarousel;