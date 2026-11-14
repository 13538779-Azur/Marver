import { useState, useCallback } from "react";
import { AssetScanService } from "../../../services/AssetScanService";
import { TreeNodeData, TaskData } from "../../pages/asset/AssetTree";

export function useAssetWorkspace() {
  const [assets, setAssets] = useState<{ category: string; file: string; func: string; }[]>([]);
  const [loadingAssets, setLoadingAssets] = useState(false);
  const [errorAssets, setErrorAssets] = useState<string | null>(null);

  const [treeData, setTreeData] = useState<TreeNodeData | null>(null);
  const [loadingTree, setLoadingTree] = useState(false);
  const [errorTree, setErrorTree] = useState<string | null>(null);

  const [taskData, setTaskData] = useState<TaskData>({});
  
  const fetchTree = useCallback(async () => {
    setLoadingTree(true); setErrorTree(null);
    try {
      const d = await AssetScanService.fetchArchitectTree();
      if (d.status === "success") setTreeData(d.tree);
      else setErrorTree(d.msg ?? "生成架构树失败");
    } catch (e: any) { setErrorTree(e.message || String(e)); } finally { setLoadingTree(false); }
  }, []);

  const fetchAssets = useCallback(async () => {
    setLoadingAssets(true); setErrorAssets(null);
    try {
      const d = await AssetScanService.scanAssets();
      if (d.status === "success") setAssets(d.assets);
      else setErrorAssets(d.msg ?? "扫描失败");
    } catch (e: any) { setErrorAssets(e.message || String(e)); } finally { setLoadingAssets(false); }
  }, []);

  const fetchTasks = useCallback(async () => {
    try {
      const d = await AssetScanService.fetchActiveTasks();
      if (d.status === "success") setTaskData(d.data || {});
    } catch (e) { console.error(e); }
  }, []);

  // 🌟 动作处理变得极其清爽，彻底交给后端
  const handleAction = useCallback(async (path: string, action: string, node?: TreeNodeData) => {
    try {
      const d = await AssetScanService.updateActiveTasks(action, path, node);
      if (d.status === "success") {
        setTaskData(d.data);
      } else {
        alert(d.msg);
      }
    } catch (e: any) {
      alert(`网络错误: ${e.message}`);
    }
  }, []);

  return {
    assets, loadingAssets, errorAssets, fetchAssets,
    treeData, loadingTree, errorTree, fetchTree,
    taskData, fetchTasks, handleAction
  };
}