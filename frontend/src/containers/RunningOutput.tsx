/**
 * RunningOutput.tsx — 运行反馈外壳
 * 兼容两代 API：支持传 children（新一代），也支持传 logs 字符串数组（老一代）。
 */
import type { ReactNode } from "react";
import type { DoState } from "@/types/typesStateLight";

type Props = {
  title?: string;
  logs?: string[]; // 👈 新增：兼容老的传参方式
  status?: DoState;
  className?: string;
  children?: ReactNode;
};

export function RunningOutput({
  title = "运行输出",
  logs,
  status = "idle",
  className = "",
  children,
}: Props) {
  // 如果没传 children 但传了 logs，自动把 logs 转成纯文本渲染
  const content = children ? children : (
    <div className="space-y-1">
      {logs?.map((log, idx) => (
        <div key={idx} className="font-mono text-sm whitespace-pre-wrap">{log}</div>
      ))}
    </div>
  );

  return (
    <div className={`flex flex-col flex-1 overflow-hidden ${className}`}>
      {/* 标题栏：左侧标题，右侧状态 */}
      <div className="flex items-center justify-between px-(--gap-block) py-(--gap-text) shrink-0">
        <span className="item-title text-fg-2">{title}</span>
        {status === "doing" ? (
          <div className="flex items-center gap-(--gap-text)">
            <span className="sans-note">运行中</span>
            <span className="animate-pulse inline-block w-(--gap-text) h-(--gap-text) rounded-(--radius-full) bg-success" />
          </div>
        ) : (
          <span className="sans-note opacity-50">
            {status === "done" ? "已完成" : status === "failed" ? "失败" : "等待"}
          </span>
        )}
      </div>

      {/* 内容区：渲染 children 或 logs */}
      <div className="flex-1 overflow-y-auto px-4 py-2">
        {content}
      </div>
    </div>
  );
}