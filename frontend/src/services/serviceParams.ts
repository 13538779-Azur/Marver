/**
 * services/serviceParams.ts —— 参数域出口（对应 infra/api/api_params.py）
 *
 * role: 算子参数按 func+slot 存/取；键值配置读最新
 * not_do: 不做版本合并、不校验参数合法性
 * surface: saveOpsParams · listOpsParams
 * debt: 后端另有 /api/workflow/params/{func}/{slot}/{version} 与 /api/config/{name}，暂无消费者
 */
import { request } from "../apiClient";

/** GET /api/config/{name}/latest —— 返回原信封，调用方自己解 payload。 */
export function latestConfig(name: string): Promise<any> {
  return request<any>(`/api/config/${encodeURIComponent(name)}/latest`);
}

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

export async function listOpsParams(operator: string, slot: string): Promise<any[]> {
  const s = slot || "empty";
  const d = await request<any>(`/api/workflow/params/${operator}/${s}`, { method: "GET" });
  const rows = d.data ?? d ?? [];
  return Array.isArray(rows) ? rows : [];
}
