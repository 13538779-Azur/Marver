import { Square } from "lucide-react";

interface StopTaskButtonProps {
  onClick: () => void;
  disabled?: boolean;
}

export function StopTaskButton({ onClick, disabled }: StopTaskButtonProps) {
  return (
    <button 
      onClick={onClick} 
      disabled={disabled}
      className="px-4 py-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-500 border border-red-500/30 flex items-center justify-center gap-2 font-bold text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
    >
      <Square className="w-4 h-4 fill-red-500" />
      强行停止
    </button>
  );
}
