/**
 * display/CodeTag.tsx —— 字段标签（全局统一 2 种样式）
 * main: 亮底亮字（用于 LabelDefine、LabelResult 主标签）
 * sub:  暗底暗字（用于 LabelEdit 档位串、LabelResult 叶子）
 */
import type { ReactNode } from "react";

export type CodeTagTone = "main" | "sub";

// 👈 抛弃 bg-card 这种受外部影响的颜色，直接用绝对的色值定死这 2 种样式
const TONE: Record<CodeTagTone, string> = {
  main: "bg-[#2a2d35] text-[#94a3b8]", 
  sub: "bg-[#1a1d24] text-[#64748b]",  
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
  // 👈 去掉了 className 参数，防止外部再乱加样式破坏统一
  return (
    <code className={`inline-flex items-center rounded px-2 py-0.5 ${TONE[tone]} ${className}`}>
      {children}
    </code>
  );
}