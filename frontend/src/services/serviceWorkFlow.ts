/**
 * workflow 服务出口：页面与 use 都不直接 fetch，一律走 http.ts。
 * 不再自己写 unwrap —— request() 已把 {status,msg} 拍成 HttpError。
 */

import { request } from "./serviceTrack";

export type PlanBrief = { plan_name: string; saved_at?: string };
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

export async function listPlans(): Promise<PlanBrief[]> {
  const d = await request<any>("/api/workflow/plans");
  return d.data ?? [];
}

export async function latestPlan(): Promise<{ plan_name: string; payload: PlanPayload } | null> {
  const d = await request<any>("/api/workflow/plan/latest");
  const rawPayload = d.payload ?? d.data?.payload;
  if (!rawPayload) return null;
  return {
    plan_name: d.plan_name ?? d.data?.plan_name ?? "",
    payload: rawPayload,
  };
}

export async function loadPlan(name: string): Promise<{ plan_name: string; payload: PlanPayload }> {
  const d = await request<any>(`/api/workflow/plan/${encodeURIComponent(name)}`);
  const raw = d.data || d || {};
  return { plan_name: raw.plan_name || name, payload: raw.payload || { nodes: [], edges: [] } };
}

export async function savePlan(name: string, nodes: any[], edges: any[]): Promise<{ plan_name: string }> {
  const d = await request<any>("/api/workflow/save", {
    method: "POST",
    body: { nodes, edges, name },
  });
  return { plan_name: d.plan_name ?? d.data?.plan_name };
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

export async function checkPlan(nodes: any[], edges: any[]): Promise<CheckReportData> {
  return request<CheckReportData>("/api/workflow/check", {
    method: "POST",
    body: { nodes, edges },
  });
}

/** 运行：只认图纸名，nodes/edges 留空由后端读盘；失败也返回 trace，交给页面显示 */
export async function runPlan(input: {
  plan_name: string;
  universe?: string;
  codes?: string[];
  signal?: AbortSignal;
}): Promise<any> {
  return request<any>("/api/workflow/run", {
    method: "POST",
    raw: true,
    signal: input.signal,
    body: {
      plan_name: input.plan_name,
      universe: input.universe ?? "singel",
      codes: input.codes ?? [],
      code: (input.codes ?? [])[0] ?? "",
      nodes: [],
      edges: [],
    },
  });
}
