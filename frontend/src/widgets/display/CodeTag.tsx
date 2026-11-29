/**
 * display/CodeTag.tsx —— 字段标签（英文 key / tier 的容器）
 *
 * 两档，底色统一 bg-card：
 *   main 14 号辅色（主字段：定义里的 Key、标签名旁的 key）
 *   sub  12 号弱色（辅字段：叶子行的 rail/tier、右栏档位串）
 */
import type { ReactNode } from "react";

export type CodeTagTone = "main" | "sub";

const TONE: Record<CodeTagTone, string> = {
  main: "mono-muted",
  sub: "mono-faint",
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
    <code className={`inline-flex items-center bg-card rounded px-2 py-0.5 ${TONE[tone]} ${className}`}>
      {children}
    </code>
  );
}
