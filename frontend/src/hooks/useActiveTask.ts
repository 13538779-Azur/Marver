import { useMemo, useCallback } from "react";
import { getStateLightConfig } from "./useStateLight";
import type { AssetRebuildTaskData, AssetRebuildTaskState } from "@/types/typesAssetRebuild";

// 定义视觉洗净后的视图类型
export type AssetRebuildViewState = AssetRebuildTaskState & {
  lightConfig: ReturnType<typeof getStateLightConfig>;
};
export type AssetRebuildViewData = Record<string, AssetRebuildViewState>;

export function useActiveTask(
  activeTaskState: AssetRebuildTaskData,
  activeTaskLine: string
) {
  // 1. 全量翻译为视图数据（干净数据，附带 lightConfig）
  const viewTaskData = useMemo(() => {
    const result: AssetRebuildViewData = {};
    for (const [path, state] of Object.entries(activeTaskState)) {
      result[path] = {
        ...state,
        lightConfig: getStateLightConfig(state.role, state.status),
      };
    }
    return result;
  }, [activeTaskState]);

  // 2. 当前主任务的灯
  const mainTaskLight = useMemo(() => {
    if (!activeTaskLine) return null;
    const status = viewTaskData[activeTaskLine]?.status || "modifying"; // 默认 doing
    return getStateLightConfig("main", status);
  }, [viewTaskData, activeTaskLine]);

  // 3. 派生关联文件列表（从纯视图中过滤，带灯）
  const relatedFiles = useMemo(() => {
    return Object.entries(viewTaskData)
      .filter(([_, state]) => state.role === "related")
      .map(([path, state]) => ({
        path,
        status: state.status,
        lightConfig: state.lightConfig,
      }));
  }, [viewTaskData]);

  // 4. 派生备忘文件列表（从纯视图中过滤，带灯）
  const memoFiles = useMemo(() => {
    return Object.entries(viewTaskData)
      .filter(([_, state]) => state.role === "memo")
      .map(([path, state]) => ({
        path,
        status: state.status,
        lightConfig: state.lightConfig,
      }));
  }, [viewTaskData]);

  // 5. 任务规划区的右键菜单
  const getContextMenuOptions = useCallback((node: any) => {
    if (!node || !node.rawLine.trim()) return [];
    const line = node.rawLine.trim();
    
    if (line === activeTaskLine) {
      return [
        { value: "none", label: "当前任务" },
        { value: "status_modifying", label: "标记进行中" },
        { value: "status_hung", label: "标记挂起" },
        { value: "status_smoking", label: "标记冒烟" },
        { value: "status_done", label: "标记完成" },
      ];
    }
    return [{ value: "load_task", label: "载入为当前任务" }];
  }, [activeTaskLine]);
  
 // 6. 提供给 MarkdownText 的行灯映射（消灭容器的 if 逻辑）
  const getMarkdownNodeLight = useCallback((rawLine: string) => {
    if (!rawLine || !mainTaskLight) return null;
    if (rawLine === activeTaskLine) return mainTaskLight;
    return null;
  }, [activeTaskLine, mainTaskLight]);

  return {
    viewTaskData, // 👈 向外暴露洗净的数据
    mainTaskLight,
    relatedFiles,
    memoFiles,
    getContextMenuOptions,
    getMarkdownNodeLight,
  };
}