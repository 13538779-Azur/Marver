import { useState, useEffect, useRef } from "react";
import { ChevronRight, ChevronDown } from "lucide-react";
import { useMarkdownTree, MarkdownTreeNode } from "@/hooks/useMarkdownTree";
import { SetAs, SetAsOption } from "@/components/widgets";

interface MarkdownTreeEditorProps {
  value: string;
  onChange: (newValue: string) => void;
  activeTaskLine?: string;
  contextMenuOptions?: (node: MarkdownTreeNode) => SetAsOption[];
  onContextMenuSelect?: (action: string, node: MarkdownTreeNode) => void;
  onEditingChange?: (isEditing: boolean) => void; // 👈 新增回调
}

export function MarkdownTreeEditor({
  value,
  onChange,
  activeTaskLine,
  contextMenuOptions,
  onContextMenuSelect,
  onEditingChange
}: MarkdownTreeEditorProps) {
  const { treeData } = useMarkdownTree(value);
  const [isEditing, setIsEditing] = useState(false);
  const [draftText, setDraftText] = useState(value);
  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>({});
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!isEditing) setDraftText(value);
  }, [value, isEditing]);

  useEffect(() => {
    if (isEditing && textareaRef.current) {
      textareaRef.current.focus();
      const len = textareaRef.current.value.length;
      textareaRef.current.setSelectionRange(len, len);
    }
  }, [isEditing]);

  // 封装进入编辑态，确保通知外层
  const enterEditMode = () => {
    if (!isEditing) {
      setIsEditing(true);
      onEditingChange?.(true);
    }
  };

  const toggleExpand = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedNodes(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const handleBlur = () => {
    setIsEditing(false);
    onEditingChange?.(false); // 👈 退出时通知外层
    if (draftText !== value) {
      onChange(draftText);
    }
  };

  const renderNode = (node: MarkdownTreeNode) => {
    const hasChildren = node.children.length > 0;
    const isExpanded = expandedNodes[node.id] !== false;
    const isActive = activeTaskLine === node.rawLine;

    const indentStep = 24;
    const paddingLeft = node.level > 0 ? node.level * indentStep : 0;
    const lineLeft = node.level > 0 ? (node.level * indentStep) - 8 : 0;

    const nodeContent = (
      <div className="relative group w-full">
        {node.level > 0 && (
          <div className="absolute top-0 bottom-0 w-px bg-border/40" style={{ left: `${lineLeft}px` }} />
        )}
        
        <div 
          className="flex items-start py-1.5 hover:bg-white/5 rounded cursor-text transition-colors w-full"
          style={{ paddingLeft: `${paddingLeft}px` }}
          onClick={enterEditMode} // 👈 改为统一入口
        >
          <div className="w-5 h-5 flex items-center justify-center shrink-0 mt-0.5 cursor-pointer" onClick={(e) => hasChildren && toggleExpand(node.id, e)}>
            {hasChildren && (isExpanded ? <ChevronDown className="w-3.5 h-3.5 text-[#475569]" /> : <ChevronRight className="w-3.5 h-3.5 text-[#475569]" />)}
          </div>
          
          <div className="flex-1 text-sm leading-6 flex justify-between items-center">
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
          ref={textareaRef}
          value={draftText}
          onChange={(e) => setDraftText(e.target.value)}
          onBlur={handleBlur}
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
        <div 
          className="relative min-h-[200px] cursor-text"
          onClick={(e) => { if (e.target === e.currentTarget) enterEditMode(); }} // 👈 改为统一入口
        >
          <div className="absolute left-0 top-2 bottom-2 w-[2px] bg-border/50 rounded-full" />
          <div className="pl-4">
            {treeData.length === 0 ? (
              <div className="text-sm text-[#475569] py-8">点击此处开始输入...</div>
            ) : (
              treeData.map(renderNode)
            )}
          </div>
        </div>
      )}
    </div>
  );
}