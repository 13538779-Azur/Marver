/**
 * RunTables.tsx —— 运行结果的宽表视图（每步一张表，纵向堆叠）
 *
 * 列一律按契约分：主表只放 emit 主列，统计/辅助一律进辅助输出区。
 * 列宽统一栅格：代码列固定 120px，其后 5 槽等分（所有表同一口径）。
 */
import type { TraceStep } from "./useRun";
import {
  useRunSteps,
  CODE_W,
  SLOT_W,
  PASS_COLS,
  type RunRow,
  type StepDefs,
} from "./useRunSteps";

import { type DataCol } from "@/containers/DataTable";
import { DetailTable } from "./DetailTable";
import { AuxTable } from "./AuxTable";
import { MainTable } from "./MainTable";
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
      {vms.map(vm => {
        const { i, operator, ms, mainCols, auxRows, pads, okCount, failCount } = vm;

        const cols: DataCol[] = [
          { key: "code", label: "代码", width: `${CODE_W}px`, sticky: "left" },
          ...mainCols.map(c => ({ key: c.key, label: c.label, subtitle: c.key, width: SLOT_W })),
          ...Array.from({ length: pads }, (_, k) => ({ key: `pad${k}`, label: "", width: SLOT_W })),
          ...PASS_COLS.map(k => ({ key: k, label: k, width: SLOT_W })),
        ];

        return (
          <div
            key={i}
            className="space-y-text pb-lg border-b border-border/50 last:border-b-0 last:pb-0 overflow-x-auto"
            style={{ ["--cols" as any]: cols.map(c => c.width ?? "minmax(0,1fr)").join(" ") }}
          >
            <div className="flex items-center gap-text">
              <span className="subtitle">{operator}</span>
              <span className="sans-note text-success">成功 {okCount}</span>
              {failCount > 0 && <span className="sans-note text-danger">失败 {failCount}</span>}
              <span className="mono-faint">{ms}ms</span>
            </div>

            <MainTable
              i={i}
              rows={rows}
              cols={cols}
              mainCols={mainCols}
              pads={pads}
              activeId={t.activeId}
              onActivate={t.activate}
            />

            {(!multi || t.activeRow) && (
              <DetailTable
                cols={cols}
                steps={t.steps}
                marks={t.marks}
                dates={t.dates}
                byDate={t.byDate}
                passCols={t.passCols}
              />
            )}

            {multi && <AuxTable auxRows={auxRows} multi={multi} />}
          </div>
        );
      })}
    </div>
  );
}
