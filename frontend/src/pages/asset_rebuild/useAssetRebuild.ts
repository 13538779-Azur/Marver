import { useState, useCallback } from "react";
import { serviceAssetRebuild } from "../../../services/serviceAssetRebuild";
import { useToast } from "@/components/widgets";

// ===== 类型定义 =====
export type TreeNodeData = { name: string; type: "directory" | "file"; children?: TreeNodeData[]; path?: string; };
export type TaskState = { role: "main" | "related"; level: "file" | "module"; status: "modifying" | "hung" | "smoking" | "done"; group_id?: string; };
export type TaskData = Record<string, TaskState>;
export type Asset = { category: string; file: string; func: string; };

export function useAssetRebuild() {
  const { showToast } = useToast();

  // ===== 状态区 =====
  // 1. 树与清单
  const [treeData, setTreeData] = useState<TreeNodeData | null>(null);
  const [loadingTree, setLoadingTree] = useState(false);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loadingAssets, setLoadingAssets] = useState(false);

  // 2. 红绿灯
  const [taskData, setTaskData] = useState<TaskData>({});

  // ===== 动作区 =====
  // 1. 拉取架构树
  const fetchTree = useCallback(async () => {
    setLoadingTree(true);
    try {
      const d = await serviceAssetRebuild.fetchArchitectTree();
      if (d.status === "success") setTreeData(d.tree);
      else showToast({ type: "error", title: "获取架构树失败", message: d.msg });
    } catch (e: any) {
      showToast({ type: "error", title: "网络错误", message: e.message });
    } finally { setLoadingTree(false); }
  }, [showToast]);

  // 2. 拉取资产清单
  const fetchAssets = useCallback(async () => {
    setLoadingAssets(true);
    try {
      const d = await serviceAssetRebuild.scanAssets();
      if (d.status === "success") setAssets(d.assets);
      else showToast({ type: "error", title: "扫描失败", message: d.msg });
    } catch (e: any) {
      showToast({ type: "error", title: "网络错误", message: e.message });
    } finally { setLoadingAssets(false); }
  }, [showToast]);

  // 3. 拉取红绿灯状态
  const fetchTasks = useCallback(async () => {
    try {
      const d = await serviceAssetRebuild.fetchActiveTasks();
      if (d.status === "success") setTaskData(d.data || {});
    } catch (e) { console.error(e); }
  }, []);

  // 4. 更新红绿灯（交给后端状态机，后端返回最新全量状态）
  const handleTaskAction = useCallback(async (path: string, action: string, node?: TreeNodeData) => {
    try {
      const d = await serviceAssetRebuild.updateActiveTasks(action, path, node);
      if (d.status === "success") {
        setTaskData(d.data);
      } else {
        showToast({ type: "error", title: "操作被拒绝", message: d.msg });
      }
    } catch (e: any) {
      showToast({ type: "error", title: "网络错误", message: e.message });
    }
  }, [showToast]);

  return {
    // 状态
    treeData, loadingTree, assets, loadingAssets, taskData,
    // 动作
    fetchTree, fetchAssets, fetchTasks, handleTaskAction,
  };
}
