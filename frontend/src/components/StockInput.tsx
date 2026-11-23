import { useEffect, useState } from "react";
import { Button, Dropdown, TextInput, Textarea } from "@/widgets";

export type StockMode = "single" | "group" | "full_market";

// 股票池输入：三种模式，导出 code 列表给调用方
export function StockInput({ onChange }: { onChange: (codes: string[]) => void }) {
  const [mode, setMode] = useState<StockMode>("single");
  const [text, setText] = useState("000002");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    const codes =
      mode === "full_market"
        ? []
        : text.split("\n").map((c) => c.trim()).filter(Boolean);
    onChange(codes);
  }, [mode, text]);

  const save = async () => {
    setSaving(true);
    setMsg("");
    try {
      const codes = text.split("\n").map((c) => c.trim()).filter(Boolean);
      const res = await fetch("/api/test/stock_list", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, codes }),
      });
      const data = await res.json();
      setMsg(data.status === "success" ? `已写入 ${data.count} 个 code` : `❌ ${data.msg || "保存失败"}`);
    } catch (e: any) {
      setMsg(`❌ ${e.message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <div className="text-xs text-[#94a3b8] mb-1">股票池模式</div>
          <Dropdown
            value={mode}
            onChange={(v) => { setMode(v as StockMode); setMsg(""); }}
            options={[
              { value: "single", label: "单票 single" },
              { value: "group", label: "股票池 group" },
              { value: "full_market", label: "全市场 full_market" },
            ]}
            className="h-7"
          />
        </div>
        <div>
          <div className="text-xs text-[#94a3b8] mb-1">保存状态</div>
          <div className="text-xs font-semibold text-white h-7 flex items-center border-b border-border/50">
            {msg || "未保存"}
          </div>
        </div>
      </div>

      {mode === "single" && (
        <div>
          <div className="text-xs text-[#94a3b8] mb-1">code（单个）</div>
          <TextInput
            value={text}
            onChange={(v: string) => setText(v)}
            placeholder="如 000002"
            className="h-7 border-b border-t-0 border-l-0 border-r-0 rounded-none px-0 focus:ring-0 focus:border-[#255485] text-xs font-mono"
          />
        </div>
      )}

      {mode === "group" && (
        <div>
          <div className="text-xs text-[#94a3b8] mb-1">codes（每行一个）</div>
          <Textarea
            value={text}
            onChange={(v: string) => setText(v)}
            placeholder={"000002\n600519"}
            className="min-h-[120px] text-xs font-mono"
          />
        </div>
      )}

      {mode === "full_market" && (
        <div className="text-xs text-[#94a3b8]">全市场模式不写本地文件，测试时直接读数据库。</div>
      )}

      {mode !== "full_market" && (
        <div className="flex justify-end">
          <Button variant="secondary" onClick={save}>
            {saving ? "保存中…" : "保存股票池"}
          </Button>
        </div>
      )}
    </div>
  );
}
