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
 * - grid：单元格补右边框，成完整网格
 * - dense：行高收到 py-micro、内距改 px-text，容器圆角降一档
 * - nowrap：单元格不截断，超出靠外层横滚
 */
import { CodeTag } from "@/widgets";
import type { ReactNode } from "react";

export type DataCol = {
  key: string;
  label: ReactNode;
  subtitle?: ReactNode;
  width?: string;
  token?: boolean;
  sticky?: "left";
};

export type DataRow = { id: string; cells: Record<string, ReactNode> };

const HEAD = "flex items-center min-w-0 border-b border-border/50";
const CELL = "flex items-center min-w-0 border-b border-border/40";

export function DataTable({
  cols,
  rows,
  empty = "暂无数据",
  stickyHead = false,
  scrollX = false,
  fit = "fill",
  grid = false,
  dense = false,
  nowrap = false,
  bare = false,
  headless = false,
  tone = "card",
  inheritCols = false,
  maxH,
  activeId = null,
  activeCls,
  activeStickyCls,
  onRowClick,
  renderExpanded,
}: {
  cols: DataCol[];
  rows: DataRow[];
  empty?: string;
  stickyHead?: boolean;
  scrollX?: boolean;
  fit?: "fill" | "content";
  grid?: boolean;
  dense?: boolean;
  nowrap?: boolean;
  bare?: boolean;
  headless?: boolean;
  tone?: "card" | "plain";
  inheritCols?: boolean;
  maxH?: string;
  activeId?: string | null;
  activeCls?: string;
  activeStickyCls?: string;  // 冻结列在激活行上的底色，避免左缘断开
  onRowClick?: (id: string) => void;
  renderExpanded?: (id: string) => ReactNode | null;
}) {
  const tmpl = {
    gridTemplateColumns: inheritCols ? "var(--cols)" : cols.map(c => c.width ?? "minmax(0,1fr)").join(" "),
  };

  const PX = dense ? "px-text" : "px-block";
  const HY = "h-4xl";
  const CY = dense ? "h-row" : "h-md";
  const last = cols.length - 1;
  const headLine = (ci: number) => (grid && ci !== last ? "border-r border-border/50" : "");
  const cellLine = (ci: number) => (grid && ci !== last ? "border-r border-border/40" : "");

  const body = (
    <div>
      {!headless && (
      <div className={`grid bg-card ${stickyHead ? "sticky top-0 z-20" : ""}`} style={tmpl}>
        {cols.map((c, ci) => (
          <div
            key={c.key}
            className={`${HEAD} ${PX} ${HY} ${headLine(ci)} ${c.sticky === "left" ? "sticky left-0 z-10 bg-card" : ""}`}
          >
            {c.subtitle ? (
              <div className="min-w-0 w-full">
                <code className="mono-muted truncate block leading-tight">{c.label}</code>
                <code className="mono-faint truncate block leading-tight">{c.subtitle}</code>
              </div>
            ) : (
              <code className="mono-main truncate">{c.label}</code>
            )}
          </div>
        ))}
      </div>
      )}

      {!rows.length && (
        <div className={`flex items-center ${PX} ${CY}`}>
          <code className="mono-main truncate text-muted-foreground">{empty}</code>
        </div>
      )}

      {rows.map((r, i) => {
        const expanded = activeId === r.id ? renderExpanded?.(r.id) ?? null : null;
        const isActive = activeId === r.id;
        const rowCls = [
          "grid hover:bg-muted/10",
          onRowClick ? "cur-pointer" : "",
          i === rows.length - 1 || activeId === r.id ? "[&>div]:border-b-0" : "",
          activeId === r.id && activeCls ? activeCls : "",
        ].join(" ").trim();
        return (
          <div key={r.id} data-active={activeId === r.id ? "true" : undefined}>
            <div className={rowCls} style={tmpl} onClick={onRowClick ? () => onRowClick(r.id) : undefined}>
              {cols.map((c, ci) => {
                const v = r.cells[c.key];
                return (
                  <div
                    key={c.key}
                    className={`${CELL} ${PX} ${CY} ${cellLine(ci)} ${
                      c.sticky === "left" ? `sticky left-0 z-10 ${(isActive && activeStickyCls) ? activeStickyCls : (tone === "card" ? "bg-card" : "bg-background")}` : ""
                    }`}
                  >
                    {c.token && (typeof v === "string" || typeof v === "number") ? (
                      <CodeTag tone="main">{v}</CodeTag>
                    ) : (
                      <span className={nowrap ? "whitespace-nowrap" : "truncate w-full"}>{v}</span>
                    )}
                  </div>
                );
              })}
            </div>
            {expanded ? <div className="border-t border-primary">{expanded}</div> : null}
          </div>
        );
      })}
    </div>
  );

  if (bare) return body;

  return (
    <div
      className={[
        tone === "card" ? "bg-card border border-border/50" : "bg-transparent border border-border/50",
        dense ? "rounded-sm" : "rounded-lg",
        stickyHead ? "" : "overflow-hidden",
        fit === "content" ? "w-max min-w-full" : "",
      ]
        .join(" ")
        .trim()}
      style={maxH ? { maxHeight: maxH, overflowY: "auto" } : undefined}
    >
      {scrollX ? <div className="overflow-x-auto">{body}</div> : body}
    </div>
  );
}
