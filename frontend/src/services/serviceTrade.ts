/**
 * services/serviceTrade.ts —— 交易日志域出口（对应 infra/api/api_task.py 的 /api/trade）
 *
 * role: 交易计划的按日读取、追加写入、历史日期列表
 * not_do: 不拼装 UI、不做状态统计
 * surface: loadDay(date) · appendRow(date, row) · listDays()
 * debt: 全部 raw:true，调用方按 d.status / d.data 读信封
 */
import { request } from "./apiClient";

const B = "/api/trade";

export const serviceTrade = {
  loadDay: (date: string) => request<any>(`${B}/${date}`, { raw: true }),
  appendRow: (date: string, row: any) =>
    request<any>(`${B}/${date}`, { method: "POST", body: row, raw: true }),
  listDays: () => request<any>(`${B}/list`, { raw: true }),
};
