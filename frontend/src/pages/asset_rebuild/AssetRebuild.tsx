import { PageHeader } from "@/containers/PageHeader";
import { TabText } from "../../../main/config/typography";
import { useEffect, useState } from "react";
import { uiText } from "@/layouts/uiText";
import { ArchitectTree } from "./subpages/ArchitectTree";
import { AssetList } from "./subpages/AssetList";
import { RebuildTask } from "./subpages/RebuildTask";
import type { AssetRebuildTab } from "@/types/typesAssetRebuild";
import { Button, RefreshButton } from "@/widgets";

import { useAssetTrees } from "@/pages/asset_rebuild/special_uses/useAssetTrees";
import { useTaskBoard } from "@/pages/asset_rebuild/special_uses/useTaskBoard";
import { useActiveTask } from "@/pages/asset_rebuild/special_uses/useActiveTask";
import { useGitLogs } from "@/pages/asset_rebuild/special_uses/useGitLogs";

export function AssetRebuild() {
  const [activeTab, setActiveTab] = useState<AssetRebuildTab>("board"); // 默认看板
  const [isBoardEditing, setIsBoardEditing] = useState(false); 
  
  const { treeData, loadingTreeData, fetchTree, assetsData, loadingAssetsData, fetchAssets } = useAssetTrees();
  
  // 👈 所有任务数据和拉取动作都在 taskBoard 里
  const taskBoard = useTaskBoard();
  
  // 👈 纯计算层
  const activeTaskComputed = useActiveTask(taskBoard.activeTaskState, taskBoard.activeTaskLine);
  
  const { gitLogsData, loadingGitLogs, executingGit, fetchGitLogs, executeGit } = useGitLogs();
 
  // 仅挂载时拉一次：四个 fetcher 由各自 hook 提供，引用不稳定会变成循环源
  useEffect(() => {
    fetchTree();
    fetchAssets();
    taskBoard.fetchBoardData(); // 初始化全量状态
    fetchGitLogs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setIsBoardEditing(false);
  }, [activeTab]);

  return (
    <div className="page">
      <PageHeader
        title={uiText.pageTitle || "项目重构"}
        describe="待补齐描述"
      />
      <div className="page-bar">
        <div role="tablist" className="flex">
          {([
            ["board", uiText.tabBoard || "任务看板"],
            ["tree", uiText.tabTree || "项目架构"], 
            ["list", uiText.tabList || "资产清单"]
          ] as [AssetRebuildTab, string][]).map(([key, label]) => (
            <button
              key={key}
              role="tab"
              aria-selected={activeTab === key}
              className="tab"
              onClick={() => setActiveTab(key)}
            >
              <TabText>{label}</TabText>
            </button>
          ))}
        </div>

        <div className="pb-1 flex items-center min-h-[36px]">
          {activeTab === "tree" && <RefreshButton loading={loadingTreeData} onClick={fetchTree} />}
          {activeTab === "list" && <RefreshButton loading={loadingAssetsData} onClick={fetchAssets} />}
          {activeTab === "board" && isBoardEditing && (
            <Button type="button" variant="primary" disabled={taskBoard.savingBoardData} onClick={() => taskBoard.saveTaskRequirement(taskBoard.taskRequirementData, true)}>
              {taskBoard.savingBoardData ? "保存中..." : "存储任务"}
            </Button>
          )}
        </div>
      </div>

      {activeTab === "tree" && (
        <ArchitectTree 
          treeData={treeData} 
          taskData={activeTaskComputed.viewTaskData} 
          onAction={(path, action) => {
            taskBoard.updateActiveTaskState(action, path);
          }}
          getMenuOptions={taskBoard.getArchitectMenuOptions}
        />
      )}
      
      {activeTab === "list" && (
        <AssetList 
          assets={assetsData} 
          taskData={activeTaskComputed.viewTaskData} 
        />
      )}
      
      {activeTab === "board" && (
        <RebuildTask
          markdown={taskBoard.markdown}
          taskRequirementData={taskBoard.taskRequirementData}
          activeTaskLine={taskBoard.activeTaskLine}
          mainTaskLight={activeTaskComputed.mainTaskLight}
          getMarkdownNodeLight={activeTaskComputed.getMarkdownNodeLight}
          nextMainTaskStatus={activeTaskComputed.nextMainTaskStatus}
          onUpdateMainTaskStatus={taskBoard.updateMainTaskStatus}
          loading={taskBoard.loadingBoardData}
          onAutoSaveRequirement={taskBoard.autoSaveTaskRequirement}
          onSetCurrentTask={taskBoard.setCurrentTask}
          onLoadPrev={taskBoard.loadPrevTask}
          onLoadNext={taskBoard.loadNextTask}
          getContextMenuOptions={activeTaskComputed.getContextMenuOptions}
          handleTaskMenuAction={taskBoard.handleTaskMenuAction}
          relatedFiles={activeTaskComputed.relatedFiles}
          memoFiles={activeTaskComputed.memoFiles}
          onRemoveRelated={taskBoard.removeRelated}
          onRemoveMemo={taskBoard.removeMemo}
          onMemoDone={taskBoard.markMemoDone}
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