/**
 * RunTables.tsx —— 运行结果的宽表视图（每步一张表，纵向堆叠）
 *
 * 列一律按契约分：主表只放 emit 主列，统计/辅助一律进辅助输出区。
 * 列宽统一栅格：代码列固定 120px，其后 5 槽等分（所有表同一口径）。
 */
import { useEffect, useState } from "react";
import type { TraceStep } from "./useRun";
import { rows } from "../../services/serviceRead";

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


import { DataTable, type DataCol, type DataRow } from "@/containers/DataTable";

const CODE_W = 120;
const SLOT_N = 5;
const SLOT_W = `calc((100cqw - ${CODE_W}px) / ${SLOT_N})`;
const padSlots = (n: number) => Math.max(0, SLOT_N - n);

const PASS_W = 88;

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

  const cols: DataCol[] = [
    { key: "date", label: "日期", width: `${CODE_W}px`, sticky: "left" },
    ...steps.map(t => ({ key: t.operator, label: t.operator, width: SLOT_W })),
    ...passCols.map(k => ({ key: k, label: k, width: `${PASS_W}px` })),
  ];

  const dataRows: DataRow[] = dates.map(d => {
    const cells: Record<string, any> = { date: <span className="mono-main">{d}</span> };
    steps.forEach((t, si) => {
      const v = cell(si, d);
      cells[t.operator] = <span className="mono-muted" title={v}>{v}</span>;
    });
    passCols.forEach(k => { cells[k] = <span className="mono-muted">{cellValue(byDate.get(d)?.[k])}</span>; });
    return { id: d, cells };
  });

  return (
    <div className="overflow-auto" style={{ maxHeight: 420 }}>
      <DataTable cols={cols} rows={dataRows} stickyHead fit="content" />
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

        const cols: DataCol[] = [
          { key: "code", label: "代码", width: `${CODE_W}px`, sticky: "left" },
          ...mainCols.map(c => ({
            key: c.key,
            label: (
              <span className="block">
                <span className="block mono-muted truncate">{c.label}</span>
                <span className="block mono-faint truncate">{c.key}</span>
              </span>
            ),
            width: SLOT_W,
          })),
          ...Array.from({ length: pads }, (_, k) => ({ key: `pad${k}`, label: "", width: SLOT_W })),
        ];

        const rowMap = new Map<string, RunRow>();
        const dataRows: DataRow[] = rows.map((r, ri) => {
          const it = r.trace?.[i];
          const id = `${i}:${ri}`;
          rowMap.set(id, r);
          const cells: Record<string, any> = { code: <span className="mono-main">{r.code || "—"}</span> };
          if (!it) {
            mainCols.forEach(c => { cells[c.key] = "—"; });
          } else if (it.status === "fail") {
            mainCols.forEach((c, k) => {
              cells[c.key] = k === 0 ? <span className="mono-faint text-danger">{it.error || "失败"}</span> : "";
            });
          } else {
            mainCols.forEach(c => {
              const v = cellValue(it.output?.[c.key]);
              cells[c.key] = <span className="mono-muted" title={v}>{v}</span>;
            });
          }
          for (let k = 0; k < pads; k++) cells[`pad${k}`] = "";
          return { id, cells };
        });

        const auxDef: DataCol[] = [
          { key: "name", label: "辅助输出", width: `${CODE_W}px`, sticky: "left" },
          ...Array.from({ length: SLOT_N }, (_, k) => ({ key: `a${k}`, label: "", width: SLOT_W })),
        ];
        const auxData: DataRow[] = auxRows.map(c => {
          const cells: Record<string, any> = {
            name: <span className="mono-main">{c.label}</span>,
            a0: <span className="mono-muted">{cellValue(c.value)}</span>,
          };
          for (let k = 1; k < SLOT_N; k++) cells[`a${k}`] = "";
          return { id: c.key, cells };
        });

        return (
          <div key={i} className="space-y-text pb-lg border-b border-border/50 last:border-b-0 last:pb-0 overflow-x-auto [container-type:inline-size]">
            <div className="flex items-center gap-text">
              <span className="subtitle">{ref.operator}</span>
              <span className="sans-note text-success">成功 {okCount}</span>
              {failCount > 0 && <span className="sans-note text-danger">失败 {failCount}</span>}
              <span className="mono-faint">{ref.ms}ms</span>
            </div>

            <DataTable
              cols={cols}
              rows={dataRows}
              activeId={open}
              onRowClick={id => setOpen(open === id ? null : id)}
              renderExpanded={id => {
                const r = rowMap.get(id);
                return r ? <DetailTable code={r.code} trace={r.trace} /> : null;
              }}
            />

            <div className="space-y-text">
              <div className="item-title">辅助输出</div>
              {!multi || auxRows.length === 0 ? (
                <div className="sans-note">无</div>
              ) : (
                <DataTable cols={auxDef} rows={auxData} />
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
