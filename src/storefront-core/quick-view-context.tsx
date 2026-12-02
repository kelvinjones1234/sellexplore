"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  ReactNode,
} from "react";
import { Product } from "./product";
import DetailModal from "./detail-modal";

interface QuickViewContextType {
  openDetail: (p: Product) => void;
}

const QuickViewContext = createContext<QuickViewContextType | undefined>(
  undefined,
);

export function QuickViewProvider({ children }: { children: ReactNode }) {
  const [selected, setSelected] = useState<Product | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const openDetail = useCallback((p: Product) => {
    setSelected(p);
    setIsOpen(true);
  }, []);

  const closeDetail = useCallback(() => {
    setIsOpen(false);
    setSelected(null);
  }, []);

  return (
    <QuickViewContext.Provider value={{ openDetail }}>
      {children}
      {isOpen && selected && (
        <DetailModal
          isOpen={isOpen}
          onClose={closeDetail}
          product={selected}
        />
      )}
    </QuickViewContext.Provider>
  );
}

export const useQuickView = () => {
  const context = useContext(QuickViewContext);
  if (!context) {
    throw new Error("useQuickView must be used within a QuickViewProvider");
  }
  return context;
};

export const useOptionalQuickView = (): QuickViewContextType | undefined =>
  useContext(QuickViewContext);