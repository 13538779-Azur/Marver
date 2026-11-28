/**
 * overlays/ToastProvider.tsx —— 提示的行为层（唯一）
 * 只做：存一条提示、到点自动关闭、对外暴露 showToast
 * 计时器在此，不在 Toast（Toast 是纯呈现）
 */
import { createContext, useContext, useEffect, useRef, useState, ReactNode } from "react";
import { Toast, type ToastType } from "./Toast";

export type ToastOptions = {
  type: ToastType;
  title: string;
  message?: string;
};

/** 与 main/config/toast.css 的 --toast-duration 保持一致 */
const TOAST_DURATION = 3000;

const ToastContext = createContext<{ showToast: (options: ToastOptions) => void } | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastOptions | null>(null);
  const timer = useRef<number | null>(null);

  const clear = () => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
  };

  const showToast = (options: ToastOptions) => {
    clear();
    setToast(options);
    timer.current = window.setTimeout(() => setToast(null), TOAST_DURATION);
  };

  const closeToast = () => {
    clear();
    setToast(null);
  };

  useEffect(() => clear, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {toast && <Toast type={toast.type} title={toast.title} message={toast.message} onClose={closeToast} />}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used within ToastProvider");
  return context;
}
