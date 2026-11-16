import { useEffect, useState } from "react";
import { Title } from "../../config/Typography";
import { uiText } from "@/layouts/uiText";
import { ArchitectTree } from "./asset_rebuild/ArchitectTree";
import { AssetList } from "./asset_rebuild/AssetList";
import { RebuildTask } from "./asset_rebuild/RebuildTask";
import type { AssetRebuildTab } from "@/types/typesAssetRebuild";
import { Button, RefreshButton } from "@/components/widgets";

// 👈 引入四个独立的小 Hook
import { useAssetTrees } from "@/hooks/useAssetTrees";
import { useActiveTasks } from "@/hooks/useActiveTasks";
import { useTaskBoard } from "@/hooks/useTaskBoard";
import { useGitLogs } from "@/hooks/useGitLogs";

export function AssetRebuild() {
  const [activeTab, setActiveTab] = useState<AssetRebuildTab>("tree");
  const [isBoardEditing, setIsBoardEditing] = useState(false); 
  
  // 1. 组装标的物 Hook
  const {
    treeData, loadingTreeData, fetchTree,
    assetsData, loadingAssetsData, fetchAssets
  } = useAssetTrees();

  // 2. 组装状态灯/红绿灯 Hook
  const {
    activeTaskState, fetchActiveTaskState, handleTaskAction,
    getLightConfig, getMenuOptions
  } = useActiveTasks();

  // 3. 组装看板文本 Hook
  const {
    taskRequirementData, activeTaskLine, loadingBoardData, savingBoardData,
    fetchBoardData, saveTaskRequirement, autoSaveTaskRequirement, 
    setCurrentTask, getContextMenuOptions
  } = useTaskBoard();

  // 4. 组装 Git 记录 Hook
  const {
    gitLogsData, loadingGitLogs, executingGit, fetchGitLogs, executeGit
  } = useGitLogs();

  // 初始化拉取所有数据
  useEffect(() => {
    fetchTree();
    fetchAssets();
    fetchActiveTaskState();
    fetchBoardData();
    fetchGitLogs();
  }, [fetchTree, fetchAssets, fetchActiveTaskState, fetchBoardData, fetchGitLogs]);

  // 切换 Tab 时，重置看板编辑态
  useEffect(() => {
    setIsBoardEditing(false);
  }, [activeTab]);

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <Title>{uiText.pageTitle || "calculators 资产与架构"}</Title>

      {/* 顶部 Tab 与 工具按钮栏 */}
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

      {/* 子页面容器渲染区 */}
      {activeTab === "tree" && (
        <ArchitectTree
          treeData={treeData}
          taskData={activeTaskState}
          onAction={handleTaskAction}
          getMenuOptions={getMenuOptions}
          getLightConfig={getLightConfig}
        />
      )}
      
      {activeTab === "list" && (
        <AssetList
          assets={assetsData}
          taskData={activeTaskState}
          getLightConfig={getLightConfig}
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