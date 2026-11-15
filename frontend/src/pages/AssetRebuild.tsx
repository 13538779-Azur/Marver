import { useEffect, useState } from "react";
import { Title } from "../../config/Typography";
import { uiText } from "@/layouts/uiText";
import { ArchitectTree } from "./asset_rebuild/ArchitectTree";
import { AssetList } from "./asset_rebuild/AssetList";
import { RebuildTask } from "./asset_rebuild/RebuildTask";
import { useAssetRebuild } from "./asset_rebuild/useAssetRebuild";
import type { AssetRebuildTab } from "@/types/typesAssetRebuild";
import { Button, RefreshButton } from "@/components/widgets";

export function AssetRebuild() {
  const [activeTab, setActiveTab] = useState<AssetRebuildTab>("tree");
  const [isBoardEditing, setIsBoardEditing] = useState(false); 
  
  const {
    treeData, loadingTreeData, assetsData, loadingAssetsData, fetchTree, fetchAssets,
    activeTaskState, fetchActiveTaskState, handleTaskAction, getStateLight, getMenuOptions,
    taskRequirementData, loadingBoardData, savingBoardData,
    fetchBoardData, saveTaskRequirement, autoSaveTaskRequirement, setCurrentTask,
    activeTaskLine, getContextMenuOptions,
    gitLogsData, loadingGitLogs, executingGit, fetchGitLogs, executeGit
  } = useAssetRebuild();

  useEffect(() => {
    fetchTree();
    fetchActiveTaskState();
    fetchBoardData();
    fetchGitLogs();
  }, [fetchTree, fetchActiveTaskState, fetchBoardData, fetchGitLogs]);

  useEffect(() => {
    setIsBoardEditing(false);
  }, [activeTab]);

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <Title>{uiText.pageTitle || "calculators 资产与架构"}</Title>

      <div className="flex items-center justify-between border-b border-border/50">
        <div className="flex">
          {([
            ["tree", uiText.tabTree || "项目架构"], 
            ["list", uiText.tabList || "资产清单"], 
            ["board", uiText.tabBoard || "任务看板"]
          ] as [AssetRebuildTab, string][]).map(([key, label]) => (
            <button
              key={key}
              className={`px-4 py-2 text-sm border-b-2 ${activeTab === key ? "border-[#79a1d4] text-[#79a1d4]" : "border-transparent text-[#94a3b8]"}`}
              onClick={() => setActiveTab(key)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="pb-1 flex items-center min-h-[36px]">
          {activeTab === "tree" && (
            <RefreshButton loading={loadingTreeData} onClick={fetchTree} />
          )}
          {activeTab === "list" && (
            <RefreshButton loading={loadingAssetsData} onClick={fetchAssets} />
          )}
          {activeTab === "board" && isBoardEditing && (
            <Button 
              type="button"
              variant="primary"
              disabled={savingBoardData}
              onClick={() => saveTaskRequirement(taskRequirementData, true)}
            >
              {savingBoardData ? "保存中..." : "存储任务"}
            </Button>
          )}
        </div>
      </div>

      {activeTab === "tree" && (
        <ArchitectTree
          treeData={treeData}
          taskData={activeTaskState}
          onAction={handleTaskAction}
          getStateLight={getStateLight}
          getMenuOptions={getMenuOptions}
        />
      )}
      
      {activeTab === "list" && (
        <AssetList
          assets={assetsData}
          taskData={activeTaskState}
        />
      )}
      
      {activeTab === "board" && (
        <RebuildTask
          taskRequirementData={taskRequirementData}
          activeTaskState={activeTaskState}
          loading={loadingBoardData}
          onAutoSaveRequirement={autoSaveTaskRequirement}
          onSetCurrentTask={setCurrentTask}
          activeTaskLine={activeTaskLine}
          getContextMenuOptions={getContextMenuOptions}
          gitLogsData={gitLogsData}
          loadingGitLogs={loadingGitLogs}
          executingGit={executingGit}
          onFetchGitLogs={fetchGitLogs}
          onExecuteGit={executeGit}
          onEditingChange={setIsBoardEditing}
        />
      )}
    </div>
  );
}