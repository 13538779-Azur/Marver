import { CheckCircle2, XCircle, X } from "lucide-react";
import { useEffect } from "react";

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
    <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 animate-in zoom-in-95 fade-in duration-200">
      <div className={`flex items-center gap-3 px-5 py-4 rounded-lg shadow-xl border ${isSuccess ? 'bg-green-500/10 border-green-500/30 text-green-500' : 'bg-red-500/10 border-red-500/30 text-red-500'}`}>
        {isSuccess ? <CheckCircle2 className="w-5 h-5 shrink-0" /> : <XCircle className="w-5 h-5 shrink-0" />}
        <div className="flex flex-col">
          <span className="font-bold text-xs">{isSuccess ? "保存成功" : "保存失败"}</span>
          <span className="text-xs opacity-80">{data.msg}</span>
        </div>
        <button onClick={onClose} className="ml-4 p-1 hover:bg-black/10 rounded-md transition-colors">
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
