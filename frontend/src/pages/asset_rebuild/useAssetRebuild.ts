import { useState, useCallback, useRef } from "react";
import { AssetRebuildService } from "../../../services/AssetRebuildService";
import { useToast } from "@/components/widgets";

// ===== 类型定义 =====
export type TreeNodeData = { name: string; type: "directory" | "file"; children?: TreeNodeData[]; path?: string; };
export type TaskState = { role: "main" | "related"; level: "file" | "module"; status: "modifying" | "hung" | "smoking" | "done"; group_id?: string; };
export type TaskData = Record<string, TaskState>;
export type Asset = { category: string; file: string; func: string; };

export interface BoardData {
  plan_spec: string;
  current_task: { title: string; intent: string; start_git: string; };
  last_git: string;
  history: any[];
}

const DEFAULT_DATA: BoardData = {
  plan_spec: "",
  current_task: { title: "", intent: "", start_git: "" },
  last_git: "",
  history: []
};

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

  // 3. 任务看板
  const [boardData, setBoardData] = useState<BoardData>(DEFAULT_DATA);
  const [loadingBoard, setLoadingBoard] = useState(false);
  const [savingBoard, setSavingBoard] = useState(false);
  
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // ===== 动作区 =====
  
  // 1. 拉取架构树
  const fetchTree = useCallback(async () => {
    setLoadingTree(true);
    try {
      const d = await AssetRebuildService.fetchArchitectTree();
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
      const d = await AssetRebuildService.scanAssets();
      if (d.status === "success") setAssets(d.assets);
      else showToast({ type: "error", title: "扫描失败", message: d.msg });
    } catch (e: any) {
      showToast({ type: "error", title: "网络错误", message: e.message });
    } finally { setLoadingAssets(false); }
  }, [showToast]);

  // 3. 拉取红绿灯状态
  const fetchTasks = useCallback(async () => {
    try {
      const d = await AssetRebuildService.fetchActiveTasks();
      if (d.status === "success") setTaskData(d.data || {});
    } catch (e) { console.error(e); }
  }, []);

  // 4. 更新红绿灯（直接交给后端状态机，后端返回最新全量状态）
  const handleTaskAction = useCallback(async (path: string, action: string, node?: TreeNodeData) => {
    try {
      const d = await AssetRebuildService.updateActiveTasks(action, path, node);
      if (d.status === "success") {
        setTaskData(d.data);
      } else {
        showToast({ type: "error", title: "操作被拒绝", message: d.msg });
      }
    } catch (e: any) {
      showToast({ type: "error", title: "网络错误", message: e.message });
    }
  }, [showToast]);

  // 5. 拉取看板
  const fetchBoard = useCallback(async () => {
    setLoadingBoard(true);
    try {
      const d = await AssetRebuildService.fetchBoard();
      if (d.status === "success" && d.data) {
        setBoardData({ ...DEFAULT_DATA, ...d.data });
      }
    } catch (e: any) {
      showToast({ type: "error", title: "加载看板失败", message: e.message });
    } finally { setLoadingBoard(false); }
  }, [showToast]);

  // 6. 保存看板
  const saveBoard = useCallback(async (newData: BoardData, showMessage = false) => {
    setSavingBoard(true);
    try {
      await AssetRebuildService.saveBoard(newData);
      setBoardData(newData);
      if (showMessage) showToast({ type: "success", title: "保存成功", message: "任务已存入本地 JSON" });
      return true;
    } catch (e: any) {
      showToast({ type: "error", title: "保存失败", message: e.message });
      return false;
    } finally { setSavingBoard(false); }
  }, [showToast]);

  // 7. 防抖自动保存（供看板输入框调用）
  const autoSaveBoard = useCallback((newData: BoardData) => {
    setBoardData(newData);
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(() => {
      saveBoard(newData, false);
    }, 1000);
  }, [saveBoard]);

  return {
    // 状态
    treeData, loadingTree, assets, loadingAssets, taskData, boardData, loadingBoard, savingBoard,
    // 动作
    fetchTree, fetchAssets, fetchTasks, handleTaskAction, fetchBoard, saveBoard, autoSaveBoard
  };
}