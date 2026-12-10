/**
 * AuxTable.tsx —— 辅助输出块：一步的辅助列，名称 + 值两栏。
 *
 * 只做：标题 + 辅助表（仅多票且有数据时出表）。
 * 不做：取数、编排、滚动。
 */
import { DataTable, type DataCol, type DataRow } from "@/containers/DataTable";
import { cellValue, CODE_W, SLOT_N, SLOT_W } from "./useRunSteps";

export type AuxRow = { key: string; label: string; value: any };

export function AuxTable({ auxRows = [], multi = false }: { auxRows?: AuxRow[]; multi?: boolean }) {
  const cols: DataCol[] = [
    { key: "name", label: "辅助输出", width: `${CODE_W}px`, sticky: "left" },
    ...Array.from({ length: SLOT_N }, (_, k) => ({ key: `a${k}`, label: "", width: SLOT_W })),
  ];
  const data: DataRow[] = auxRows.map(c => {
    const cells: Record<string, any> = {
      name: <span className="mono-main">{c.label}</span>,
      a0: <span className="mono-muted">{cellValue(c.value)}</span>,
    };
    for (let k = 1; k < SLOT_N; k++) cells[`a${k}`] = "";
    return { id: c.key, cells };
  });

  return (
    <div className="space-y-text">
      <div className="item-title">辅助输出</div>
      {!multi || auxRows.length === 0 ? <div className="sans-note">无</div> : <DataTable cols={cols} rows={data} />}
    </div>
  );
}
