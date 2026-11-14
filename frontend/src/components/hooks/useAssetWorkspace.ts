import { useState, useCallback } from "react";
import { AssetScanService } from "../../../services/AssetScanService";
import { TreeNodeData, TaskData } from "../../pages/asset/AssetTree";

export function useAssetWorkspace() {
  // 资产清单状态
  const [assets, setAssets] = useState<{ category: string; file: string; func: string; }[]>([]);
  const [loadingAssets, setLoadingAssets] = useState(false);
  const [errorAssets, setErrorAssets] = useState<string | null>(null);

  // 架构树状态
  const [treeData, setTreeData] = useState<TreeNodeData | null>(null);
  const [loadingTree, setLoadingTree] = useState(false);
  const [errorTree, setErrorTree] = useState<string | null>(null);

  // 红绿灯状态
  const [taskData, setTaskData] = useState<TaskData>({});
  
  // 1. 获取架构树
  const fetchTree = useCallback(async () => {
    setLoadingTree(true);
    setErrorTree(null);
    try {
      const d = await AssetScanService.fetchArchitectTree();
      if (d.status === "success") setTreeData(d.tree);
      else setErrorTree(d.msg ?? "生成架构树失败");
    } catch (e: any) {
      setErrorTree(e.message || String(e));
    } finally {
      setLoadingTree(false);
    }
  }, []);

  // 2. 获取资产清单
  const fetchAssets = useCallback(async () => {
    setLoadingAssets(true);
    setErrorAssets(null);
    try {
      const d = await AssetScanService.scanAssets();
      if (d.status === "success") setAssets(d.assets);
      else setErrorAssets(d.msg ?? "扫描失败");
    } catch (e: any) {
      setErrorAssets(e.message || String(e));
    } finally {
      setLoadingAssets(false);
    }
  }, []);

  // 3. 获取红绿灯状态
  const fetchTasks = useCallback(async () => {
    try {
      const d = await AssetScanService.fetchActiveTasks();
      if (d.status === "success") setTaskData(d.data || {});
    } catch (e) { console.error(e); }
  }, []);

  // 4. 处理红绿灯动作（状态机流转）
  const handleAction = useCallback((path: string, action: string, node?: TreeNodeData) => {
    let newData = { ...taskData };

    if (action === "main_file") {
      const hasModifying = Object.values(newData).some(s => s.status === "modifying");
      if (hasModifying) {
        if (!window.confirm("当前有正在修改的组，是否将其挂起（变紫）并开启新组？")) return;
        Object.keys(newData).forEach(k => { if (newData[k].status === "modifying") newData[k] = { ...newData[k], status: "hung" }; });
      }
      const newGroupId = `g_${Date.now()}`;
      newData[path] = { role: "main", level: "file", status: "modifying", group_id: newGroupId };
    } else if (action === "main_module" && node) {
      const hasModifying = Object.values(newData).some(s => s.status === "modifying");
      if (hasModifying) {
        if (!window.confirm("当前有正在修改的组，是否将其挂起（变紫）并开启新组？")) return;
        Object.keys(newData).forEach(k => { if (newData[k].status === "modifying") newData[k] = { ...newData[k], status: "hung" }; });
      }
      const newGroupId = `g_${Date.now()}`;
      newData[path] = { role: "main", level: "module", status: "modifying", group_id: newGroupId };
      
      // 辅助函数：获取目录下所有文件
      const getFiles = (n: TreeNodeData): string[] => {
        let f: string[] = [];
        if (n.type === "file" && n.path) f.push(n.path);
        else if (n.children) n.children.forEach(c => f = f.concat(getFiles(c)));
        return f;
      };
      
      const files = getFiles(node).sort();
      files.forEach((f, idx) => { newData[f] = { role: idx === 0 ? "main" : "related", level: "file", status: idx === 0 ? "modifying" : "hung", group_id: newGroupId }; });
    } else if (action === "related_file" || action === "related_module") {
      const activeMainKey = Object.keys(newData).find(k => newData[k].role === "main" && newData[k].status === "modifying");
      if (!activeMainKey) return;
      newData[path] = { role: "related", level: action === "related_file" ? "file" : "module", status: "modifying", group_id: newData[activeMainKey].group_id };
    } else if (action === "smoke") {
      const gid = newData[path]?.group_id;
      if (!gid) return;
      const isCurrentModule = newData[path].level === "module";
      if (isCurrentModule) Object.keys(newData).forEach(k => { if (newData[k].group_id === gid) newData[k] = { ...newData[k], status: "smoking" }; });
      else {
        newData[path] = { ...newData[path], status: "smoking", role: "related" };
        const nextHungFile = Object.keys(newData).find(k => newData[k].group_id === gid && newData[k].status === "hung" && newData[k].level === "file");
        if (nextHungFile) newData[nextHungFile] = { ...newData[nextHungFile], status: "modifying", role: "main" };
      }
    } else if (action === "hung") {
      const gid = newData[path]?.group_id;
      if (gid) Object.keys(newData).forEach(k => { if (newData[k].group_id === gid) newData[k] = { ...newData[k], status: "hung" }; });
    } else if (action === "done") {
      const gid = newData[path]?.group_id;
      if (gid) Object.keys(newData).forEach(k => { if (newData[k].group_id === gid) delete newData[k]; });
      delete newData[path];
    } else if (action === "cancel_related") {
      delete newData[path];
    }
    
    setTaskData(newData);
    // 异步发送给后端
    AssetScanService.updateActiveTasks(newData).catch(console.error);
  }, [taskData]);

  return {
    assets, loadingAssets, errorAssets, fetchAssets,
    treeData, loadingTree, errorTree, fetchTree,
    taskData, fetchTasks, handleAction
  };
}