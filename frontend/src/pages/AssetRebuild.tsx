import { useEffect, useState } from "react";
import { Title } from "../../config/Typography";
import { ArchitectTree } from "./asset_rebuild/ArchitectTree";
import { AssetList } from "./asset_rebuild/AssetList";
import { RebuildTask } from "./asset_rebuild/RebuildTask";
import { useAssetRebuild } from "./asset_rebuild/useAssetRebuild";
import type { AssetRebuildTab } from "@/types/typesAssetRebuild";

export function AssetRebuild() {
  const [activeTab, setActiveTab] = useState<AssetRebuildTab>("tree");
  
  const {
    // 标的物
    treeData, loadingTreeData, assetsData, loadingAssetsData, fetchTree, fetchAssets,
    // 状态
    activeTaskState, fetchActiveTaskState, handleTaskAction, getStateLight, getMenuOptions,
    // 任务要求 & 历史
    taskRequirementData, gitHistoryData, loadingBoardData, savingBoardData,
    fetchBoardData, autoSaveTaskRequirement, setCurrentTask
  } = useAssetRebuild();

  useEffect(() => {
    fetchTree();
    fetchActiveTaskState();
    fetchBoardData();
  }, [fetchTree, fetchActiveTaskState, fetchBoardData]);

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <Title>calculators 资产与架构</Title>

      <div className="flex border-b border-border/50">
        {([["tree", "项目架构"], ["list", "资产清单"], ["board", "任务看板"]] as [AssetRebuildTab, string][]).map(([key, label]) => (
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
          gitHistoryData={gitHistoryData}
          loading={loadingBoardData}
          saving={savingBoardData}
          onAutoSaveRequirement={autoSaveTaskRequirement}
          onSetCurrentTask={setCurrentTask}
        />
      )}
    </div>
  );
}
