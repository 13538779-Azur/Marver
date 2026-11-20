import { useState } from "react";
import { ChevronDown, ChevronRight, GitCommit } from "lucide-react";
import { SubTitle } from "../../../../main/config/typography";
import { uiText } from "@/layouts/uiText";
import { Button, RefreshButton, ReadOnlyModule, LightSlot } from "@/widgets";
import { MarkdownText } from "../special_components/MarkdownText";
import type { AssetRebuildGitLogItem, AssetRebuildTaskData } from "@/types/typesAssetRebuild";
import { useGitHistory } from "../special_uses/useGitHistory";

// 拆分路径：fileName 为文件名，dirPath 为弱化的目录
const formatPath = (path: string) => {
  const parts = path.split("/");
  const fileName = parts.pop() || path;
  const dirPath = parts.length > 0 ? parts.join("/") + "/" : "";
  return { fileName, dirPath };
};

export function RebuildTask({
  markdown,
  taskRequirementData,
  activeTaskLine,
  mainTaskLight,
  getMarkdownNodeLight, 
  nextMainTaskStatus,
  onUpdateMainTaskStatus,
  loading,
  onAutoSaveRequirement,
  onSetCurrentTask,
  onLoadPrev,
  onLoadNext,
  getContextMenuOptions,
  handleTaskMenuAction,
  relatedFiles,
  memoFiles,
  onRemoveRelated,
  onRemoveMemo,
  onMemoDone,
  gitLogsData,
  loadingGitLogs,
  executingGit,
  onFetchGitLogs,
  onExecuteGit,
  onEditingChange,
}: any) {
  const [expandedGit, setExpandedGit] = useState<number | null>(null);
  const [bottomTab, setBottomTab] = useState<"related" | "memo">("related");
  const gitHistoryContent = useGitHistory(gitLogsData);

  if (loading) return <div className="text-sm text-[#94a3b8] py-8 text-center">加载看板数据中...</div>;

  return (
    <div className="space-y-8 py-4">
      {/* ① 任务规划 + 导航 */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <SubTitle>{uiText.boardPlan || "任务规划"}</SubTitle>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onLoadPrev} disabled={!activeTaskLine}>上一条</Button>
            <Button variant="secondary" onClick={onLoadNext} disabled={!activeTaskLine}>下一条</Button>
            <Button variant="primary" onClick={() => onSetCurrentTask(activeTaskLine)}>载入</Button>
          </div>
        </div>
        
        <MarkdownText
          treeData={markdown.treeData}
          isEditing={markdown.isEditing}
          draftText={markdown.draftText}
          expandedNodes={markdown.expandedNodes}
          textareaRef={markdown.textareaRef}
          activeTaskLine={activeTaskLine}
          onEnterEditMode={markdown.enterEditMode}
          onDraftTextChange={markdown.setDraftText}
          onBlur={markdown.handleBlur}
          onToggleExpand={markdown.toggleExpand}
          contextMenuOptions={getContextMenuOptions}
          onContextMenuSelect={handleTaskMenuAction}
          renderRight={(node) => {
            const config = getMarkdownNodeLight(node.rawLine);
            if (!config) return null;
            const isMainTask = node.rawLine === activeTaskLine;
            return (
              <div 
                // 只有主任务才显示手型，其他行都是默认鼠标
                className={`pointer-events-auto flex items-center justify-center ${isMainTask && nextMainTaskStatus ? "cursor-pointer hover:opacity-80" : ""}`}
                onClick={(e) => {
                  e.stopPropagation();
                  if (isMainTask && nextMainTaskStatus) {
                    onUpdateMainTaskStatus(nextMainTaskStatus);
                  }
                }}
                title={isMainTask && nextMainTaskStatus ? `点击切换为 ${nextMainTaskStatus}` : ""}
              >
                <LightSlot config={config} />
              </div>
            );
          }}
        />
      </div>

      {/* ② 标的 / 备忘 列表区 */}
      <div className="space-y-3 pt-4 border-t border-border/50">
        <div className="flex gap-4 border-b border-border/30 pb-2">
          <button 
            className={`text-sm ${bottomTab === "related" ? "text-[#79a1d4] font-bold" : "text-[#94a3b8]"}`}
            onClick={() => setBottomTab("related")}
          >
            当前标的 ({relatedFiles.length})
          </button>
          <button 
            className={`text-sm ${bottomTab === "memo" ? "text-[#79a1d4] font-bold" : "text-[#94a3b8]"}`}
            onClick={() => setBottomTab("memo")}
          >
            备忘清单 ({memoFiles.length})
          </button>
        </div>
        
        {bottomTab === "related" && (
          <ReadOnlyModule
            content={
              relatedFiles.length === 0 ? (
                <div className="text-sm text-[#475569]">暂无关联文件</div>
              ) : (
                <div className="space-y-3 font-mono text-sm">
                  {relatedFiles.map((item: any, idx: number) => {
                    const { fileName, dirPath } = formatPath(item.path);
                    return (
                      <div key={idx} className="flex items-center gap-3">
                        <LightSlot config={item.lightConfig} />
                        <span className="text-white font-medium">{fileName}</span>
                        <span className="text-xs text-[#475569]">{dirPath}</span>
                      </div>
                    );
                  })}
                </div>
              )
            }
          />
        )}

        {bottomTab === "memo" && (
          <ReadOnlyModule
            content={
              memoFiles.length === 0 ? <div className="text-sm text-[#475569]">暂无备忘</div> : (
                <div className="space-y-2 font-mono text-sm">
                  {memoFiles.map((f: any) => {
                    const { fileName, dirPath } = formatPath(f.path);
                    return (
                      <div key={f.path} className="flex items-center justify-between group">
                        <div className="flex items-center gap-3">
                          <LightSlot config={f.lightConfig} />
                          <span className="text-white font-medium">{fileName}</span>
                          <span className="text-xs text-[#475569]">{dirPath}</span>
                        </div>
                        <div className="flex gap-2 opacity-0 group-hover:opacity-100">
                          <button onClick={() => onMemoDone(f.path)} className="text-xs text-green-400">完成</button>
                          <button onClick={() => onRemoveMemo(f.path)} className="text-xs text-red-400">移除</button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            }
          />
        )}
      </div>

      {/* ③ Git 记录 */}
      <div className="space-y-3 pt-4 border-t border-border/50">
        <div className="flex items-center justify-between">
          <SubTitle>{uiText.boardGit || "Git 记录"}</SubTitle>
          <div className="flex gap-2">
            <RefreshButton loading={loadingGitLogs} onClick={onFetchGitLogs} />
            <Button type="button" variant="primary" icon={<GitCommit className="w-4 h-4" />} onClick={onExecuteGit} disabled={executingGit}>
              {executingGit ? "执行中..." : "执行 Git"}
            </Button>
          </div>
        </div>
        
        <ReadOnlyModule
          content={gitHistoryContent}
        />
      </div>
    </div>
  );
}