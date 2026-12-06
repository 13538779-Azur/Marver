/**
 * RunTables.tsx —— 运行结果的宽表视图（每步一张表，纵向堆叠）
 *
 * 数据形态是一张宽表，显示时按步截断：每张表的列 = 该步 emit 的字段，
 * 行 = 股票（第一列固定代码）。辅助输出每步一块，始终渲染，为空显示「无」。
 *
 * 只做呈现：字体/间距一律走语义令牌，不写原生字号与字色；列宽等分。
 */
import type { TraceStep } from "./useRun";

export type RunRow = {
  code?: string;
  status?: string;
  trace?: TraceStep[];
  error?: string | null;
};

type Props = {
  trace?: TraceStep[];
  code?: string;
  runs?: RunRow[];
  labels?: Record<string, Record<string, string>>;   // slot → {key: 中文名}
  multi?: boolean;     // 多票 / 全市场才出统计
};

function cellValue(v: any): string {
  if (v === null || v === undefined) return "—";
  if (typeof v === "number") return Number.isInteger(v) ? String(v) : String(Number(v.toFixed(4)));
  if (Array.isArray(v)) return `${v.length} 项`;
  if (typeof v === "object") return Object.entries(v).map(([k, x]) => `${k}=${x}`).join(" ");
  return String(v);
}

function stepCols(item: TraceStep): string[] {
  const out = item.output || {};
  const keys = (item.emit || []).filter((k: string) => k !== "aux" && k in out);
  return keys.length ? keys : Object.keys(out).filter(k => k !== "aux");
}

const CELL = "px-text py-micro whitespace-nowrap border-r border-border/40 overflow-hidden text-ellipsis";
const HEAD = "mono-muted text-left px-text py-micro whitespace-nowrap border-b border-r border-border/50";
const ROW = "border-b border-border/40";

export function RunTables({ trace = [], code, runs, labels, multi = false }: Props) {
  const rows: RunRow[] = runs && runs.length ? runs : [{ code, status: "ok", trace }];
  const steps = rows.reduce((n, r) => Math.max(n, r.trace?.length || 0), 0);

  if (steps === 0) {
    return <div className="sans-note">尚未运行</div>;
  }

  return (
    <div className="space-y-block">
      {Array.from({ length: steps }, (_, i) => {
        const ref = rows.map(r => r.trace?.[i]).find(Boolean);
        if (!ref) return null;

        const cols = stepCols(ref);
        const lm = labels?.[ref.operator] || {};
        const out = ref.output || {};
        const aux = (out.aux || {}) as Record<string, any>;
        const auxEntries = Object.entries(aux);
        const okCount = rows.filter(r => r.trace?.[i]?.status !== "fail").length;
        const failCount = rows.length - okCount;
        const w = 100 / (cols.length + 1);

        return (
          <div key={i} className="space-y-micro pb-block border-b border-border/50 last:border-b-0 last:pb-0">
            <div className="flex items-center gap-text">
              <span className="item-title">{ref.operator}</span>
              <span className="sans-note text-success">成功 {okCount}</span>
              {failCount > 0 && <span className="sans-note text-danger">失败 {failCount}</span>}
              <span className="mono-faint">{ref.ms}ms</span>
            </div>

            <div className="overflow-x-auto border border-border/50 rounded-sm">
              <table className="w-full table-fixed border-collapse">
                <colgroup>
                  <col style={{ width: `${w}%` }} />
                  {cols.map(c => <col key={c} style={{ width: `${w}%` }} />)}
                </colgroup>
                <thead>
                  <tr>
                    <th className={HEAD}>代码</th>
                    {cols.map(c => (
                      <th key={c} className={HEAD}>
                        <span className="mono-muted">{lm[c] || c}</span>
                        <span className="mono-faint">　{c}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, ri) => {
                    const it = r.trace?.[i];
                    const span = cols.length || 1;
                    if (!it) {
                      return (
                        <tr key={ri} className={ROW}>
                          <td className={`${CELL} mono-main`}>{r.code || "—"}</td>
                          <td className={`${CELL} mono-faint`} colSpan={span}>—</td>
                        </tr>
                      );
                    }
                    if (it.status === "fail") {
                      return (
                        <tr key={ri} className={ROW}>
                          <td className={`${CELL} mono-main`}>{r.code || "—"}</td>
                          <td className={`${CELL} mono-faint text-danger`} colSpan={span}>{it.error || "失败"}</td>
                        </tr>
                      );
                    }
                    return (
                      <tr key={ri} className={ROW}>
                        <td className={`${CELL} mono-main`}>{r.code || "—"}</td>
                        {cols.map(c => (
                          <td key={c} className={`${CELL} mono-muted`}>{cellValue(it.output?.[c])}</td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="space-y-micro">
              <div className="sans-note">辅助输出</div>
              {!multi || auxEntries.length === 0 ? (
                <div className="sans-note">无</div>
              ) : (
                <div className="overflow-x-auto border border-border/50 rounded-sm">
                  <table className="w-full table-fixed border-collapse">
                    <colgroup>
                      <col style={{ width: "50%" }} />
                      <col style={{ width: "50%" }} />
                    </colgroup>
                    <tbody>
                      {auxEntries.map(([k, v]) => (
                        <tr key={k} className={ROW}>
                          <td className={`${CELL} mono-faint`}>{k}</td>
                          <td className={`${CELL} mono-muted border-r-0`}>{cellValue(v)}</td>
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
