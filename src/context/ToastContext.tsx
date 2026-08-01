"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect, 
  useCallback,
} from "react";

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

      // Auto-dismiss after 5 seconds
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 5000);
    },
    [],
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {/* Toast Container */}
      <div className="fixed bottom-4 left-0 right-0 sm:left-auto sm:right-6 sm:bottom-6 z-[100] flex flex-col gap-4 px-4 sm:px-0 pointer-events-none items-center sm:items-end">
        {toasts.map((toast) => (
          <ToastItem
            key={toast.id}
            toast={toast}
            onClose={() =>
              setToasts((prev) => prev.filter((t) => t.id !== toast.id))
            }
          />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

// Hook to use in your components
export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used within a ToastProvider");
  return context;
};

// --- Individual Toast Component ---
function ToastItem({ toast, onClose }: { toast: Toast; onClose: () => void }) {
  // Semantic styles matching the auth pages' premium aesthetic
  const styles = {
    success: {
      border: "border-secondary/30",
      icon: "text-secondary",
      iconBg: "bg-secondary/10",
      bar: "bg-secondary",
      glow: "shadow-secondary/10",
    },
    error: {
      border: "border-error/30",
      icon: "text-error",
      iconBg: "bg-error/10",
      bar: "bg-error",
      glow: "shadow-error/10",
    },
    warning: {
      border: "border-[#F59E0B]/30",
      icon: "text-[#F59E0B]",
      iconBg: "bg-[#F59E0B]/10",
      bar: "bg-[#F59E0B]",
      glow: "shadow-[#F59E0B]/10",
    },
    info: {
      border: "border-primary/30",
      icon: "text-primary",
      iconBg: "bg-primary/10",
      bar: "bg-primary",
      glow: "shadow-primary/20",
    },
  };

  const theme = styles[toast.type];
  const [progress, setProgress] = useState(100);

  // Animated Progress Bar logic
  useEffect(() => {
    const timer = setInterval(
      () => setProgress((p) => Math.max(p - 2, 0)),
      100,
    );
    return () => clearInterval(timer);
  }, []);

  return (
    <div
      className={`relative w-full sm:w-84 bg-surface-container-highest/80 backdrop-blur-xl shadow-2xl ${theme.glow} rounded-2xl border ${theme.border} overflow-hidden pointer-events-auto animate-in slide-in-from-bottom-6 sm:slide-in-from-right-8 fade-in duration-300`}
    >
      <div className="flex items-start gap-3.5 p-4 pb-5">
        {/* Semantic Icon */}
        <div
          className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${theme.iconBg} ${theme.icon}`}
        >
          {toast.type === "success" && (
            <svg
              className="w-5 h-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2.5}
                d="M5 13l4 4L19 7"
              />
            </svg>
          )}
          {toast.type === "error" && (
            <svg
              className="w-5 h-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2.5}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          )}
          {toast.type === "warning" && (
            <svg
              className="w-5 h-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2.5}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
          )}
          {toast.type === "info" && (
            <svg
              className="w-5 h-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2.5}
                d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0 pt-0.5">
          <p className="font-headline font-bold text-sm text-on-surface truncate">
            {toast.title}
          </p>
          {toast.message && (
            <p className="font-body text-xs text-on-surface-variant mt-1 leading-relaxed">
              {toast.message}
            </p>
          )}
        </div>

        {/* Close Button */}
        <button
          onClick={onClose}
          className="p-1.5 -mr-1 rounded-xl hover:bg-outline-variant/30 text-on-surface-variant hover:text-on-surface transition-colors shrink-0"
        >
          <svg
            className="w-4 h-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      </div>

      {/* Shrinking Time Bar */}
      <div className="absolute bottom-0 left-0 h-1 bg-outline-variant/20 w-full">
        <div
          className={`h-full transition-all duration-100 ease-linear ${theme.bar}`}
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
}
