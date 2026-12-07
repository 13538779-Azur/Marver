/**
 * RunTables.tsx —— 运行结果的宽表视图（每步一张表，纵向堆叠）
 *
 * 列一律按契约分：主表只放 emit 主列，统计/辅助一律进辅助输出区。
 * 列宽统一栅格：代码列固定 120px，其后 5 槽等分（所有表同一口径）。
 */
import { useEffect, useState } from "react";
import type { TraceStep } from "./useRun";
import { request } from "../../services/serviceTrack";

export type RunRow = {
  code?: string;
  status?: string;
  trace?: TraceStep[];
  error?: string | null;
};

export type ColDef = { key: string; label: string };
export type StepDefs = Record<string, { emit: ColDef[]; emit_aux: ColDef[] }>;

type Props = {
  trace?: TraceStep[];
  code?: string;
  runs?: RunRow[];
  defs?: StepDefs;     // slot → 主列 / 辅助列定义
  multi?: boolean;
};

function cellValue(v: any): string {
  if (v === null || v === undefined) return "—";
  if (typeof v === "number") return Number.isInteger(v) ? String(v) : String(Number(v.toFixed(4)));
  if (Array.isArray(v)) return `${v.length} 项`;
  if (typeof v === "object") return Object.entries(v).map(([k, x]) => `${k}=${x}`).join(" ");
  return String(v);
}

type Mark = { date: string; text: string };

function marksOf(o: Record<string, any>): Mark[] {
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

const CELL = "px-text py-micro whitespace-nowrap border-r border-border/40 overflow-hidden text-ellipsis";
const HEAD = "text-left align-top px-text py-micro border-b border-r border-border/50 bg-card/60 overflow-hidden";
const ROW = "border-b border-border/40";

// 统一列宽栅格：代码列固定，其后 5 槽等分
const CODE_W = 120;
const SLOT_N = 5;
const SLOT_W = `calc((100cqw - ${CODE_W}px) / ${SLOT_N})`;
const padSlots = (n: number) => Math.max(0, SLOT_N - n);

const PASS_W = 88;
const DCELL = "px-text py-micro whitespace-nowrap border-r border-border/40 border-b border-border/30";
const DHEAD = "text-left px-text py-micro border-r border-border/50 border-b border-border/50 bg-card";

function DetailTable({ code, trace }: { code?: string; trace?: TraceStep[] }) {
  const steps = (trace || []).filter(t => t.status !== "fail");
  const marks = steps.map(t => marksOf((t.output || {}) as Record<string, any>));
  const seen = new Set<string>();
  marks.forEach(ms => ms.forEach(m => seen.add(m.date)));
  const labs = Array.from(seen).sort();

  const [daily, setDaily] = useState<any[]>([]);
  useEffect(() => {
    if (!code) { setDaily([]); return; }
    let alive = true;
    request<any>(`/api/market/rows?code=${encodeURIComponent(code)}`)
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

  return (
    <div className="overflow-auto border border-border/60 rounded-sm bg-card shadow-sm" style={{ maxHeight: 420 }}>
      <table className="table-fixed border-collapse" style={{ width: "max-content", minWidth: "100%" }}>
        <colgroup>
          <col style={{ width: `${CODE_W}px` }} />
          {steps.map(t => <col key={t.operator} style={{ width: SLOT_W }} />)}
          {passCols.map(k => <col key={k} style={{ width: `${PASS_W}px` }} />)}
        </colgroup>
        <thead className="sticky top-0 z-20">
          <tr>
            <th className={`${DHEAD} sticky left-0 z-30`}>日期</th>
            {steps.map(t => <th key={t.operator} className={DHEAD}>{t.operator}</th>)}
            {passCols.map(k => <th key={k} className={DHEAD}>{k}</th>)}
          </tr>
        </thead>
        <tbody>
          {dates.map(d => (
            <tr key={d} className="border-b border-border/30">
              <td className={`${DCELL} sticky left-0 z-10 bg-card mono-main`}>{d}</td>
              {steps.map((t, si) => (
                <td key={t.operator} className={`${DCELL} mono-muted`} title={cell(si, d)}>{cell(si, d)}</td>
              ))}
              {passCols.map(k => (
                <td key={k} className={`${DCELL} mono-muted`}>{cellValue(byDate.get(d)?.[k])}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function RunTables({ trace = [], code, runs, defs, multi = false }: Props) {
  const rows: RunRow[] = runs && runs.length ? runs : [{ code, status: "ok", trace }];
  const [open, setOpen] = useState<string | null>(null);
  const steps = rows.reduce((n, r) => Math.max(n, r.trace?.length || 0), 0);

  if (steps === 0) return <div className="sans-note">尚未运行</div>;

  return (
    <div className="space-y-block">
      {Array.from({ length: steps }, (_, i) => {
        const ref = rows.map(r => r.trace?.[i]).find(Boolean);
        if (!ref) return null;

        const out = ref.output || {};
        const d = defs?.[ref.operator];
        const auxObj = (out.aux || {}) as Record<string, any>;

        const auxCols: ColDef[] = d?.emit_aux?.length
          ? d.emit_aux
          : Object.keys(auxObj).map(k => ({ key: k, label: k }));
        const auxSet = new Set(auxCols.map(c => c.key));

        const mainCols: ColDef[] = d?.emit?.length
          ? d.emit.filter(c => !auxSet.has(c.key))
          : Object.keys(out).filter(k => k !== "aux" && !auxSet.has(k)).map(k => ({ key: k, label: k }));

        const okCount = rows.filter(r => r.trace?.[i]?.status !== "fail").length;
        const failCount = rows.length - okCount;
        const pads = padSlots(mainCols.length);
        const auxRows = auxCols.map(c => ({ ...c, value: auxObj[c.key] ?? out[c.key] }));

        return (
          <div key={i} className="space-y-text pb-lg border-b border-border/50 last:border-b-0 last:pb-0 overflow-x-auto [container-type:inline-size]">
            <div className="flex items-center gap-text">
              <span className="subtitle">{ref.operator}</span>
              <span className="sans-note text-success">成功 {okCount}</span>
              {failCount > 0 && <span className="sans-note text-danger">失败 {failCount}</span>}
              <span className="mono-faint">{ref.ms}ms</span>
            </div>

            <div className="border border-border/50 rounded-sm">
              <table
                className="table-fixed border-collapse"
                style={{ width: "max-content", minWidth: "100%" }}
              >
                <colgroup>
                  <col style={{ width: `${CODE_W}px` }} />
                  {mainCols.map(c => <col key={c.key} style={{ width: SLOT_W }} />)}
                  {Array.from({ length: pads }, (_, k) => <col key={`pad${k}`} style={{ width: SLOT_W }} />)}
                </colgroup>
                <thead>
                  <tr>
                    <th className={HEAD}><span className="mono-muted">代码</span></th>
                    {mainCols.map(c => (
                      <th key={c.key} className={HEAD} title={`${c.label}　${c.key}`}>
                        <div className="mono-muted truncate">{c.label}</div>
                        <div className="mono-faint truncate">{c.key}</div>
                      </th>
                    ))}
                    {Array.from({ length: pads }, (_, k) => <th key={`pad${k}`} className={`${HEAD} border-b`} />)}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, ri) => {
                    const it = r.trace?.[i];
                    const isOpen = open === `${i}:${r.code || ""}`;
                    const span = (mainCols.length || 1) + pads;
                    if (!it) {
                      return [
                        <tr key={`r-${ri}`} className={`${ROW} cursor-pointer`} onClick={() => setOpen(open === `${i}:${r.code || ""}` ? null : `${i}:${r.code || ""}`)}>
                          <td className={`${CELL} mono-main`}>{r.code || "—"}</td>
                          <td className={`${CELL} mono-faint`} colSpan={span}>—</td>
                        </tr>,
                      isOpen ? (
                        <tr key={`d-${ri}`}><td colSpan={span + 1} className="p-0 border-b border-border/40"><DetailTable code={r.code} trace={r.trace} /></td></tr>
                      ) : null,
                      ];
                    }
                    if (it.status === "fail") {
                      return [
                        <tr key={`r-${ri}`} className={`${ROW} cursor-pointer`} onClick={() => setOpen(open === `${i}:${r.code || ""}` ? null : `${i}:${r.code || ""}`)}>
                          <td className={`${CELL} mono-main`}>{r.code || "—"}</td>
                          <td className={`${CELL} mono-faint text-danger`} colSpan={span}>{it.error || "失败"}</td>
                        </tr>,
                      isOpen ? (
                        <tr key={`d-${ri}`}><td colSpan={span + 1} className="p-0 border-b border-border/40"><DetailTable code={r.code} trace={r.trace} /></td></tr>
                      ) : null,
                      ];
                    }
                    return [
                      <tr key={`r-${ri}`} className={`${ROW} cursor-pointer`} onClick={() => setOpen(open === `${i}:${r.code || ""}` ? null : `${i}:${r.code || ""}`)}>
                        <td className={`${CELL} mono-main`}>{r.code || "—"}</td>
                        {mainCols.map(c => (
                          <td key={c.key} className={`${CELL} mono-muted`} title={cellValue(it.output?.[c.key])}>{cellValue(it.output?.[c.key])}</td>
                        ))}
                        {Array.from({ length: pads }, (_, k) => <td key={`pad${k}`} className="px-text py-micro border-r border-border/40" />)}
                      </tr>,
                    isOpen ? (
                      <tr key={`d-${ri}`}><td colSpan={span + 1} className="p-0 border-b border-border/40"><DetailTable code={r.code} trace={r.trace} /></td></tr>
                    ) : null,
                    ];
                  })}
                </tbody>
              </table>
            </div>

            <div className="space-y-text">
              <div className="item-title">辅助输出</div>
              {!multi || auxRows.length === 0 ? (
                <div className="sans-note">无</div>
              ) : (
                <div className="border border-b-0 border-border/50 rounded-sm">
                  <table className="table-fixed border-collapse" style={{ width: "max-content", minWidth: "100%" }}>
                    <colgroup>
                      <col style={{ width: `${CODE_W}px` }} />
                      {Array.from({ length: SLOT_N }, (_, k) => <col key={`pad${k}`} style={{ width: SLOT_W }} />)}
                    </colgroup>
                    <tbody>
                      {auxRows.map(c => (
                        <tr key={c.key} className={ROW}>
                          <td className={`${CELL} mono-main`}>{c.label}</td>
                          <td colSpan={SLOT_N} className={`${CELL} mono-muted border-r-0`}>{cellValue(c.value)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
