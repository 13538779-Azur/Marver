/**
 * useRunTrace.tsx — 运行结果（trace）的显示逻辑容器
 * 采用与 Git 记录完全一致的双引导线结构。
 */
import type { ReactNode } from "react";
import { MultiLineText } from "@/containers/MultiLineText";
import { MultiLineTextArea } from "@/containers/MultiLineTextArea";
import { CodeTag } from "@/widgets";

// 这里的类型对应你后端 runner 的 trace 数据结构
export type TraceItem = {
  func: string;
  output: any;
  emit: string[];
  status: "ok" | "fail";
  ms: number;
  error?: string;
};

export function useRunTrace(trace: TraceItem[]): ReactNode {
  if (!trace || trace.length === 0) {
    return <div className="text-sm text-muted-foreground">尚未运行</div>;
  }

  return (
    <MultiLineTextArea>
      {trace.map((item, idx) => {
        const isFail = item.status === "fail";
        
        return (
          <MultiLineText
            key={idx}
            primary={
              <div className="flex items-center gap-2">
                <span className="item-title text-fg-2">{item.func}</span>
                <span className={`sans-note ${isFail ? "text-danger" : "text-success"}`}>
                  {item.status === "ok" ? "成功" : "失败"}
                </span>
                <span className="mono-faint">{item.ms}ms</span>
              </div>
            }
            summary={
              isFail ? (
                <span className="text-danger font-mono text-xs">{item.error}</span>
              ) : (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="sans-note">产出:</span>
                  {item.emit?.length ? item.emit.map(col => (
                    <CodeTag key={col} tone="sub">{col}</CodeTag>
                  )) : <span className="sans-note">无</span>}
                </div>
              )
            }
            detail={
              // 展开详情：显示 output 的 JSON 字符串
              <div className="bg-muted/10 p-2 rounded border border-border/40 font-mono text-xs overflow-auto max-h-48">
                <pre>{JSON.stringify(item.output, null, 2)}</pre>
              </div>
            }
          />
        );
      })}
    </MultiLineTextArea>
  );
}