/**
 * usePlanList —— 工单清单（跨页复用，放在 hooks/）
 * 只是「有哪些图纸可跑」，不含选中态与保存逻辑。
 */
import { useCallback, useEffect, useState } from "react";

import { listPlans } from "@/services/serviceWorkFlow";

export function usePlanList() {
  const [plans, setPlans] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const list = await listPlans();
      setPlans(list.map(p => p.plan_name));
      setError("");
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { reload(); }, [reload]);

  return { plans, loading, error, reload };
}
