import { useState } from "react";

export interface Toast {
  id: string;
  type: "success" | "error" | "info";
  message: string;
}

export function useToast(limit = 1) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  function addToast(toast: Toast) {
    setToasts((prev) => {
      const updated = [toast, ...prev].slice(0, limit);
      return updated;
    });
  }

  function removeToast(id: string) {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }

  return { toasts, addToast, removeToast };
}
