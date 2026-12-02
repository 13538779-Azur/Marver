/**
 * StockInput —— 股票池入口（模式 + 名单按钮）
 * single       运行时从 group 名单随机抽 1 支，不落盘
 * group        名单来自 group.json（弹窗编辑）
 * full_market  不需要名单，后端直接读表
 */
import { useEffect, useState } from "react";
import { List } from "lucide-react";

import { Dropdown, IconButton } from "@/widgets";
import { loadPool } from "@/services/serviceStockInput";
import { StockList } from "./StockList";

export type StockMode = "single" | "group" | "full_market";

const POOL_GROUP = "group";

export function StockInput({
  onPool,
  onMode,
}: {
  onPool?: (codes: string[]) => void;
  onMode?: (mode: StockMode) => void;
}) {
  const [mode, setMode] = useState<StockMode>("single");
  const [pool, setPool] = useState<string[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    onMode?.(mode);
  }, [mode, onMode]);

  useEffect(() => {
    onPool?.(pool);
  }, [pool, onPool]);

  useEffect(() => {
    loadPool(POOL_GROUP)
      .then(p => setPool(p?.codes ?? []))
      .catch(() => setPool([]));
  }, []);

  return (
    <div className="flex items-center gap-text min-w-0">
      <Dropdown
        value={mode}
        onChange={(v: string) => setMode(v as StockMode)}
        options={[
          { value: "single", label: "单票" },
          { value: "group", label: "清单" },
          { value: "full_market", label: "全市场" },
        ]}
        className="w-64 shrink-0"
      />

      {mode !== "full_market" && (
        <IconButton title="查看 / 编辑名单" onClick={() => setOpen(true)}>
          <List size={16} />
        </IconButton>
      )}

      <StockList open={open} onClose={() => setOpen(false)} onSaved={setPool} />
    </div>
  );
}
