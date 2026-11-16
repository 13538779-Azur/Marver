import { useState, useCallback, useRef } from "react";
import { serviceAssetRebuild } from "@/services/serviceAssetRebuild";
import { useToast } from "@/components/widgets";

export function useTaskBoard() {
  const { showToast } = useToast();

  const [taskRequirementData, setTaskRequirementData] = useState({ plan_spec: "", intent: "" });
  const [activeTaskLine, setActiveTaskLine] = useState(""); 
  const [loadingBoardData, setLoadingBoardData] = useState(false);
  const [savingBoardData, setSavingBoardData] = useState(false);
  
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
          setActiveTaskLine(d.data.current_task.title); 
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
  }, [activeTaskLine, showToast]);

  const autoSaveTaskRequirement = useCallback((newReqData: { plan_spec: string, intent: string }) => {
    setTaskRequirementData(newReqData);
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(() => {
      saveTaskRequirement(newReqData, false);
    }, 1000);
  }, [saveTaskRequirement]);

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

  return {
    taskRequirementData,
    activeTaskLine,
    loadingBoardData,
    savingBoardData,
    fetchBoardData,
    saveTaskRequirement,
    autoSaveTaskRequirement,
    setCurrentTask,
    getContextMenuOptions,
  };
}