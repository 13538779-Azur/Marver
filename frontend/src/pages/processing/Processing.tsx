/**
 * Processing —— 运行中心：选工单 + 选标的 + 运行。
 * 容器只做布局与组装；选图纸、跑、中止都在 use 里。
 * 不编辑图纸：图纸由 WorkFlow 产出，落在 runs/workflow/<plan_name>.json。
 */

import { useState } from "react";
import { useToast, RunButton, Dropdown } from "@/widgets";

import { Page } from "@/containers/Page";
import { RunningOutput } from "@/containers/RunningOutput";
import { StockInput } from "@/components/StockInput";

import { formatOutput } from "./format";
import { useRun } from "./useRun";
import { usePlanList } from "@/hooks/usePlanList";

export function Processing() {
  const [planName, setPlanName] = useState("");
  const [codes, setCodes] = useState<string[]>(["000002"]);

  const { plans, loading, error } = usePlanList();
  const { running, trace, msg, run, stop } = useRun();
  const { showToast } = useToast();

  const universe = codes.length > 1 ? "group" : "singel";

  const handleRun = async () => {
    if (running) { stop(); return; }
    if (!planName) {
      showToast({ type: "failed", title: "未选工单", message: "请先选择要跑的图纸" });
      return;
    }
    await run({ planName, codes, universe });
  };

  const logs = trace.length
    ? trace.map((s, i) => {
      const head = `${i + 1}. ${s.func}  ${s.ms ?? 0}ms  ${s.status ?? ""}`;
      const body = s.error
        ? `   ⚠ ${s.error}`
        : formatOutput(s.output || {}).map(l => `   ${l}`).join("\n");
      return `${head}\n${body}`;
    })
    : [];

  return (
      <Page
      page="Processing"
      className="h-screen"
      bar={{
        start: (
          <div className="flex items-start gap-3 min-w-0">
            <Dropdown
              value={planName}
              options={plans.map(p => ({ value: p, label: p }))}
              onChange={(v: string) => setPlanName(v)}
              placeholder={loading ? "加载工单…" : "选择工单"}
              disabled={loading}
              className="w-72 shrink-0"
            />
            <StockInput onChange={setCodes} />
          </div>
        ),
        end: (
          <div className="flex items-center gap-3 shrink-0 pb-1">
            <code className="mono-faint whitespace-nowrap">
              {universe === "singel" ? `单票 ${codes[0] || "-"}` : `清单 ${codes.length} 只`}
            </code>
            <RunButton
              status={running ? "doing" : "idle"}
              label="运行"
              onClick={handleRun}
            />
          </div>
        ),
      }}
    >

      {error && <div className="sans-note text-destructive">{error}</div>}
      {msg && <div className="sans-note text-destructive">{msg}</div>}

      <RunningOutput
        title={`逐步中间结果 · ${planName || "-"}`}
        logs={logs.length ? logs : ["尚未运行"]}
        status={running ? "doing" : trace.length && !msg ? "done" : trace.length ? "failed" : "idle"}
      />
    </Page>
    );
}
