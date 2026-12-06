/**
 * useRunTrace.tsx — 运行结果的显示入口
 * 只把 trace 与上下文传进 RunTables，呈现细节都在组件里。
 */
import type { ReactNode } from "react";
import { RunTables, type RunRow } from "./RunTables";
import type { TraceStep } from "./useRun";

export function useRunTrace(
  trace: TraceStep[],
  opts: { code?: string; multi?: boolean; runs?: RunRow[]; labels?: Record<string, Record<string, string>> } = {},
): ReactNode {
  return (
    <RunTables
      trace={trace}
      code={opts.code}
      runs={opts.runs}
      labels={opts.labels}
      multi={opts.multi}
    />
  );
}
