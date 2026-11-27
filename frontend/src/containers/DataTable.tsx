/**
 * containers/DataTable.tsx —— 标准表格（唯一实现）。
 *
 * 只做：按列定义渲染表头与行，统一卡片底、边框、行距与令牌样式。
 * 不做：排序、分页、取数、编辑态——想改值请自己往 cells 里塞受控控件。
 *
 * 用法
 *   <DataTable cols={COLS} rows={rows} empty="暂无数据" />
 *   cols[{ key, label, width, token? }]：width 是 CSS 长度，如 "1fr" / "88px"
 *   token: true 时，该列字符串值渲染为令牌标签（等宽 + bg-card 卡片底）
 */
import type { ReactNode } from "react";
import { cn } from "@/utils/utils";

export type DataCol = { key: string; label: string; width?: string; token?: boolean };

export type DataRow = { id: string; cells: Record<string, ReactNode> };

const HEAD = "type-meta text-muted-foreground px-3 py-2 border-b border-border/50";
const CELL = "type-meta px-3 py-2 border-b border-border/40 last:border-0 flex items-center";

function Token({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center rounded border border-border/50 bg-card px-1.5 py-0.5 font-mono text-xs">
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
  const grid = { gridTemplateColumns: cols.map(c => c.width || "1fr").join(" ") };

  return (
    <div className="bg-card border border-border/50 rounded-lg overflow-hidden">
      <div className="grid" style={grid}>
        {cols.map(c => (
          <div key={c.key} className={HEAD}>{c.label}</div>
        ))}
      </div>

      {!rows.length && (
        <div className="type-meta text-muted-foreground px-3 py-3">{empty}</div>
      )}

      {rows.map(r => (
        <div key={r.id} className="grid" style={grid}>
          {cols.map(c => {
            const v = r.cells[c.key];
            return (
              <div key={c.key} className={cn(CELL, "min-w-0")}>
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
