/**
 * stockInput 服务出口：股票池（group / fullmarket）读写。
 * singel 不落盘，由调用方决定是否调用。请求统一走 http.ts。
 */

import { request } from "./serviceTrack";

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
