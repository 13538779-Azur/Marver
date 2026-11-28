/**
 * 任务看板 —— asset_rebuild 页的唯二内容之一（架构树已独立为 architect_tree 页）
 * 本页不做视图切换，直接呈现任务看板
 */
import { Page } from "@/containers/Page";
import { useEffect, useState } from "react";
import { Button } from "@/widgets";

import { RebuildTask } from "./RebuildTask";
import { useTaskBoard } from "./useTaskBoard";
import { useCurrentTask } from "@/hooks/useCurrentTask";
import { useGitLogs } from "./useGitLogs";

export function AssetRebuild() {
  const [isBoardEditing, setIsBoardEditing] = useState(false);

  const taskBoard = useTaskBoard();
  const currentTaskComputed = useCurrentTask(taskBoard.currentTaskState, taskBoard.currentTaskLine);
  const { gitLogsData, loadingGitLogs, executingGit, fetchGitLogs, executeGit } = useGitLogs();

  // 仅挂载时拉一次：fetcher 由各自 hook 提供，引用不稳定会变成循环源
  useEffect(() => {
    taskBoard.fetchBoardData();
    fetchGitLogs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Page
      page="AssetRebuild"
      bar={{
        start: (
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
        ),
      }}
    >


      <RebuildTask
        markdown={taskBoard.markdown}
        taskRequirementData={taskBoard.taskRequirementData}
        currentTaskLine={taskBoard.currentTaskLine}
        mainTaskLight={currentTaskComputed.mainTaskLight}
        getMarkdownNodeLight={currentTaskComputed.getMarkdownNodeLight}
        nextMainTaskStatus={currentTaskComputed.nextMainTaskStatus}
        onUpdateMainTaskStatus={taskBoard.updateMainTaskStatus}
        loading={taskBoard.loadingBoardData}
        onAutoSaveRequirement={taskBoard.autoSaveTaskRequirement}
        onSetCurrentTask={taskBoard.setCurrentTask}
        onLoadPrev={taskBoard.loadPrevTask}
        onLoadNext={taskBoard.loadNextTask}
        getContextMenuOptions={currentTaskComputed.getContextMenuOptions}
        handleTaskMenuAction={taskBoard.handleTaskMenuAction}
        relatedFiles={currentTaskComputed.relatedFiles}
        memoFiles={currentTaskComputed.memoFiles}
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
    </Page>
  );
}
