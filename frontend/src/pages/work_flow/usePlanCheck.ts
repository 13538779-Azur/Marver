/**
 * usePlanCheck —— 静态校验。只发 nodes/edges，不跑数据。
 */
import { useCallback, useState } from "react";

import { checkPlan } from "@/services/workflow";
import type { Problem } from "./CheckReport";
export type CheckReportData = { ok: boolean; order?: string[]; problems?: Problem[] };

export function usePlanCheck() {
  const [report, setReport] = useState<CheckReportData | null>(null);
  const [checking, setChecking] = useState(false);

  const clear = useCallback(() => setReport(null), []);

  const check = useCallback(async (nodes: any[], edges: any[]): Promise<CheckReportData> => {
    setChecking(true);
    setReport(null);
    try {
      const d = await checkPlan(nodes, edges);
      const data: CheckReportData = { ok: !!d.ok, order: d.order, problems: d.problems || [] };
      setReport(data);
      return data;
    } catch (e: any) {
      const data: CheckReportData = { ok: false, problems: [{ level: "error", code: "api", msg: e.message }] };
      setReport(data);
      return data;
    } finally {
      setChecking(false);
    }
  }, []);

  return { report, checking, check, clear };
}
