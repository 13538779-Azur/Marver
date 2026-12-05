import { useState, useCallback } from "react";
import { serviceAssetRebuild } from "@/services/serviceAssetRebuild";
import { useToast } from "@/widgets";
import type { AssetRebuildGitLogItem } from "@/types/typesAssetRebuild";

export function useGitLogs() {
  const { showToast } = useToast();

  const [gitLogsData, setGitLogsData] = useState<AssetRebuildGitLogItem[]>([]);
  const [loadingGitLogs, setLoadingGitLogs] = useState(false);
  const [executingGit, setExecutingGit] = useState(false);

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
    loadingGitLogs,
    executingGit,
    fetchGitLogs,
    executeGit,
  };
}