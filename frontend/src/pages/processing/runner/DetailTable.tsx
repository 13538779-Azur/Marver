/**
 * DetailTable.tsx —— 明细表：一股多行，按标记日期展开日线窗口。
 *
 * 只做：把 useTables 给的窗口拼成 DataRow 并渲染。
 * 不做：选票、展开态、取数、截窗（全归 useTables）。
 */
import { DataTable, type DataCol, type DataRow } from "@/containers/DataTable";
import { cellValue, type Mark } from "./useRunSteps";
import type { TraceStep } from "./useRun";

type Props = {
  cols: DataCol[];
  steps: TraceStep[];
  marks: Mark[][];
  dates: string[];
  byDate: Map<string, any>;
  passCols: string[];
};

export function DetailTable({ cols, steps, marks, dates, byDate, passCols }: Props) {
  const cell = (si: number, d: string) => marks[si].filter(m => m.date === d).map(m => m.text).join("  ");

  const dataRows: DataRow[] = dates.map(d => {
    const cells: Record<string, any> = {};
    cols.forEach((c, ci) => {
      if (ci === 0) { cells[c.key] = <span className="mono-main">{d}</span>; return; }
      const si = steps.findIndex(t => t.operator === c.key);
      if (si >= 0) {
        const v = cell(si, d);
        cells[c.key] = <span className="mono-muted" title={v}>{v}</span>;
        return;
      }
      if (passCols.indexOf(c.key) >= 0) {
        cells[c.key] = <span className="mono-muted">{cellValue(byDate.get(d)?.[c.key])}</span>;
        return;
      }
      cells[c.key] = "";
    });
    return { id: d, cells };
  });

  return (
    <DataTable cols={cols} rows={dataRows} empty="" fit="content" grid dense nowrap stickyHead inheritCols />
  );
}
