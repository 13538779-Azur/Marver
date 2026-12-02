/**
 * OutputPanel.tsx — 输出面板外壳
 * 只负责：标题栏、状态灯、可滚动内容区。业务数据由调用方以 children 注入。
 */
import type { ReactNode } from "react";
import type { DoState } from "@/types/typesStateLight";

type Props = {
  title?: string;
  end?: ReactNode;
  status?: DoState;
  className?: string;
  children?: ReactNode;
};

export function OutputPanel({
  title = "输出",
  end,
  status = "idle",
  className = "",
  children,
}: Props) {
  return (
    <div className={`flex flex-col flex-1 overflow-hidden ${className}`}>
      {/* 标题栏：左侧标题，右侧状态 */}
      <div className="flex items-center justify-between px-block py-text shrink-0">
        <div className="flex items-center gap-text min-w-0">
          <span className="item-title text-fg-2">{title}</span>
          {end}
        </div>
        {status === "doing" ? (
          <div className="flex items-center gap-text">
            <span className="sans-note">运行中</span>
            <span className="animate-pulse inline-block w-text h-text rounded-full bg-success" />
          </div>
        ) : (
          <span className="sans-note opacity-50">
            {status === "done" ? "已完成" : status === "failed" ? "失败" : "等待"}
          </span>
        )}
      </div>

      {/* 内容区 */}
      <div className="flex-1 overflow-y-auto px-4 py-2">{children}</div>
    </div>
  );
}
