/**
 * usePlans —— 工单（图纸）清单与保存。只管"哪张图纸、存没存"。
 * 保存可显式传名字（弹层输入），不传则用当前名；空串交给后端自动命名。
 */
import { useCallback, useState } from "react";

import { deletePlan, listPlans, loadPlan, latestPlan, savePlan, type PlanBrief, type PlanPayload } from "@/services/serviceWorkFlow";

export function usePlans() {
  const [plans, setPlans] = useState<PlanBrief[]>([]);
  const [workPlan, setWorkPlan] = useState("");
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  const markDirty = useCallback(() => setDirty(true), []);

  const reload = useCallback(async () => {
    try {
      const list = await listPlans();
      setPlans(list);
    } catch { /* 清单失败不阻断画布 */ }
  }, []);

  const latest = useCallback(async (): Promise<PlanPayload | null> => {
    try {
      const d = await latestPlan();
      if (!d) return null;
      setWorkPlan(d.work_plan);
      setDirty(false);
      return d.payload;
    } catch { return null; }
  }, []);

  const load = useCallback(async (name: string): Promise<PlanPayload | null> => {
    if (!name) return null;
    try {
      const d = await loadPlan(name);
      setWorkPlan(d.work_plan);
      setDirty(false);
      return d.payload;
    } catch { return null; }
  }, []);

  // 👈 新增：新建空白工单
  const createNew = useCallback(() => {
    setWorkPlan("");
    setDirty(false);
  }, []);

  /**
   * name 未传 → 沿用当前工单名；显式传空串 → 让后端自动命名。
   */
  const save = useCallback(async (input: {
    name?: string;
    nodes: any[];
    edges: any[];
  }): Promise<{ ok: boolean; name?: string; msg?: string }> => {
    const target = (input.name ?? workPlan).trim();
    setSaving(true);
    try {
      const d = await savePlan(target, input.nodes, input.edges);
      setWorkPlan(d.work_plan);
      setDirty(false);
      await reload();
      return { ok: true, name: d.work_plan };
    } catch (e: any) {
      return { ok: false, msg: e.message };
    } finally {
      setSaving(false);
    }
  }, [workPlan, reload]);

  const remove = useCallback(async (name: string) => {
    const r = await deletePlan(name);
    if (name === workPlan) { setWorkPlan(""); setDirty(false); }
    await reload();
    return r;
  }, [workPlan, reload]);

  const rename = useCallback((name: string) => { setWorkPlan(name); setDirty(true); }, []);

  return { plans, workPlan, dirty, saving, markDirty, rename, reload, latest, load, createNew, save, remove };
}