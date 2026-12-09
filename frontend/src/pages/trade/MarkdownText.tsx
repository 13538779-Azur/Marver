import { ReactNode, useState } from "react";
import { ChevronRight, ChevronDown } from "lucide-react";
import { SetAs, SetAsOption, Textarea } from "@/widgets";
import type { MarkdownNode } from "@/hooks/useMarkdownText";
import "../../../main/config/markdown.css"

interface MarkdownTextProps {
  title?: string;
  treeData: MarkdownNode[];
  isEditing: boolean;
  draftText: string;
  expandedNodes: Record<string, boolean>;
  currentTaskLine?: string;

  onEnterEditMode: () => void;
  onDraftTextChange: (val: string) => void;
  onBlur: () => void;
  onToggleExpand: (id: string, e: React.MouseEvent) => void;
  onTitleChange?: (v: string) => void;
  
  contextMenuOptions?: (node: MarkdownNode) => SetAsOption[];
  onContextMenuSelect?: (action: string, node: MarkdownNode) => void;
  renderRight?: (node: MarkdownNode) => ReactNode;
  size?: "compact" | "prose";
}

export function MarkdownText({
  size = "compact",
  title,
  treeData,
  isEditing,
  draftText,
  expandedNodes,
  currentTaskLine,
  onEnterEditMode,
  onDraftTextChange,
  onBlur,
  onToggleExpand,
  onTitleChange,
  contextMenuOptions,
  onContextMenuSelect,
  renderRight
}: MarkdownTextProps) {

  const [titleEditing, setTitleEditing] = useState(false);
  const [titleDraft, setTitleDraft] = useState(title ?? "");

  const renderNodeItem = (node: MarkdownNode) => {
    const hasChildren = node.children.length > 0;
    const isExpanded = expandedNodes[node.id] !== false;
    const isActive = currentTaskLine === node.rawLine;

    const indentStep = 24;
    const paddingLeft = node.level > 0 ? node.level * indentStep : 0;
    const lineLeft = node.level > 0 ? (node.level * indentStep) - 8 : 0;

    // 文字区域（高亮只包裹这里）
    const textContent = (
      <div className={`flex items-center px-text pr-2xl cur-text w-full h-full ${size === "prose" ? "min-h-md" : "md-row"}`} onClick={onEnterEditMode}>
        {node.level === 0 ? (
           <span className={`${size === "prose" ? "sans-main" : "subtitle"} truncate`}>{node.text}</span>
        ) : (
          <>
            {node.prefix && <span className="mono-faint mr-text shrink-0">{node.prefix}</span>}
            <span className={`${size === "prose" ? "sans-body" : "mono-main"} truncate`}>{node.text}</span>
          </>
        )}
      </div>
    );

    const nodeRow = (
      <div className="relative flex items-stretch w-full transition-colors md-row">
        
        {/* 1. 左侧缩进区：纯粹用来画线，永远透明 */}
        <div className="relative shrink-0" style={{ width: `${paddingLeft}px` }}>
           {node.level > 0 && (
             <div className="absolute top-0 bottom-0 w-px bg-border/60" style={{ left: `${lineLeft}px` }} />
           )}
        </div>

        {/* 2. 折叠箭头：永远透明，不参与高亮 */}
        <div className="flex items-center justify-center w-5 shrink-0 cur-pointer" onClick={(e) => hasChildren && onToggleExpand(node.id, e)}>
          {hasChildren && (isExpanded ? <ChevronDown className="w-icon h-icon shrink-0" /> : <ChevronRight className="w-icon h-icon shrink-0" />)}
        </div>

        {/* 3. 高亮区：铺满右侧剩余全部空间 */}
        <div className="flex-1 min-w-0 relative flex items-stretch hover transition-colors">
          
          {/* SetAs 负责选中态背景，完全撑满 */}
          <div className="flex-1 min-w-0">
            {contextMenuOptions && onContextMenuSelect ? (
              <SetAs
                key={node.id}
                options={contextMenuOptions(node)}
                onSelect={(action) => onContextMenuSelect(action, node)}
                isActive={isActive}
                pickedClassName="picked"
              >
                {textContent}
              </SetAs>
            ) : (
              textContent
            )}
          </div>

          {/* 4. 状态灯：绝对定位叠加在最右侧，不占位、不打断背景 */}
          {renderRight && (
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center justify-center z-10">
              {renderRight(node)}
            </div>
          )}
        </div>
      </div>
    );
    
    return (
      <div key={node.id} className="w-full">
        {nodeRow}
        {hasChildren && isExpanded && (
          <div className="w-full">
            {node.children.map(renderNodeItem)}
          </div>
        )}
      </div>
    );
  };

  const renderEditArea = () => {
    const rows = Math.max(3, Math.min(30, draftText.split("\n").length + 1));
    return (
      <div className="relative w-full">
        <Textarea
          autoFocus
          rows={rows}
          value={draftText}
          onChange={onDraftTextChange}
          onBlur={onBlur}
          spellCheck={false}
          className={`md-area w-full p-block border border-border rounded-md ${size === "prose" ? "md-area-prose sans-body" : "mono-main"}`}
        />
      </div>
    );
  };

  return (
    <div className="relative">
      {!isEditing && title !== undefined && (
        titleEditing ? (
          <Textarea
            autoFocus
            rows={1}
            value={titleDraft}
            onChange={setTitleDraft}
            onBlur={() => {
              setTitleEditing(false);
              const v = titleDraft.trim();
              if (v && v !== title) onTitleChange?.(v);
            }}
            spellCheck={false}
            className="md-area w-full h-md px-text sans-main"
          />
        ) : (
          <div
            className="cur-text mb-text"
            onClick={() => { setTitleDraft(title ?? ""); setTitleEditing(true); }}
          >
            <span className="sans-main truncate block">{title || "—"}</span>
          </div>
        )
      )}
      {isEditing ? (
        renderEditArea()
      ) : (
        <div className="relative min-h-2xl cur-text" onClick={onEnterEditMode}>
          {/* 最外层贯穿的大竖线，已经去掉了 top/bottom 限制，直接用 full 撑开 */}
          <div className="absolute left-0 top-0 bottom-0 w-[2px] bg-border/50 rounded-full z-0 pointer-events-none" />
          <div className="pl-block relative z-10">
            {treeData.length === 0 ? (
              <div className="sans-note text-fg-3 py-text">点击此处开始输入...</div>
            ) : (
              treeData.map(renderNodeItem)
            )}
          </div>
        </div>
      )}
    </div>
  );
}