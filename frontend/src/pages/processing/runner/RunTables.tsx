/**
 * RunTables.tsx —— 运行结果的宽表视图（每步一张表，纵向堆叠）
 *
 * 列一律按契约分：主表只放 emit 主列，统计/辅助一律进辅助输出区。
 * 列宽统一栅格：代码列固定 120px，其后 5 槽等分（所有表同一口径）。
 */
import { useState } from "react";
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

export type { RunRow, ColDef, StepDefs } from "./useRunSteps";

type Props = {
  trace?: TraceStep[];
  code?: string;
  runs?: RunRow[];
  defs?: StepDefs;     // slot → 主列 / 辅助列定义
  multi?: boolean;
};

export function RunTables({ trace = [], code, runs, defs, multi = false }: Props) {
  const rows: RunRow[] = runs && runs.length ? runs : [{ code, status: "ok", trace }];
  const [open, setOpen] = useState<string | null>(null);
  const [openRow, setOpenRow] = useState<RunRow | null>(null);
  const vms = useRunSteps(rows, defs);

  if (vms.length === 0) return <div className="sans-note">尚未运行</div>;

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
              activeId={open}
              onActivate={(id, row) => { setOpen(id); setOpenRow(row); }}
            />
            {openRow && (
              <DetailTable cols={cols} code={openRow.code} trace={openRow.trace} />
            )}

            <AuxTable auxRows={auxRows} multi={multi} />
          </div>
        );
      })}
    </div>
  );
}
