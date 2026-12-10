/**
 * DetailTable.tsx —— 明细表：一股多行，按标记日期展开日线窗口。
 *
 * 只做：标头、高度、自己的横向。
 * 不做：滚动联动、窗口计算（暂留内部，下一步迁 useDailyWindow）。
 */
import { useEffect, useState } from "react";
import { rows } from "../../../services/serviceRead";
import { DataTable, type DataCol, type DataRow } from "@/containers/DataTable";
import { cellValue, marksOf } from "./useRunSteps";
import type { TraceStep } from "./useRun";

export function DetailTable({ cols, code, trace }: { cols: DataCol[]; code?: string; trace?: TraceStep[] }) {
  const steps = (trace || []).filter(t => t.status !== "fail");
  const marks = steps.map(t => marksOf((t.output || {}) as Record<string, any>));
  const seen = new Set<string>();
  marks.forEach(ms => ms.forEach(m => seen.add(m.date)));
  const labs = Array.from(seen).sort();

  const [daily, setDaily] = useState<any[]>([]);
  useEffect(() => {
    if (!code) { setDaily([]); return; }
    let alive = true;
    rows(code)
      .then(d => { if (alive) setDaily((d && d.data) || []); })
      .catch(() => { if (alive) setDaily([]); });
    return () => { alive = false; };
  }, [code]);

  const all = daily.map(r => String(r.date));
  let lo = 0;
  let hi = all.length - 1;
  if (all.length && labs.length) {
    const fi = all.indexOf(labs[0]);
    const li = all.lastIndexOf(labs[labs.length - 1]);
    lo = Math.max(0, (fi >= 0 ? fi : 0) - 5);
    hi = Math.min(all.length - 1, (li >= 0 ? li : all.length - 1) + 5);
  }
  const win = lo <= hi ? all.slice(lo, hi + 1) : [];
  const merged = win.slice();
  labs.forEach(d => { if (merged.indexOf(d) < 0) merged.push(d); });
  const dates = merged.sort();
  if (!dates.length) return <div className="sans-note">无可展开的中间结果</div>;

  const passCols = daily.length
    ? Object.keys(daily[0]).filter(k => k !== "code" && k !== "date" && k !== "day_id")
    : [];
  const byDate = new Map(daily.map(r => [String(r.date), r]));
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
    <DataTable cols={cols} rows={dataRows} fit="content" grid dense nowrap stickyHead inheritCols />
  );
}
