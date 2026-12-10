import { useEffect, useState } from "react";
import { Table2 } from "lucide-react";
import { useToast, RunButton, Dropdown } from "@/widgets";

import { Page } from "@/containers/Page";
import { OutputPanel } from "@/containers/OutputPanel";
import { StockInput, type StockMode } from "./StockInput";

import { useRun } from "./useRun";
import { useRunProgress } from "./useRunProgress";
import { usePlanList } from "./usePlanList";
import { useRunTrace } from "./useRunTrace"; // 👈 去掉 .tsx 后缀
import { listNodes } from "@/services/serviceAssets";
import type { ColDef, StepDefs } from "./RunTables";

export function Runner() {
  const [workPlan, setWorkPlan] = useState("");
  const [pool, setPool] = useState<string[]>([]);
  const [mode, setMode] = useState<StockMode>("single");

  const { plans, loading, error } = usePlanList();
  const { running, trace, msg, meta, run, stop } = useRun();
  const progress = useRunProgress(running);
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
    multi: universe !== "single" || ((meta as any)?.traces?.length ?? 0) > 1,
    running,
    msg,
    progress,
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
      page="Runner"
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

      <OutputPanel
        title={
          <span className="flex items-center gap-inline w-full border-b border-border">
            <span className="subtitle-soft inline-flex items-center gap-inline pb-text border-b-2 border-primary">
              <Table2 size={16} strokeWidth={1.75} />
              逐步中间结果
            </span>
            {meta?.restored && <span className="mono-faint"> · 上次运行</span>}
            {(meta?.run_id || meta?.run_stamp) && (
              <span className="mono-faint"> · {meta.run_id ?? meta.run_stamp}</span>
            )}
            {msg && <span className="sans-note text-danger"> · {msg}</span>}
          </span>
        }
      >
        {traceNode}
      </OutputPanel>
    </Page>
  );
}