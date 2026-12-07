/**
 * workflow 服务出口：页面与 use 都不直接 fetch，一律走 http.ts。
 * 不再自己写 unwrap —— request() 已把 {status,msg} 拍成 HttpError。
 */

import { request } from "./serviceTrack";

export type PlanBrief = { work_plan: string; work_plan_stamp?: string; saved_at?: string };
export type PlanPayload = { nodes: any[]; edges: any[] };

/** 与后端 store_local.stamp() 同口径：MMDD_HHMM */
export function stamp(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`;
}

/** 校验问题条目：契约住服务层，显示层只消费 */
export type Problem = {
  level: "error" | "warn";
  func?: string;
  code: string;
  msg: string;
};

export type CheckReportData = {
  ok: boolean;
  order?: string[];
  problems?: Problem[];
};

export async function listNodes(): Promise<any[]> {
  const d = await request<any>("/api/assets/nodes");
  return (d.nodes ?? d.data ?? []) as any[];
}

export async function listPlans(): Promise<PlanBrief[]> {
  const d = await request<any>("/api/workflow/plans");
  return d.data ?? [];
}

export async function deletePlan(name: string): Promise<{ work_plan: string; deleted: number }> {
  return request<any>(`/api/workflow/plans/${encodeURIComponent(name)}`, { method: "DELETE" });
}

export async function latestPlan(): Promise<{ work_plan: string; work_plan_stamp: string; payload: PlanPayload } | null> {
  const d = await request<any>("/api/workflow/plan/latest");
  const rawPayload = d.payload ?? d.data?.payload;
  if (!rawPayload) return null;
  return {
    work_plan: d.work_plan ?? d.data?.work_plan ?? d.plan_name ?? "",
    work_plan_stamp: d.work_plan_stamp ?? d.data?.work_plan_stamp ?? "",
    payload: rawPayload,
  };
}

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

export async function loadPlan(name: string): Promise<{ work_plan: string; work_plan_stamp: string; payload: PlanPayload }> {
  const d = await request<any>(`/api/workflow/plan/${encodeURIComponent(name)}`);
  const raw = d.data || d || {};
  return {
    work_plan: raw.work_plan || raw.plan_name || name,
    work_plan_stamp: raw.work_plan_stamp || "",
    payload: raw.payload || { nodes: [], edges: [] },
  };
}

export async function savePlan(name: string, nodes: any[], edges: any[]): Promise<{ work_plan: string; work_plan_stamp: string }> {
  const d = await request<any>("/api/workflow/save", {
    method: "POST",
    body: { nodes, edges, name },
  });
  return {
    work_plan: d.work_plan ?? d.data?.work_plan ?? d.plan_name ?? "",
    work_plan_stamp: d.work_plan_stamp ?? d.data?.work_plan_stamp ?? "",
  };
}

/** check 不因 status=fail 抛错：问题清单本身就是结果 */
/** 算子参数保存：一次点击 = 一个版本戳（ops_params_stamp） */
export async function saveOpsParams(
  operator: string,
  slot: string,
  payload: any,
): Promise<{ ops_params_stamp: string }> {
  const d = await request<any>("/api/workflow/params", {
    method: "POST",
    body: { func: operator, slot, payload },
  });
  return { ops_params_stamp: d.ops_params_stamp ?? d.data?.ops_params_stamp };
}

/** 读某算子某 slot 的全部版本（已按 stamp 倒序，[0] 即最新）；行内自带 params */
export async function listOpsParams(
  operator: string,
  slot: string,
): Promise<any[]> {
  const s = slot || "empty";
  const d = await request<any>(`/api/workflow/params/${operator}/${s}`, {
    method: "GET",
  });
  const rows = d.data ?? d ?? [];
  return Array.isArray(rows) ? rows : [];
}

export async function checkPlan(nodes: any[], edges: any[]): Promise<CheckReportData> {
  return request<CheckReportData>("/api/workflow/check", {
    method: "POST",
    body: { nodes, edges },
  });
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
