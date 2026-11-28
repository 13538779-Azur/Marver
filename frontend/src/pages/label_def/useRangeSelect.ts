/**
 * pages/label_def/useRangeSelect.ts —— 区间集选点（独立 hook，暂不接入页面）
 *
 * 目的：把"点在列内怎么并入已选集合"这件事从页面里拿出来，单独可测。
 * 口径：业务上选的是区间集，不会跳档，所以
 *   未选中 → 从最近的已选点铺到该点（中间档一并选中）
 *   已选中 → 只取消该点，其余保留
 * 行次序由调用方给（页面从 view.ladders 按 y 升序取该列 tiers），本 hook 不猜槽位。
 * 不改 LabelEdit：将来需要时把页面里的 toggle 换成这里的 pick 即可。
 */
import { useCallback, useState } from "react";

export type PickCol = { rail: string; tiers: string[] };

/** 纯函数：把 tier 并入已选集合 */
export function mergePick(selected: string[], rows: string[], tier: string): string[] {
  const bi = rows.indexOf(tier);
  if (bi < 0) return selected;
  if (selected.includes(tier)) return selected.filter(t => t !== tier);
  if (!selected.length) return [tier];

  let ai = bi;
  let best = Number.POSITIVE_INFINITY;
  for (const t of selected) {
    const idx = rows.indexOf(t);
    if (idx < 0) continue;
    const d = Math.abs(idx - bi);
    if (d < best) {
      best = d;
      ai = idx;
    }
  }
  const lo = Math.min(ai, bi);
  const hi = Math.max(ai, bi);
  return Array.from(new Set([...selected, ...rows.slice(lo, hi + 1)]));
}

/** 纯函数：已选集合在 rows 次序上的起止行号（无选中返回 null，供 UI 标段用） */
export function spanOf(selected: string[], rows: string[]): { lo: number; hi: number } | null {
  const idx = selected.map(t => rows.indexOf(t)).filter(i => i >= 0);
  if (!idx.length) return null;
  return { lo: Math.min(...idx), hi: Math.max(...idx) };
}

export function useRangeSelect(init: PickCol[] = []) {
  const [cols, setCols] = useState<PickCol[]>(init);

  /** x：第几列；rows：该列按行序的 tier 列表（调用方给） */
  const pick = useCallback((x: number, tier: string, rows: string[]) => {
    setCols(prev => prev.map((c, i) => (i === x ? { ...c, tiers: mergePick(c.tiers, rows, tier) } : c)));
  }, []);

  const clear = useCallback((x: number) => {
    setCols(prev => prev.map((c, i) => (i === x ? { ...c, tiers: [] } : c)));
  }, []);

  const reset = useCallback(() => {
    setCols(prev => prev.map(c => ({ ...c, tiers: [] })));
  }, []);

  return { cols, setCols, pick, clear, reset };
}
