/**
 * overlays/Toast.tsx —— 角标提示（纯呈现）
 * 只做：tone → 图标/色 + 文字；生命周期与计时归 ToastProvider
 * 样式全部来自 main/config/toast.css（--toast-*），调用点不写样式
 */
import { CheckCircle2, XCircle, Info, X } from "lucide-react";
import { Button } from "../buttons/Button";

export type ToastType = "done" | "failed" | "info";

export interface ToastProps {
  type: ToastType;
  title: string;
  message?: string;
  onClose: () => void;
}

const TONE: Record<ToastType, { icon: typeof Info; varc: string }> = {
  done: { icon: CheckCircle2, varc: "--success" },
  failed: { icon: XCircle, varc: "--danger" },
  info: { icon: Info, varc: "--primary" },
};

export function Toast({ type, title, message, onClose }: ToastProps) {
  const { icon: Icon } = TONE[type];

  return (
    <div className="toast-anchor">
      <div className="toast-shell">
        <div className={`mt-0.5 shrink-0 toast-icon--${type}`}>
          <Icon className="w-(--icon) h-(--icon) shrink-0" />
        </div>

        <div className="flex flex-col gap-1 pr-6">
          <span className="item-title">{title}</span>
          {message && <span className="sans-note break-words">{message}</span>}
        </div>

        <Button
          variant="ghost"
          onClick={onClose}
          className="btn-icon absolute top-2 right-2"
          icon={<X className="w-(--icon) h-(--icon) shrink-0" />}
        />
      </div>
    </div>
  );
}
