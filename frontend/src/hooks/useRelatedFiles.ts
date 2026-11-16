import { useMemo, useCallback } from "react";
import { serviceAssetRebuild } from "@/services/serviceAssetRebuild";
import { useToast } from "@/components/widgets";
import type { AssetRebuildTaskData } from "@/types/typesAssetRebuild";

export function useRelatedFiles(
  activeTaskState: AssetRebuildTaskData,
  onRefreshState: () => void
) {
  const { showToast } = useToast();

  // 1. 派生：从全量状态中过滤出 role 为 "related" 的文件
  const relatedFiles = useMemo(() => {
    return Object.entries(activeTaskState)
      .filter(([_, state]) => state.role === "related")
      .map(([path, state]) => ({ path, ...state }));
  }, [activeTaskState]);

  // 2. 动作：设为关联文件
  const addRelated = useCallback(async (path: string) => {
    try {
      const d = await serviceAssetRebuild.updateActiveTaskState("related_file", path);
      if (d.status === "success") {
        showToast({ type: "success", title: "已关联", message: "文件已加入任务标的" });
        onRefreshState(); // 刷新最新状态（继承主任务）
      } else {
        showToast({ type: "error", title: "关联失败", message: d.msg });
      }
    } catch (e: any) {
      showToast({ type: "error", title: "网络错误", message: e.message });
    }
  }, [showToast, onRefreshState]);

  // 3. 动作：取消关联
  const removeRelated = useCallback(async (path: string) => {
    try {
      const d = await serviceAssetRebuild.updateActiveTaskState("cancel_related", path);
      if (d.status === "success") {
        showToast({ type: "success", title: "已取消关联", message: "文件已移出任务标的" });
        onRefreshState();
      } else {
        showToast({ type: "error", title: "操作失败", message: d.msg });
      }
    } catch (e: any) {
      showToast({ type: "error", title: "网络错误", message: e.message });
    }
  }, [showToast, onRefreshState]);

  return {
    relatedFiles,
    addRelated,
    removeRelated,
  };
}