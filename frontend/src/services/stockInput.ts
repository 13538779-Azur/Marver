/**
 * stockInput 服务出口：股票池（group / fullmarket）读写。
 * singel 不落盘，由调用方决定是否调用。
 */

export type Pool = { name: string; updated_at?: string; codes: string[] };

async function unwrap(res: Response): Promise<any> {
  let body: any = {};
  try { body = await res.json(); } catch { throw new Error(`接口返回异常（HTTP ${res.status}）`); }
  if (!res.ok || body?.status !== "success") throw new Error(body?.msg || `请求失败（HTTP ${res.status}）`);
  return body;
}

export async function savePool(name: string, codes: string[]): Promise<Pool> {
  const d = await unwrap(await fetch("/api/stock_input/pool", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, codes }),
  }));
  return d.data;
}

export async function loadPool(name: string): Promise<Pool | null> {
  const d = await unwrap(await fetch(`/api/stock_input/pool?name=${encodeURIComponent(name)}`));
  return d.data ?? null;
}
