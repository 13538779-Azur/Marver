import { CheckCircle2, XCircle, Info, X } from "lucide-react";
import { useEffect } from "react";
import { Button } from "../buttons/Button";

export interface ToastProps {
  isOpen: boolean;
  onClose: () => void;
  type: "success" | "error" | "info";
  title: string;
  message?: string;
}

export function Toast({ isOpen, onClose, type, title, message }: ToastProps) {
  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => onClose(), 3000);
      return () => clearTimeout(timer);
    }
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isSuccess = type === "success";
  const isError = type === "error";

  return (
    <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[9999] animate-in zoom-in-95 fade-in duration-200">
      {/* 🌟 强制写死深色背景和颜色，脱离全局 dark 依赖 */}
      <div className="flex items-start gap-3 w-[320px] p-4 bg-[#0b0f19] border border-[#2e3545] rounded-lg shadow-2xl relative">
        
        {/* 图标 */}
        <div className={`mt-0.5 shrink-0 ${isSuccess ? 'text-green-500' : isError ? 'text-red-500' : 'text-blue-500'}`}>
          {isSuccess && <CheckCircle2 className="w-5 h-5" />}
          {isError && <XCircle className="w-5 h-5" />}
          {!isSuccess && !isError && <Info className="w-5 h-5" />}
        </div>
        
        {/* 文字区 */}
        <div className="flex flex-col gap-1 pr-6">
          <span className="text-sm font-medium text-white">{title}</span>
          {message && <span className="text-xs text-[#94a3b8] break-words leading-relaxed">{message}</span>}
        </div>

        {/* 关闭按钮 */}
        <Button 
          variant="ghost" 
          onClick={onClose} 
          className="absolute top-2 right-2 px-1.5 h-6 w-6 text-[#475569] hover:text-white hover:bg-white/10" 
          icon={<X className="w-4 h-4" />} 
        />
      </div>
    </div>
  );
}