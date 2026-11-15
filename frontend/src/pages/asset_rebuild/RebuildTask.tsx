// 看板容器（纯显示层，数据与动作由 AssetRebuild 传入）
import { useState, useRef } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { SubTitle } from "../../../config/Typography";
import { StandardInputModule } from "@/components";
import { ReadOnlyModule, Button } from "@/components/widgets";
import type { 
  AssetRebuildHistoryItem, 
  AssetRebuildTaskData 
} from "@/types/typesAssetRebuild";

export function RebuildTask({
  taskRequirementData,
  activeTaskState,
  gitHistoryData,
  loading,
  saving,
  onAutoSaveRequirement,
  onSetCurrentTask,
}: {
  taskRequirementData: { plan_spec: string; intent: string };
  activeTaskState: AssetRebuildTaskData;
  gitHistoryData: AssetRebuildHistoryItem[];
  loading: boolean;
  saving: boolean;
  onAutoSaveRequirement: (data: { plan_spec: string; intent: string }) => void;
  onSetCurrentTask: (lineContent: string) => void;
}) {
  const [expandedGit, setExpandedGit] = useState<number | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleExtractTask = () => {
    if (!textareaRef.current) return;
    const cursorPos = textareaRef.current.selectionStart;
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
    if (lineContent) onSetCurrentTask(lineContent);
  };

  if (loading) {
    return <div className="text-sm text-[#94a3b8] py-8 text-center">加载看板数据中...</div>;
  }

  return (
    <div className="space-y-8 py-4">
      {/* ① 规划任务 + 明细 */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <SubTitle>1. 规划任务</SubTitle>
          <Button variant="secondary" onClick={handleExtractTask} disabled={saving}>
            提取光标行设为任务
          </Button>
        </div>
        <div ref={textareaRef as any}>
          <StandardInputModule
            rows={9}
            value={taskRequirementData.plan_spec}
            onChange={(val) => onAutoSaveRequirement({ ...taskRequirementData, plan_spec: val })}
            placeholder="使用 1. 2. 或 a. b. 格式..."
          />
        </div>
        <div className="text-sm text-[#94a3b8] mt-4">任务明细</div>
        <StandardInputModule
          rows={3}
          value={taskRequirementData.intent}
          onChange={(val) => onAutoSaveRequirement({ ...taskRequirementData, intent: val })}
          placeholder="写下本次任务的具体意图..."
        />
        {saving && <div className="text-xs text-[#79a1d4]">自动保存中...</div>}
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

      {/* ③ git 结果只读 */}
      <div className="space-y-3 pt-4 border-t border-border/50">
        <SubTitle>3. Git 结果</SubTitle>
        {gitHistoryData.length === 0 && <div className="text-sm text-[#475569]">暂无记录</div>}
        {gitHistoryData.map((item, idx) => (
          <div key={idx} className="border border-border rounded-lg bg-card p-3">
            <div
              className="flex items-center justify-between cursor-pointer select-none"
              onClick={() => setExpandedGit(expandedGit === idx ? null : idx)}
            >
              <div className="text-sm">
                <span className="text-[#94a3b8] mr-2">{item.time}</span>
                <span className="text-white">{item.title}</span>
                <span className="ml-2 font-mono text-xs text-[#475569]">{item.git_hash}</span>
              </div>
              {expandedGit === idx ? <ChevronDown className="w-4 h-4 text-[#94a3b8]" /> : <ChevronRight className="w-4 h-4 text-[#94a3b8]" />}
            </div>
            {expandedGit === idx && (
              <div className="mt-2 pt-2 border-t border-border/40 font-mono text-xs text-[#94a3b8]">
                {item.files.length === 0 ? "无文件变更" : item.files.map((f) => <div key={f}>{f}</div>)}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}