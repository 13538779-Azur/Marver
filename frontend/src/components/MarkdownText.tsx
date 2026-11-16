import { ReactNode } from "react";
import { ChevronRight, ChevronDown } from "lucide-react";
import { SetAs, SetAsOption } from "@/components/widgets";
import type { MarkdownNode } from "@/hooks/useMarkdownText"; // 👈 统一从 use 引入类型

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
  renderRight
}: MarkdownTextProps) {

  // 👈 改名：renderNodeItem
  const renderNodeItem = (node: MarkdownNode) => {
    const hasChildren = node.children.length > 0;
    const isExpanded = expandedNodes[node.id] !== false;
    const isActive = activeTaskLine === node.rawLine;

    const indentStep = 24;
    const paddingLeft = node.level > 0 ? node.level * indentStep : 0;
    const lineLeft = node.level > 0 ? (node.level * indentStep) - 8 : 0;

    const nodeRow = (
      <div className="relative flex items-center w-full py-1.5 hover:bg-white/5 rounded cursor-text transition-colors">
        <div className="relative flex-1 min-w-0 flex items-start" style={{ paddingLeft: `${paddingLeft}px` }}>
          {node.level > 0 && (
            <div className="absolute top-0 bottom-0 w-px bg-border/40 z-10" style={{ left: `${lineLeft}px` }} />
          )}
          <div className="w-5 h-5 flex items-center justify-center shrink-0 mt-0.5 cursor-pointer" onClick={(e) => hasChildren && onToggleExpand(node.id, e)}>
            {hasChildren && (isExpanded ? <ChevronDown className="w-3.5 h-3.5 text-[#475569]" /> : <ChevronRight className="w-3.5 h-3.5 text-[#475569]" />)}
          </div>
          <div className="flex-1 text-sm leading-6 truncate pr-2" onClick={onEnterEditMode}>
            {node.level === 0 ? (
               <span className="text-white font-bold">{node.text}</span>
            ) : (
              <>
                {node.prefix && <span className="text-[#79a1d4] font-mono mr-1.5">{node.prefix}</span>}
                <span className="text-[#94a3b8]">{node.text}</span>
              </>
            )}
          </div>
        </div>

        {renderRight && (
          <div className="shrink-0 w-10 flex items-center justify-end pr-2">
            {renderRight(node)}
          </div>
        )}
      </div>
    );

    const wrappedRow = (contextMenuOptions && onContextMenuSelect) ? (
      <SetAs
        key={node.id}
        options={contextMenuOptions(node)}
        onSelect={(action) => onContextMenuSelect(action, node)}
        isActive={isActive}
      >
        {nodeRow}
      </SetAs>
    ) : (
      <div key={node.id}>{nodeRow}</div>
    );

    return (
      <div key={node.id} className="w-full">
        {wrappedRow}
        {hasChildren && isExpanded && (
          <div className="w-full">
            {node.children.map(renderNodeItem)}
          </div>
        )}
      </div>
    );
  };

  // 👈 改名：renderEditArea
  const renderEditArea = () => {
    const lineHeight = 32;
    return (
      <div className="relative w-full">
        <textarea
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
        <div className="relative min-h-[200px] cursor-text" onClick={(e) => { if (e.target === e.currentTarget) onEnterEditMode(); }}>
          <div className="absolute left-0 top-2 bottom-2 w-[2px] bg-border/50 rounded-full z-20 pointer-events-none" />
          <div className="pl-4">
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