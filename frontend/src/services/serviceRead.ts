/**
 * services/serviceRead.ts —— 读表域出口（对应 infra/api/api_read_source.py）
 *
 * role: 业务表按代码/区间取行，全市场代码清单
 * not_do: 不做窗口裁剪、不做字段挑选，原样返回后端 payload
 * surface: rows(code, start?, end?) · codes()
 * debt: start/end 目前仅 /rows 用得上，/codes 无参数
 */
import { request } from "../apiClient";

const BASE = "/api/market";

/** GET /api/market/rows —— 单票全列日线，start/end 为空则全历史。 */
export function rows(code: string, start = "", end = ""): Promise<any> {
  const q = new URLSearchParams({ code });
  if (start) q.set("start", start);
  if (end) q.set("end", end);
  return request<any>(`${BASE}/rows?${q.toString()}`);
}

/** GET /api/market/codes —— 全市场代码。 */
export function codes(): Promise<any> {
  return request<any>(`${BASE}/codes`);
}
