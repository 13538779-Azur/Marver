// 看板容器（纯显示层，数据与动作由 AssetRebuild 传入）
import { useState } from "react";
import { ChevronDown, ChevronRight, GitCommit } from "lucide-react";
import { SubTitle } from "../../../config/Typography";
import { uiText } from "@/layouts/uiText";
import { ReadOnlyModule, RefreshButton, Button } from "@/components/widgets";
import { MarkdownTreeEditor } from "@/components/MarkdownTreeEditor";
import type { 
  AssetRebuildGitLogItem, 
  AssetRebuildTaskData 
} from "@/types/typesAssetRebuild";

export function RebuildTask({
  taskRequirementData,
  activeTaskState,
  loading,
  onAutoSaveRequirement,
  onSetCurrentTask,
  activeTaskLine,
  getContextMenuOptions,
  gitLogsData,
  loadingGitLogs,
  executingGit,
  onFetchGitLogs,
  onExecuteGit,
  onEditingChange,
}: {
  taskRequirementData: { plan_spec: string; intent: string };
  activeTaskState: AssetRebuildTaskData;
  loading: boolean;
  onAutoSaveRequirement: (data: { plan_spec: string; intent: string }) => void;
  onSetCurrentTask: (lineContent: string) => void;
  activeTaskLine: string;
  getContextMenuOptions: (node: any) => any[];
  gitLogsData: AssetRebuildGitLogItem[];
  loadingGitLogs: boolean;
  executingGit: boolean;
  onFetchGitLogs: () => void;
  onExecuteGit: () => void;
  onEditingChange: (isEditing: boolean) => void;
}) {
  const [expandedGit, setExpandedGit] = useState<number | null>(null);

  if (loading) {
    return <div className="text-sm text-[#94a3b8] py-8 text-center">加载看板数据中...</div>;
  }

  const safeReqData = taskRequirementData || { plan_spec: "", intent: "" };
  const safeActiveTaskState = activeTaskState || {};
  const safeGitLogsData = gitLogsData || [];

  return (
    <div className="space-y-8 py-4">
      {/* ① 规划任务（仅保留 Markdown 树编辑器） */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <SubTitle>{uiText.boardPlan || "任务规划"}</SubTitle>
        </div>
        
        <MarkdownTreeEditor
          value={safeReqData.plan_spec}
          onChange={(newVal) => {
            // 因为不再有 intent 输入，这里可以传空字符串或保留原值
            onAutoSaveRequirement({ ...safeReqData, plan_spec: newVal });
          }}
          activeTaskLine={activeTaskLine}
          contextMenuOptions={getContextMenuOptions}
          onContextMenuSelect={(action, node) => {
            if (action === "set_current" && node) {
              onSetCurrentTask(node.rawLine.trim());
            }
          }}
          onEditingChange={onEditingChange}
        />
      </div>

      {/* ② activeTaskState 只读 */}
      <div className="space-y-3 pt-4 border-t border-border/50">
        <SubTitle>{uiText.boardActive || "当前标的"}</SubTitle>
        <ReadOnlyModule
          content={
            Object.keys(safeActiveTaskState).length === 0 ? (
              <div className="text-sm text-[#475569]">当前无进行中的重构资产</div>
            ) : (
              <div className="space-y-2 font-mono text-sm">
                {Object.entries(safeActiveTaskState).map(([path, st]) => (
                  <div key={path} className="flex items-center gap-3">
                    <span className="text-[#94a3b8]">{path}</span>
                    <span className="text-xs text-[#475569]">({st.status})</span>
                  </div>
                ))}
              </div>
            )
          }
        />
      </div>

      {/* ③ Git 记录 */}
      <div className="space-y-3 pt-4 border-t border-border/50">
        <div className="flex items-center justify-between">
          <SubTitle>{uiText.boardGit || "Git 记录"}</SubTitle>
          <div className="flex gap-2">
            <RefreshButton loading={loadingGitLogs} onClick={onFetchGitLogs} />
            <Button 
              type="button"
              variant="primary" 
              icon={<GitCommit className="w-4 h-4" />}
              onClick={onExecuteGit}
              disabled={executingGit}
            >
              {executingGit ? "执行中..." : "执行 Git"}
            </Button>
          </div>
        </div>
        
        {safeGitLogsData.length === 0 && <div className="text-sm text-[#475569]">暂无记录</div>}
        {safeGitLogsData.map((item, idx) => (
          <div key={item.hash} className="border border-border rounded-lg bg-card p-3">
            <div
              className="flex items-center justify-between cursor-pointer select-none"
              onClick={() => setExpandedGit(expandedGit === idx ? null : idx)}
            >
              <div className="text-sm">
                <span className="text-[#94a3b8] mr-2">{item.time}</span>
                <span className="text-white">{item.message}</span>
                <span className="ml-2 font-mono text-xs text-[#475569]">{item.hash}</span>
              </div>
              {expandedGit === idx ? <ChevronDown className="w-4 h-4 text-[#94a3b8]" /> : <ChevronRight className="w-4 h-4 text-[#94a3b8]" />}
            </div>
            {expandedGit === idx && (
              <div className="mt-2 pt-2 border-t border-border/40 font-mono text-xs text-[#94a3b8]">
                完整记录未加载（等待后续接文件 diff）
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}