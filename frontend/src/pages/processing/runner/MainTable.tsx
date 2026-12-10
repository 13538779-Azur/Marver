/**
 * MainTable.tsx —— 主表：一股一行，只放 emit 主列。
 *
 * 只做：本步的数据行 + 自己的 11 行纵向窗口 + 行点击。
 * 不做：标题条、明细、辅助、编排、展开态。
 */
import { DataTable, type DataCol, type DataRow } from "@/containers/DataTable";
import { cellValue, PASS_COLS, type ColDef, type RunRow } from "./useRunSteps";

type Props = {
  i: number;
  rows: RunRow[];
  cols: DataCol[];
  mainCols: ColDef[];
  pads: number;
  activeId: string | null;
  onActivate: (id: string) => void;
};

export function MainTable({ i, rows, cols, mainCols, pads, activeId, onActivate }: Props) {
  const dataRows: DataRow[] = rows.map((r, ri) => {
    const it = r.trace?.[i];
    const id = `${i}:${ri}`;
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
    PASS_COLS.forEach(k => { if (!(k in cells)) cells[k] = ""; });
    return { id, cells };
  });

  return (
    <DataTable
      cols={cols}
      rows={dataRows}
      fit="content"
      tone="plain"
      grid
      inheritCols
      stickyHead
      maxH="calc(var(--h-md) * 11 + var(--h-4xl))"
      activeId={activeId}
      activeCls="bg-card border-b-2 border-primary"
      activeStickyCls="bg-card"
      onRowClick={id => onActivate(id)}
    />
  );
}
