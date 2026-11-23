import { useState } from "react";
import { Play } from "lucide-react";
import { PageHeader } from "../../containers/PageHeader";
import { Button } from "@/widgets";
import { StockInput } from "@/components/StockInput";
import { uiText } from "@/layouts/uiText";

type StepResult = {
  func: string;
  slot: string;
  path: string;
  output: Record<string, any>;
  ms: number;
};

// 链路写死在页面侧：先跑通，参数后续再做成可编辑表单
const STEPS = [
  {
    func: "_anchor_d0",
    params: {
      segment_days: { segment1_days: 20, segment2_days: 30 },
      bin_size_days: { bin_size_days: 10 },
    },
  },
  { func: "_anchor_d1", params: { lookback_days: 60 } },
];

export function Processing() {
  const [codes, setCodes] = useState<string[]>(["000002"]);
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<StepResult[]>([]);
  const [msg, setMsg] = useState("");

  const run = async () => {
    setRunning(true);
    setMsg("");
    setResults([]);
    try {
      if (!codes.length) {
        setMsg("请先选择股票");
        setRunning(false);
        return;
      }
      const res = await fetch("/api/processing/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: codes[0], steps: STEPS }),
      });
      const data = await res.json();
      if (data.status === "success") {
        setResults(data.results || []);
      } else {
        setMsg(data.msg || "执行失败");
      }
    } catch (e: any) {
      setMsg(`❌ ${e.message}`);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-8">
      <PageHeader
        title={uiText.pages.processing.title}
        describe={uiText.pages.processing.describe || "一票串跑锚点链路，逐步返回 JSON。"}
      />

      <StockInput onChange={setCodes} />

      <div className="flex items-center gap-4">
        <div className="text-xs text-[#94a3b8]">
          本次跑：{codes[0] || "未选择"}{codes.length > 1 ? ` （共 ${codes.length} 只，暂只跑第一只）` : ""}
        </div>
        <Button variant="primary" onClick={run} icon={<Play className="icon" />}>
          {running ? "运行中…" : "运行"}
        </Button>
      </div>

      {msg && <div className="text-xs text-[#f87171] font-mono">{msg}</div>}

      {results.map((r, i) => (
        <div key={i} className="rounded-lg border border-border bg-card">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border/50">
            <div className="flex items-center gap-3 min-w-0">
              <span className="text-xs font-mono text-[#94a3b8]">{i + 1}</span>
              <span className="text-xs font-semibold text-primary font-mono truncate">{r.slot || "-"}</span>
              <span className="text-xs text-white/80 font-mono">{r.func}</span>
            </div>
            <span className="text-[10px] font-mono text-[#64748b]">{r.ms} ms</span>
          </div>
          <div className="px-4 py-2 border-b border-border/50 text-[10px] font-mono text-[#64748b] truncate">
            {r.path}
          </div>
          <pre className="p-4 text-xs font-mono text-[#cbd5e1] whitespace-pre-wrap overflow-x-auto">
            {JSON.stringify(r.output, null, 2)}
          </pre>
        </div>
      ))}
    </div>
  );
}
