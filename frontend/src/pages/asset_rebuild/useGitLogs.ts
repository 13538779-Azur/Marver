import { useState, useCallback } from "react";
import { serviceAssetRebuild } from "@/services/serviceAssetRebuild";
import { useToast } from "@/widgets";
import type { AssetRebuildGitLogItem } from "@/types/typesAssetRebuild";

export type WorktreeDiffItem = {
  path: string;
  status: string;
  insertions: number;
  deletions: number;
  patch: string;
};

export function useGitLogs() {
  const { showToast } = useToast();

  const [gitLogsData, setGitLogsData] = useState<AssetRebuildGitLogItem[]>([]);
  const [loadingGitLogs, setLoadingGitLogs] = useState(false);
  const [executingGit, setExecutingGit] = useState(false);
  const [worktreeDiff, setWorktreeDiff] = useState<WorktreeDiffItem[]>([]);
  const [loadingDiff, setLoadingDiff] = useState(false);

  const fetchDiff = useCallback(async () => {
    setLoadingDiff(true);
    try {
      const d = await serviceAssetRebuild.fetchWorktreeDiff();
      if (d.status === "success") setWorktreeDiff(d.data || []);
    } catch (e: any) {
      showToast({ type: "failed", title: "获取改动失败", message: e.message });
    } finally {
      setLoadingDiff(false);
    }
  }, [showToast]);

  const fetchGitLogs = useCallback(async () => {
    setLoadingGitLogs(true);
    try {
      const d = await serviceAssetRebuild.fetchGitLogs();
      if (d.status === "success") setGitLogsData(d.data || []);
    } catch (e: any) {
      showToast({ type: "failed", title: "获取 Git 记录失败", message: e.message });
    } finally {
      setLoadingGitLogs(false);
    }
  }, [showToast]);

  const executeGit = useCallback(async (message: string = "") => {
    setExecutingGit(true);
    try {
      const lastHash = gitLogsData[0]?.hash || "";
      const d = await serviceAssetRebuild.executeGitCommit(lastHash, message);
      if (d.status === "success") {
        const newLogs = d.data.logs || [];
        setGitLogsData(prev => [...newLogs, ...prev]);
        showToast({ type: "done", title: "Git 执行成功", message: `新增 ${newLogs.length} 条记录` });
      } else {
        showToast({ type: "failed", title: "Git 执行失败", message: d.msg });
      }
    } catch (e: any) {
      showToast({ type: "failed", title: "网络错误", message: e.message });
    } finally {
      setExecutingGit(false);
    }
  }, [gitLogsData, showToast]);

  return {
    gitLogsData,
    worktreeDiff,
    loadingDiff,
    fetchDiff,
    loadingGitLogs,
    executingGit,
    fetchGitLogs,
    executeGit,
  };
}