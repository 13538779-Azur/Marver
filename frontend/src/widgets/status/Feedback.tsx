import { Loader2, CheckCircle2, XCircle, CircleSlash } from "lucide-react";
import type { DoState } from "@/types/typesStateLight";

// 归一自 typesStateLight 的 DoState（原 computing→doing、success→done、stopped→paused）
export type FeedbackStatus = DoState;

export function Feedback({ 
  status, 
  message 
}: { 
  status: FeedbackStatus, 
  message?: string 
}) {
  const baseStyle = "inline-flex items-center gap-1.5 h-7 px-2 rounded";
  
  let Icon = Loader2;
  let color = "text-muted-foreground";
  let defaultText = "";

  switch (status) {
    case "idle":
      break;
    case "submitting":
      Icon = Loader2;
      color = "text-muted-foreground";
      defaultText = "提交中...";
      break;
    case "doing":
      Icon = Loader2;
      color = "text-muted-foreground";
      defaultText = "执行中...";
      break;
    case "done":
      Icon = CheckCircle2;
      color = "text-success";
      defaultText = "已完成";
      break;
    case "failed":
      Icon = XCircle;
      color = "text-danger";
      defaultText = "执行报错";
      break;
    case "paused":
      Icon = CircleSlash;
      color = "text-muted-foreground";
      defaultText = "已中止";
      break;
  }

  const isSpinning = status === "submitting" || status === "doing";

  return (
    <div className={`${baseStyle} ${color}`}>
      <Icon className={`w-(--icon) h-(--icon) shrink-0 ${isSpinning ? "animate-spin" : ""}`} />
      <span className="sans-note">{message || defaultText}</span>
    </div>
  );
}