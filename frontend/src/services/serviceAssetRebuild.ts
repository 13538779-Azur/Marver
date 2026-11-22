// frontend/services/serviceAssetRebuild.ts
// 只与后端打交道：取数 / 写入。不含前端交互状态。
const BASE_URL = "/api";

export const serviceAssetRebuild = {
  // ===== 1. 标的物 =====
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

  // ===== 2. 状态 =====
  fetchActiveTaskState: async () => {
    // 加上时间戳，防止浏览器 304 缓存
    const res = await fetch(`${BASE_URL}/assets/tasks?t=${Date.now()}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },
  updateActiveTaskState: async (action: string, path: string, node?: any) => {
    const res = await fetch(`${BASE_URL}/assets/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, path, node }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },

  // ===== 3. 任务要求 & 4. 历史记录 =====
  fetchTaskBoard: async () => {
    const res = await fetch(`${BASE_URL}/task-board`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },
  setCurrentTask: async (lineContent: string) => {
    const res = await fetch(`${BASE_URL}/task-board/set-current-task`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ line_content: lineContent }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },
  saveTaskBoard: async (data: any) => {
    const res = await fetch(`${BASE_URL}/task-board`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },

  // ===== 5. Git 记录 =====
  fetchGitLogs: async (lastHash: string = "") => {
    const url = lastHash ? `${BASE_URL}/git/log?last_hash=${lastHash}` : `${BASE_URL}/git/log`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },
  executeGitCommit: async (lastHash: string = "") => {
    const res = await fetch(`${BASE_URL}/git/execute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ last_hash: lastHash }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },
  // ===== 6. 重构清单勾选状态 =====
  fetchChecklistStatus: async () => {
    const res = await fetch(`${BASE_URL}/checklist/status`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },
  saveChecklistStatus: async (checkedMap: Record<string, boolean>) => {
    const res = await fetch(`${BASE_URL}/checklist/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(checkedMap),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },
};
