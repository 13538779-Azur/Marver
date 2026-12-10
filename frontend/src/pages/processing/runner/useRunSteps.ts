/**
 * useRunSteps.ts —— 运行步骤的视图模型。
 *
 * 只做：把 runs/defs 折成「每步一份」的渲染素材——算子名、耗时、主列、辅助列、补槽数、成败计数。
 * 不做：取数、DOM、点击态、布局、样式。
 */
import type { TraceStep } from "./useRun";

export type RunRow = {
  code?: string;
  status?: string;
  trace?: TraceStep[];
  error?: string | null;
};

export type ColDef = { key: string; label: string };
export type StepDefs = Record<string, { emit: ColDef[]; emit_aux: ColDef[] }>;

export type StepVM = {
  i: number;
  operator: string;
  ms?: number;
  mainCols: ColDef[];
  auxCols: ColDef[];
  auxRows: { key: string; label: string; value: any }[];
  pads: number;
  okCount: number;
  failCount: number;
};

export const CODE_W = 120;
export const SLOT_N = 5;
export const SLOT_W = "120px";
export const padSlots = (n: number) => Math.max(0, SLOT_N - n);

// 透传列：日线字段。总表占空位、明细填值；数据接入后改为按域动态取。
export const PASS_W = 88;
export const PASS_COLS = ["open", "high", "low", "close", "volume", "post_volume"];

export function useRunSteps(runs: RunRow[], defs?: StepDefs): StepVM[] {
  const steps = runs.reduce((n, r) => Math.max(n, r.trace?.length || 0), 0);
  const vms: StepVM[] = [];

  for (let i = 0; i < steps; i++) {
    const ref = runs.map(r => r.trace?.[i]).find(Boolean);
    if (!ref) continue;

    const o = (ref.output || {}) as Record<string, any>;
    const d = defs?.[ref.operator];
    const auxObj = (o.aux || {}) as Record<string, any>;

    const auxCols: ColDef[] = d?.emit_aux?.length
      ? d.emit_aux
      : Object.keys(auxObj).map(k => ({ key: k, label: k }));
    const auxSet = new Set(auxCols.map(c => c.key));

    const mainCols: ColDef[] = d?.emit?.length
      ? d.emit.filter(c => !auxSet.has(c.key))
      : Object.keys(o).filter(k => k !== "aux" && !auxSet.has(k)).map(k => ({ key: k, label: k }));

    const okCount = runs.filter(r => r.trace?.[i]?.status !== "fail").length;

    vms.push({
      i,
      operator: ref.operator,
      ms: ref.ms,
      mainCols,
      auxCols,
      auxRows: auxCols.map(c => ({ ...c, value: auxObj[c.key] ?? o[c.key] })),
      pads: padSlots(mainCols.length),
      okCount,
      failCount: runs.length - okCount,
    });
  }

  return vms;
}

export function cellValue(v: any): string {
  if (v === null || v === undefined) return "—";
  if (typeof v === "number") return Number.isInteger(v) ? String(v) : String(Number(v.toFixed(4)));
  if (Array.isArray(v)) return `${v.length} 项`;
  if (typeof v === "object") return Object.entries(v).map(([k, x]) => `${k}=${x}`).join(" ");
  return String(v);
}

export type Mark = { date: string; text: string };

export function marksOf(o: Record<string, any>): Mark[] {
  const r: Mark[] = [];
  for (const [k, v] of Object.entries(o || {})) {
    if (k === "aux") continue;
    if (Array.isArray(v)) {
      for (const it of v) {
        if (it && typeof it === "object" && typeof it.date === "string") {
          const ns = Object.entries(it)
            .filter(([kk, vv]) => kk !== "idx" && kk !== "date" && typeof vv === "number")
            .map(([kk, vv]) => kk + "=" + Number((vv as number).toFixed(4)));
          r.push({ date: it.date, text: ns.length ? ns.join(" ") : k });
        }
      }
      continue;
    }
    if (k.endsWith("_date") && typeof v === "string") {
      const ik = k.slice(0, -5) + "_idx";
      r.push({ date: v, text: ik.replace(/_idx$/, "") + "=" + ((o as any)[ik] ?? "—") });
    }
  }
  return r;
}
