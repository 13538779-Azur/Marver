import { useState } from "react";
import { Play } from "lucide-react";
import { PageHeader } from "../../containers/PageHeader";
import { Button } from "@/widgets";
import { StockInput } from "@/components/StockInput";
import { uiText } from "@/layouts/uiText";
import { RunningOutput } from "../../containers/RunningOutput";

type StepResult = {
  func: string;
  slot: string;
  path: string;
  output: Record<string, any>;
  ms: number;
};

// 链路写死在页面侧：每一步只输出一个结论，便于逐步核对
// 参数一律走后端 params 表，页面不写死阈值
const STEPS = [
  { func: "_anchor_d0" },
  { func: "_anchor_ma60_dir" },
  { func: "_anchor_ma60_b" },
  { func: "_anchor_ma60_mono" },
  { func: "_anchor_ma60_scan" },
  { func: "_anchor_ma60_cut" },
];

const _point = (p: any) => `${p.date}(${p.idx}) ${Number(p.ma60).toFixed(4)}`;

// 一步一行：把 output 压成 k=v，点结构压成 k=日期(位置) 价
const _sum = (output: Record<string, any>): string => {
  const out: string[] = [];
  const push = (k: string, v: any) => {
    if (v === null || v === undefined) return;
    if (typeof v !== "object") { out.push(`${k}=${v}`); return; }
    if ("idx" in v && "ma60" in v) { out.push(`${k}=${_point(v)}`); return; }
    Object.entries(v).forEach(([k2, v2]) => push(`${k}.${k2}`, v2));
  };
  Object.entries(output || {}).forEach(([k, v]) => push(k, v));
  return out.join("  ");
};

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
    <div className="page">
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

      <RunningOutput
        title={`逐步中间结果 · ${codes[0] || "-"}`}
        logs={results.map((r, i) =>
          `${i + 1}. ${r.slot}  ${r.func}  ${r.ms}ms\n   ${_sum(r.output)}`,
        )}
        status={running ? "running" : results.length ? "success" : "idle"}
      />
    </div>
  );
}
