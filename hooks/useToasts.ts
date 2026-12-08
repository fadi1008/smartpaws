import { useState, useCallback } from "react";

export interface Toast {
  id: string;
  type: "success" | "error" | "info";
  message: string;
  duration?: number;
}

// Simple ID generator (no uuid dependency)
function generateId(): string {
  return `toast_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

export function useToasts(defaultLimit = 3) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const addToast = useCallback(
    (type: "success" | "error" | "info", message: string, duration?: number) => {
      const id = generateId();
      const toast: Toast = { id, type, message, duration };
      
      setToasts((prev) => [toast, ...prev].slice(0, defaultLimit));
      
      return id;
    },
    [defaultLimit]
  );

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return { toasts, addToast, removeToast };
}
