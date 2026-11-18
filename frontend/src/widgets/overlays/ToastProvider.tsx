import { createContext, useContext, useState, ReactNode } from "react";
import { Toast } from "./Toast";

type ToastOptions = {
  type: "success" | "error" | "info";
  title: string;
  message?: string;
};

const ToastContext = createContext<{
  showToast: (options: ToastOptions) => void;
} | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toastState, setToastState] = useState<ToastOptions & { isOpen: boolean }>({
    isOpen: false,
    type: "info",
    title: "",
  });

  const showToast = (options: ToastOptions) => {
    setToastState({ ...options, isOpen: true });
  };

  const closeToast = () => {
    setToastState((prev) => ({ ...prev, isOpen: false }));
  };

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <Toast
        isOpen={toastState.isOpen}
        onClose={closeToast}
        type={toastState.type}
        title={toastState.title}
        message={toastState.message}
      />
    </ToastContext.Provider>
  );
}

// 供全站调用的 Hook
export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used within ToastProvider");
  return context;
}