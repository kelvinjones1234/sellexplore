"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronLeftIcon, ChevronRightIcon } from "@/src/components/icons";
import {
  clampAnnouncementIntervalSec,
  type AnnouncementBarItemDTO,
} from "@/src/lib/platform-settings-shared";

export interface TopAnnouncementBarProps {
  enabled: boolean;
  intervalSec: number;
  items: AnnouncementBarItemDTO[];
  previewMode?: boolean;
  controlledIndex?: number;
  paused?: boolean;
  onIndexChange?: (nextIndex: number) => void;
}

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

export function TopAnnouncementBar({
  enabled,
  intervalSec,
  items,
  previewMode = false,
  controlledIndex,
  paused = false,
  onIndexChange,
}: TopAnnouncementBarProps) {
  const prefersReducedMotion = useReducedMotion();

  const activeItems = useMemo(
    () => items.filter((item) => item.isActive && item.text.trim().length > 0),
    [items],
  );

  const [internalIndex, setInternalIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [isManualNav, setIsManualNav] = useState(false);
  const [timerNonce, setTimerNonce] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [isPageHidden, setIsPageHidden] = useState(false);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const handleVisibility = () => {
      setIsPageHidden(document.visibilityState === "hidden");
    };
    handleVisibility();
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  const itemCount = activeItems.length;
  const rawIndex =
    controlledIndex !== undefined ? controlledIndex : internalIndex;
  const safeIndex =
    itemCount > 0 ? ((rawIndex % itemCount) + itemCount) % itemCount : 0;

  const safeIntervalMs = clampAnnouncementIntervalSec(intervalSec) * 1000;
  const canAutoRotate =
    enabled &&
    itemCount > 1 &&
    !paused &&
    !isHovered &&
    !isFocused &&
    !isPageHidden;

  useEffect(() => {
    if (!canAutoRotate) return;

    const timeoutId = window.setTimeout(() => {
      setDirection(1);
      setIsManualNav(false);
      const next = (safeIndex + 1) % itemCount;
      if (controlledIndex === undefined) {
        setInternalIndex(next);
      }
      onIndexChange?.(next);
    }, safeIntervalMs);

    return () => window.clearTimeout(timeoutId);
  }, [
    canAutoRotate,
    safeIntervalMs,
    safeIndex,
    itemCount,
    controlledIndex,
    onIndexChange,
    timerNonce,
  ]);

  const handleStep = useCallback(
    (step: 1 | -1) => {
      if (itemCount <= 1) return;
      setDirection(step);
      setIsManualNav(true);
      setTimerNonce((n) => n + 1);
      const next = (safeIndex + step + itemCount) % itemCount;
      if (controlledIndex === undefined) {
        setInternalIndex(next);
      }
      onIndexChange?.(next);
    },
    [itemCount, safeIndex, controlledIndex, onIndexChange],
  );

  if (!enabled || itemCount === 0) {
    return null;
  }

  const currentItem = activeItems[safeIndex];
  const showArrows = itemCount > 1 && !previewMode;
  const enterY = prefersReducedMotion ? 0 : direction >= 0 ? 7 : -7;
  const exitY = prefersReducedMotion ? 0 : direction >= 0 ? -7 : 7;

  const labelContent = (
    <>
      <span className="text-[11px] sm:text-[12px] font-normal tracking-[-0.017em] leading-[1.2] text-white truncate">
        {currentItem.text}
      </span>
      {currentItem.subtext && (
        <span className="hidden sm:inline text-[10px] sm:text-[11px] tracking-[-0.017em] text-white/70 truncate shrink-0">
          {currentItem.subtext}
        </span>
      )}
    </>
  );

  const baseWrapperClass =
    "max-w-full min-w-0 inline-flex items-center gap-1.5 text-white";
  const interactiveClass = `${baseWrapperClass} hover:opacity-85 transition-opacity focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-black rounded-sm`;

  let itemNode: React.ReactNode;
  if (previewMode || !currentItem.href) {
    itemNode = <span className={baseWrapperClass}>{labelContent}</span>;
  } else if (currentItem.href.startsWith("https://")) {
    itemNode = (
      <a
        href={currentItem.href}
        target="_blank"
        rel="noopener noreferrer"
        className={interactiveClass}
      >
        {labelContent}
      </a>
    );
  } else {
    itemNode = (
      <Link href={currentItem.href} className={interactiveClass}>
        {labelContent}
      </Link>
    );
  }

  return (
    <div
      role="region"
      aria-label="Platform announcements"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocusCapture={() => setIsFocused(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setIsFocused(false);
        }
      }}
      className="relative z-40 h-9 sm:h-10 bg-black text-white w-full px-3 flex items-center justify-center shrink-0 overflow-hidden"
    >
      <div className="relative w-full max-w-[1200px] h-full flex items-center justify-center">
        {/* {showArrows && (
          <button
            type="button"
            onClick={() => handleStep(-1)}
            aria-label="Previous announcement"
            className="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-full absolute left-0 text-white/45 hover:text-white active:scale-[0.96] transition-[color,transform] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/80"
          >
            <ChevronLeftIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
        )} */}

        <div
          aria-live={isManualNav ? "polite" : "off"}
          aria-atomic="true"
          className={`w-full min-w-0 flex items-center justify-center ${
            showArrows ? "sm:px-10" : ""
          }`}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={currentItem.id}
              initial={{ opacity: 0, y: enterY }}
              animate={{
                opacity: 1,
                y: 0,
                transition: {
                  duration: prefersReducedMotion ? 0.18 : 0.26,
                  ease: EASE_OUT,
                },
              }}
              exit={{
                opacity: 0,
                y: exitY,
                transition: {
                  duration: prefersReducedMotion ? 0.14 : 0.18,
                  ease: EASE_OUT,
                },
              }}
              className="max-w-full min-w-0 flex items-center justify-center"
            >
              {itemNode}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* {showArrows && (
          <button
            type="button"
            onClick={() => handleStep(1)}
            aria-label="Next announcement"
            className="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-full absolute right-0 text-white/45 hover:text-white active:scale-[0.96] transition-[color,transform] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/80"
          >
            <ChevronRightIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
        )} */}
      </div>
    </div>
  );
}

export default TopAnnouncementBar;
