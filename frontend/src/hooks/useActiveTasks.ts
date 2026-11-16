import { useState, useCallback } from "react";
import { serviceAssetRebuild } from "@/services/serviceAssetRebuild";
import { useToast } from "@/components/widgets";
import type {
  AssetRebuildTreeNodeData,
  AssetRebuildTaskData
} from "@/types/typesAssetRebuild";

export function useActiveTasks() {
  const { showToast } = useToast();

  const [activeTaskState, setActiveTaskState] = useState<AssetRebuildTaskData>({});

  const fetchActiveTaskState = useCallback(async () => {
    try {
      const d = await serviceAssetRebuild.fetchActiveTaskState();
      if (d.status === "success") setActiveTaskState(d.data || {});
    } catch (e) { console.error(e); }
  }, []);

  const handleTaskAction = useCallback(async (path: string, action: string, node?: AssetRebuildTreeNodeData) => {
    try {
      const d = await serviceAssetRebuild.updateActiveTaskState(action, path, node);
      if (d.status === "success") {
        setActiveTaskState(d.data);
      } else {
        showToast({ type: "error", title: "操作被拒绝", message: d.msg });
      }
    } catch (e: any) {
      showToast({ type: "error", title: "网络错误", message: e.message });
    }
  }, [showToast]);

  // ===== 状态灯翻译逻辑（收归在此处） =====
  const getLightConfig = useCallback((role?: string, status?: string) => {
    if (!role && !status) return null;

    // 1. 已完成：超小绿圆点
    if (status === "done") {
      return { color: "text-green-500", shape: "circle" as const, size: "xs" as const };
    }

    // 2. 挂起/冒烟：小号蓝色暂停键
    if (status === "hung" || status === "smoking") {
      return { color: "text-blue-500", shape: "pause" as const, size: "sm" as const };
    }

    // 3. 当前任务：大号红色三角形
    if (role === "main") {
      return { color: "text-red-500", shape: "triangle" as const, size: "lg" as const };
    }

    // 4. 关联/备忘：中号橙色圆点
    if (role === "related") {
      return { color: "text-orange-500", shape: "circle" as const, size: "md" as const };
    }

    // 5. 备用：中号灰色圆点
    if (status === "standby") {
      return { color: "text-gray-500", shape: "circle" as const, size: "md" as const };
    }

    return null;
  }, []);

  // ===== 右键菜单逻辑 =====
  const getMenuOptions = useCallback((path: string, isDirectory: boolean) => {
    const currentState = activeTaskState[path];
    const activeMainKey = Object.keys(activeTaskState).find(k => activeTaskState[k].role === "main" && activeTaskState[k].status === "modifying");
    const activeMain = activeMainKey ? activeTaskState[activeMainKey] : null;

    if (!currentState) {
      if (isDirectory) return [{ value: activeMain ? "related_module" : "main_module", label: activeMain ? "设为关联(模块)" : "设为主(模块)" }];
      if (activeMain) return [{ value: activeMain.level === "file" ? "related_file" : "related_module", label: activeMain.level === "file" ? "设为关联(文件)" : "设为关联(模块)" }];
      return [{ value: "main_file", label: "设为主(文件)" }, { value: "main_module", label: "设为主(模块)" }];
    }
    if (currentState.role === "main") {
      if (currentState.status === "modifying") return [{ value: "smoke", label: "切为待冒烟" }, { value: "hung", label: "挂起" }];
      if (currentState.status === "smoking") return [{ value: "done", label: "完成并归档" }];
      if (currentState.status === "hung") return [{ value: "smoke", label: "恢复并切为待冒烟" }];
    }
    if (currentState.role === "related") return [{ value: "cancel_related", label: "取消关联" }];
    return [];
  }, [activeTaskState]);

  return {
    activeTaskState,
    fetchActiveTaskState,
    handleTaskAction,
    getLightConfig,
    getMenuOptions,
  };
}