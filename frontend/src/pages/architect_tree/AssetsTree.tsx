/**
 * 基础事实 / 资产树 —— 页面容器
 * 只做：布局与组装。取数下沉到 use，树由 ArchitectTree 纯渲染。
 */
import { useEffect } from "react";
import { RefreshButton } from "@/widgets";
import { ArchitectTree } from "@/pages/architect_tree/ArchitectTree";
import { useArchitectTree } from "@/pages/architect_tree/useArchitectTree";
import { useFrontendProblem } from "@/pages/architect_tree/useFrontendProblem";
import { useTaskBoard } from "@/pages/asset_rebuild/useTaskBoard";
import { useActiveTask } from "@/hooks/useActiveTask";

export function AssetsTree() {
  const { treeData, loadingTreeData, rebuildTree } = useArchitectTree();
  const { loading: loadingProblem, fetchProblem } = useFrontendProblem();
  const taskBoard = useTaskBoard();
  const activeTaskComputed = useActiveTask(taskBoard.activeTaskState, taskBoard.activeTaskLine);

  useEffect(() => {
    taskBoard.fetchBoardData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="page">
      <div className="page-head">
        <h2 className="text-fg-1 font-medium">资产树</h2>
      </div>

      <div className="page-bar">
        <div className="pb-1 flex items-center min-h-[36px]">
          <RefreshButton loading={loadingTreeData} onClick={rebuildTree} />
        </div>
        <div className="pb-1 flex items-center min-h-[36px] gap-2">
          <RefreshButton loading={loadingProblem} onClick={fetchProblem} />
        </div>
      </div>

      <ArchitectTree
        treeData={treeData}
        taskData={activeTaskComputed.viewTaskData}
        onAction={(path, action) => { taskBoard.updateActiveTaskState(action, path); }}
        getMenuOptions={taskBoard.getArchitectMenuOptions}
      />
    </div>
  );
}
