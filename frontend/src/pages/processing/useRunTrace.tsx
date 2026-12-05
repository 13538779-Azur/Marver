/**
 * useRunTrace.tsx — 运行结果（trace）的显示逻辑容器
 */
import type { ReactNode } from "react";
import { MultiLineText } from "@/containers/MultiLineText";
import { MultiLineTextArea } from "@/containers/MultiLineTextArea";
import { CodeTag } from "@/widgets";

// 👈 从数据源头引入严格类型，彻底消灭 any
import type { TraceStep } from "./useRun";
// 👈 顺手引入输出格式化工具，让 detail 看起来更易读
import { formatOutput } from "./format";

export function useRunTrace(trace: TraceStep[]): ReactNode {
  if (!trace || trace.length === 0) {
    return <div className="text-sm text-muted-foreground">尚未运行</div>;
  }

  return (
    <MultiLineTextArea>
      {trace.map((item, idx) => {
        const isFail = item.status === "fail";
        // 用 format.ts 里的工具把 JSON 变成易读的多行文本
        const formattedOutput = item.output ? formatOutput(item.output).join("\n") : "无输出";

        return (
          <MultiLineText
            key={idx}
            primary={
              <div className="flex items-center gap-text">
                <span className="item-title text-fg-2">{item.operator}</span>
                <span className={`sans-note ${isFail ? "text-danger" : "text-success"}`}>
                  {isFail ? "失败" : "成功"}
                </span>
                <span className="mono-faint">{item.ms}ms</span>
              </div>
            }
            summary={
              isFail ? (
                <span className="text-danger font-mono text-xs">{item.error}</span>
              ) : (
                <div className="flex items-center gap-inline flex-wrap">
                  <span className="sans-note">产出:</span>
                  {item.emit?.length ? item.emit.map((col: string) => (
                    <CodeTag key={col} tone="sub">{col}</CodeTag>
                  )) : <span className="sans-note">无</span>}
                </div>
              )
            }
            detail={
              <div className="bg-muted/10 p-text rounded-sm border border-border/40 font-mono text-xs whitespace-pre-wrap leading-relaxed">
                {isFail ? `Error: ${item.error}` : formattedOutput}
              </div>
            }
          />
        );
      })}
    </MultiLineTextArea>
  );
}