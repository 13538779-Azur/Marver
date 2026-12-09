/**
 * services/serviceTrade.ts —— 交易日志域出口（对应 infra/api/api_task.py 的 /api/trade）
 *
 * role: 交易计划记录的按日读取、按 ts 覆盖写入、跨天记录列表
 * not_do: 不拼装 UI、不做状态统计
 * surface: loadDay(date) · savePlan(date, plan) · listPlans()
 * debt: 全部 raw:true，调用方按 d.status / d.data 读信封；记录身份即 ts
 */
import { request } from "./apiClient";

const B = "/api/trade";

export interface TradeLine {
  raw: string;
  status: string;
  note?: string;
}

export interface TradePlan {
  date?: string;
  ts: string;
  kind?: "plan";
  title: string;
  lines: TradeLine[];
}

export const serviceTrade = {
  loadDay: (date: string) => request<any>(`${B}/${date}`, { raw: true }),
  savePlan: (date: string, plan: TradePlan) =>
    request<any>(`${B}/${date}`, { method: "POST", body: plan, raw: true }),
  listPlans: () => request<any>(`${B}/list`, { raw: true }),
};
