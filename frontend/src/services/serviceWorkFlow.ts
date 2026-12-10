/**
 * workflow 服务出口：页面与 use 都不直接 fetch，一律走 http.ts。
 * 不再自己写 unwrap —— request() 已把 {status,msg} 拍成 HttpError。
 */

import { request } from "./apiClient";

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


export async function checkPlan(nodes: any[], edges: any[]): Promise<CheckReportData> {
  return request<CheckReportData>("/api/workflow/check", {
    method: "POST",
    body: { nodes, edges },
  });
}
