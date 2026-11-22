/**
 * 基础事实 / 架构树 —— 独立页面
 * 只做：遍历结果的可视化（架构树的唯一落点）
 * 数据：useAssetTrees 提供树，useTaskBoard 提供节点状态（只读）
 */
import { useEffect } from "react";
import { PageHeader } from "@/containers/PageHeader";
import { uiText } from "@/layouts/uiText";
import { RefreshButton } from "@/widgets";
import { ArchitectTree } from "@/pages/asset_rebuild/subpages/ArchitectTree";
import { useAssetTrees } from "@/pages/asset_rebuild/special_uses/useAssetTrees";
import { useTaskBoard } from "@/pages/asset_rebuild/special_uses/useTaskBoard";
import { useActiveTask } from "@/pages/asset_rebuild/special_uses/useActiveTask";

export function ArchitectTreePage() {
  const { treeData, loadingTreeData, fetchTree } = useAssetTrees();
  const taskBoard = useTaskBoard();
  const activeTaskComputed = useActiveTask(taskBoard.activeTaskState, taskBoard.activeTaskLine);

  useEffect(() => {
    fetchTree();
    taskBoard.fetchBoardData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="page">
      <PageHeader title={uiText.pages.arch.title} describe={uiText.pages.arch.describe} />

      <div className="page-bar">
        <div className="pb-1 flex items-center min-h-[36px]">
          <RefreshButton loading={loadingTreeData} onClick={fetchTree} />
        </div>
      </div>

      <ArchitectTree
        treeData={treeData}
        taskData={activeTaskComputed.viewTaskData}
        onAction={(path, action) => {
          taskBoard.updateActiveTaskState(action, path);
        }}
        getMenuOptions={taskBoard.getArchitectMenuOptions}
      />
    </div>
  );
}
