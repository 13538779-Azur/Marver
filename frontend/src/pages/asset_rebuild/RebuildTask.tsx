// 看板容器（纯显示层，数据与动作由 AssetRebuild 传入）
import { useState } from "react";
import { ChevronDown, ChevronRight, GitCommit } from "lucide-react";
import { SubTitle } from "../../../config/Typography";
import { StandardInputModule } from "@/components";
import { ReadOnlyModule, Button, RefreshButton } from "@/components/widgets";
import type { 
  AssetRebuildGitLogItem, 
  AssetRebuildTaskData 
} from "@/types/typesAssetRebuild";

export function RebuildTask({
  taskRequirementData,
  activeTaskState,
  loading,
  saving,
  onAutoSaveRequirement,
  onSetCurrentTask,
  gitLogsData,
  loadingGitLogs,
  executingGit,
  onFetchGitLogs,
  onExecuteGit,
}: {
  taskRequirementData: { plan_spec: string; intent: string };
  activeTaskState: AssetRebuildTaskData;
  loading: boolean;
  saving: boolean;
  onAutoSaveRequirement: (data: { plan_spec: string; intent: string }) => void;
  onSetCurrentTask: (lineContent: string) => void;
  gitLogsData: AssetRebuildGitLogItem[];
  loadingGitLogs: boolean;
  executingGit: boolean;
  onFetchGitLogs: () => void;
  onExecuteGit: () => void;
}) {
  const [expandedGit, setExpandedGit] = useState<number | null>(null);

  const handleExtractTask = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const activeTextarea = document.activeElement as HTMLTextAreaElement;
    if (!activeTextarea || activeTextarea.tagName !== "TEXTAREA") {
      alert("请先在文本框中点击一下，把光标放到要提取的行");
      return;
    }
    const cursorPos = activeTextarea.selectionStart;
    const text = taskRequirementData.plan_spec;
    const lines = text.split("\n");
    let charCount = 0;
    let targetLineIdx = 0;
    for (let i = 0; i < lines.length; i++) {
      charCount += lines[i].length + 1;
      if (charCount > cursorPos) {
        targetLineIdx = i;
        break;
      }
    }
    const lineContent = lines[targetLineIdx];
    if (lineContent && lineContent.trim()) {
      onSetCurrentTask(lineContent.trim());
    } else {
      alert("当前行没有内容");
    }
  };

  if (loading) {
    return <div className="text-sm text-[#94a3b8] py-8 text-center">加载看板数据中...</div>;
  }

  // 加上这层默认值兜底
  const safeReqData = taskRequirementData || { plan_spec: "", intent: "" };
  const safeActiveTaskState = activeTaskState || {};
  const safeGitLogsData = gitLogsData || [];
  return (
    <div className="space-y-8 py-4">
      {/* ① 规划任务 + 明细 */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <SubTitle>1. 规划任务</SubTitle>
          <div className="flex gap-2">
            <Button 
              type="button"
              variant="secondary" 
              onMouseDown={(e) => e.preventDefault()} 
              onClick={handleExtractTask} 
              disabled={saving}
            >
              提取光标行
            </Button>
            <Button 
              type="button"
              variant="primary" 
              disabled={saving}
              onClick={() => {
                onAutoSaveRequirement(taskRequirementData); 
              }}
            >
              {saving ? "保存中..." : "存储任务"}
            </Button>
          </div>
        </div>
        <StandardInputModule
          rows={9}
          value={taskRequirementData.plan_spec}
          onChange={(val) => onAutoSaveRequirement({ ...taskRequirementData, plan_spec: val })}
          placeholder="使用 1. 2. 或 a. b. 格式..."
        />
        <div className="text-sm text-[#94a3b8] mt-4">任务明细</div>
        <StandardInputModule
          rows={3}
          value={taskRequirementData.intent}
          onChange={(val) => onAutoSaveRequirement({ ...taskRequirementData, intent: val })}
          placeholder="写下本次任务的具体意图..."
        />
      </div>

      {/* ② activeTaskState 只读 */}
      <div className="space-y-3 pt-4 border-t border-border/50">
        <SubTitle>2. 当前标的</SubTitle>
        <ReadOnlyModule
          content={
            Object.keys(activeTaskState).length === 0 ? (
              <div className="text-sm text-[#475569]">当前无进行中的重构资产</div>
            ) : (
              <div className="space-y-2 font-mono text-sm">
                {Object.entries(activeTaskState).map(([path, st]) => (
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
          <SubTitle>3. Git 记录</SubTitle>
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
        
        {gitLogsData.length === 0 && <div className="text-sm text-[#475569]">暂无记录</div>}
        {gitLogsData.map((item, idx) => (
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
