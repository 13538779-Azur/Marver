/**
 * useTables.ts —— 运行结果三张表的关联（主表 / 明细 / 辅助）
 *
 * role: 一步之内三张表的状态持有者：选票、展开态、明细的日线窗口
 * not_do: 不渲染、不拼 DataRow、不管列定义（cols 由调用方算）、不判业务
 * surface: useTables({ rows, code, multi }) →
 *          { activeId, activeRow, activate, steps, marks, dates, byDate, passCols, loading }
 * 口径: 单票自动展开唯一票；多票 / 全市场只展开点中的票
 * debt: activeId 形如 "步序号:行序号"，由 MainTable 生成、本文件按此解析取票；
 *       仍取整只票的全量日线在前端截窗，未下推到后端
 */
import { useEffect, useState } from "react";
import { rows as readRows } from "../../../services/serviceRead";
import { marksOf, type Mark, type RunRow } from "./useRunSteps";
import type { TraceStep } from "./useRun";

const PAD = 5;

function pickIndex(id: string | null): number {
  if (!id) return -1;
  const [, ri] = id.split(":");
  const n = Number(ri);
  return Number.isFinite(n) ? n : -1;
}

export function useTables({ rows, code, multi = false }: {
  rows: RunRow[];
  code?: string;
  multi?: boolean;
}) {
  const [activeId, setActiveId] = useState<string | null>(null);

  // 选票：单票锁唯一票，多票看点击
  const activeRow: RunRow | null = multi
    ? (rows[pickIndex(activeId)] ?? null)
    : (rows[0] ?? null);

  const steps: TraceStep[] = (activeRow?.trace || []).filter(t => t.status !== "fail");
  const marks: Mark[][] = steps.map(t => marksOf((t.output || {}) as Record<string, any>));
  const seen = new Set<string>();
  marks.forEach(ms => ms.forEach(m => seen.add(m.date)));
  const labs = Array.from(seen).sort();

  // 取数
  const targetCode = multi ? activeRow?.code : (activeRow?.code || code);
  const [daily, setDaily] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!targetCode) {
      setDaily([]);
      setLoading(false);
      return;
    }
    let alive = true;
    setLoading(true);
    readRows(targetCode)
      .then(d => { if (alive) setDaily((d && d.data) || []); })
      .catch(() => { if (alive) setDaily([]); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [targetCode]);

  // 截窗：标记日期各留 PAD 根，窗口外补上标记本身
  const all = daily.map(r => String(r.date));
  let lo = 0;
  let hi = all.length - 1;
  if (all.length && labs.length) {
    const fi = all.indexOf(labs[0]);
    const li = all.lastIndexOf(labs[labs.length - 1]);
    lo = Math.max(0, (fi >= 0 ? fi : 0) - PAD);
    hi = Math.min(all.length - 1, (li >= 0 ? li : all.length - 1) + PAD);
  }
  const win = lo <= hi ? all.slice(lo, hi + 1) : [];
  const merged = win.slice();
  labs.forEach(d => { if (merged.indexOf(d) < 0) merged.push(d); });
  const dates = merged.sort();

  const passCols = daily.length
    ? Object.keys(daily[0]).filter(k => k !== "code" && k !== "date" && k !== "day_id")
    : [];
  const byDate = new Map(daily.map(r => [String(r.date), r]));

  const activate = (id: string) => setActiveId(prev => (prev === id ? null : id));

  return { activeId, activeRow, activate, steps, marks, dates, byDate, passCols, loading };
}
