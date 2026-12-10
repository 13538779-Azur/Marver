/**
 * StepBlock.tsx —— 一步的块：标题条 + 主表 + 明细 + 辅助
 *
 * 只做：一步的外框、标题条、三张表的摆放与各自的横滚
 * 不做：数据推导（useRunSteps）、三表状态（useTables）、列定义之外的业务
 */
import { type DataCol } from "@/containers/DataTable";
import { MainTable } from "./MainTable";
import { DetailTable } from "./DetailTable";
import { AuxTable } from "./AuxTable";
import { useRunSteps, CODE_W, SLOT_W, PASS_COLS, type RunRow } from "./useRunSteps";
import type { useTables } from "./useTables";

type StepVM = ReturnType<typeof useRunSteps>[number];
type Tables = ReturnType<typeof useTables>;

type Props = { vm: StepVM; rows: RunRow[]; multi: boolean; t: Tables };

export function StepBlock({ vm, rows, multi, t }: Props) {
  const { i, operator, ms, mainCols, auxRows, pads, okCount, failCount } = vm;

  const cols: DataCol[] = [
    { key: "code", label: "代码", width: `${CODE_W}px`, sticky: "left" },
    ...mainCols.map(c => ({ key: c.key, label: c.label, subtitle: c.key, width: SLOT_W })),
    ...Array.from({ length: pads }, (_, k) => ({ key: `pad${k}`, label: "", width: SLOT_W })),
    ...PASS_COLS.map(k => ({ key: k, label: k, width: SLOT_W })),
  ];
  const colsVar = { ["--cols" as any]: cols.map(c => c.width ?? "minmax(0,1fr)").join(" ") };

  return (
    <div className="space-y-text pb-lg border-b border-border/50 last:border-b-0 last:pb-0">
      <div className="flex items-center gap-text">
        <span className="subtitle">{operator}</span>
        <span className="sans-note text-success">成功 {okCount}</span>
        {failCount > 0 && <span className="sans-note text-danger">失败 {failCount}</span>}
        <span className="mono-faint">{ms}ms</span>
      </div>

      <div className="overflow-x-auto" style={colsVar}>
        <MainTable
          i={i}
          rows={rows}
          cols={cols}
          mainCols={mainCols}
          pads={pads}
          activeId={t.activeId}
          onActivate={t.activate}
        />
      </div>

      {(!multi || t.activeRow) && (
        <div className="overflow-x-auto" style={colsVar}>
          <DetailTable
            cols={cols}
            steps={t.steps}
            marks={t.marks}
            dates={t.dates}
            byDate={t.byDate}
            passCols={t.passCols}
          />
        </div>
      )}

      {multi && <AuxTable auxRows={auxRows} multi={multi} />}
    </div>
  );
}
