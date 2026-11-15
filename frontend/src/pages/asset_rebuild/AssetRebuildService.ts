const BASE_URL = "/api";

export const AssetRebuildService = {
  // ===== 架构树与资产清单 =====
  fetchArchitectTree: async () => {
    const res = await fetch(`${BASE_URL}/assets/architect`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },

  scanAssets: async () => {
    const res = await fetch(`${BASE_URL}/assets/scan`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },

  // ===== 红绿灯状态（走后端状态机） =====
  fetchActiveTasks: async () => {
    const res = await fetch(`${BASE_URL}/assets/tasks`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },

  updateActiveTasks: async (action: string, path: string, node?: any) => {
    const res = await fetch(`${BASE_URL}/assets/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, path, node }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },

  // ===== 任务看板 =====
  fetchBoard: async () => {
    const res = await fetch(`${BASE_URL}/task-board`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },

  saveBoard: async (data: any) => {
    const res = await fetch(`${BASE_URL}/task-board`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },
};