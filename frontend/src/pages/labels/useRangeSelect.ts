/**
 * pages/label_def/useRangeSelect.ts —— 区间集选点 + 阈值区间合并。
 *
 * 两件事
 *   mergePick  点在列内怎么并入已选集合（LabelEdit.toggle 直接调用）
 *   spanOf     已选档位 → 连续区间（面板展示与占比约束共用，
 *              口径同 algorithm/labels/utils/threshold_span.py）
 *
 * 选点口径
 *   未选中 → 从最近的已选点铺到该点（中间档一并选中）
 *   已选中 → 从该段起点截到取消点之上（0~4 取消 2 → 0~1），区间永不断开
 * 行次序由调用方给（页面从 view.ladders 按 y 升序取该列 tiers），本文件不猜槽位。
 */
import { useCallback, useState } from "react";

export type PickCol = { rail: string; tiers: string[] };

/** 纯函数：把 tier 并入已选集合；取消时截断，保证区间连续 */
export function mergePick(selected: string[], rows: string[], tier: string): string[] {
  const bi = rows.indexOf(tier);
  if (bi < 0) return selected;

  if (selected.includes(tier)) {
    // 取消：保留当前段起点到取消点之上，其余整体退出
    const idx = selected.map(t => rows.indexOf(t)).filter(i => i >= 0);
    if (!idx.length) return selected.filter(t => t !== tier);
    const lo = Math.min(...idx);
    return rows.slice(lo, Math.max(bi, lo));
  }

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

/** 档位表里本工具关心的列；boundary 缺失表示该档没有数值阈值 */
export type TierNum = { tier: string; boundary?: number; display?: string };

export type SpanInfo = {
  loIdx: number;
  hiIdx: number;
  count: number;
  /** 是否首尾相接无缺口 */
  contiguous: boolean;
  /** 覆盖到档 0（外侧开放端），此时 outer 为 null */
  openTop: boolean;
  /** 覆盖到末档（内侧开放端） */
  openBottom: boolean;
  /** 区间上界：外侧端上一档的阈值 */
  outer: number | null;
  /** 区间下沿：选中最低档自身的阈值 */
  inner: number | null;
  /** 覆盖整组全部档位 */
  whole: boolean;
  empty: boolean;
};

/** 已选档位 → 连续区间。口径同 threshold_span.merge_span */
export function spanOf(selected: string[], tiers: TierNum[]): SpanInfo {
  const pos = new Map(tiers.map((t, i) => [t.tier, i]));
  const bounds = tiers.map(t => (typeof t.boundary === "number" ? t.boundary : NaN));
  const idx = selected.map(s => pos.get(s)).filter((i): i is number => i !== undefined);
  if (!idx.length) {
    return {
      loIdx: -1, hiIdx: -1, count: 0, contiguous: true,
      openTop: false, openBottom: false, outer: null, inner: null,
      whole: false, empty: true,
    };
  }
  const lo = Math.min(...idx);
  const hi = Math.max(...idx);
  const openTop = lo === 0;
  const openBottom = hi === tiers.length - 1;
  const outerRaw = openTop ? null : bounds[lo - 1];
  const innerRaw = bounds[hi];
  return {
    loIdx: lo,
    hiIdx: hi,
    count: new Set(idx).size,
    contiguous: new Set(idx).size === hi - lo + 1,
    openTop,
    openBottom,
    outer: outerRaw === null || Number.isNaN(outerRaw) ? null : outerRaw,
    inner: Number.isNaN(innerRaw) ? null : innerRaw,
    whole: openTop && openBottom,
    empty: false,
  };
}

/** 区间 → 展示文本：> 1.25 / < 9.8 / 1.25 ~ 5 / 不限 */
export function spanText(sp: SpanInfo): string {
  if (sp.empty) return "";
  if (sp.whole) return "不限";
  if (sp.openTop) return sp.inner === null ? "" : `> ${sp.inner}`;
  if (sp.openBottom) return sp.outer === null ? "" : `< ${sp.outer}`;
  if (sp.outer === null || sp.inner === null) return "";
  return `${sp.inner} ~ ${sp.outer}`;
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
