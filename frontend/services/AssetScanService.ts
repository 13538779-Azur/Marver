const BASE_URL = "/api/assets";

export const AssetScanService = {
  fetchArchitectTree: async () => {
    const res = await fetch(`${BASE_URL}/architect`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },
  scanAssets: async () => {
    const res = await fetch(`${BASE_URL}/scan`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },
  fetchActiveTasks: async () => {
    const res = await fetch(`${BASE_URL}/tasks`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },
  updateActiveTasks: async (data: any) => {
    const res = await fetch(`${BASE_URL}/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },
};