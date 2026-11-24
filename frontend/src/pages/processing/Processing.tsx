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
  { func: "_anchor_ma60_reversal" },
];

const _n = (v: any, k = 4) => Number(v).toFixed(k);
const _md = (d: string) => (d || "").slice(5);            // 2024-01-25 -> 01-25
const _sgn = (v: any) => `${Number(v) >= 0 ? "+" : ""}${Number(v).toFixed(4)}`;
const _fmt = (v: any) =>
  typeof v === "number" ? (Number.isInteger(v) ? String(v) : _n(v)) : String(v);

// 一字段一行，按形状渲染：拐点走箭头链、段一行一段、摘要一行、标量一行
const _lines = (output: Record<string, any>): string[] => {
  const out: string[] = [];
  for (const [k, v] of Object.entries(output || {})) {
    if (v === null || v === undefined) continue;

    // 拐点链：[{kind, point:{idx,date,ma60}}]
    if (Array.isArray(v) && v[0] && v[0].point) {
      const chain = v.map((p: any) => `${p.kind}${p.point.idx}(${_md(p.point.date)}) ${_n(p.point.ma60)}`);
      out.push(`${k}(${v.length})  ${chain.join("  →  ")}`);
      continue;
    }

    // 段表：[{from_idx,to_idx,per_bar,label}]
    if (Array.isArray(v) && v[0] && "label" in v[0]) {
      out.push(`${k}(${v.length})`);
      v.forEach((g: any) =>
        out.push(`  ${String(g.from_idx).padStart(3)} → ${String(g.to_idx).padStart(3)}   ${g.label.padEnd(9)} ${_sgn(g.per_bar)}/根`),
      );
      continue;
    }

    // 段摘要：{label,per_bar,from_idx,from_date,to_idx,to_date}
    if (typeof v === "object" && !Array.isArray(v) && "label" in v) {
      out.push(`${k}  ${v.label.padEnd(9)} ${v.from_idx}(${_md(v.from_date)}) → ${v.to_idx}(${_md(v.to_date)})  ${_sgn(v.per_bar)}/根`);
      continue;
    }

    // 其它小对象：{bin_start,bin_end}
    if (typeof v === "object" && !Array.isArray(v)) {
      out.push(`${k}  ${Object.entries(v).map(([a, b]) => `${a}=${_fmt(b)}`).join("  ")}`);
      continue;
    }

    out.push(`${k}=${_fmt(v)}`);
  }
  return out;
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
          `${i + 1}. ${r.slot || "-"}  ${r.func}  ${r.ms}ms\n${_lines(r.output).map((l) => `   ${l}`).join("\n")}`,
        )}
        status={running ? "running" : results.length ? "success" : "idle"}
      />
    </div>
  );
}
