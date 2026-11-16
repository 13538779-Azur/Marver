import { useState, useCallback, useRef } from "react";
import { serviceAssetRebuild } from "@/services/serviceAssetRebuild";
import { useToast } from "@/components/widgets";
import { useMarkdownText } from "./useMarkdownText";
import type { AssetRebuildTaskData } from "@/types/typesAssetRebuild";

export function useTaskBoard() {
  const { showToast } = useToast();

  // ===== 1. 原始数据底座 =====
  const [taskRequirementData, setTaskRequirementData] = useState({ plan_spec: "", intent: "" });
  const [activeTaskState, setActiveTaskState] = useState<AssetRebuildTaskData>({});
  const [activeTaskLine, setActiveTaskLine] = useState(""); 
  const [mainTaskStatus, setMainTaskStatus] = useState("modifying"); // 👈 统一枚举
  
  const [loadingBoardData, setLoadingBoardData] = useState(false);
  const [savingBoardData, setSavingBoardData] = useState(false);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ===== 2. 文本工具接入 =====
  const markdown = useMarkdownText(
    taskRequirementData.plan_spec,
    (newVal) => autoSaveTaskRequirement({ ...taskRequirementData, plan_spec: newVal })
  );

  // ===== 3. 数据拉取与保存 =====
  const fetchBoardData = useCallback(async () => {
    setLoadingBoardData(true);
    try {
      const [boardRes, stateRes] = await Promise.all([
        serviceAssetRebuild.fetchTaskBoard(),
        serviceAssetRebuild.fetchActiveTaskState()
      ]);
      
      if (boardRes.status === "success" && boardRes.data) {
        setTaskRequirementData({
          plan_spec: boardRes.data.plan_spec || "",
          intent: boardRes.data.current_task?.intent || ""
        });
        if (boardRes.data.current_task?.title) {
          setActiveTaskLine(boardRes.data.current_task.title); 
        }
        if (boardRes.data.current_task?.status) {
          setMainTaskStatus(boardRes.data.current_task.status);
        }
      }
      
      if (stateRes.status === "success") {
        setActiveTaskState(stateRes.data || {});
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
        current_task: { 
          title: activeTaskLine, 
          intent: newReqData.intent, 
          start_git: "",
          status: mainTaskStatus 
        },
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
  }, [activeTaskLine, mainTaskStatus, showToast]);

  const autoSaveTaskRequirement = useCallback((newReqData: { plan_spec: string, intent: string }) => {
    setTaskRequirementData(newReqData);
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(() => {
      saveTaskRequirement(newReqData, false);
    }, 1000);
  }, [saveTaskRequirement]);

  // ===== 4. 业务动作区 =====
  
  // 设为当前任务
  const setCurrentTask = useCallback(async (lineContent: string) => {
    try {
      const d = await serviceAssetRebuild.setCurrentTask(lineContent);
      if (d.status === "success" && d.data) {
        setActiveTaskLine(lineContent);
        setMainTaskStatus("modifying"); 
        setTaskRequirementData({
          plan_spec: d.data.plan_spec || "",
          intent: d.data.current_task?.intent || ""
        });
        const stateRes = await serviceAssetRebuild.fetchActiveTaskState();
        if (stateRes.status === "success") setActiveTaskState(stateRes.data || {});
        showToast({ type: "success", title: "已设为当前任务", message: "状态标记成功" });
      }
    } catch (e: any) {
      showToast({ type: "error", title: "网络错误", message: e.message });
    }
  }, [showToast]);

  // 👈 统一的更新状态入口
  const updateActiveTaskState = useCallback(async (action: string, path: string) => {
    try {
      const d = await serviceAssetRebuild.updateActiveTaskState(action, path);
      if (d.status === "success") {
        setActiveTaskState(d.data);
        // 如果更新的是主任务，同步一下本地的 mainTaskStatus
        if (path === activeTaskLine) {
          const cleanAction = action.replace("status_", "");
          if (cleanAction === "smoke") setMainTaskStatus("smoking");
          else if (cleanAction === "done") setMainTaskStatus("done");
          else if (cleanAction === "hung") setMainTaskStatus("hung");
        }
      } else {
        showToast({ type: "error", title: "状态更新失败", message: d.msg });
      }
    } catch (e: any) {
      showToast({ type: "error", title: "状态更新失败", message: e.message });
    }
  }, [activeTaskLine, showToast]);

  // 更新主任务状态（点击灯流转）
  const updateMainTaskStatus = useCallback(async (newStatus: string) => {
    if (!activeTaskLine) return;
    await updateActiveTaskState(`status_${newStatus}`, activeTaskLine);
  }, [activeTaskLine, updateActiveTaskState]);

  // 上下条导航
  const loadPrevTask = useCallback(() => {
    const lines = taskRequirementData.plan_spec.split("\n").filter(l => l.trim());
    const idx = lines.indexOf(activeTaskLine);
    if (idx > 0) setCurrentTask(lines[idx - 1]);
  }, [activeTaskLine, taskRequirementData.plan_spec, setCurrentTask]);

  const loadNextTask = useCallback(() => {
    const lines = taskRequirementData.plan_spec.split("\n").filter(l => l.trim());
    const idx = lines.indexOf(activeTaskLine);
    if (idx !== -1 && idx < lines.length - 1) setCurrentTask(lines[idx + 1]);
  }, [activeTaskLine, taskRequirementData.plan_spec, setCurrentTask]);

  // 具名封装（方便 TaskBoard 面板使用）
  const addRelated = useCallback((path: string) => updateActiveTaskState("related_file", path), [updateActiveTaskState]);
  const removeRelated = useCallback((path: string) => updateActiveTaskState("cancel_related", path), [updateActiveTaskState]);
  const addMemo = useCallback((path: string) => updateActiveTaskState("memo_file", path), [updateActiveTaskState]);
  const removeMemo = useCallback((path: string) => updateActiveTaskState("cancel_memo", path), [updateActiveTaskState]);
  const markMemoDone = useCallback((path: string) => updateActiveTaskState("memo_done", path), [updateActiveTaskState]);

  // 处理右键菜单动作
  const handleTaskMenuAction = useCallback((action: string, node: any) => {
    const line = node.rawLine.trim();
    if (action === "load_task") setCurrentTask(line);
  }, [setCurrentTask]);
  
  // 架构树右键菜单选项
  const getArchitectMenuOptions = useCallback((path: string, isDirectory: boolean) => {
    const state = activeTaskState[path];
    const options = [];

    // 根据当前状态决定菜单
    if (state?.role === "related") {
      options.push({ value: "cancel_related", label: "取消关联" });
    } else if (state?.role === "memo") {
      options.push({ value: "cancel_memo", label: "取消备忘" });
    } else {
      // 还没标记过的文件，提供关联和备忘选项
      options.push({ value: "related_file", label: "关联至当前任务" });
      options.push({ value: "memo_file", label: "标记为备忘" });
    }

    return options;
  }, [activeTaskState]);


  return {
    taskRequirementData,
    activeTaskLine,
    activeTaskState,
    mainTaskStatus,
    loadingBoardData,
    savingBoardData,
    fetchBoardData,
    saveTaskRequirement,
    autoSaveTaskRequirement,
    setCurrentTask,
    updateMainTaskStatus,
    updateActiveTaskState, // 👈 暴露统一入口给架构树用
    getArchitectMenuOptions,
    loadPrevTask,
    loadNextTask,
    addRelated,
    removeRelated,
    addMemo,
    removeMemo,
    markMemoDone,
    handleTaskMenuAction,
    markdown,
  };
}