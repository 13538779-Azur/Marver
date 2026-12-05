/** 基础事实 / 资产树 —— 页面容器：骨架走 Page，取数下沉到 use，树由 ArchitectTree 纯渲染 */
import { useEffect, useState } from "react";
import { Page } from "@/containers/Page";
import { Button, ConfirmDialog, IconButton, Panel, RefreshButton, TextInput } from "@/widgets";
import { FileDiff, GitBranch, List } from "lucide-react";
import { ArchitectTree } from "@/pages/architect_tree/ArchitectTree";
import { useArchitectTree } from "@/pages/architect_tree/useArchitectTree";
import { useFrontendProblem } from "@/pages/architect_tree/useFrontendProblem";
import { useGitLogs } from "@/pages/asset_rebuild/useGitLogs";
import { useGitHistory } from "@/pages/asset_rebuild/useGitHistory";
import { useTaskBoard } from "@/pages/asset_rebuild/useTaskBoard";
import { useCurrentTask } from "@/hooks/useCurrentTask";

export function AssetsTree() {
  const { treeData, summary, loadingTreeData, rebuildTree } = useArchitectTree();
  const { loading: loadingProblem, fetchProblem } = useFrontendProblem();
  const { gitLogsData, loadingGitLogs, executingGit, fetchGitLogs, executeGit } = useGitLogs();
  const [gitOpen, setGitOpen] = useState(false);
  const [commitMsg, setCommitMsg] = useState("");
  const [commitOpen, setCommitOpen] = useState(false);
  const gitHistory = useGitHistory(gitLogsData);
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
            <Button
              icon={<GitBranch className="w-3.5 h-3.5" />}
              onClick={() => { setCommitMsg(""); setCommitOpen(true); }}
            >
              手动 git
            </Button>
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


      <ConfirmDialog
        open={commitOpen}
        title="手动 git 提交"
        description="会对全部改动执行 git add -A 与 git commit"
        confirmLabel={executingGit ? "提交中…" : "提交"}
        cancelLabel="取消"
        confirmDisabled={!commitMsg.trim() || executingGit}
        onConfirm={async () => {
          await executeGit(commitMsg.trim());
          setCommitOpen(false);
          if (gitOpen) void fetchGitLogs();
        }}
        onCancel={() => setCommitOpen(false)}
      >
        <TextInput value={commitMsg} onChange={setCommitMsg} placeholder="提交信息，例如：architect_tree 页条重排" />
      </ConfirmDialog>

      {gitOpen && (
        <Panel placement="center" scrim size="xl" pad="tight" onScrimClick={() => setGitOpen(false)} className="max-h-[70vh] overflow-auto">
          <div className="subtitle px-3 pt-text pb-text border-b border-border">Git历史</div>
          {loadingGitLogs ? <div className="sans-note text-fg-3 p-2">读取中…</div> : gitHistory}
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
