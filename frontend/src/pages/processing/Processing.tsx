import { useState } from "react";
import { useToast, RunButton, Dropdown, CodeTag } from "@/widgets";

import { Page } from "@/containers/Page";
import { RunningOutput } from "@/containers/RunningOutput";
import { StockInput } from "@/components/StockInput";

import { useRun } from "./useRun";
import { usePlanList } from "@/hooks/usePlanList";
import { useRunTrace } from "./useRunTrace"; // 👈 去掉 .tsx 后缀

export function Processing() {
  const [workPlan, setWorkPlan] = useState("");
  const [codes, setCodes] = useState<string[]>(["000002"]);

  const { plans, loading, error } = usePlanList();
  const { running, trace, msg, meta, run, stop } = useRun();
  const { showToast } = useToast();

  // 👈 直接使用 Hook，删除了内联的 renderTrace
  const traceNode = useRunTrace(trace);

  const universe = codes.length > 1 ? "group" : "singel";

  const handleRun = async () => {
    if (running) { stop(); return; }
    if (!workPlan) {
      showToast({ type: "failed", title: "未选工单", message: "请先选择要跑的图纸" });
      return;
    }
    await run({ workPlan, codes, universe });
  };

  return (
    <Page
      page="Processing"
      className="h-screen"
      bar={{
        start: (
          <div className="flex items-start gap-text min-w-0">
            <Dropdown
              value={workPlan}
              options={plans.map(p => ({
                value: p.work_plan,
                label: p.work_plan_stamp ? `${p.work_plan} · ${p.work_plan_stamp}` : p.work_plan,
              }))}
              onChange={(v: string) => setWorkPlan(v)}
              placeholder={loading ? "加载工单…" : "选择工单"}
              disabled={loading}
              className="w-64 shrink-0"
            />
            <StockInput onChange={setCodes} />
          </div>
        ),
        end: (
          <div className="flex items-center gap-text shrink-0 pb-1">
            <CodeTag tone="sub" className="whitespace-nowrap">
              {universe === "singel" ? `单票 ${codes[0] || "-"}` : `清单 ${codes.length} 只`}
            </CodeTag>
            <RunButton
              status={running ? "doing" : "idle"}
              label="运行"
              onClick={handleRun}
            />
          </div>
        ),
      }}
    >
      {error && <div className="sans-note text-danger">{error}</div>}
      {msg && <div className="sans-note text-danger">{msg}</div>}

      <RunningOutput
        title={"逐步中间结果 · " + (workPlan || "-") + (meta?.run_stamp ? " · " + meta.run_stamp : "")}
        status={running ? "doing" : trace.length && !msg ? "done" : trace.length ? "failed" : "idle"}
      >
        {traceNode}
      </RunningOutput>
    </Page>
  );
}