import { useState, useCallback, useRef } from "react";
import { RebuildTaskService } from "@/services/RebuildTaskService";
import { useToast } from "@/components/widgets"; // 🌟 引入全局 Toast

export interface BoardData {
  plan_spec: string;
  current_task: {
    title: string;
    intent: string;
    start_git: string;
  };
  last_git: string;
  history: any[];
}

const DEFAULT_DATA: BoardData = {
  plan_spec: "",
  current_task: { title: "", intent: "", start_git: "" },
  last_git: "",
  history: []
};

export function useRebuildTask() {
  const { showToast } = useToast(); // 🌟 获取 Toast 方法

  const [boardData, setBoardData] = useState<BoardData>(DEFAULT_DATA);
  const [activeTasks, setActiveTasks] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [boardRes, tasksRes] = await Promise.all([
        RebuildTaskService.fetchBoard(),
        RebuildTaskService.fetchActiveTasks()
      ]);
      if (boardRes.status === "success" && boardRes.data) {
        setBoardData({ ...DEFAULT_DATA, ...boardRes.data });
      }
      if (tasksRes.status === "success") {
        setActiveTasks(tasksRes.data || {});
      }
    } catch (e: any) {
      setError(e.message || "加载失败");
      showToast({ type: "error", title: "加载失败", message: e.message }); // 🌟 报错提示
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  const saveBoard = useCallback(async (newData: BoardData, showMessage = false) => {
    setSaving(true);
    try {
      await RebuildTaskService.saveBoard(newData);
      setBoardData(newData); 
      if (showMessage) {
        showToast({ type: "success", title: "保存成功", message: "任务已存入本地 JSON 快照" }); // 🌟 成功提示
      }
      return true;
    } catch (e: any) {
      setError(e.message || "保存失败");
      showToast({ type: "error", title: "保存失败", message: e.message }); // 🌟 报错提示
      return false;
    } finally {
      setSaving(false);
    }
  }, [showToast]);

  const autoSave = useCallback((newData: BoardData) => {
    setBoardData(newData); 
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(() => {
      saveBoard(newData, false); // 防抖自动保存不弹Toast，防止烦人
    }, 1000);
  }, [saveBoard]);

  const setCurrentTask = useCallback((lineContent: string) => {
    // TODO: E 块业务已归后端。
    // 前端仅传递原始行文本，等待后端接口就绪后替换为：
    // const d = await serviceRebuildTask.setCurrentTask(lineContent);
    // setBoardData(d.data);
    console.log("待接后端 setCurrentTask:", lineContent);
  }, []);
  
    const taskTitle = lineContent.trim();
    let newLines = boardData.plan_spec.split("\n");
    newLines = newLines.map(l => l.replace(/^▶️\s*/, ""));
    
    const targetLineIdx = newLines.findIndex(l => l.includes(taskTitle));
    if (targetLineIdx !== -1) {
      newLines[targetLineIdx] = `▶️ ${newLines[targetLineIdx]}`;
    }

    const newData: BoardData = {
      ...boardData,
      plan_spec: newLines.join("\n"),
      current_task: {
        title: taskTitle,
        intent: "", 
        start_git: boardData.current_task.start_git || boardData.last_git 
      }
    };
    
    saveBoard(newData, true); // 手动提取，弹Toast
  }, [boardData, saveBoard]);

  const archiveTask = useCallback(async (endGit: string) => {
    if (!boardData.current_task.title) return false;
    
    const assets = Object.keys(activeTasks);
    if (assets.length > 0) {
      if (!window.confirm(`当前还有进行中的重构任务（共 ${assets.length} 个文件）。归档将自动清理它们，确认吗？`)) {
        return false;
      }
    }

    const now = new Date();
    const timeStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
    
    const historyItem = {
      time: timeStr,
      title: boardData.current_task.title.replace(/^▶️\s*/, ""),
      intent: boardData.current_task.intent,
      start_git: boardData.current_task.start_git,
      end_git: endGit,
      assets: assets
    };

    const newLines = boardData.plan_spec.split("\n").map(l => l.replace(/^▶️\s*/, ""));
    
    const newData: BoardData = {
      plan_spec: newLines.join("\n"),
      current_task: { title: "", intent: "", start_git: "" },
      last_git: endGit || boardData.last_git,
      history: [historyItem, ...boardData.history]
    };

    const success = await saveBoard(newData, false);
    
    if (success && assets.length > 0) {
      await RebuildTaskService.updateActiveTasks({});
      setActiveTasks({});
    }
    if (success) {
      showToast({ type: "success", title: "闭环成功", message: "历史记录已归档，红绿灯已清空" });
    }
    return success;
  }, [boardData, activeTasks, saveBoard, showToast]);

  const updateActiveTasks = useCallback(async (newData: Record<string, any>) => {
    await RebuildTaskService.updateActiveTasks(newData);
    setActiveTasks(newData);
  }, []);

  return {
    boardData, activeTasks, loading, saving, error,
    fetchData, saveBoard, autoSave, setCurrentTask, archiveTask, updateActiveTasks,
  };
}