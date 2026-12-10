import { ReactNode, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { IconButton, LightSlot, SetAs, SetAsOption, Textarea, TextInput } from "@/widgets";
import { Plus } from "lucide-react";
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
  notes?: Record<string, string>;
  onNoteChange?: (rawLine: string, v: string) => void;
  titleDone?: boolean;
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
  renderRight,
  notes,
  onNoteChange,
  titleDone
}: MarkdownTextProps) {

  const [titleEditing, setTitleEditing] = useState(false);
  const [titleDraft, setTitleDraft] = useState(title ?? "");
  const [noteEditing, setNoteEditing] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");

  /** 正文行数：内容行 + 1 个空行，下限 9 行 */
  const countRows = (nodes: MarkdownNode[]): number =>
    nodes.reduce((n, node) => n + 1 + countRows(node.children), 0);
  const displayRows = Math.max(9, countRows(treeData) + 1);
  const editRows = Math.max(9, draftText.split("\n").length + 1);

  const renderNodeItem = (node: MarkdownNode) => {
    const hasChildren = node.children.length > 0;
    const isExpanded = expandedNodes[node.id] !== false;
    const isActive = currentTaskLine === node.rawLine;

    const indentStep = 6;
    const paddingLeft = node.level > 0 ? node.level * indentStep : 0;

    // 文字区域（高亮只包裹这里）
    const isQuote = node.prefix === ">" || node.prefix === ">>";

    const textContent = (
      <div
        className={`flex items-center px-text pr-2xl cur-text w-full h-full ${size === "prose" ? "md-body-line" : "md-row"}`}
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
            <span className={`min-w-0 ${node.prefix === "#" ? "item-title" : "md-body-text"}`}>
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
        
        {/* 1. 左侧缩进区：只留空白，引导线统一由容器给 */}
        <div className="shrink-0" style={{ width: `${paddingLeft}px` }} />

        {/* 2. 折叠箭头：永远透明，不参与高亮 */}
        <div className="w-0 shrink-0 cur-pointer" onClick={(e) => hasChildren && onToggleExpand(node.id, e)} />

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
          <div
            className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-micro z-10"
            onClick={(e) => e.stopPropagation()}
          >
            <IconButton
              title={notes?.[node.rawLine] ? "修改备注" : "添加备注"}
              onClick={() => { setNoteDraft(notes?.[node.rawLine] ?? ""); setNoteEditing(node.rawLine); }}
            >
              <Plus className={`w-icon h-icon shrink-0 ${notes?.[node.rawLine] ? "text-fg-2" : "text-fg-3"}`} />
            </IconButton>
            {renderRight?.(node)}
          </div>
        </div>
      </div>
    );
    
    const noteText = notes?.[node.rawLine] ?? "";
    const noteRow = (noteEditing === node.rawLine || noteText) && (
      <div
        className={`flex items-center bg-card pl-text pr-2xl md-row ${noteEditing === node.rawLine ? "border border-border rounded-md" : "border-l-2 border-border/60"}`}
        style={{ marginLeft: `${paddingLeft + 16}px` }}
      >
        {noteEditing === node.rawLine ? (
          <div className="flex-1 min-w-0 mr-lg">
            <TextInput
              autoFocus
              value={noteDraft}
              onChange={setNoteDraft}
              onBlur={() => { onNoteChange?.(node.rawLine, noteDraft.trim()); setNoteEditing(null); }}
              className="md-body-text"
              placeholder="这一条的备注…"
            />
          </div>
        ) : (
          <span className="sans-note text-fg-3 truncate">{noteText}</span>
        )}
      </div>
    );

    return (
      <div key={node.id} className="w-full">
        {nodeRow}
        {noteRow}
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
          spellCheck={false}
          rows={editRows}
          className={`md-area w-full px-text py-0 border border-border rounded-md ${size === "prose" ? "md-area-prose sans-body" : "mono-main"}`}
        />
      </div>
    );
  };

  return (
    <div className="relative">
      {title !== undefined && (
        <div className="md-body-line flex items-center gap-text mb-text pr-text">
          {titleEditing ? (
            <div className="md-title flex-1 min-w-0">
              <TextInput
                autoFocus
                value={titleDraft}
                onChange={setTitleDraft}
                onBlur={() => {
                  setTitleEditing(false);
                  const v = titleDraft.trim();
                  if (v && v !== title) onTitleChange?.(v);
                }}
                className="item-title"
              />
            </div>
          ) : (
            <span
              className="item-title truncate min-w-0 flex-1 cur-text"
              onClick={() => { setTitleDraft(title ?? ""); setTitleEditing(true); }}
            >
              {title || "—"}
            </span>
          )}
          <div className="relative z-[75] shrink-0">
            <LightSlot
              config={{
                color: titleDone ? "hsl(var(--primary))" : "hsl(var(--fg-3))",
                shape: "circle",
                size: "xs",
              }}
            />
          </div>
        </div>
      )}
      {isEditing ? (
        renderEditArea()
      ) : (
        <div
          className="relative cur-text"
          style={{ minHeight: `calc(${displayRows} * var(--md-body-lh))` }}
          onClick={onEnterEditMode}
        >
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