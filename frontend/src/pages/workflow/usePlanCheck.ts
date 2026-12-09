/**
 * usePlanCheck —— 静态校验。只发 nodes/edges，不跑数据。
 * 类型全部来自 services/serviceWorkFlow.ts，不反向依赖显示层。
 */
import { useCallback, useState } from "react";

import { checkPlan, type CheckReportData } from "@/services/serviceWorkFlow";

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
