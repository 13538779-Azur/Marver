/**
 * services/serviceTrack.ts —— 前端唯一 HTTP 出口 + 运行台账读写。
 *
 * 职责（原 http.ts 的 request / HttpError / pick 已并入，原文件删除）
 * 1. request()：拼 URL、带 JSON、超时中止、统一解包 {status,msg,data}，非 success 抛 HttpError。
 * 2. 台账：listNotes / addNote。
 * 3. 运行期上报：reportRuntime（页面崩溃、promise 拒绝、路由 errorElement）。
 *
 * 边界
 * - 不再上报任何 api.* 事件。业务 5xx 归 runs，时间流由后端中间件写 log.log，
 *   前端再发一遍只是噪声。
 * - 所有 services/*.ts 必须走 request()，禁止裸 fetch；组件里不出现 URL。
 */
const BASE = ""; // 走 vite proxy；直连填 "http://127.0.0.1:8899"
const TIMEOUT_MS = 120_000;
const LOG_ENDPOINT = "/api/log";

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

/** raw=true：不因 status=fail 抛错，原样返回 payload（运行结果要带 trace）。 */
type Init = Omit<RequestInit, "body"> & { body?: unknown; raw?: boolean };

export async function request<T = unknown>(path: string, init: Init = {}): Promise<T> {
  const { body, headers, raw, ...rest } = init;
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
    throw new HttpError(
      e?.name === "AbortError" ? "请求超时或被中止" : (e?.message || "网络错误"),
      0,
      path,
    );
  }
  clearTimeout(timer);

  const text = await res.text();
  let payload: any = null;
  try { payload = text ? JSON.parse(text) : null; } catch { payload = text; }

  if (!res.ok) {
    const msg = (payload && (payload.msg || payload.detail)) || `HTTP ${res.status}`;
    throw new HttpError(String(msg), res.status, path, payload);
  }

  if (payload && typeof payload === "object" && "status" in payload) {
    const ok = payload.status === "success" || payload.status === "ok";
    if (ok) return payload as T;
    if (raw) return payload as T;
    throw new HttpError(String(payload.msg || "后端返回失败"), res.status, path, payload);
  }
  return payload as T;
}

/** 后端把结果放在 payload.data 里时用它取；没有就原样返回。 */
export function pick<T>(payload: any, key = "data"): T {
  return (payload && key in payload ? payload[key] : payload) as T;
}

// ---------------------------------------------------------------- 台账

export type TrackItem = {
  id: string;
  sig: string;
  ts: string;
  trace?: string;
  channel: string;
  action: string;
  error_type: string;
  msg: string;
  frame?: string;
  cmd?: string;
  state: "open" | "fixed";
  fix?: string;
  count?: number;      // 同一指纹累计出现次数（后端已按 sig 合并）
  first_ts?: string;   // 最早一次的时间
};

export type NoteQuery = { open?: boolean; q?: string };

export async function listNotes(n = 30, opt: NoteQuery = {}): Promise<TrackItem[]> {
  const p = new URLSearchParams({ n: String(n), open: opt.open ? "1" : "0" });
  if (opt.q?.trim()) p.set("q", opt.q.trim());
  const d = await request<any>(`${LOG_ENDPOINT}?${p.toString()}`);
  return d.data ?? [];
}

export async function addNote(note: string, page: string, where = ""): Promise<void> {
  await request(LOG_ENDPOINT, {
    method: "POST",
    body: { action: "track.manual", detail: { note, page, where } },
  });
}

/** 同一段错误在一次会话里只报一次；页面崩了要能上报，但不能刷屏。 */
const reportedKeys = new Set<string>();

/** 运行期错误上报：路由渲染崩溃、promise 拒绝等。失败静默，绝不再抛。 */
export function reportRuntime(where: string, detail: unknown): void {
  const note = String(
    detail instanceof Error ? `${detail.name}: ${detail.message}\n${detail.stack ?? ""}` : detail,
  ).slice(0, 1800);
  if (!note || note.includes("ResizeObserver loop")) return;
  const key = `${where}|${note.slice(0, 200)}`;
  if (reportedKeys.has(key)) return;
  reportedKeys.add(key);
  void fetch(`${BASE}${LOG_ENDPOINT}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "track.manual", detail: { page: "runtime", where, note } }),
  }).catch(() => {});
}
