/**
 * services/serviceSyncData.ts —— 数据流转域出口（对应 infra/api/api_sync_data.py）
 *
 * role: 启动 / 停止 / 查询同步任务
 * not_do: 不轮询、不管 loading 与日志拼接（在页面）
 * surface: runSync(mode) · stopSync() · syncStatus(taskId)
 * debt: 后端另有 stock_name/{code}，前端暂无消费者，未纳入
 */
import { request } from "./apiClient";

const BASE = "/api/sync";

export function runSync(mode: "fetch" | "sync" | "all"): Promise<any> {
  return request<any>(`${BASE}/run?mode=${mode}`, { method: "POST", raw: true });
}

export function stopSync(): Promise<any> {
  return request<any>(`${BASE}/stop`, { method: "POST", raw: true });
}

export function syncStatus(taskId: string): Promise<any> {
  return request<any>(`${BASE}/status/${encodeURIComponent(taskId)}`, { raw: true });
}

/** 本地已入库的最后交易日；该端点挂在 /api/latest_date，不在 /api/sync 下 */
export function latestDate(): Promise<{ status: string; date?: string; msg?: string }> {
  return request<any>("/api/latest_date", { raw: true });
}
