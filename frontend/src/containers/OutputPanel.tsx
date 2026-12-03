/**
 * OutputPanel.tsx — 输出面板外壳
 * 只负责：标题栏、状态灯、可滚动内容区。业务数据由调用方以 children 注入。
 */
import type { ReactNode } from "react";
import type { DoState } from "@/types/typesStateLight";
import { PageSection } from "@/containers/Page";

type Props = {
  title?: ReactNode;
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
      <div className="shrink-0 border-b border-border/50 pb-text mb-text">
        <PageSection
          title={title}
          end={
            <div className="flex items-center gap-text shrink-0">
              {end}
              {status === "doing" ? (
                <>
                  <span className="sans-note">运行中</span>
                  <span className="animate-pulse inline-block w-text h-text rounded-full bg-success" />
                </>
              ) : (
                <span className="sans-note opacity-50">
                  {status === "done" ? "已完成" : status === "failed" ? "失败" : "等待"}
                </span>
              )}
            </div>
          }
        />
      </div>

      {/* 内容区 */}
      <div className="flex-1 overflow-y-auto py-text">{children}</div>
    </div>
  );
}
