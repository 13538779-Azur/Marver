import { useMemo, useCallback } from "react";
import { serviceAssetRebuild } from "@/services/serviceAssetRebuild";
import { useToast } from "@/components/widgets";
import type { AssetRebuildTaskData } from "@/types/typesAssetRebuild";

export function useMemoFiles(
  activeTaskState: AssetRebuildTaskData,
  onRefreshState: () => void,
  onLoadMemoTask?: (memoPath: string) => void // 联动上方业务的回调
) {
  const { showToast } = useToast();

  // 1. 派生：从全量状态中过滤出 role 为 "memo" 的文件
  const memoFiles = useMemo(() => {
    return Object.entries(activeTaskState)
      .filter(([_, state]) => state.role === "memo")
      .map(([path, state]) => ({ path, ...state }));
  }, [activeTaskState]);

  // 2. 动作：新增备忘
  const addMemo = useCallback(async (path: string) => {
    try {
      // 假设后端接口通过 action 区分
      const d = await serviceAssetRebuild.updateActiveTaskState("add_memo", path);
      if (d.status === "success") {
        showToast({ type: "success", title: "已加入备忘", message: "独立备忘已记录" });
        onRefreshState(); 
      } else {
        showToast({ type: "error", title: "操作失败", message: d.msg });
      }
    } catch (e: any) {
      showToast({ type: "error", title: "网络错误", message: e.message });
    }
  }, [showToast, onRefreshState]);

  // 3. 动作：取消备忘
  const removeMemo = useCallback(async (path: string) => {
    try {
      const d = await serviceAssetRebuild.updateActiveTaskState("remove_memo", path);
      if (d.status === "success") {
        showToast({ type: "success", title: "已取消备忘", message: "备忘已移除" });
        onRefreshState();
      } else {
        showToast({ type: "error", title: "操作失败", message: d.msg });
      }
    } catch (e: any) {
      showToast({ type: "error", title: "网络错误", message: e.message });
    }
  }, [showToast, onRefreshState]);

  // 4. 动作：完成备忘（蓝变绿）
  const markMemoDone = useCallback(async (path: string) => {
    try {
      const d = await serviceAssetRebuild.updateActiveTaskState("memo_done", path);
      if (d.status === "success") {
        showToast({ type: "success", title: "备忘已闭环", message: "状态已标记完成" });
        onRefreshState();
      } else {
        showToast({ type: "error", title: "操作失败", message: d.msg });
      }
    } catch (e: any) {
      showToast({ type: "error", title: "网络错误", message: e.message });
    }
  }, [showToast, onRefreshState]);

  // 5. 联动：点击备忘，触发上方的业务切换
  const loadMemoContext = useCallback((path: string) => {
    if (onLoadMemoTask) {
      onLoadMemoTask(path);
    }
  }, [onLoadMemoTask]);

  return {
    memoFiles,
    addMemo,
    removeMemo,
    markMemoDone,
    loadMemoContext,
  };
}