/**
 * 基础事实 / 资产树 —— 页面容器
 * 骨架走 containers/Page（.page / .page-head / .page-title 的唯一渲染入口）
 * 取数下沉到 use，树由 ArchitectTree 纯渲染
 */
import { useEffect } from "react";
import { Page, PageBar } from "@/containers/Page";
import { RefreshButton } from "@/widgets";
import { ArchitectTree } from "@/pages/architect_tree/ArchitectTree";
import { useArchitectTree } from "@/pages/architect_tree/useArchitectTree";
import { useFrontendProblem } from "@/pages/architect_tree/useFrontendProblem";
import { useTaskBoard } from "@/pages/asset_rebuild/useTaskBoard";
import { useCurrentTask } from "@/hooks/useCurrentTask";

export function AssetsTree() {
  const { treeData, loadingTreeData, rebuildTree } = useArchitectTree();
  const { problem, loading: loadingProblem, fetchProblem } = useFrontendProblem();
  const taskBoard = useTaskBoard();
  const currentTaskComputed = useCurrentTask(taskBoard.currentTaskState, taskBoard.currentTaskLine);

  useEffect(() => {
    taskBoard.fetchBoardData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Page 
      page="AssetsTree"
      bar={{
        end: (
          <RefreshButton
            loading={loadingTreeData || loadingProblem}
            onClick={async () => {
              await rebuildTree();      // 后端 scan_local：遍历 + 契约 + 重落 architect.json
              await fetchProblem(true); // 前端 npx tsc + uiSpector，唯一事实
            }}
          />
        )
      }}
    >


      <ArchitectTree
        treeData={treeData}
        taskData={currentTaskComputed.viewTaskData}
        onAction={(path, action) => { taskBoard.updateActiveTaskState(action, path); }}
        getMenuOptions={taskBoard.getArchitectMenuOptions}
        problem={problem}
      />
    </Page>
  );
}
