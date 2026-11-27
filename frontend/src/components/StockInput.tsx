/**
 * StockInput —— 股票池输入（横向紧凑：模式 + 标的 + 保存）
 * single 只取一只且不落盘；group / full_market 走清单并落 runs/stock_input/<name>.json。
 * 保存走 services/stockInput，不直接 fetch。
 */
import { useEffect, useState } from "react";

import { Button, Dropdown, Textarea, TextInput } from "@/widgets";
import { savePool } from "@/services/serviceStockInput";

export type StockMode = "single" | "group" | "full_market";

const POOL_NAME: Record<StockMode, string> = {
  single: "singel",
  group: "group",
  full_market: "fullmarket",
};

export function StockInput({ onChange }: { onChange: (codes: string[]) => void }) {
  const [mode, setMode] = useState<StockMode>("single");
  const [text, setText] = useState("000002");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    const codes = mode === "full_market"
      ? []
      : text.split("\n").map(c => c.trim()).filter(Boolean);
    onChange(codes);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, text]);

  const save = async () => {
    setMsg("");
    if (mode === "single") { setMsg("单票不落盘"); return; }
    const codes = text.split("\n").map(c => c.trim()).filter(Boolean);
    if (!codes.length) { setMsg("清单为空"); return; }
    setSaving(true);
    try {
      const pool = await savePool(POOL_NAME[mode], codes);
      setMsg(`已写入 ${pool.codes.length} 个 code`);
    } catch (e: any) {
      setMsg(`保存失败：${e.message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex items-start gap-3 min-w-0">
      <Dropdown
        value={mode}
        onChange={(v: string) => { setMode(v as StockMode); setMsg(""); }}
        options={[
          { value: "single", label: "单票" },
          { value: "group", label: "清单" },
          { value: "full_market", label: "全市场" },
        ]}
        className="w-32 shrink-0"
      />

      {mode === "single" && (
        <TextInput
          value={text}
          onChange={(v: string) => setText(v)}
          placeholder="code"
          className="w-36 shrink-0"
        />
      )}

      {mode === "group" && (
        <Textarea
          value={text}
          onChange={(v: string) => setText(v)}
          rows={3}
          placeholder="每行一个 code"
          className="w-48 shrink-0"
        />
      )}

      {mode === "full_market" && (
        <span className="sans-note text-muted-foreground self-center">全市场不填清单</span>
      )}

      {mode !== "single" && (
        <Button variant="secondary" onClick={save} disabled={saving} className="self-start">
          {saving ? "保存中…" : "保存池"}
        </Button>
      )}

      {msg && <span className="sans-note text-muted-foreground self-center whitespace-nowrap">{msg}</span>}
    </div>
  );
}
