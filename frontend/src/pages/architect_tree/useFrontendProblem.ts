/**
 * 前端问题（architect_tree 页私有）
 * 数据源 = 当次刷新的检查结果（GET /__frontend_problem），不读台账
 * 单一数据源 entries[]，三种读法由它派生：
 *   ① 计数 vite/rules/other
 *   ② 清单 listOf(data, group)
 *   ③ 文件 byFile（按规则聚合、带行号）+ countUnder（目录只报数）
 */
import { useCallback, useEffect, useState } from "react";

export type ProblemGroup = "vite" | "rules" | "other";

export interface Entry {
  group: ProblemGroup;
  path: string | null;
  frame: string | null;
  line: number | null;
  rule: string;
  zh: string;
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
  hits: RuleHit[];
  lines: ProblemLine[];
  count: number;
}

export interface FrontendProblemData {
  entries: Entry[];
  total: number;
  vite: number;
  rules: number;
  other: number;
  unmounted: number;
  byFile: Map<string, FileProblem>;
}

/** 接口返回一条问题：{ path, line, rule, zh } */
interface ApiProblem {
  path: string;
  line: number;
  rule: string;
  zh: string;
}

const FRONTEND_PREFIX = "frontend/";

/** 一条接口结果 → 一条 Entry；能落树的一组，落不了的进 other */
function toEntry(group: ProblemGroup, x: ApiProblem): Entry {
  const locatable = x.path.startsWith(FRONTEND_PREFIX) && x.path !== "(project)";
  if (!locatable) {
    return {
      group: "other",
      path: null,
      frame: `${x.path}:${x.line}`,
      line: null,
      rule: x.rule,
      zh: x.zh,
    };
  }
  return { group, path: x.path, frame: `${x.path}:${x.line}`, line: x.line, rule: x.rule, zh: x.zh };
}

function build(entries: Entry[]): FrontendProblemData {
  const vite = entries.filter((e) => e.group === "vite").length;
  const rules = entries.filter((e) => e.group === "rules").length;
  const other = entries.filter((e) => e.group === "other").length;

  const byFile = new Map<string, FileProblem>();
  for (const e of entries) {
    if (!e.path || e.line == null) continue;

    const f = byFile.get(e.path) ?? { path: e.path, hits: [], lines: [], count: 0 };
    f.lines.push({ line: e.line, rule: e.rule, group: e.group, status: "open", count: 1 });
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

  return { entries, total: entries.length, vite, rules, other, unmounted: other, byFile };
}

/** 读法 ②：清单 */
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

  const fetchProblem = useCallback(async (force = false) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/__frontend_problem${force ? "?refresh=1" : ""}`);
      if (!res.ok) throw new Error(`检查接口 ${res.status}`);
      const data = (await res.json()) as { vite: ApiProblem[]; rules: ApiProblem[] };
      const entries = [
        ...data.vite.map((x) => toEntry("vite", x)),
        ...data.rules.map((x) => toEntry("rules", x)),
      ];
      setProblem(build(entries));
    } catch (e: any) {
      // 失败不清零：保留上次事实，只记错误
      setError(e?.message || "检查失败");
    } finally {
      setLoading(false);
    }
  }, []);


  // 挂载读一次上次结果（不带 refresh ⇒ 不重算、不编译）
  useEffect(() => {
    void fetchProblem(false);
  }, [fetchProblem]);

  return { problem, loading, error, fetchProblem };
}
