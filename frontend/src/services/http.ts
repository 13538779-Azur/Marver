/**
 * services/http.ts —— 前端唯一 HTTP 出口 + 动作日志（原 actionLog 已并入）。
 *
 * 职责
 * 1. 拼 URL、带 JSON、超时/中止。
 * 2. 统一解包后端 {status:"success"|"fail", msg, data}：success 返 payload，否则抛 HttpError。
 * 3. 只上报「失败 / 慢请求 / 纯前端动作」——正常请求后端 run_track 中间件已记，不重复。
 *
 * 约定
 * - 所有 services/*.ts 必须走 request()，禁止裸 fetch；组件里不出现 URL。
 * - 纯前端动作（切模式、开弹层、点节点）用 logAction()。
 */
const BASE = "";                      // 走 vite proxy；直连填 "http://127.0.0.1:8899"
const TIMEOUT_MS = 120_000;
const SLOW_MS = 500;
const LOG_ENDPOINT = "/api/log";
const LOG_VERBOSE = true;

export class HttpError extends Error {
  status: number;
  path: string;
  payload?: unknown;

  constructor(message: string, status: number, path: string, payload?: unknown) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.path = path;
    this.payload = payload;
  }
}

/** 纯前端动作上报：fire-and-forget，永不抛错。 */
export function logAction(action: string, detail?: Record<string, unknown>): void {
  if (LOG_VERBOSE) console.debug("[action]", action, detail ?? {});
  try {
    void fetch(LOG_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, detail: detail ?? {} }),
      keepalive: true,
    }).catch(() => { /* 静默 */ });
  } catch { /* 静默 */ }
}

/** raw=true：不因 status=fail 抛错，原样返回 payload（运行结果要带 trace）。 */
type Init = Omit<RequestInit, "body"> & { body?: unknown; raw?: boolean };

export async function request<T = unknown>(path: string, init: Init = {}): Promise<T> {
  const { body, headers, raw, ...rest } = init;
  const t0 = performance.now();

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);

  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      ...rest,
      headers: { "Content-Type": "application/json", ...(headers || {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: ctrl.signal,
    });
  } catch (e: any) {
    clearTimeout(timer);
    const msg = e?.name === "AbortError" ? "请求超时或被中止" : (e?.message || "网络错误");
    logAction("api.error", { path, msg });
    throw new HttpError(msg, 0, path);
  }
  clearTimeout(timer);

  const ms = Math.round(performance.now() - t0);
  const text = await res.text();
  let payload: any = null;
  try { payload = text ? JSON.parse(text) : null; } catch { payload = text; }

  if (!res.ok) {
    const msg = (payload && (payload.msg || payload.detail)) || `HTTP ${res.status}`;
    logAction("api.error", { path, status: res.status, msg, ms });
    throw new HttpError(String(msg), res.status, path, payload);
  }

  if (ms > SLOW_MS) logAction("api.slow", { path, ms });

  if (payload && typeof payload === "object" && "status" in payload) {
    const ok = payload.status === "success" || payload.status === "ok";
    if (ok) return payload as T;
    if (raw) return payload as T;
    const msg = payload.msg || "后端返回失败";
    logAction("api.fail", { path, msg });
    throw new HttpError(String(msg), res.status, path, payload);
  }
  return payload as T;
}

/** 后端把结果放在 payload.data 里时用它取；没有就原样返回。 */
export function pick<T>(payload: any, key = "data"): T {
  return (payload && key in payload ? payload[key] : payload) as T;
}
