/**
 * display/CodeTag.tsx —— 字段标签（全局统一 2 种样式，背景固定 bg-card）
 * main (14px 辅色)：主字段，如 LabelDefine 的 Key、LabelResult 标签名旁
 * sub  (12px 弱色)：辅字段，如叶子行的 rail/tier、LabelEdit 右栏档位串
 */
import type { ReactNode } from "react";

export type CodeTagTone = "main" | "sub";

const TONE: Record<CodeTagTone, string> = {
  main: "text-sm mono-muted",    // 14号 辅色
  sub: "text-xs mono-faint",     // 12号 弱色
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
    <code className={`inline-flex items-center bg-muted/80 rounded px-2 py-0.5 border border-border/40 ${TONE[tone]} ${className}`}>
      {children}
    </code>
  );
}
