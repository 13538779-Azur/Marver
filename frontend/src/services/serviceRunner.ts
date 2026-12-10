/**
 * runner 服务出口：运行与运行结果。
 * 与 serviceWorkFlow（图纸存取）分开：这里只管"跑"。
 */
import { request } from "./apiClient";

/** 上次运行结果（默认全库最新一批），首屏恢复用；无记录返回 null */
export async function latestRun(runId?: string): Promise<any | null> {
  try {
    const q = runId ? `?run_id=${encodeURIComponent(runId)}` : "";
    const d = await request<any>(`/api/workflow/run/latest${q}`);
    if (!d?.traces?.length) return null;
    return d;
  } catch {
    return null;
  }
}

/** 运行：只认图纸名，nodes/edges 留空由后端读盘；失败也返回 trace，交给页面显示 */
export async function runPlan(input: {
  work_plan: string;
  universe?: string;
  codes?: string[];
  signal?: AbortSignal;
}): Promise<any> {
  return request<any>("/api/workflow/run", {
    method: "POST",
    raw: true,
    signal: input.signal,
    body: {
      work_plan: input.work_plan,
      universe: input.universe ?? "singel",
      codes: input.codes ?? [],
      code: (input.codes ?? [])[0] ?? "",
      nodes: [],
      edges: [],
    },
  });
}

/** 一步进度：stage 行带 text，节点行带 i/n/func/status/ms */
export type ProgressLine = {
  i?: number;
  n?: number;
  func?: string;
  status?: string;
  ms?: number;
  error?: string;
  stage?: string;
  text?: string;
};

/** 最近一次 run 的进度行（按 mtime），运行中轮询用 */
export async function latestProgress(): Promise<{ run_id: string; lines: ProgressLine[] }> {
  const d = await request<any>("/api/workflow/run/progress/latest");
  return { run_id: d.run_id ?? "", lines: d.lines ?? [] };
}
