// frontend/services/serviceArchitectTree.ts
// 只管架构树：结构（读）+ 刷新（扫描）。不含问题数据、不含交互状态。
import { request } from "@/services/serviceTrack";

export const serviceArchitectTree = {
  /** 结构：architect.json，纯物理事实 */
  fetchTree: async () => {
    return request<any>("/api/assets/architect");
  },
  /** 刷新：触发本地全局扫描并重落 architect.json */
  rebuild: async () => {
    return request<any>("/api/assets/scan", { method: "POST" });
  },
};
