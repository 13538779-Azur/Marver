import { ChevronRight, ChevronDown } from "lucide-react";
import { useMarkdownTree, MarkdownTreeNode } from "@/hooks/useMarkdownTree";
import { SetAs, SetAsOption } from "@/components/widgets";

interface MarkdownTreeEditorProps {
  value: string;
  onChange: (newValue: string) => void;
  activeTaskLine?: string;
  contextMenuOptions?: (node: MarkdownTreeNode) => SetAsOption[];
  onContextMenuSelect?: (action: string, node: MarkdownTreeNode) => void;
  onEditingChange?: (isEditing: boolean) => void;
}

export function MarkdownTreeEditor({
  value,
  onChange,
  activeTaskLine,
  contextMenuOptions,
  onContextMenuSelect,
  onEditingChange
}: MarkdownTreeEditorProps) {
  // 👈 所有逻辑统统交给底层的 Hook
  const {
    treeData,
    isEditing,
    draftText,
    setDraftText,
    expandedNodes,
    textareaRef,
    enterEditMode,
    handleBlur,
    toggleExpand
  } = useMarkdownTree(value, onChange, onEditingChange);

  const renderNode = (node: MarkdownTreeNode) => {
    const hasChildren = node.children.length > 0;
    const isExpanded = expandedNodes[node.id] !== false;
    const isActive = activeTaskLine === node.rawLine;

    const indentStep = 24;
    const paddingLeft = node.level > 0 ? node.level * indentStep : 0;
    const lineLeft = node.level > 0 ? (node.level * indentStep) - 8 : 0;

    const nodeContent = (
      <div className="relative w-full" style={{ paddingLeft: `${paddingLeft}px` }}>
        {node.level > 0 && (
          <div className="absolute top-0 bottom-0 w-px bg-border/40 z-10" style={{ left: `${lineLeft}px` }} />
        )}
        
        <div 
          className="flex items-start hover:bg-white/5 rounded cursor-text transition-colors w-full py-1.5"
          onClick={enterEditMode} // 👈 调用 Hook 的方法
        >
          <div className="w-5 h-5 flex items-center justify-center shrink-0 mt-0.5 cursor-pointer" onClick={(e) => hasChildren && toggleExpand(node.id, e)}>
            {hasChildren && (isExpanded ? <ChevronDown className="w-3.5 h-3.5 text-[#475569]" /> : <ChevronRight className="w-3.5 h-3.5 text-[#475569]" />)}
          </div>
          
          <div className="flex-1 text-sm leading-6 flex items-center justify-between">
            <div>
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
        </div>

        {hasChildren && isExpanded && (
          <div className="relative w-full">
            {node.children.map(renderNode)}
          </div>
        )}
      </div>
    );

    if (contextMenuOptions && onContextMenuSelect) {
      return (
        <SetAs
          key={node.id}
          options={contextMenuOptions(node)}
          onSelect={(action) => onContextMenuSelect(action, node)}
          isActive={isActive}
        >
          {nodeContent}
        </SetAs>
      );
    }
    return <div key={node.id}>{nodeContent}</div>;
  };

  const renderEditor = () => {
    const lineHeight = 32;
    return (
      <div className="relative w-full">
        <textarea
          ref={textareaRef} // 👈 来自 Hook
          value={draftText} // 👈 来自 Hook
          onChange={(e) => setDraftText(e.target.value)} // 👈 来自 Hook
          onBlur={handleBlur} // 👈 来自 Hook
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
        renderEditor()
      ) : (
        <div className="relative min-h-[200px] cursor-text">
          <div className="absolute left-0 top-2 bottom-2 w-[2px] bg-border/50 rounded-full z-20 pointer-events-none" />
          
          <div className="pl-4">
            {treeData.length === 0 ? (
              <div className="text-sm text-[#475569] py-8" onClick={enterEditMode}>点击此处开始输入...</div>
            ) : (
              treeData.map(renderNode)
            )}
          </div>
        </div>
      )}
    </div>
  );
}