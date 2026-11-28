/**
 * 前端问题聚合（architect_tree 页私有）
 * 单一数据源 entries[]（一条台账记录 → 一条 Entry）
 * 三种读法全部由 entries 派生，不二次取数：
 *   ① 计数 counts / total
 *   ② 清单 listOf(data, group)
 *   ③ 文件 byFile（按规则聚合、带行号）+ countUnder（目录只报数）
 * 不写台账、不触发 viteCheck、不改树数据
 */
import { useCallback, useEffect, useState } from "react";
import { listNotes, type TrackItem } from "@/services/serviceTrack";

export type ProblemGroup = "vite" | "rules" | "other";

export interface Entry {
  group: ProblemGroup;
  path: string | null;   // other 类为 null
  frame: string | null;  // other 类保留原始文本
  line: number | null;
  rule: string;
  count: number;
}

export interface RuleHit {
  rule: string;
  lines: number[];
}

export interface ProblemLine {
  line: number;
  rule: string;
  group: ProblemGroup;
  status: "open";
  count: number;
}

export interface FileProblem {
  path: string;
  hits: RuleHit[];   // 按规则聚合：问题 + 出现的行数
  lines: ProblemLine[];
  count: number;     // 问题条数 = 文件徽章数字
}

export interface FrontendProblemData {
  entries: Entry[];
  total: number;
  vite: number;
  rules: number;
  other: number;
  unmounted: number;              // 兼容旧调用，恒等于 other
  byFile: Map<string, FileProblem>;
}

const RULES_PREFIX = "ui-specter:";

/** frame 形如 frontend/src/pages/x.tsx:131；拼不上树的返回 null */
function splitFrame(frame?: string): { path: string; line: number } | null {
  const m = /^(.+?):(\d+)$/.exec(frame || "");
  if (!m || !m[1].startsWith("frontend/")) return null;
  return { path: m[1], line: Number(m[2]) };
}

/** 一条台账记录 → 一条 Entry；分组判定只在这里 */
function toEntry(r: TrackItem): Entry | null {
  if (r.state !== "open") return null;
  if (r.error_type === "PASS" || r.error_type === "BASELINE") return null;

  const loc = splitFrame(r.frame);
  if (!loc) {
    return {
      group: "other",
      path: null,
      frame: r.frame || "(空)",
      line: null,
      rule: r.error_type,
      count: r.count ?? 1,
    };
  }
  return {
    group: r.error_type.startsWith(RULES_PREFIX) ? "rules" : "vite",
    path: loc.path,
    frame: r.frame || null,
    line: loc.line,
    rule: r.error_type,
    count: r.count ?? 1,
  };
}

/** entries → 三种读法 */
function build(entries: Entry[]): FrontendProblemData {
  const vite = entries.filter((e) => e.group === "vite").length;
  const rules = entries.filter((e) => e.group === "rules").length;
  const other = entries.filter((e) => e.group === "other").length;

  const byFile = new Map<string, FileProblem>();
  for (const e of entries) {
    if (!e.path || e.line == null) continue;

    const f = byFile.get(e.path) ?? { path: e.path, hits: [], lines: [], count: 0 };
    f.lines.push({ line: e.line, rule: e.rule, group: e.group, status: "open", count: e.count });
    f.count++;

    const hit = f.hits.find((h) => h.rule === e.rule);
    if (hit) {
      if (!hit.lines.includes(e.line)) hit.lines.push(e.line);
    } else {
      f.hits.push({ rule: e.rule, lines: [e.line] });
    }
    byFile.set(e.path, f);
  }

  for (const f of byFile.values()) {
    f.lines.sort((a, b) => a.line - b.line);
    f.hits.forEach((h) => h.lines.sort((a, b) => a - b));
  }

  return { entries, total: offsetOf(entries), vite, rules, other, unmounted: other, byFile };
}

const offsetOf = (entries: Entry[]) => entries.length;

/** 读法 ②：清单（默认折叠的数据源） */
export function listOf(data: FrontendProblemData | null | undefined, group: ProblemGroup): Entry[] {
  if (!data) return [];
  const key = (e: Entry) => e.path || e.frame || "";
  return data.entries
    .filter((e) => e.group === group)
    .sort((a, b) => key(a).localeCompare(key(b)) || (a.line ?? 0) - (b.line ?? 0));
}

/** 读法 ③-目录：只报数 */
export function countUnder(data: FrontendProblemData | null, dirPath: string): number {
  if (!data) return 0;
  const prefix = dirPath.endsWith("/") ? dirPath : dirPath + "/";
  let n = 0;
  for (const f of data.byFile.values()) if (f.path.startsWith(prefix)) n += f.count;
  return n;
}

export function useFrontendProblem() {
  const [problem, setProblem] = useState<FrontendProblemData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const fetchProblem = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const rows: TrackItem[] = await listNotes(500, { open: true });
      const entries = rows.map(toEntry).filter((e): e is Entry => e !== null);
      setProblem(build(entries));
    } catch (e: any) {
      setError(e?.message || "读取台账失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void fetchProblem(); }, [fetchProblem]);

  return { problem, loading, error, fetchProblem };
}
