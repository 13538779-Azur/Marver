import { Loader2, CheckCircle2, XCircle, CircleSlash } from "lucide-react";

export type FeedbackStatus = "submitting" | "computing" | "success" | "failed" | "stopped";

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
    case "submitting":
      Icon = Loader2;
      color = "text-muted-foreground";
      defaultText = "提交中...";
      break;
    case "computing":
      Icon = Loader2;
      color = "text-muted-foreground";
      defaultText = "计算中...";
      break;
    case "success":
      Icon = CheckCircle2;
      color = "text-success"; // 🌟 改用全局色
      defaultText = "运行成功";
      break;
    case "failed":
      Icon = XCircle;
      color = "text-danger"; // 🌟 改用全局色
      defaultText = "运行报错";
      break;
    case "stopped":
      Icon = CircleSlash;
      color = "text-muted-foreground";
      defaultText = "已中止";
      break;
  }

  const isSpinning = status === "submitting" || status === "computing";

  return (
    <div className={`${baseStyle} ${color}`}>
      <Icon className={`icon ${isSpinning ? "animate-spin" : ""}`} />
      <span className="sans-note">{message || defaultText}</span>
    </div>
  );
}