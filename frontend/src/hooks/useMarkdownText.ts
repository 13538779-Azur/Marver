import { useState, useEffect, useRef, useMemo } from "react";

export interface MarkdownNode {
  id: string;          
  prefix: string;      
  text: string;        
  rawLine: string;     
  level: number;       
  children: MarkdownNode[];
}

export function useMarkdownText(
  value: string,
  onChange: (val: string) => void,
  onEditingChange?: (isEditing: boolean) => void
) {
  const treeData = useMemo(() => {
    if (!value) return [];
    const lines = value.split("\n");
    const rootNodes: MarkdownNode[] = [];
    const stack: { level: number; node: MarkdownNode }[] = [];
    let currentLevel = 1;

    lines.forEach((line, index) => {
      if (!line.trim()) return; 
      let prefix = "";
      let nodeText = line.trim();

      if (line.startsWith("# ")) {
        prefix = "#"; nodeText = line.substring(2); currentLevel = 0;
      } else if (/^\d+\.\s/.test(line)) {
        const match = line.match(/^(\d+\.)\s(.*)/);
        if (match) { prefix = match[1]; nodeText = match[2]; }
        currentLevel = 1;
      } else if (line.startsWith("- ") || line.startsWith("> ")) {
        prefix = line.substring(0, 1); nodeText = line.substring(2); currentLevel = 2;
      } else if (line.startsWith("-- ") || line.startsWith(">> ")) {
        prefix = line.substring(0, 2); nodeText = line.substring(3); currentLevel = 3;
      }

      const newNode: MarkdownNode = {
        id: `line-${index}`, prefix, text: nodeText.trim(), rawLine: line.trim(), level: currentLevel, children: [],
      };

      while (stack.length > 0 && stack[stack.length - 1].level >= currentLevel) {
        stack.pop();
      }

      if (stack.length === 0) {
        rootNodes.push(newNode);
      } else {
        stack[stack.length - 1].node.children.push(newNode);
      }

      stack.push({ level: currentLevel, node: newNode });
    });

    return rootNodes;
  }, [value]);

  const [isEditing, setIsEditing] = useState(false);
  const [draftText, setDraftText] = useState(value);
  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>({});
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!isEditing) setDraftText(value);
  }, [value, isEditing]);

  const enterEditMode = () => {
    if (!isEditing) {
      setIsEditing(true);
      onEditingChange?.(true);
    }
  };

  const handleBlur = () => {
    // 核心：只退出，不在这里做保存。用 setTimeout 避开 React 的渲染焦点冲突
    setTimeout(() => {
      setIsEditing(false);
      onEditingChange?.(false);
      if (draftText !== value) {
        onChange(draftText);
      }
    }, 100);
  };

  const toggleExpand = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedNodes(prev => ({ ...prev, [id]: !prev[id] }));
  };

  return {
    treeData,
    isEditing,
    draftText,
    setDraftText,
    expandedNodes,
    textareaRef,
    enterEditMode,
    handleBlur,
    toggleExpand,
  };
}