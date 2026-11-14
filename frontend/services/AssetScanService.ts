// frontend/services/AssetScanService.ts
export const AssetScanService = {
  // ... 其他方法
  updateActiveTasks: async (action: string, path: string, node?: any) => {
    const res = await fetch(`${BASE_URL}/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, path, node }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },