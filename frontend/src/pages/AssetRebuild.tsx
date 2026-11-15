import { useEffect, useState } from "react";
import { Title } from "../../config/Typography";
import { ArchitectTree } from "./asset_rebuild/ArchitectTree";
import { AssetList } from "./asset_rebuild/AssetList";
import { RebuildTask } from "./asset_rebuild/RebuildTask";
import { useAssetRebuild } from "./asset_rebuild/useAssetRebuild";
import type { AssetRebuildTab } from "@/types/typesAssetRebuild";
import { uiText } from "@/layouts/uiText";

export function AssetRebuild() {
  const [activeTab, setActiveTab] = useState<AssetRebuildTab>("tree");
  
  const {
    // 标的物
    treeData, loadingTreeData, assetsData, loadingAssetsData, fetchTree, fetchAssets,
    // 状态
    activeTaskState, fetchActiveTaskState, handleTaskAction, getStateLight, getMenuOptions,
    // 任务要求 & Git
    taskRequirementData, loadingBoardData, savingBoardData,
    fetchBoardData, autoSaveTaskRequirement, setCurrentTask,
    gitLogsData, loadingGitLogs, executingGit, fetchGitLogs, executeGit
  } = useAssetRebuild();

  useEffect(() => {
    fetchTree();
    fetchActiveTaskState();
    fetchBoardData();
    fetchGitLogs();
  }, [fetchTree, fetchActiveTaskState, fetchBoardData, fetchGitLogs]);

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <Title>{uiText.pageTitle}</Title>

      <div className="flex border-b border-border/50">
        {([["tree", uiText.tabTree], ["list", uiText.tabList], ["board", uiText.tabBoard]] as [AssetRebuildTab, string][]).map(([key, label]) => (
          <button
            key={key}
            className={`px-4 py-2 text-sm border-b-2 ${activeTab === key ? "border-[#79a1d4] text-[#79a1d4]" : "border-transparent text-[#94a3b8]"}`}
            onClick={() => setActiveTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {activeTab === "tree" && (
        <ArchitectTree
          treeData={treeData}
          taskData={activeTaskState}
          loading={loadingTreeData}
          onRefresh={fetchTree}
          onAction={handleTaskAction}
          getStateLight={getStateLight}
          getMenuOptions={getMenuOptions}
        />
      )}
      
      {activeTab === "list" && (
        <AssetList
          assets={assetsData}
          taskData={activeTaskState}
          loading={loadingAssetsData}
          onRefresh={fetchAssets}
        />
      )}
      
      {activeTab === "board" && (
        <RebuildTask
          taskRequirementData={taskRequirementData}
          activeTaskState={activeTaskState}
          loading={loadingBoardData}
          saving={savingBoardData}
          onAutoSaveRequirement={autoSaveTaskRequirement}
          onSetCurrentTask={setCurrentTask}
          
          gitLogsData={gitLogsData}
          loadingGitLogs={loadingGitLogs}
          executingGit={executingGit}
          onFetchGitLogs={fetchGitLogs}
          onExecuteGit={executeGit}
        />
      )}
    </div>
  );
}