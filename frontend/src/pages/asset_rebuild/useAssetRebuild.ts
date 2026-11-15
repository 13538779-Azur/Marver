import { useState, useCallback, useRef } from "react";
import { serviceAssetRebuild } from "@/services/serviceAssetRebuild";
import { useToast } from "@/components/widgets";
import type {
  AssetRebuildTreeNodeData,
  AssetRebuildTaskData,
  AssetRebuildAsset,
  AssetRebuildGitLogItem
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
  const [activeTaskLine, setActiveTaskLine] = useState(""); // 当前高亮选中的任务行
  
  // ===== 4. Git 记录 =====
  const [gitLogsData, setGitLogsData] = useState<AssetRebuildGitLogItem[]>([]);
  const [loadingGitLogs, setLoadingGitLogs] = useState(false);
  const [executingGit, setExecutingGit] = useState(false);
  
  const [loadingBoardData, setLoadingBoardData] = useState(false);
  const [savingBoardData, setSavingBoardData] = useState(false);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ===== 动作区 =====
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

  const fetchBoardData = useCallback(async () => {
    setLoadingBoardData(true);
    try {
      const d = await serviceAssetRebuild.fetchTaskBoard();
      if (d.status === "success" && d.data) {
        setTaskRequirementData({
          plan_spec: d.data.plan_spec || "",
          intent: d.data.current_task?.intent || ""
        });
        if (d.data.current_task?.title) {
          setActiveTaskLine(d.data.current_task.title); // 恢复高亮
        }
      }
    } catch (e: any) {
      showToast({ type: "error", title: "加载任务数据失败", message: e.message });
    } finally { setLoadingBoardData(false); }
  }, [showToast]);

  const saveTaskRequirement = useCallback(async (newReqData: { plan_spec: string, intent: string }, showMessage = false) => {
    setSavingBoardData(true);
    try {
      const payload = {
        plan_spec: newReqData.plan_spec,
        current_task: { title: activeTaskLine, intent: newReqData.intent, start_git: "" },
        last_git: gitLogsData[0]?.hash || "",
        history: [] 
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
  }, [activeTaskLine, gitLogsData, showToast]);

  const autoSaveTaskRequirement = useCallback((newReqData: { plan_spec: string, intent: string }) => {
    setTaskRequirementData(newReqData);
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(() => {
      saveTaskRequirement(newReqData, false);
    }, 1000);
  }, [saveTaskRequirement]);

  const fetchGitLogs = useCallback(async () => {
    setLoadingGitLogs(true);
    try {
      const d = await serviceAssetRebuild.fetchGitLogs();
      if (d.status === "success") setGitLogsData(d.data || []);
    } catch (e: any) {
      showToast({ type: "error", title: "获取 Git 记录失败", message: e.message });
    } finally { setLoadingGitLogs(false); }
  }, [showToast]);

  const executeGit = useCallback(async () => {
    setExecutingGit(true);
    try {
      const lastHash = gitLogsData[0]?.hash || "";
      const d = await serviceAssetRebuild.executeGitCommit(lastHash);
      if (d.status === "success") {
        const newLogs = d.data.logs || [];
        setGitLogsData(prev => [...newLogs, ...prev]);
        showToast({ type: "success", title: "Git 执行成功", message: `新增 ${newLogs.length} 条记录` });
      } else {
        showToast({ type: "error", title: "Git 执行失败", message: d.msg });
      }
    } catch (e: any) {
      showToast({ type: "error", title: "网络错误", message: e.message });
    } finally { setExecutingGit(false); }
  }, [gitLogsData, showToast]);

  // ===== 核心：设为当前任务（打通前后端，带高亮和状态灯） =====
  const setCurrentTask = useCallback(async (lineContent: string) => {
    try {
      const d = await serviceAssetRebuild.setCurrentTask(lineContent);
      if (d.status === "success" && d.data) {
        setActiveTaskLine(lineContent);
        setTaskRequirementData({
          plan_spec: d.data.plan_spec || "",
          intent: d.data.current_task?.intent || ""
        });
        showToast({ type: "success", title: "已设为当前任务", message: "状态标记成功" });
      }
    } catch (e: any) {
      showToast({ type: "error", title: "网络错误", message: e.message });
    }
  }, [showToast]);

  const getContextMenuOptions = useCallback((node: any) => {
    if (!node || !node.rawLine.trim()) return [];
    if (node.rawLine.trim() === activeTaskLine) {
      return [{ value: "none", label: "已是当前任务" }];
    }
    return [{ 
      value: "set_current", 
      label: "设为当前任务",
      light: { color: "text-blue-500", shape: "circle" as const }
    }];
  }, [activeTaskLine]);

  const getStateLight = useCallback((path: string) => {
    const currentState = activeTaskState[path];
    if (!currentState) return null;
    let color = "";
    if (currentState.status === "hung") color = "text-purple-500";
    else if (currentState.status === "modifying") color = currentState.level === "file" ? "text-orange-500" : "text-red-500";
    else if (currentState.status === "smoking") color = currentState.level === "file" ? "text-blue-500" : "text-green-500";
    if (!color) return null;
    return { color, shape: currentState.role === "main" ? ("square" as const) : ("circle" as const) };
  }, [activeTaskState]);

  const getMenuOptions = useCallback((path: string, isDirectory: boolean) => {
    const currentState = activeTaskState[path];
    const activeMainKey = Object.keys(activeTaskState).find(k => activeTaskState[k].role === "main" && activeTaskState[k].status === "modifying");
    const activeMain = activeMainKey ? activeTaskState[activeMainKey] : null;

    if (!currentState) {
      if (isDirectory) return [{ value: activeMain ? "related_module" : "main_module", label: activeMain ? "设为关联(模块)" : "设为主(模块)" }];
      if (activeMain) return [{ value: activeMain.level === "file" ? "related_file" : "related_module", label: activeMain.level === "file" ? "设为关联(文件)" : "设为关联(模块)" }];
      return [{ value: "main_file", label: "设为主(文件)" }, { value: "main_module", label: "设为主(模块)" }];
    }
    if (currentState.role === "main") {
      if (currentState.status === "modifying") return [{ value: "smoke", label: "切为待冒烟" }, { value: "hung", label: "挂起" }];
      if (currentState.status === "smoking") return [{ value: "done", label: "完成并归档" }];
      if (currentState.status === "hung") return [{ value: "smoke", label: "恢复并切为待冒烟" }];
    }
    if (currentState.role === "related") return [{ value: "cancel_related", label: "取消关联" }];
    return [];
  }, [activeTaskState]);

  return {
    treeData, loadingTreeData, assetsData, loadingAssetsData, fetchTree, fetchAssets, getStateLight, getMenuOptions,
    activeTaskState, fetchActiveTaskState, handleTaskAction,
    taskRequirementData, activeTaskLine, loadingBoardData, savingBoardData,
    fetchBoardData, saveTaskRequirement, autoSaveTaskRequirement, setCurrentTask, getContextMenuOptions,
    gitLogsData, loadingGitLogs, executingGit, fetchGitLogs, executeGit,
  };
}