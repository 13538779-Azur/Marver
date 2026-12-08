/**
 * containers/DataTable.tsx —— 标准表格（唯一实现）。
 *
 * 只做：表头 / 行 / 空态的渲染，统一卡片底、边框、行高。
 * 不做：排序、分页、取数、编辑态——要改值请自己往 cells 里塞受控控件。
 *
 * 口径
 * 表头：h-10，mono-main，只留下方一根线
 * 行：  h-11，等间距，最后一行的下框线去掉
 * 列：  缺省等分；给 width 按宽度；给 sticky="left" 冻结首列
 *
 * 可选能力（默认全关，老调用零影响）
 * - stickyHead：表头吸顶
 * - scrollX：外层横向滚动（宽表）
 * - onRowClick / activeId / renderExpanded：行点击与行内展开
 */
import { CodeTag } from "@/widgets";
import type { ReactNode } from "react";

export type DataCol = {
  key: string;
  label: ReactNode;
  width?: string;
  token?: boolean;
  sticky?: "left";
};

export type DataRow = { id: string; cells: Record<string, ReactNode> };

const HEAD = "h-10 flex items-center px-block border-b border-border/50";
const CELL = "h-11 flex items-center px-block min-w-0 border-b border-border/40";

export function DataTable({
  cols,
  rows,
  empty = "暂无数据",
  stickyHead = false,
  scrollX = false,
  fit = "fill",
  activeId = null,
  onRowClick,
  renderExpanded,
}: {
  cols: DataCol[];
  rows: DataRow[];
  empty?: string;
  stickyHead?: boolean;
  scrollX?: boolean;
  fit?: "fill" | "content";
  activeId?: string | null;
  onRowClick?: (id: string) => void;
  renderExpanded?: (id: string) => ReactNode | null;
}) {
  const grid = {
    gridTemplateColumns: cols.map(c => c.width ?? "minmax(0,1fr)").join(" "),
  };

  const body = (
    <div>
      <div className={`grid ${stickyHead ? "sticky top-0 z-20 bg-card" : ""}`} style={grid}>
        {cols.map(c => (
          <div key={c.key} className={`${HEAD} ${c.sticky === "left" ? "sticky left-0 z-10 bg-card" : ""}`}>
            <code className="mono-main truncate">{c.label}</code>
          </div>
        ))}
      </div>

      {!rows.length && (
        <div className="h-11 flex items-center px-block">
          <code className="mono-main truncate text-muted-foreground">{empty}</code>
        </div>
      )}

      {rows.map((r, i) => {
        const expanded = renderExpanded?.(r.id) ?? null;
        const rowCls = [
          "grid hover:bg-muted/10 transition-colors",
          onRowClick ? "cur-pointer" : "",
          i === rows.length - 1 ? "[&>div]:border-b-0" : "",
        ].join(" ").trim();
        return (
          <div key={r.id} data-active={activeId === r.id ? "true" : undefined}>
            <div className={rowCls} style={grid} onClick={onRowClick ? () => onRowClick(r.id) : undefined}>
              {cols.map(c => {
                const v = r.cells[c.key];
                return (
                  <div key={c.key} className={`${CELL} ${c.sticky === "left" ? "sticky left-0 z-10 bg-card" : ""}`}>
                    {c.token && (typeof v === "string" || typeof v === "number") ? (
                      <CodeTag tone="main">{v}</CodeTag>
                    ) : (
                      <span className="truncate w-full">{v}</span>
                    )}
                  </div>
                );
              })}
            </div>
            {expanded ? <div className="border-b border-border/40">{expanded}</div> : null}
          </div>
        );
      })}
    </div>
  );

  return (
    <div className={["bg-card border border-border/50 rounded-lg", stickyHead ? "" : "overflow-hidden", fit === "content" ? "w-max min-w-full" : ""].join(" ").trim()}>
      {scrollX ? <div className="overflow-x-auto">{body}</div> : body}
    </div>
  );
}
