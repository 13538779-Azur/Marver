/**
 * useRunTrace.tsx — 运行结果的显示入口
 * 只把 trace 与上下文传进 RunTables，呈现细节都在组件里。
 */
import type { ReactNode } from "react";
import { RunTables, type RunRow, type StepDefs } from "./RunTables";
import type { TraceStep } from "./useRun";

export function useRunTrace(
  trace: TraceStep[],
  opts: {
    code?: string;
    multi?: boolean;
    runs?: RunRow[];
    defs?: StepDefs;
    running?: boolean;
    msg?: string;
    progress?: any[];
  } = {},
): ReactNode {
  return (
    <RunTables
      trace={trace}
      code={opts.code}
      runs={opts.runs}
      defs={opts.defs}
      multi={opts.multi}
      running={opts.running}
      msg={opts.msg}
      progress={opts.progress}
    />
  );
}
