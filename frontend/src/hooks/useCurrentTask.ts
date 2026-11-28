import { useMemo, useCallback } from "react";
import { getStateLightConfig } from "@/hooks/useStateLight";
import type { AssetRebuildTaskData, AssetRebuildTaskState } from "@/types/typesAssetRebuild";

// 定义视觉洗净后的视图类型
export type AssetRebuildViewState = AssetRebuildTaskState & {
  lightConfig: ReturnType<typeof getStateLightConfig>;
};
export type AssetRebuildViewData = Record<string, AssetRebuildViewState>;

export function useCurrentTask(
  currentTaskState: AssetRebuildTaskData,
  currentTaskLine: string
) {
  // 1. 全量翻译为视图数据（干净数据，附带 lightConfig）
  const viewTaskData = useMemo(() => {
    const result: AssetRebuildViewData = {};
    for (const [path, state] of Object.entries(currentTaskState)) {
      result[path] = {
        ...state,
        lightConfig: getStateLightConfig(state.role, state.status),
      };
    }
    return result;
  }, [currentTaskState]);
  
  // 2. 当前主任务的灯（如果后端没记录，绝对不强行亮灯）
  const mainTaskLight = useMemo(() => {
    if (!currentTaskLine) return null;
    const status = viewTaskData[currentTaskLine]?.status;
    if (!status) return null; // 👈 找不到就不亮，杜绝凭空出现的红灯
    return getStateLightConfig("main", status);
  }, [viewTaskData, currentTaskLine]);

  // 3. 计算主任务的下一个状态（向后端发请求的动作）
  const nextMainTaskStatus = useMemo(() => {
    if (!currentTaskLine) return null;
    const currentStatus = viewTaskData[currentTaskLine]?.status || "modifying";
    if (currentStatus === "modifying") return "smoke"; // 改为 smoke
    if (currentStatus === "smoking") return "done";
    return null;
  }, [viewTaskData, currentTaskLine]);

  // 4. 派生关联文件列表
  const relatedFiles = useMemo(() => {
    return Object.entries(viewTaskData)
      .filter(([path, state]) => 
        state.role === "related" && 
        state.level !== "task" &&
        (path.includes("/") || path.includes("."))
      )
      .map(([path, state]) => ({
        path,
        status: state.status,
        lightConfig: state.lightConfig,
      }));
  }, [viewTaskData]);

  // 5. 派生备忘文件列表
  const memoFiles = useMemo(() => {
    return Object.entries(viewTaskData)
      .filter(([path, state]) => 
        state.role === "memo" && 
        state.level !== "task" &&
        (path.includes("/") || path.includes("."))
      )
      .map(([path, state]) => ({
        path,
        status: state.status,
        lightConfig: state.lightConfig,
      }));
  }, [viewTaskData]);

  // 6. 任务规划区的右键菜单（纯化版：只有设为当前任务）
  const getContextMenuOptions = useCallback((node: any) => {
    if (!node || !node.rawLine.trim()) return [];
    const line = node.rawLine.trim();
    if (line === currentTaskLine) return [];
    return [{ value: "load_task", label: "设为当前任务" }];
  }, [currentTaskLine]);

  // 7. 提供给 MarkdownText 的行灯映射（当前行用 mainTaskLight，其他行用 viewTaskData）
  const getMarkdownNodeLight = useCallback((rawLine: string) => {
    if (!rawLine) return null;
    // 如果是当前行，返回强制的主任务灯
    if (rawLine === currentTaskLine) return mainTaskLight;
    // 如果是其他行（比如被挂起的旧任务），返回它在 viewTaskData 里的灯
    return viewTaskData[rawLine]?.lightConfig || null;
  }, [currentTaskLine, mainTaskLight, viewTaskData]);

  return {
    viewTaskData,
    mainTaskLight,
    nextMainTaskStatus,
    relatedFiles,
    memoFiles,
    getContextMenuOptions,
    getMarkdownNodeLight,
  };
}