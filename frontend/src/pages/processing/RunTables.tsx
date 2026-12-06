/**
 * RunTables.tsx —— 运行结果的宽表视图（每步一张表，纵向堆叠）
 *
 * 数据形态是一张宽表，显示时按步截断：每张表的列 = 该步 emit 的字段，
 * 行 = 股票（第一列固定代码）。辅助输出每步一块，始终渲染，为空显示「无」。
 *
 * 只做呈现：值怎么表达由 cellValue 统一决定，不认业务语义。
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

const TH = "text-left px-text py-micro border-b border-r border-border/50 whitespace-nowrap";
const TD = "px-text py-micro font-mono text-fg-2 whitespace-nowrap border-r border-border/40";

export function RunTables({ trace = [], code, runs, multi = false }: Props) {
  const rows: RunRow[] = runs && runs.length ? runs : [{ code, status: "ok", trace }];
  const steps = rows.reduce((n, r) => Math.max(n, r.trace?.length || 0), 0);

  if (steps === 0) {
    return <div className="text-sm text-fg-3">尚未运行</div>;
  }

  return (
    <div className="space-y-block">
      {Array.from({ length: steps }, (_, i) => {
        const ref = rows.map(r => r.trace?.[i]).find(Boolean);
        if (!ref) return null;

        const cols = stepCols(ref);
        const out = ref.output || {};
        const aux = (out.aux || {}) as Record<string, any>;
        const auxEntries = Object.entries(aux);
        const okCount = rows.filter(r => r.trace?.[i]?.status !== "fail").length;
        const failCount = rows.length - okCount;

        return (
          <div key={i} className="space-y-micro pb-block border-b border-border/50 last:border-b-0 last:pb-0">
            <div className="flex items-center gap-text">
              <span className="item-title text-fg-2">{ref.operator}</span>
              <span className="sans-note text-success">成功 {okCount}</span>
              {failCount > 0 && <span className="sans-note text-danger">失败 {failCount}</span>}
              <span className="mono-faint">{ref.ms}ms</span>
            </div>

            <div className="overflow-x-auto border border-border/50 rounded-sm">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="text-fg-3">
                    <th className={TH}>代码</th>
                    {cols.map(c => <th key={c} className={TH}>{c}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, ri) => {
                    const it = r.trace?.[i];
                    const span = cols.length || 1;
                    if (!it) {
                      return (
                        <tr key={ri}>
                          <td className={TD}>{r.code || "—"}</td>
                          <td className={TD} colSpan={span}>—</td>
                        </tr>
                      );
                    }
                    if (it.status === "fail") {
                      return (
                        <tr key={ri}>
                          <td className={TD}>{r.code || "—"}</td>
                          <td className={TD + " text-danger"} colSpan={span}>{it.error || "失败"}</td>
                        </tr>
                      );
                    }
                    return (
                      <tr key={ri}>
                        <td className={TD}>{r.code || "—"}</td>
                        {cols.map(c => <td key={c} className={TD}>{cellValue(it.output?.[c])}</td>)}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="space-y-micro">
              <div className="sans-note text-fg-3">辅助输出</div>
              {!multi || auxEntries.length === 0 ? (
                <div className="sans-note text-fg-3">无</div>
              ) : (
                <div className="overflow-x-auto border border-border/50 rounded-sm">
                  <table className="w-full text-xs border-collapse">
                    <tbody>
                      {auxEntries.map(([k, v]) => (
                        <tr key={k}>
                          <td className="px-text py-micro text-fg-3 border-b border-r border-border/40 whitespace-nowrap">{k}</td>
                          <td className="px-text py-micro font-mono text-fg-2 border-b border-border/40 whitespace-nowrap">
                            {cellValue(v)}
                          </td>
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
