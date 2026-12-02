/**
 * useRun —— 跑一张已保存图纸（Processing 的唯一逻辑入口）
 * 只发 plan_name + universe + codes；nodes/edges 由后端读 runs/workflow/<plan>.json。
 * 支持中止（AbortController），因此可以安全地驱动 RunButton 的 running 态。
 */
import { useCallback, useRef, useState } from "react";
import { runPlan } from "@/services/serviceWorkFlow";

export type TraceStep = {
  operator: string;
  status: "ok" | "fail";  // 👈 严格约束，因为后端 runner 只会返回这两种
  ms: number;
  error?: string;
  emit?: string[];
  output?: any;           // output 的结构是动态的，这个确实可以用 any 或 unknown
};

export function useRun() {
  const [running, setRunning] = useState(false);
  const [trace, setTrace] = useState<TraceStep[]>([]);
  const [msg, setMsg] = useState("");
  const [meta, setMeta] = useState<any>(null);
  const abortRef = useRef<AbortController | null>(null);

  const stop = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setRunning(false);
    setMsg("已中止");
  }, []);

  const run = useCallback(async (input: {
    workPlan: string;
    codes: string[];
    universe: string;
  }) => {
    if (!input.workPlan) { setMsg("请先选择工单"); return; }
    if (input.universe !== "full_market" && !input.codes.length) { setMsg("请先选择股票"); return; }

    const ac = new AbortController();
    abortRef.current = ac;
    setRunning(true);
    setMsg("");
    setTrace([]);

    try {
      const d = await runPlan({
        work_plan: input.workPlan,
        universe: input.universe,
        codes: input.codes,
        signal: ac.signal,
      });
      setTrace(d.trace || []);
      setMeta(d);
      if (d.status !== "ok" && d.status !== "success") {
        setMsg(d.msg || "执行失败");
      }
    } catch (e: any) {
      if (e.name === "AbortError") setMsg("已中止");
      else setMsg(e.message);
    } finally {
      setRunning(false);
      abortRef.current = null;
    }
  }, []);

  return { running, trace, msg, meta, run, stop };
}
