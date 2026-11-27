/**
 * containers/DataTable.tsx —— 标准表格（唯一实现）。
 *
 * 只做：等分列宽渲染表头与行，统一卡片底、边框、行高。
 * 不做：排序、分页、取数、编辑态——要改值请自己往 cells 里塞受控控件。
 *
 * 口径
 *   表头：h-10，CodeMain（type-code-main，等宽 14/20 主色），只留下方一根线
 *   行：  h-11，等间距，最后一行的下框线去掉
 *   列：  一律等分（repeat(n, minmax(0,1fr))），DataCol.width 仅作语义占位不再生效
 */
import type { ReactNode } from "react";
import { CodeMain } from "../../main/config/typography";

export type DataCol = { key: string; label: string; width?: string; token?: boolean };
export type DataRow = { id: string; cells: Record<string, ReactNode> };

const HEAD = "h-10 flex items-center px-4 border-b border-border/50";
const CELL = "h-11 flex items-center px-4 min-w-0 border-b border-border/40";

function Token({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center rounded border border-border bg-foreground/10 px-2 py-0.5 font-mono text-xs">
      {children}
    </span>
  );
}

export function DataTable({
  cols,
  rows,
  empty = "暂无数据",
}: {
  cols: DataCol[];
  rows: DataRow[];
  empty?: string;
}) {
  const grid = { gridTemplateColumns: `repeat(${cols.length}, minmax(0, 1fr))` };

  return (
    <div className="bg-card border border-border/50 rounded-lg overflow-hidden">
      <div className="grid" style={grid}>
        {cols.map(c => (
          <div key={c.key} className={HEAD}>
            <CodeMain className="truncate">{c.label}</CodeMain>
          </div>
        ))}
      </div>

      {!rows.length && (
        <div className="h-11 flex items-center px-4">
          <CodeMain className="truncate text-muted-foreground">{empty}</CodeMain>
        </div>
      )}

      {rows.map((r, i) => (
        <div
          key={r.id}
          className={
            "grid hover:bg-muted/10 transition-colors" +
            (i === rows.length - 1 ? " [&>div]:border-b-0" : "")
          }
          style={grid}
        >
          {cols.map(c => {
            const v = r.cells[c.key];
            return (
              <div key={c.key} className={CELL}>
                {c.token && (typeof v === "string" || typeof v === "number") ? (
                  <Token>{v}</Token>
                ) : (
                  <span className="truncate w-full">{v}</span>
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
