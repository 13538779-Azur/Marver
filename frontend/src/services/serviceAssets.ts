/**
 * services/serviceAssets.ts —— 资产域出口（对应 infra/api/api_assets.py）
 *
 * role: 架构树快照读取 / 全量扫描触发 / 节点清单
 * not_do: 不含问题数据、不含交互状态
 * surface: serviceAssets.fetchTree() · rebuild() · listNodes()
 */
import { request } from "../apiClient";

/** GET /api/assets/nodes —— 后端按 is_node 过滤后的算子树。 */
export async function listNodes(): Promise<any[]> {
  const d = await request<any>("/api/assets/nodes");
  return (d.nodes ?? d.data ?? []) as any[];
}

export const serviceAssets = {
  fetchTree: async () => request<any>("/api/assets/architect"),
  rebuild: async () => request<any>("/api/assets/scan"),
  listNodes,
};
