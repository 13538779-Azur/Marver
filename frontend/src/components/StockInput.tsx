/**
 * StockInput —— 股票池输入（横向紧凑：模式 + 标的 + 保存）
 * single       不落盘：从 group 名单随机抽 1 支
 * group        多行手输，落盘到 stock_input/group.json（唯一名单文件）
 * full_market  不填名单，后端直接读表
 * 保存走 services/stockInput，不直接 fetch。
 */
import { useEffect, useState } from "react";

import { Button, Dropdown, Textarea, TextInput } from "@/widgets";
import { savePool, loadPool } from "@/services/serviceStockInput";

export type StockMode = "single" | "group" | "full_market";

const POOL_GROUP = "group";

export function StockInput({
  onChange,
  onMode,
}: {
  onChange: (codes: string[]) => void;
  onMode?: (mode: StockMode) => void;
}) {
  const [mode, setMode] = useState<StockMode>("single");
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    onMode?.(mode);
    const codes = mode === "full_market"
      ? []
      : text.split("\n").map(c => c.trim()).filter(Boolean);
    onChange(codes);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, text]);

  const drawOne = async () => {
    setMsg("");
    try {
      const pool = await loadPool(POOL_GROUP);
      const codes = pool?.codes ?? [];
      if (!codes.length) { setMsg("group 名单为空，先保存名单"); return; }
      setText(codes[Math.floor(Math.random() * codes.length)]);
    } catch (e: any) {
      setMsg(`读取名单失败：${e.message}`);
    }
  };

  const save = async () => {
    setMsg("");
    const codes = text.split("\n").map(c => c.trim()).filter(Boolean);
    if (!codes.length) { setMsg("名单为空"); return; }
    setSaving(true);
    try {
      const pool = await savePool(POOL_GROUP, codes);
      setMsg(`已写入 ${pool.codes.length} 个 code`);
    } catch (e: any) {
      setMsg(`保存失败：${e.message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex items-start gap-text min-w-0 w-full">
      <Dropdown
        value={mode}
        onChange={(v: string) => { setMode(v as StockMode); setMsg(""); }}
        options={[
          { value: "single", label: "单票" },
          { value: "group", label: "清单" },
          { value: "full_market", label: "全市场" },
        ]}
        className="w-64 shrink-0"
      />

      {mode === "single" && (
        <>
          <TextInput
            value={text}
            onChange={(v: string) => setText(v)}
            placeholder="code"
            className="w-0 flex-1 min-w-0"
          />
          <Button variant="secondary" onClick={drawOne} className="shrink-0">
            抽一支
          </Button>
        </>
      )}

      {mode === "group" && (
        <>
          <Textarea
            value={text}
            onChange={(v: string) => setText(v)}
            rows={3}
            placeholder="每行一个 code"
            className="w-0 flex-1 min-w-0"
          />
          <Button variant="secondary" onClick={save} disabled={saving} className="shrink-0">
            {saving ? "保存中…" : "保存名单"}
          </Button>
        </>
      )}

      {mode === "full_market" && (
        <span className="sans-note self-center">全市场直接读表，不填名单</span>
      )}

      {msg && <span className="sans-note self-center whitespace-nowrap">{msg}</span>}
    </div>
  );
}
