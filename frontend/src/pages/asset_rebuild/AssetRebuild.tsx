/**
 * 任务看板 —— asset_rebuild 页的唯二内容之一（架构树已独立为 architect_tree 页）
 * 本页不做视图切换，直接呈现任务看板
 */
import { PageHeader } from "@/containers/PageHeader";
import { useEffect, useState } from "react";
import { uiText } from "@/layouts/uiText";
import { Button } from "@/widgets";

import { RebuildTask } from "./RebuildTask";
import { useTaskBoard } from "./useTaskBoard";
import { useActiveTask } from "@/hooks/useActiveTask";
import { useGitLogs } from "./useGitLogs";

export function AssetRebuild() {
  const [isBoardEditing, setIsBoardEditing] = useState(false);

  const taskBoard = useTaskBoard();
  const activeTaskComputed = useActiveTask(taskBoard.activeTaskState, taskBoard.activeTaskLine);
  const { gitLogsData, loadingGitLogs, executingGit, fetchGitLogs, executeGit } = useGitLogs();

  // 仅挂载时拉一次：fetcher 由各自 hook 提供，引用不稳定会变成循环源
  useEffect(() => {
    taskBoard.fetchBoardData();
    fetchGitLogs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="page">
      <PageHeader
        title={uiText.pages.board.title}
        describe={uiText.pages.board.describe}
      />

      <div className="page-bar">
        <div className="pb-1 flex items-center min-h-[36px]">
          {isBoardEditing && (
            <Button
              type="button"
              variant="primary"
              disabled={taskBoard.savingBoardData}
              onClick={() => taskBoard.saveTaskRequirement(taskBoard.taskRequirementData, true)}
            >
              {taskBoard.savingBoardData ? "保存中..." : "存储任务"}
            </Button>
          )}
        </div>
      </div>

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
    </div>
  );
}
