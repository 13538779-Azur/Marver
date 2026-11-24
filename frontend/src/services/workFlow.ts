/**
 * workflow 服务出口：页面与 use 都不直接 fetch，一律走这里。
 * 后端统一包 { status: "success" | "error", msg?, data? }，此处拍平为异常。
 */

export type PlanBrief = { plan_name: string; saved_at?: string };
export type PlanPayload = { nodes: any[]; edges: any[] };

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

async function unwrap(res: Response): Promise<any> {
  let body: any = {};
  try { body = await res.json(); } catch { throw new Error(`接口返回异常（HTTP ${res.status}）`); }
  if (!res.ok || body?.status !== "success") throw new Error(body?.msg || `请求失败（HTTP ${res.status}）`);
  return body;
}

export async function listPlans(): Promise<PlanBrief[]> {
  return (await unwrap(await fetch("/api/workflow/plans"))).data ?? [];
}

export async function latestPlan(): Promise<{ plan_name: string; payload: PlanPayload } | null> {
  const d = await unwrap(await fetch("/api/workflow/plan/latest"));
  if (!d.payload) return null;
  return { plan_name: d.plan_name || "", payload: d.payload };
}

export async function loadPlan(name: string): Promise<{ plan_name: string; payload: PlanPayload }> {
  const d = await unwrap(await fetch(`/api/workflow/plan/${encodeURIComponent(name)}`));
  const raw = d.data || {};
  return { plan_name: raw.plan_name || name, payload: raw.payload || { nodes: [], edges: [] } };
}

export async function savePlan(name: string, nodes: any[], edges: any[]): Promise<{ plan_name: string }> {
  const d = await unwrap(await fetch("/api/workflow/save", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nodes, edges, name }),
  }));
  return { plan_name: d.plan_name };
}

export async function checkPlan(nodes: any[], edges: any[]): Promise<any> {
  // check 不抛异常，问题清单本身就是结果
  const res = await fetch("/api/workflow/check", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nodes, edges }),
  });
  const d = await res.json();
  if (d.status !== "success") throw new Error(d.msg || "校验接口异常");
  return d;
}
