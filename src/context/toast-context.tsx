"use client";

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useRef,
} from "react";
import { AlertTriangleIcon, CheckCircle2Icon, InfoIcon, XCircleIcon, XIcon } from "@/src/components/icons";

type ToastType = "success" | "error" | "warning" | "info";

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

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const showToast = useCallback(
    (title: string, message?: string, type: ToastType = "info") => {
      const id = Math.random().toString(36).substring(2, 11);
      setToasts((prev) => [...prev, { id, title, message, type }]);
    },
    [],
  );

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {/* Toast Container: Uses the spacing scale from your CSS variables */}
      <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:bottom-6 z-[100] flex flex-col gap-[var(--space-3)] pointer-events-none sm:w-[400px]">
        {toasts.map((toast) => (
          <ToastItem
            key={toast.id}
            toast={toast}
            onClose={() => removeToast(toast.id)}
          />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used within a ToastProvider");
  return context;
};

// --- Individual Toast Component ---
const DURATION = 5000;

function ToastItem({ toast, onClose }: { toast: Toast; onClose: () => void }) {
  const [isHovered, setIsHovered] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  const closeTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const startTimeRef = useRef<number>(Date.now());
  const remainingTimeRef = useRef<number>(DURATION);

  // Semantic mappings pulling STRICTLY from your global.css
  const themeMap = {
    success: {
      icon: <CheckCircle2Icon className="w-5 h-5 text-[var(--color-success)]" />,
      bg: "bg-[var(--color-success)]",
      text: "text-[var(--color-success)]",
      softBg: "bg-[var(--color-success)]/10",
    },
    error: {
      icon: <XCircleIcon className="w-5 h-5 text-[var(--color-danger)]" />,
      bg: "bg-[var(--color-danger)]",
      text: "text-[var(--color-danger)]",
      softBg: "bg-[var(--color-danger)]/10",
    },
    warning: {
      icon: <AlertTriangleIcon className="w-5 h-5 text-[var(--color-warning)]" />,
      bg: "bg-[var(--color-warning)]",
      text: "text-[var(--color-warning)]",
      softBg: "bg-[var(--color-warning)]/10",
    },
    info: {
      icon: <InfoIcon className="w-5 h-5 text-[var(--color-info)]" />,
      bg: "bg-[var(--color-info)]",
      text: "text-[var(--color-info)]",
      softBg: "bg-[var(--color-info)]/10",
    },
  };

  const theme = themeMap[toast.type];

  // Pause-on-hover logic
  const startTimer = useCallback(() => {
    closeTimeoutRef.current = setTimeout(() => {
      setIsExiting(true);
      setTimeout(onClose, 300); // Wait for exit animation
    }, remainingTimeRef.current);
  }, [onClose]);

  const pauseTimer = useCallback(() => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
      remainingTimeRef.current -= Date.now() - startTimeRef.current;
    }
  }, []);

  useEffect(() => {
    startTimeRef.current = Date.now();
    startTimer();
    return () => {
      if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
    };
  }, [startTimer]);

  return (
    <div
      onMouseEnter={() => {
        setIsHovered(true);
        pauseTimer();
      }}
      onMouseLeave={() => {
        setIsHovered(false);
        startTimeRef.current = Date.now();
        startTimer();
      }}
      className={`
        relative w-full overflow-hidden pointer-events-auto
        bg-[var(--color-bg-primary)] border border-[var(--color-border-default)]
        shadow-[var(--shadow-lg)] rounded-[var(--radius-lg)]
        transition-all duration-300 ease-out
        ${isExiting ? "opacity-0 translate-x-8 sm:translate-x-12 scale-95" : "animate-in slide-in-from-bottom-6 sm:slide-in-from-right-8 fade-in fade-in-0"}
      `}
    >
      <div className="flex items-start gap-[var(--space-3)] p-[var(--space-4)]">
        {/* Icon Container */}
        <div
          className={`flex shrink-0 items-center justify-center w-10 h-10 rounded-full ${theme.softBg}`}
        >
          {theme.icon}
        </div>

        {/* Text Content */}
        <div className="flex-1 min-w-0 pt-0.5">
          <p className="text-sm font-semibold text-[var(--color-text-primary)]">
            {toast.title}
          </p>
          {toast.message && (
            <p className="text-xs text-[var(--color-text-secondary)] mt-1 leading-relaxed">
              {toast.message}
            </p>
          )}
        </div>

        {/* Close Button */}
        <button
          onClick={() => {
            setIsExiting(true);
            setTimeout(onClose, 300);
          }}
          className="shrink-0 p-1.5 -mr-1.5 -mt-1.5 rounded-[var(--radius-md)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-secondary)] transition-colors focus:outline-none focus:ring-[var(--focus-ring-width)] focus:ring-[var(--focus-ring-color)]"
          aria-label="Close"
        >
          <XIcon className="w-4 h-4" />
        </button>
      </div>

      {/* GPU-Accelerated Progress Bar */}
      <div className="absolute bottom-0 left-0 w-full h-1 bg-[var(--color-bg-secondary)]">
        <div
          className={`h-full ${theme.bg}`}
          style={{
            width: "100%",
            transformOrigin: "left",
            animation: `shrink ${DURATION}ms linear forwards`,
            animationPlayState: isHovered ? "paused" : "running",
          }}
        />
      </div>

      {/* Inline Keyframes for the shrinking bar */}
      <style
        dangerouslySetInnerHTML={{
          __html: `
          @keyframes shrink {
            from { transform: scaleX(1); }
            to { transform: scaleX(0); }
          }
        `,
        }}
      />
    </div>
  );
}
