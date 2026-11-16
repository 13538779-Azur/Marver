import { useMemo, useCallback } from "react";
import { getStateLightConfig } from "./useStateLight";
import type { AssetRebuildTaskData } from "@/types/typesAssetRebuild";

export function useActiveTask(
  activeTaskState: AssetRebuildTaskData,
  activeTaskLine: string
) {
  // 1. 当前主任务的灯
  const mainTaskLight = useMemo(() => {
    if (!activeTaskLine) return null;
    const state = activeTaskState[activeTaskLine];
    // 假设主任务的状态也是存在 activeTaskState 里的
    return getStateLightConfig("main", state?.status as any || "doing");
  }, [activeTaskState, activeTaskLine]);

  // 2. 派生关联文件列表（带灯）
  const relatedFiles = useMemo(() => {
    return Object.entries(activeTaskState)
      .filter(([_, state]) => state.role === "related")
      .map(([path, state]) => ({
        path,
        status: state.status,
        light: getStateLightConfig("related", state.status as any)
      }));
  }, [activeTaskState]);

  // 3. 派生备忘文件列表（带灯）
  const memoFiles = useMemo(() => {
    return Object.entries(activeTaskState)
      .filter(([_, state]) => state.role === "memo")
      .map(([path, state]) => ({
        path,
        status: state.status,
        light: getStateLightConfig("memo", state.status as any)
      }));
  }, [activeTaskState]);

  // 4. 任务规划区的右键菜单
  const getContextMenuOptions = useCallback((node: any) => {
    if (!node || !node.rawLine.trim()) return [];
    const line = node.rawLine.trim();
    
    if (line === activeTaskLine) {
      return [
        { value: "none", label: "当前任务" },
        { value: "status_doing", label: "标记进行中" },
        { value: "status_paused", label: "标记挂起" },
        { value: "status_done", label: "标记完成" },
      ];
    }
    return [{ value: "load_task", label: "载入为当前任务" }];
  }, [activeTaskLine]);

  return {
    mainTaskLight,
    relatedFiles,
    memoFiles,
    getContextMenuOptions,
  };
}