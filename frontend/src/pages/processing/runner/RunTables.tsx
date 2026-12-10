/**
 * RunTables.tsx —— 运行结果的编排：每步一块，纵向堆叠
 *
 * 只做：空态三分支 + 把每步交给 StepBlock
 * 不做：列定义、三表摆放、三表状态（分归 StepBlock / useTables）
 */
import type { TraceStep } from "./useRun";
import { useRunSteps, type RunRow, type StepDefs } from "./useRunSteps";
import { StepBlock } from "./StepBlock";
import { useTables } from "./useTables";
import type { ProgressLine } from "@/services/serviceRunner";

export type { RunRow, ColDef, StepDefs } from "./useRunSteps";

type Props = {
  trace?: TraceStep[];
  code?: string;
  runs?: RunRow[];
  defs?: StepDefs;     // slot → 主列 / 辅助列定义
  multi?: boolean;
  running?: boolean;
  msg?: string;
  progress?: ProgressLine[];
};

export function RunTables({ trace = [], code, runs, defs, multi = false,
                          running = false, msg = "", progress = [] }: Props) {
  const rows: RunRow[] = runs && runs.length ? runs : [{ code, status: "ok", trace }];
  const vms = useRunSteps(rows, defs);
  const t = useTables({ rows, code, multi });

  if (vms.length === 0) {
    if (running) {
      const items = [
        "读取股票列表…",
        "读取工单…",
        ...progress
          .filter(l => l.stage || l.func)
          .map(l => (l.stage ? (l.text ?? "") : `[${l.i}/${l.n}] ${l.func} ${l.status} ${l.ms}ms`)),
      ];
      return <div className="sans-note mono-faint">{items[items.length - 1]}</div>;
    }
    if (msg) return <div className="sans-note text-danger">运行失败：{msg}</div>;
    return <div className="sans-note">尚未运行</div>;
  }

  return (
    <div className="space-y-block">
      {vms.map(vm => (
        <StepBlock key={vm.i} vm={vm} rows={rows} multi={multi} t={t} />
      ))}
    </div>
  );
}
