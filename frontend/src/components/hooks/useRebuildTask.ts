import { useState, useCallback, useRef } from "react";
import { RebuildTaskService } from "../../../services/RebuildTaskService";

// 定义数据类型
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
  // ================= 1. 初始态 =================
  const [boardData, setBoardData] = useState<BoardData>(DEFAULT_DATA);
  const [activeTasks, setActiveTasks] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // ================= 3. 运行态 =================
  const [saving, setSaving] = useState(false);

  // ================= 辅助：防抖计时器 =================
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // ================= 核心动作 =================

  // 1. 拉取数据（初始态）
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
    } finally {
      setLoading(false);
    }
  }, []);

  // 2. 强制保存（运行态）
  const saveBoard = useCallback(async (newData: BoardData) => {
    setSaving(true);
    try {
      await RebuildTaskService.saveBoard(newData);
      setBoardData(newData); // 同步本地状态
      return true;
    } catch (e: any) {
      setError(e.message || "保存失败");
      return false;
    } finally {
      setSaving(false);
    }
  }, []);

  // 3. 防抖自动保存（编辑态）
  const autoSave = useCallback((newData: BoardData) => {
    setBoardData(newData); // 立刻更新 UI
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(() => {
      saveBoard(newData); // 1秒后无输入，自动保存
    }, 1000);
  }, [saveBoard]);

  // 4. 提取任务（把某一行文字变成当前任务）
  const extractTask = useCallback((lineContent: string) => {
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
    
    saveBoard(newData); // 提取任务必须立刻保存
  }, [boardData, saveBoard]);

  // 5. 闭环归档（记录成果并清空当前任务和红绿灯）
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

    const success = await saveBoard(newData);
    
    if (success && assets.length > 0) {
      // 清空后端的红绿灯状态
      await RebuildTaskService.updateActiveTasks({});
      setActiveTasks({});
    }
    return success;
  }, [boardData, activeTasks, saveBoard]);

  // 6. 更新红绿灯（供外层如果需要在看板操作时使用）
  const updateActiveTasks = useCallback(async (newData: Record<string, any>) => {
    await RebuildTaskService.updateActiveTasks(newData);
    setActiveTasks(newData);
  }, []);

  return {
    // 状态
    boardData,
    activeTasks,
    loading,
    saving,
    error,
    
    // 动作
    fetchData,
    saveBoard,
    autoSave,
    extractTask,
    archiveTask,
    updateActiveTasks,
  };
}