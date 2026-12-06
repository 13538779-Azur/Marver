import { useEffect, useState } from "react";
import { Table2 } from "lucide-react";
import { useToast, RunButton, Dropdown, CodeTag } from "@/widgets";

import { Page } from "@/containers/Page";
import { OutputPanel } from "@/containers/OutputPanel";
import { StockInput, type StockMode } from "@/components/StockInput";

import { useRun } from "./useRun";
import { usePlanList } from "@/hooks/usePlanList";
import { useRunTrace } from "./useRunTrace"; // 👈 去掉 .tsx 后缀
import { listNodes } from "@/services/serviceWorkFlow";
import type { ColDef, StepDefs } from "./RunTables";

export function Processing() {
  const [workPlan, setWorkPlan] = useState("");
  const [pool, setPool] = useState<string[]>([]);
  const [mode, setMode] = useState<StockMode>("single");

  const { plans, loading, error } = usePlanList();
  const { running, trace, msg, meta, run, stop } = useRun();
  const { showToast } = useToast();

  const universe = mode;

  // 列定义：slot → 主列 / 辅助列（中文名 + key）
  const [stepDefs, setStepDefs] = useState<StepDefs>({});
  useEffect(() => {
    const pick = (v: any): ColDef[] =>
      (v || []).map((it: any) =>
        typeof it === "string" ? { key: it, label: it } : { key: it.key, label: it.label || it.key });
    listNodes()
      .then(rows => {
        const m: StepDefs = {};
        for (const n of rows) {
          const c = n.contract || n;
          const slot = n.slot ?? c.slot ?? "";
          if (!slot) continue;
          m[slot] = { emit: pick(c.emit ?? n.emit), emit_aux: pick(c.emit_aux ?? n.emit_aux) };
        }
        setStepDefs(m);
      })
      .catch(() => {});
  }, []);

  // 宽表视图：每步一张表，单票一行
  const traceNode = useRunTrace(trace, {
    code: meta?.codes?.[0],
    runs: (meta as any)?.traces,
    defs: stepDefs,
    multi: universe !== "single",
  });

  // 默认选中最近一次工单（按工单戳倒序，不依赖后端返回顺序）
  useEffect(() => {
    if (workPlan || !plans.length) return;
    const latest = [...plans].sort((a, b) =>
      (b.work_plan_stamp || "").localeCompare(a.work_plan_stamp || ""),
    )[0];
    if (latest) setWorkPlan(latest.work_plan);
  }, [plans, workPlan]);

  const handleRun = async () => {
    if (running) { stop(); return; }
    if (!workPlan) {
      showToast({ type: "failed", title: "未选工单", message: "请先选择要跑的图纸" });
      return;
    }
    let runCodes: string[] = [];
    if (universe === "single") {
      if (!pool.length) {
        showToast({ type: "failed", title: "名单为空", message: "点清单按钮加几只股票" });
        return;
      }
      runCodes = [pool[Math.floor(Math.random() * pool.length)]];
    } else if (universe === "group") {
      if (!pool.length) {
        showToast({ type: "failed", title: "名单为空", message: "点清单按钮录入股票" });
        return;
      }
      runCodes = pool;
    }
    await run({ workPlan, codes: runCodes, universe });
  };

  return (
    <Page 
      page="Processing"
      bar={{
        start: (
          <div className="flex items-start gap-md min-w-0">
            <Dropdown
              value={workPlan}
              options={plans.map(p => ({
                value: p.work_plan,
                label: p.work_plan_stamp ? `${p.work_plan} · ${p.work_plan_stamp}` : p.work_plan,
              }))}
              onChange={(v: string) => setWorkPlan(v)}
              placeholder={loading ? "加载工单…" : "选择工单"}
              disabled={loading}
              className="w-panel shrink-0"
            />
            <StockInput onPool={setPool} onMode={setMode} />
          </div>
        ),
        end: (
          <div className="flex items-center gap-text shrink-0">
            <RunButton
              status={running ? "doing" : "idle"}
              label="运行"
              onClick={handleRun}
            />
          </div>
        )
      }}
    >
      {error && <div className="sans-note text-danger">{error}</div>}
      {msg && <div className="sans-note text-danger">{msg}</div>}

      <OutputPanel
        title={
          <span className="subtitle-soft inline-flex items-center gap-inline pb-text" style={{ borderBottom: "2px solid hsl(var(--primary))" }}>
            <Table2 size={16} strokeWidth={1.75} />
            逐步中间结果
            {meta?.run_stamp && <span className="mono-faint"> · {meta.run_stamp}</span>}
          </span>
        }
        end={
          universe === "full_market" ? undefined : (
            <CodeTag tone="sub" className="whitespace-nowrap">
              {universe === "single"
                ? `单票 ${meta?.codes?.[0] || "待抽"}`
                : `清单 ${pool.length} 只`}
            </CodeTag>
          )
        }
        status={running ? "doing" : trace.length && !msg ? "done" : trace.length ? "failed" : "idle"}
      >
        {traceNode}
      </OutputPanel>
    </Page>
  );
}