// frontend/services/AssetRebuildService.ts
// 只与后端打交道：取数 / 写入。不含前端交互状态。
const BASE_URL = "/api";

export const AssetRebuildService = {
  // 架构树
  FetchArchitectTree: async () => {
    const res = await fetch(`${BASE_URL}/assets/architect`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },

  // 函数清单
  ScanAssets: async () => {
    const res = await fetch(`${BASE_URL}/assets/scan`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },

  // 红绿灯状态（读）
  FetchActiveTasks: async () => {
    const res = await fetch(`${BASE_URL}/assets/tasks`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },

  // 红绿灯状态（写，后端状态机）
  UpdateActiveTasks: async (action: string, path: string, node?: any) => {
    const res = await fetch(`${BASE_URL}/assets/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, path, node }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },
};
