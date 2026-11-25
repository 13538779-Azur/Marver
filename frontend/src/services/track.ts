/**
 * services/track.ts —— 运行问题台账（error.jsonl）的读写出口。
 * 后端：GET /api/log 取历史，POST /api/log（action=track.manual）新增一条。
 */
import { request } from "./http";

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
  const d = await request<any>(`/api/log?${p.toString()}`);
  return d.data ?? [];
}

export async function addNote(note: string, page: string, where = ""): Promise<void> {
  await request("/api/log", {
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
  void fetch("http://127.0.0.1:8899/api/log", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "track.manual", detail: { page: "runtime", where, note } }),
  }).catch(() => {});
}
