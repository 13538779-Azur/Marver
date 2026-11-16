import { useState } from "react";
import { ChevronDown, ChevronRight, GitCommit } from "lucide-react";
import { SubTitle } from "../../../config/Typography";
import { uiText } from "@/layouts/uiText";
import { ReadOnlyModule, RefreshButton, Button, StateLight } from "@/components/widgets";
import { MarkdownText } from "@/components/MarkdownText";
import type { AssetRebuildGitLogItem, AssetRebuildTaskData } from "@/types/typesAssetRebuild";

export function RebuildTask({
  markdown,
  taskRequirementData,
  activeTaskLine,
  mainTaskLight,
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
            // 👈 只有当前行亮出主任务灯
            if (node.rawLine === activeTaskLine && mainTaskLight) {
              return <StateLight color={mainTaskLight.color} shape={mainTaskLight.shape} size={mainTaskLight.size} />;
            }
            return null;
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
              relatedFiles.length === 0 ? <div className="text-sm text-[#475569]">暂无关联文件</div> : (
                <div className="space-y-2 font-mono text-sm">
                  {relatedFiles.map((f: any) => (
                    <div key={f.path} className="flex items-center justify-between group">
                      <div className="flex items-center gap-3">
                        <StateLight color={f.light.color} shape={f.light.shape} size={f.light.size} />
                        <span className="text-[#94a3b8]">{f.path}</span>
                      </div>
                      <button onClick={() => onRemoveRelated(f.path)} className="text-xs text-red-400 opacity-0 group-hover:opacity-100">取消关联</button>
                    </div>
                  ))}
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
                  {memoFiles.map((f: any) => (
                    <div key={f.path} className="flex items-center justify-between group">
                      <div className="flex items-center gap-3">
                        <StateLight color={f.light.color} shape={f.light.shape} size={f.light.size} />
                        <span className="text-[#94a3b8]">{f.path}</span>
                      </div>
                      <div className="flex gap-2 opacity-0 group-hover:opacity-100">
                        <button onClick={() => onMemoDone(f.path)} className="text-xs text-green-400">完成</button>
                        <button onClick={() => onRemoveMemo(f.path)} className="text-xs text-red-400">移除</button>
                      </div>
                    </div>
                  ))}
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
          content={
            gitLogsData.length === 0 ? (
              <div className="text-sm text-[#475569]">暂无记录</div>
            ) : (
              <div className="space-y-3">
                {gitLogsData.map((item: any) => (
                  <div key={item.hash} className="flex flex-col sm:flex-row sm:items-center gap-2 text-sm font-mono border-b border-border/20 pb-2 last:border-0 last:pb-0">
                    <span className="text-[#475569] shrink-0">{item.time}</span>
                    <span className="text-white truncate">{item.message}</span>
                    <span className="text-[#79a1d4] text-xs shrink-0 sm:ml-auto">{item.hash}</span>
                  </div>
                ))}
              </div>
            )
          }
        />
      </div>
    </div>
  );
}