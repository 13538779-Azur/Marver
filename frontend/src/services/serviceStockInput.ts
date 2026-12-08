/**
 * services/serviceStockInput.ts —— 股票池出口（对应 infra/api/api_local.py，过渡件）
 *
 * role: 命名池的存 / 取（group / fullmarket 等）
 * not_do: singel 模式不落盘，由调用方决定是否调用
 * surface: savePool(name, codes) · loadPool(name)
 * debt: 后端同域还有 /api/stock_input 三个端点，前端暂无消费者；api_local 拆域时本文件改名
 */

import { request } from "../apiClient";

export type Pool = { name: string; updated_at?: string; codes: string[] };

export async function savePool(name: string, codes: string[]): Promise<Pool> {
  const d = await request<any>("/api/stock_input/pool", {
    method: "POST",
    body: { name, codes },
  });
  return d.data;
}

export async function loadPool(name: string): Promise<Pool | null> {
  const d = await request<any>(`/api/stock_input/pool?name=${encodeURIComponent(name)}`);
  return d.data ?? null;
}
