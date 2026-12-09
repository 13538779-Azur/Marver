import { ReactNode, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { SetAs, SetAsOption, Textarea, TextInput } from "@/widgets";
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
    const isQuote = node.prefix === ">" || node.prefix === ">>";

    const textContent = (
      <div
        className={`flex items-center px-text pr-2xl cur-text w-full h-full ${size === "prose" ? "md-body-line" : "md-row"} ${isQuote ? "bg-card" : ""}`}
        onClick={onEnterEditMode}
      >
        {size === "prose" ? (
          <>
            {node.prefix === "-" && <span className="md-body-text text-fg-3 mr-text shrink-0">•</span>}
            {node.prefix === "--" && <span className="md-body-text text-fg-3 mr-text shrink-0">◦</span>}
            {node.prefix === ">>" && <span className="md-body-text text-fg-3 mr-text shrink-0">◦</span>}
            {isQuote && <span className="shrink-0 self-stretch w-px bg-border mr-text" />}
            {node.prefix && /^\d+\.$/.test(node.prefix) && (
              <span className="md-body-text text-fg-3 mr-text shrink-0">{node.prefix}</span>
            )}
            <span className={`md-body-text min-w-0 ${node.prefix === "#" ? "font-bold" : ""}`}>
              <ReactMarkdown remarkPlugins={[remarkGfm]} components={{ p: "span" }}>
                {node.text}
              </ReactMarkdown>
            </span>
          </>
        ) : node.level === 0 ? (
          <span className="subtitle truncate">{node.text}</span>
        ) : (
          <>
            {node.prefix && <span className="mono-faint mr-text shrink-0">{node.prefix}</span>}
            <span className="mono-main truncate">{node.text}</span>
          </>
        )}
      </div>
    );

    const nodeRow = (
      <div className={`relative flex items-stretch w-full transition-colors ${size === "prose" ? "md-body-line" : "md-row"}`}>
        
        {/* 1. 左侧缩进区：纯粹用来画线，永远透明 */}
        <div className="relative shrink-0" style={{ width: `${paddingLeft}px` }}>
           {node.level > 0 && (
             <div className="absolute top-0 bottom-0 w-px bg-border/60" style={{ left: `${lineLeft}px` }} />
           )}
        </div>

        {/* 2. 折叠箭头：永远透明，不参与高亮 */}
        <div className="w-5 shrink-0 cur-pointer" onClick={(e) => hasChildren && onToggleExpand(node.id, e)} />

        {/* 3. 高亮区：铺满右侧剩余全部空间 */}
        <div className="flex-1 min-w-0 relative flex items-stretch hover transition-colors border-b border-border/50">
          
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
    return (
      <div className="relative w-full">
        <Textarea
          autoFocus
          value={draftText}
          onChange={onDraftTextChange}
          onBlur={onBlur}
          rows={15}
          spellCheck={false}
          className={`md-area w-full px-text py-0 minh-md-body border border-border rounded-md ${size === "prose" ? "md-area-prose sans-body" : "mono-main"}`}
        />
      </div>
    );
  };

  return (
    <div className="relative">
      {title !== undefined && (
        titleEditing ? (
          <div className="md-title w-3/4 mb-text">
            <TextInput
              autoFocus
              value={titleDraft}
              onChange={setTitleDraft}
              onBlur={() => {
                setTitleEditing(false);
                const v = titleDraft.trim();
                if (v && v !== title) onTitleChange?.(v);
              }}
              className="sans-main"
            />
          </div>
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
        <div className="relative minh-md-body cur-text" onClick={onEnterEditMode}>
          {/* 最外层贯穿的大竖线，已经去掉了 top/bottom 限制，直接用 full 撑开 */}
          <div className="absolute left-0 top-0 bottom-0 w-[2px] bg-border/50 rounded-full z-0 pointer-events-none" />
          <div className="pl-block relative z-10">
            {treeData.map(renderNodeItem)}
          </div>
        </div>
      )}
    </div>
  );
}