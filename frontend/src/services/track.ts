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
