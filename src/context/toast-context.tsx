"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  InfoIcon,
  XCircleIcon,
  XIcon,
} from "@/src/components/icons";

export type ToastType = "success" | "error" | "warning" | "info";

interface Toast {
  id: string;
  title: string;
  message?: string;
  type: ToastType;
}

interface ToastContextType {
  showToast: (title: string, message?: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

const TOAST_DURATION_MS = 4500;
const MAX_VISIBLE_TOASTS = 3;
const EASE_OUT = [0.23, 1, 0.32, 1] as const;

let toastSequence = 0;

function createToastId(): string {
  toastSequence += 1;
  return `se-toast-${Date.now().toString(36)}-${toastSequence}`;
}

const TOAST_THEME: Record<
  ToastType,
  {
    surface: string;
    title: string;
    message: string;
    icon: string;
    closeBtn: string;
  }
> = {
  info: {
    surface: "bg-[var(--color-warm-sand)]",
    title: "text-[var(--color-hero-dark-orange)]",
    message: "text-[var(--color-slate-ink)]",
    icon: "text-[var(--color-brand-primary)]",
    closeBtn:
      "text-[var(--color-terracotta-muted)] hover:text-[var(--color-hero-dark-orange)] hover:bg-[#542211]/[0.07] focus-visible:ring-[var(--color-brand-primary)]",
  },
  success: {
    surface: "bg-[#e8f5ee]",
    title: "text-[#113322]",
    message: "text-[#24523b]",
    icon: "text-[var(--dash-success)]",
    closeBtn:
      "text-[#24523b]/75 hover:text-[#113322] hover:bg-[#16794f]/[0.1] focus-visible:ring-[var(--dash-success)]",
  },
  warning: {
    surface: "bg-[#fdf3dc]",
    title: "text-[#422704]",
    message: "text-[#6e470b]",
    icon: "text-[var(--dash-warning)]",
    closeBtn:
      "text-[#6e470b]/75 hover:text-[#422704] hover:bg-[#a16207]/[0.1] focus-visible:ring-[var(--dash-warning)]",
  },
  error: {
    surface: "bg-[#fceaea]",
    title: "text-[#4a1212]",
    message: "text-[#7a2727]",
    icon: "text-[var(--dash-danger)]",
    closeBtn:
      "text-[#7a2727]/75 hover:text-[#4a1212] hover:bg-[#c83232]/[0.1] focus-visible:ring-[var(--dash-danger)]",
  },
};

function ToastIcon({ type, className }: { type: ToastType; className: string }) {
  if (type === "success") return <CheckCircle2Icon className={className} aria-hidden="true" />;
  if (type === "error") return <XCircleIcon className={className} aria-hidden="true" />;
  if (type === "warning") return <AlertTriangleIcon className={className} aria-hidden="true" />;
  return <InfoIcon className={className} aria-hidden="true" />;
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const showToast = useCallback(
    (title: string, message?: string, type: ToastType = "info") => {
      const id = createToastId();
      setToasts((prev) => {
        const next = [...prev, { id, title, message, type }];
        if (next.length <= MAX_VISIBLE_TOASTS) return next;
        return next.slice(next.length - MAX_VISIBLE_TOASTS);
      });
    },
    [],
  );

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-label="Notifications"
        className="fixed top-[max(12px,env(safe-area-inset-top))] inset-x-3 md:top-auto md:bottom-6 md:left-auto md:right-6 md:inset-x-auto z-[100] flex flex-col items-center md:items-end gap-2 pointer-events-none"
      >
        <AnimatePresence initial={false} mode="popLayout">
          {toasts.map((toast) => (
            <ToastItem
              key={toast.id}
              toast={toast}
              isDesktop={isDesktop}
              onClose={() => removeToast(toast.id)}
            />
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used within a ToastProvider");
  return context;
};

function ToastItemBase(
  {
    toast,
    isDesktop,
    onClose,
  }: {
    toast: Toast;
    isDesktop: boolean;
    onClose: () => void;
  },
  ref: React.ForwardedRef<HTMLDivElement>,
) {
  const prefersReducedMotion = useReducedMotion();
  const closeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startTimeRef = useRef<number>(0);
  const remainingTimeRef = useRef<number>(TOAST_DURATION_MS);
  const isPausedRef = useRef(false);

  const clearTimer = useCallback(() => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
  }, []);

  const startTimer = useCallback(() => {
    clearTimer();
    if (remainingTimeRef.current <= 0) {
      onClose();
      return;
    }
    startTimeRef.current = Date.now();
    closeTimeoutRef.current = setTimeout(onClose, remainingTimeRef.current);
  }, [clearTimer, onClose]);

  const pauseTimer = useCallback(() => {
    if (isPausedRef.current) return;
    isPausedRef.current = true;
    clearTimer();
    const elapsed = Date.now() - startTimeRef.current;
    remainingTimeRef.current = Math.max(0, remainingTimeRef.current - elapsed);
  }, [clearTimer]);

  const resumeTimer = useCallback(() => {
    if (!isPausedRef.current) return;
    isPausedRef.current = false;
    startTimer();
  }, [startTimer]);

  useEffect(() => {
    startTimer();
    return clearTimer;
  }, [startTimer, clearTimer]);

  const theme = TOAST_THEME[toast.type];
  const hasMessage = Boolean(toast.message?.trim());
  const isError = toast.type === "error";
  const slideOffset = isDesktop ? 12 : -12;

  return (
    <motion.div
      ref={ref}
      layout="position"
      role={isError ? "alert" : "status"}
      aria-live={isError ? "assertive" : "polite"}
      aria-atomic="true"
      drag={prefersReducedMotion ? false : "x"}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.35}
      onDragStart={pauseTimer}
      onDragEnd={(_, info) => {
        if (Math.abs(info.offset.x) > 72 || Math.abs(info.velocity.x) > 450) {
          clearTimer();
          onClose();
        } else {
          resumeTimer();
        }
      }}
      onMouseEnter={pauseTimer}
      onMouseLeave={resumeTimer}
      onFocus={pauseTimer}
      onBlur={resumeTimer}
      initial={
        prefersReducedMotion
          ? { opacity: 0 }
          : { opacity: 0, y: slideOffset, scale: 0.97 }
      }
      animate={
        prefersReducedMotion
          ? { opacity: 1, transition: { duration: 0.14 } }
          : {
              opacity: 1,
              y: 0,
              scale: 1,
              transition: { duration: 0.22, ease: EASE_OUT },
            }
      }
      exit={
        prefersReducedMotion
          ? { opacity: 0, transition: { duration: 0.12 } }
          : {
              opacity: 0,
              y: slideOffset * 0.6,
              scale: 0.97,
              transition: { duration: 0.16, ease: EASE_OUT },
            }
      }
      style={{ fontFamily: "var(--font-gt-standard)" }}
      className={`pointer-events-auto w-full max-w-[420px] md:w-[380px] min-w-0 rounded-[20px] md:rounded-[24px] border-0 shadow-none antialiased touch-pan-y ${theme.surface}`}
    >
      <div
        className={`flex gap-2.5 sm:gap-3 pl-3.5 pr-2 py-2.5 sm:pl-4 sm:pr-2.5 sm:py-3 ${
          hasMessage ? "items-start" : "items-center"
        }`}
      >
        <ToastIcon
          type={toast.type}
          className={`w-5 h-5 shrink-0 ${hasMessage ? "mt-[1px]" : ""} ${theme.icon}`}
        />

        <div className="flex-1 min-w-0">
          <p
            className={`text-[13.5px] sm:text-[14px] font-semibold leading-[1.3] tracking-[-0.02em] text-pretty break-words ${theme.title}`}
          >
            {toast.title}
          </p>
          {hasMessage && (
            <p
              className={`mt-0.5 text-[12.5px] sm:text-[13px] font-normal leading-[1.42] tracking-[-0.014em] text-pretty break-words ${theme.message}`}
            >
              {toast.message}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            clearTimer();
            onClose();
          }}
          aria-label="Dismiss notification"
          className={`shrink-0 inline-flex items-center justify-center w-11 h-11 -my-2 -mr-1 rounded-full active:scale-[0.96] motion-reduce:active:scale-100 transition-[background-color,color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 cursor-pointer ${theme.closeBtn}`}
        >
          <XIcon className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </motion.div>
  );
}

const ToastItem = React.forwardRef<
  HTMLDivElement,
  {
    toast: Toast;
    isDesktop: boolean;
    onClose: () => void;
  }
>(ToastItemBase);
ToastItem.displayName = "ToastItem";
