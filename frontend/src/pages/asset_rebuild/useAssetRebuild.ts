import { useState, useCallback, useRef } from "react";
import { serviceAssetRebuild } from "@/services/serviceAssetRebuild";
import { useToast } from "@/components/widgets";
import type {
  AssetRebuildTreeNodeData,
  AssetRebuildTaskData,
  AssetRebuildAsset,
  AssetRebuildHistoryItem
} from "@/types/typesAssetRebuild";

export function useAssetRebuild() {
  const { showToast } = useToast();

  // ===== 1. 标的物 =====
  const [treeData, setTreeData] = useState<AssetRebuildTreeNodeData | null>(null);
  const [loadingTreeData, setLoadingTreeData] = useState(false);
  const [assetsData, setAssetsData] = useState<AssetRebuildAsset[]>([]);
  const [loadingAssetsData, setLoadingAssetsData] = useState(false);

  // ===== 2. 状态 =====
  const [activeTaskState, setActiveTaskState] = useState<AssetRebuildTaskData>({});

  // ===== 3. 任务要求 =====
  const [taskRequirementData, setTaskRequirementData] = useState({ plan_spec: "", intent: "" });
  
  // ===== 4. 历史记录 =====
  const [gitHistoryData, setGitHistoryData] = useState<AssetRebuildHistoryItem[]>([]);
  
  const [loadingBoardData, setLoadingBoardData] = useState(false);
  const [savingBoardData, setSavingBoardData] = useState(false);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ===== 动作区 =====
  
  // 1. 标的物
  const fetchTree = useCallback(async () => {
    setLoadingTreeData(true);
    try {
      const d = await serviceAssetRebuild.fetchArchitectTree();
      if (d.status === "success") setTreeData(d.tree);
      else showToast({ type: "error", title: "获取架构树失败", message: d.msg });
    } catch (e: any) {
      showToast({ type: "error", title: "网络错误", message: e.message });
    } finally { setLoadingTreeData(false); }
  }, [showToast]);

  const fetchAssets = useCallback(async () => {
    setLoadingAssetsData(true);
    try {
      const d = await serviceAssetRebuild.scanAssets();
      if (d.status === "success") setAssetsData(d.assets);
      else showToast({ type: "error", title: "扫描失败", message: d.msg });
    } catch (e: any) {
      showToast({ type: "error", title: "网络错误", message: e.message });
    } finally { setLoadingAssetsData(false); }
  }, [showToast]);

  // 2. 状态
  const fetchActiveTaskState = useCallback(async () => {
    try {
      const d = await serviceAssetRebuild.fetchActiveTaskState();
      if (d.status === "success") setActiveTaskState(d.data || {});
    } catch (e) { console.error(e); }
  }, []);

  const handleTaskAction = useCallback(async (path: string, action: string, node?: AssetRebuildTreeNodeData) => {
    try {
      const d = await serviceAssetRebuild.updateActiveTaskState(action, path, node);
      if (d.status === "success") {
        setActiveTaskState(d.data);
      } else {
        showToast({ type: "error", title: "操作被拒绝", message: d.msg });
      }
    } catch (e: any) {
      showToast({ type: "error", title: "网络错误", message: e.message });
    }
  }, [showToast]);

  // 3 & 4. 任务要求与历史 (后端同一接口)
  const fetchBoardData = useCallback(async () => {
    setLoadingBoardData(true);
    try {
      const d = await serviceAssetRebuild.fetchTaskBoard();
      if (d.status === "success" && d.data) {
        setTaskRequirementData({
          plan_spec: d.data.plan_spec || "",
          intent: d.data.current_task?.intent || ""
        });
        setGitHistoryData(d.data.history || []);
      }
    } catch (e: any) {
      showToast({ type: "error", title: "加载任务数据失败", message: e.message });
    } finally { setLoadingBoardData(false); }
  }, [showToast]);

  const saveTaskRequirement = useCallback(async (newReqData: { plan_spec: string, intent: string }, showMessage = false) => {
    setSavingBoardData(true);
    try {
      // 兼容目前后端 POST /task-board 需要整份数据
      const payload = {
        plan_spec: newReqData.plan_spec,
        current_task: { title: "", intent: newReqData.intent, start_git: "" }, 
        last_git: gitHistoryData[0]?.git_hash || "",
        history: gitHistoryData
      };
      await serviceAssetRebuild.saveTaskBoard(payload);
      setTaskRequirementData(newReqData);
      if (showMessage) showToast({ type: "success", title: "保存成功", message: "任务已保存" });
      return true;
    } catch (e: any) {
      showToast({ type: "error", title: "保存失败", message: e.message });
      return false;
    } finally {
      setSavingBoardData(false);
    }
  }, [gitHistoryData, showToast]);

  const autoSaveTaskRequirement = useCallback((newReqData: { plan_spec: string, intent: string }) => {
    setTaskRequirementData(newReqData);
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(() => {
      saveTaskRequirement(newReqData, false);
    }, 1000);
  }, [saveTaskRequirement]);

  // E 块占位（待后端）
  const setCurrentTask = useCallback((lineContent: string) => {
    console.log("待接后端 setCurrentTask:", lineContent);
  }, []);

  const archiveTask = useCallback(() => {
    console.log("待接后端 archiveTask");
  }, []);

  return {
    // 标的物
    treeData, loadingTreeData, assetsData, loadingAssetsData,
    fetchTree, fetchAssets,
    
    // 状态
    activeTaskState, fetchActiveTaskState, handleTaskAction,
    
    // 任务要求 & 历史
    taskRequirementData, gitHistoryData, loadingBoardData, savingBoardData,
    fetchBoardData, saveTaskRequirement, autoSaveTaskRequirement, setCurrentTask, archiveTask,
  };
}