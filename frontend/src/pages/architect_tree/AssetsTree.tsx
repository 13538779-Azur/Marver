/** 基础事实 / 资产树 —— 页面容器：骨架走 Page，取数下沉到 use，树由 ArchitectTree 纯渲染 */
import { useEffect, useState } from "react";
import { Page } from "@/containers/Page";
import { Button, IconButton, Panel, RefreshButton } from "@/widgets";
import { FileDiff, GitBranch, List } from "lucide-react";
import { ArchitectTree } from "@/pages/architect_tree/ArchitectTree";
import { useArchitectTree } from "@/pages/architect_tree/useArchitectTree";
import { useFrontendProblem } from "@/pages/architect_tree/useFrontendProblem";
import { useGitLogs } from "@/pages/asset_rebuild/useGitLogs";
import { useTaskBoard } from "@/pages/asset_rebuild/useTaskBoard";
import { useCurrentTask } from "@/hooks/useCurrentTask";

export function AssetsTree() {
  const { treeData, summary, loadingTreeData, rebuildTree } = useArchitectTree();
  const { loading: loadingProblem, fetchProblem } = useFrontendProblem();
  const { gitLogsData, loadingGitLogs, fetchGitLogs } = useGitLogs();
  const [gitOpen, setGitOpen] = useState(false);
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
        start: (
          <div className="flex items-center gap-4">
            <span className="subtitle">架构树</span>
            {summary && (
              <span className="flex items-center gap-3 text-xs text-fg-3">
                <span>文件 {summary.files}</span>
                <span>函数 {summary.functions}</span>
                <span className={summary.errors > 0 ? "text-warning" : ""}>问题 {summary.errors}</span>
              </span>
            )}
          </div>
        ),
        end: (
          <>
            <RefreshButton
              loading={loadingTreeData || loadingProblem}
              onClick={async () => {
                await fetchProblem(true); // 前端 npx tsc + uiSpector，先落 frontend_problem.json
                await rebuildTree(); // 后端读三源（含刚写的快照）→ 重落 architect.json
              }}
            />
            <Button variant="ghost" icon={<FileDiff className="w-3.5 h-3.5" />}>查看修改</Button>
            <Button variant="ghost" icon={<GitBranch className="w-3.5 h-3.5" />}>手动 git</Button>
            <IconButton
              title="git 历史"
              onClick={() => {
                if (!gitOpen) void fetchGitLogs();
                setGitOpen(v => !v);
              }}
            >
              <List className="w-3.5 h-3.5" />
            </IconButton>
          </>
        ),
      }}
    >


      {gitOpen && (
        <Panel placement="center" scrim size="xl" pad="tight" onScrimClick={() => setGitOpen(false)} className="max-h-[70vh] overflow-auto">
          {loadingGitLogs && <div className="sans-note text-fg-3 p-2">读取中…</div>}
          {!loadingGitLogs && gitLogsData.length === 0 && <div className="sans-note text-fg-3 p-2">暂无提交记录</div>}
          {!loadingGitLogs && gitLogsData.map((g) => (
            <div key={g.hash} className="flex items-baseline gap-3 px-2 py-1">
              <span className="mono-faint shrink-0">{g.hash.slice(0, 7)}</span>
              <span className="mono-faint shrink-0">{g.time}</span>
              <span className="sans-note truncate">{g.message}</span>
              <span className="mono-faint ml-auto shrink-0">+{g.stats.insertions} −{g.stats.deletions}</span>
            </div>
          ))}
        </Panel>
      )}

      <ArchitectTree
        treeData={treeData}
        taskData={currentTaskComputed.viewTaskData}
        onAction={(path, action) => { taskBoard.updateActiveTaskState(action, path); }}
        getMenuOptions={taskBoard.getArchitectMenuOptions}
      />
    </Page>
  );
}
