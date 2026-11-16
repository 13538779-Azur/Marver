import { useState, useCallback, useRef } from "react";
import { serviceAssetRebuild } from "@/services/serviceAssetRebuild";
import { useToast } from "@/components/widgets";
import { useMarkdownText } from "./useMarkdownText";
import type { AssetRebuildTaskData } from "@/types/typesAssetRebuild";

export type MainTaskStatus = "doing" | "paused" | "done";

export function useTaskBoard() {
  const { showToast } = useToast();

  // ===== 1. 原始数据底座 =====
  const [taskRequirementData, setTaskRequirementData] = useState({ plan_spec: "", intent: "" });
  const [activeTaskState, setActiveTaskState] = useState<AssetRebuildTaskData>({});
  const [activeTaskLine, setActiveTaskLine] = useState(""); 
  const [mainTaskStatus, setMainTaskStatus] = useState<MainTaskStatus>("doing");
  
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
        if (boardRes.data.current_task?.status) setMainTaskStatus(boardRes.data.current_task.status);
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
        setMainTaskStatus("doing"); 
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

  // 更新主任务状态（红/灰/绿）
  const updateMainTaskStatus = useCallback(async (newStatus: MainTaskStatus) => {
    if (!activeTaskLine) return;
    setMainTaskStatus(newStatus);
    try {
      const d = await serviceAssetRebuild.updateActiveTaskState(`status_${newStatus}`, activeTaskLine);
      if (d.status === "success") setActiveTaskState(d.data); 
    } catch (e: any) {
      showToast({ type: "error", title: "状态更新失败", message: e.message });
    }
  }, [activeTaskLine, showToast]);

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

  // 关联/备忘的增删（纯转发请求）
  const addRelated = useCallback(async (path: string) => {
    const d = await serviceAssetRebuild.updateActiveTaskState("related_file", path);
    if (d.status === "success") setActiveTaskState(d.data);
  }, []);

  const removeRelated = useCallback(async (path: string) => {
    const d = await serviceAssetRebuild.updateActiveTaskState("cancel_related", path);
    if (d.status === "success") setActiveTaskState(d.data);
  }, []);

  const addMemo = useCallback(async (path: string) => {
    const d = await serviceAssetRebuild.updateActiveTaskState("add_memo", path);
    if (d.status === "success") setActiveTaskState(d.data);
  }, []);

  const removeMemo = useCallback(async (path: string) => {
    const d = await serviceAssetRebuild.updateActiveTaskState("remove_memo", path);
    if (d.status === "success") setActiveTaskState(d.data);
  }, []);

  const markMemoDone = useCallback(async (path: string) => {
    const d = await serviceAssetRebuild.updateActiveTaskState("memo_done", path);
    if (d.status === "success") setActiveTaskState(d.data);
  }, []);

  // 处理右键菜单动作
  const handleTaskMenuAction = useCallback((action: string, node: any) => {
    const line = node.rawLine.trim();
    if (action === "load_task") setCurrentTask(line);
    if (action === "status_doing") updateMainTaskStatus("doing");
    if (action === "status_paused") updateMainTaskStatus("paused");
    if (action === "status_done") updateMainTaskStatus("done");
  }, [setCurrentTask, updateMainTaskStatus]);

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