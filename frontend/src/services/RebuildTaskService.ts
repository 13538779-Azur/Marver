// frontend/services/RebuildTaskService.ts

const BASE_URL = "/api";

export const RebuildTaskService = {
  // 1. 获取看板数据
  fetchBoard: async () => {
    const res = await fetch(`${BASE_URL}/task-board`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },

  // 2. 保存看板数据
  saveBoard: async (data: any) => {
    const res = await fetch(`${BASE_URL}/task-board`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },

  // 3. 获取红绿灯状态 (active_tasks)
  fetchActiveTasks: async () => {
    const res = await fetch(`${BASE_URL}/assets/tasks`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },

  // 4. 更新红绿灯状态
  updateActiveTasks: async (data: any) => {
    const res = await fetch(`${BASE_URL}/assets/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },
};