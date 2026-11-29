/**
 * display/CodeTag.tsx —— 字段标签（全局统一 2 种样式，背景固定 bg-card）
 * main (14px 辅色)：主字段，如 LabelDefine 的 Key、LabelResult 标签名旁
 * sub  (12px 弱色)：辅字段，如叶子行的 rail/tier、LabelEdit 右栏档位串
 */
import type { ReactNode } from "react";

export type CodeTagTone = "main" | "sub";

const TONE: Record<CodeTagTone, string> = {
  main: "bg-muted/60 text-fg-2 border-border/50",
  sub: "bg-muted/20 text-fg-3 border-border/20",
};

export function CodeTag({
  children,
  tone = "main",
  className = "",
}: {
  children: ReactNode;
  tone?: CodeTagTone;
  className?: string;
}) {
  return (
    <code className={`inline-flex items-center text-xs rounded px-2 py-0.5 border ${TONE[tone]} ${className}`}>
      {children}
    </code>
  );
}
