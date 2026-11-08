import { CheckCircle2, XCircle, X } from "lucide-react";
import { useEffect } from "react";
import { Button } from "./Button";

export function SaveStatusToast({ isOpen, onClose, data }: { isOpen: boolean, onClose: () => void, data: any }) {
  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => onClose(), 3000);
      return () => clearTimeout(timer);
    }
  }, [isOpen, onClose]);

  if (!isOpen || !data) return null;

  const isSuccess = data.success;

  return (
    <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[100] animate-in zoom-in-95 fade-in duration-200">
      <div className="flex items-start gap-3 w-[320px] p-4 bg-[#0b0f19] border border-[#2e3545] rounded-lg shadow-2xl relative">
        
        {/* 图标 */}
        <div className={`mt-0.5 shrink-0 ${isSuccess ? 'text-green-500' : 'text-red-500'}`}>
          {isSuccess ? <CheckCircle2 className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
        </div>
        
        {/* 文字区 (使用 Typography 契约的样式) */}
        <div className="flex flex-col gap-1 pr-6">
          <span className="text-sm font-medium text-white">{isSuccess ? "保存成功" : "保存失败"}</span>
          <span className="text-xs text-[#94a3b8] break-words leading-relaxed">{data.msg}</span>
        </div>

        {/* 关闭按钮 (绝对定位在右上角) */}
        <Button 
          variant="ghost" 
          onClick={onClose} 
          className="absolute top-2 right-2 px-1.5 h-6 w-6 text-[#475569] hover:text-white" 
          icon={<X className="w-4 h-4" />} 
        />
        
      </div>
    </div>
  );
}
