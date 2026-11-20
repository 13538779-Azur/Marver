/**
 * RunningOutput.tsx — 运行反馈：瀑布流文字
 *
 * 标准容器：只管「运行输出」这类瀑布流文字的呈现。
 * 职责：外壳 + 标题栏 + 滚动区 + 逐行渲染 + 运行时闪烁光标 + 日志更新自动滚底。
 * 范围：纯展示，不持业务状态；logs / status 由调用方喂入，不含 fetch/轮询。
 * 文字：默认用 CodeNote 渲染。
 */
import { useEffect, useRef } from "react";
import { CodeNote } from "../../main/config/typography";

type Props = {
  title?: string;
  logs: string[];
  status?: "idle" | "running" | "success" | "error";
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
    <div
      className={`bg-card border border-border rounded-xl overflow-hidden flex flex-col h-[450px] ${className}`}
    >
      <div className="px-4 py-2 bg-muted flex items-center border-b border-border">
        <CodeNote>{title}</CodeNote>
      </div>
      <div className="p-4 flex-1 overflow-y-auto whitespace-pre-wrap">
        {logs.map((log, idx) => (
          <div key={idx} className="mb-1">
            <CodeNote>{log}</CodeNote>
          </div>
        ))}
        {status === "running" && (
          <span className="animate-pulse inline-block w-2 h-4 bg-success ml-1 align-middle" />
        )}
        <div ref={endRef} />
      </div>
    </div>
  );
}
