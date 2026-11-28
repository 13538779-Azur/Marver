/**
 * RunningOutput.tsx — 运行反馈：瀑布流文字
 *
 * 标准容器：只管「运行输出」这类瀑布流文字的呈现。
 * 职责：外壳 + 标题栏 + 滚动区 + 逐行渲染 + 运行时闪烁光标 + 日志更新自动滚底。
 * 范围：纯展示，不持业务状态；logs / status 由调用方喂入，不含 fetch/轮询。
 * 文字：默认用 mono-muted 渲染。
 */
import { useEffect, useRef } from "react";
import { Panel } from "@/containers/Panel";
import type { DoState } from "@/types/typesStateLight";


type Props = {
  title?: string;
  logs: string[];
  status?: DoState;
  className?: string;
};

export function RunningOutput({
  title = "运行输出",
  logs,
  status = "idle",
  className = "",
}: Props) {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  return (
    <Panel pad="none" className={`overflow-hidden flex flex-col panel-h-scroll ${className}`}>
      <div className="px-4 py-2 flex items-center border-b border-border">
        <code className="mono-muted">{title}</code>
      </div>
      <div className="p-4 flex-1 overflow-y-auto whitespace-pre-wrap">
        {logs.map((log, idx) => (
          <div key={idx} className="mb-1">
            <code className="mono-muted">{log}</code>
          </div>
        ))}
        {status === "doing" && (
          <span className="animate-pulse inline-block w-2 h-4 bg-success ml-1 align-middle" />
        )}
        <div ref={endRef} />
      </div>
    </Panel>
  );
}
