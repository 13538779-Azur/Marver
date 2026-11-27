// frontend/services/serviceArchitectTree.ts
// 只管架构树：结构（读）+ 刷新（全局扫描）。不含问题数据、不含交互状态。
import { request } from "@/services/serviceTrack";

export const serviceArchitectTree = {
  /** 结构：architect.json，纯物理事实（树 + files，不含任何问题数据） */
  fetchTree: async () => {
    return request<any>("/api/assets/architect");
  },
  /** 刷新：触发本地全局扫描，重落 architect.json */
  rebuild: async () => {
    return request<any>("/api/assets/scan");
  },
};
