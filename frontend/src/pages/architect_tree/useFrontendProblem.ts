/**
 * 前端问题聚合（architect_tree 页私有）
 * 唯一职责：把台账（已按 sig 合并的 TrackItem）折叠成
 *   总数 + vite/rules 分组 + 每文件行级明细 + 未挂载计数
 * 不写台账、不触发 viteCheck、不改树数据
 */
import { useCallback, useEffect, useState } from "react";
import { listNotes, type TrackItem } from "@/services/serviceTrack";

export type ProblemGroup = "vite" | "rules";

export interface ProblemLine {
  line: number;
  rule: string;
  group: ProblemGroup;
  status: "open";
  count: number;
}

export interface FileProblem {
  path: string;
  lines: ProblemLine[];
}

export interface FrontendProblemData {
  total: number;
  vite: number;
  rules: number;
  byFile: Map<string, FileProblem>;
  unmounted: number;
}

const GROUP_OF = (t: string): ProblemGroup => (t.startsWith("ui-specter:") ? "rules" : "vite");

/** frame 形如 frontend/src/pages/x.tsx:131；拼不上树的返回 null */
function splitFrame(frame?: string): { path: string; line: number } | null {
  const m = /^(.+?):(\d+)$/.exec(frame || "");
  if (!m || !m[1].startsWith("frontend/")) return null;
  return { path: m[1], line: Number(m[2]) };
}

/** 目录层只报数：该子树下的未决问题总数（渲染时动态算，不预存） */
export function countUnder(data: FrontendProblemData | null, dirPath: string): number {
  if (!data) return 0;
  const prefix = dirPath.endsWith("/") ? dirPath : dirPath + "/";
  let n = 0;
  for (const f of data.byFile.values()) if (f.path.startsWith(prefix)) n += f.lines.length;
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
      let vite = 0, rules = 0, unmounted = 0;
      const byFile = new Map<string, FileProblem>();

      for (const r of rows) {
        if (r.state !== "open") continue;
        if (r.error_type === "PASS" || r.error_type === "BASELINE") continue;

        const loc = splitFrame(r.frame);
        if (!loc) { unmounted++; continue; }

        const group = GROUP_OF(r.error_type);
        if (group === "rules") rules++; else vite++;

        const f = byFile.get(loc.path) ?? { path: loc.path, lines: [] };
        f.lines.push({
          line: loc.line, rule: r.error_type, group, status: "open", count: r.count ?? 1,
        });
        byFile.set(loc.path, f);
      }
      setProblem({ total: vite + rules, vite, rules, byFile, unmounted });
    } catch (e: any) {
      setError(e?.message || "读取台账失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void fetchProblem(); }, [fetchProblem]);

  return { problem, loading, error, fetchProblem };
}
