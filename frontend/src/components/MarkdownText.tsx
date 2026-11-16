import { ReactNode } from "react";
import { ChevronRight, ChevronDown } from "lucide-react";
import { SetAs, SetAsOption } from "@/components/widgets";
import type { MarkdownNode } from "@/hooks/useMarkdownText";

interface MarkdownTextProps {
  treeData: MarkdownNode[];
  isEditing: boolean;
  draftText: string;
  expandedNodes: Record<string, boolean>;
  activeTaskLine?: string;

  onEnterEditMode: () => void;
  onDraftTextChange: (val: string) => void;
  onBlur: () => void;
  onToggleExpand: (id: string, e: React.MouseEvent) => void;
  
  contextMenuOptions?: (node: MarkdownNode) => SetAsOption[];
  onContextMenuSelect?: (action: string, node: MarkdownNode) => void;
  renderRight?: (node: MarkdownNode) => ReactNode;
  textareaRef?: React.RefObject<HTMLTextAreaElement>;
}

export function MarkdownText({
  treeData,
  isEditing,
  draftText,
  expandedNodes,
  activeTaskLine,
  onEnterEditMode,
  onDraftTextChange,
  onBlur,
  onToggleExpand,
  contextMenuOptions,
  onContextMenuSelect,
  renderRight,
  textareaRef
}: MarkdownTextProps) {

  const renderNodeItem = (node: MarkdownNode) => {
    const hasChildren = node.children.length > 0;
    const isExpanded = expandedNodes[node.id] !== false;
    const isActive = activeTaskLine === node.rawLine;

    const indentStep = 24;
    const paddingLeft = node.level > 0 ? node.level * indentStep : 0;
    const lineLeft = node.level > 0 ? (node.level * indentStep) - 8 : 0;

    // 文字区域（高亮只包裹这里）
    const textContent = (
      <div className="flex items-center px-2 pr-8 cursor-text w-full h-full min-h-[32px]" onClick={onEnterEditMode}>
        {node.level === 0 ? (
           <span className="text-white font-bold truncate">{node.text}</span>
        ) : (
          <>
            {node.prefix && <span className="text-[#79a1d4] font-mono mr-1.5 shrink-0">{node.prefix}</span>}
            <span className="text-[#94a3b8] truncate">{node.text}</span>
          </>
        )}
      </div>
    );

    const nodeRow = (
      <div className="relative flex items-stretch w-full transition-colors min-h-[32px]">
        
        {/* 1. 左侧缩进区：纯粹用来画线，永远透明 */}
        <div className="relative shrink-0" style={{ width: `${paddingLeft}px` }}>
           {node.level > 0 && (
             <div className="absolute top-0 bottom-0 w-px bg-border/60" style={{ left: `${lineLeft}px` }} />
           )}
        </div>

        {/* 2. 折叠箭头：永远透明，不参与高亮 */}
        <div className="flex items-center justify-center w-5 shrink-0 cursor-pointer" onClick={(e) => hasChildren && onToggleExpand(node.id, e)}>
          {hasChildren && (isExpanded ? <ChevronDown className="w-3.5 h-3.5 text-[#475569]" /> : <ChevronRight className="w-3.5 h-3.5 text-[#475569]" />)}
        </div>

        {/* 3. 高亮区：铺满右侧剩余全部空间 */}
        <div className="flex-1 min-w-0 relative flex items-stretch hover:bg-white/5 transition-colors">
          
          {/* SetAs 负责选中态背景，完全撑满 */}
          <div className="flex-1 min-w-0">
            {contextMenuOptions && onContextMenuSelect ? (
              <SetAs
                key={node.id}
                options={contextMenuOptions(node)}
                onSelect={(action) => onContextMenuSelect(action, node)}
                isActive={isActive}
                activeClassName="bg-[#2a2d35]" // 直角块，无需 rounded
              >
                {textContent}
              </SetAs>
            ) : (
              textContent
            )}
          </div>

          {/* 4. 状态灯：绝对定位叠加在最右侧，不占位、不打断背景 */}
          {renderRight && (
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center justify-center pointer-events-none">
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
    const lineHeight = 32;
    return (
      <div className="relative w-full">
        <textarea
          ref={textareaRef}
          autoFocus
          value={draftText}
          onChange={(e) => onDraftTextChange(e.target.value)}
          onBlur={onBlur}
          spellCheck={false}
          className="w-full bg-transparent p-4 text-sm font-mono text-[#e2e8f0] outline-none resize-none focus:ring-0"
          style={{
            lineHeight: `${lineHeight}px`,
            minHeight: `${9 * lineHeight + 32}px`,
            backgroundImage: `repeating-linear-gradient(transparent, transparent ${lineHeight - 1}px, rgba(255,255,255,0.08) ${lineHeight - 1}px, rgba(255,255,255,0.08) ${lineHeight}px)`,
            backgroundAttachment: "local",
            backgroundOrigin: "content-box",
          }}
        />
      </div>
    );
  };

  return (
    <div className="relative py-2">
      {isEditing ? (
        renderEditArea()
      ) : (
        <div className="relative min-h-[200px] cursor-text" onClick={onEnterEditMode}>
          {/* 最外层贯穿的大竖线，已经去掉了 top/bottom 限制，直接用 full 撑开 */}
          <div className="absolute left-0 top-0 bottom-0 w-[2px] bg-border/50 rounded-full z-0 pointer-events-none" />
          <div className="pl-4 relative z-10">
            {treeData.length === 0 ? (
              <div className="text-sm text-[#475569] py-8">点击此处开始输入...</div>
            ) : (
              treeData.map(renderNodeItem)
            )}
          </div>
        </div>
      )}
    </div>
  );
}