import { useState, useEffect, useRef, useMemo } from "react";

export interface MarkdownTreeNode {
  id: string;          
  prefix: string;      
  text: string;        
  rawLine: string;     
  level: number;       
  children: MarkdownTreeNode[];
}

export function useMarkdownTree(
  value: string,
  onChange: (val: string) => void,
  onEditingChange?: (isEditing: boolean) => void
) {
  // ===== 1. 文本解析逻辑 (纯计算) =====
  const treeData = useMemo(() => {
    if (!value) return [];

    const lines = value.split("\n");
    const rootNodes: MarkdownTreeNode[] = [];
    const stack: { level: number; node: MarkdownTreeNode }[] = [];

    let currentLevel = 1;

    lines.forEach((line, index) => {
      if (!line.trim()) return; 

      let prefix = "";
      let nodeText = line.trim();

      if (line.startsWith("# ")) {
        prefix = "#";
        nodeText = line.substring(2);
        currentLevel = 0;
      } else if (/^\d+\.\s/.test(line)) {
        const match = line.match(/^(\d+\.)\s(.*)/);
        if (match) { prefix = match[1]; nodeText = match[2]; }
        currentLevel = 1;
      } else if (line.startsWith("- ") || line.startsWith("> ")) {
        prefix = line.substring(0, 1);
        nodeText = line.substring(2);
        currentLevel = 2;
      } else if (line.startsWith("-- ") || line.startsWith(">> ")) {
        prefix = line.substring(0, 2);
        nodeText = line.substring(3);
        currentLevel = 3;
      }

      const newNode: MarkdownTreeNode = {
        id: `line-${index}`,
        prefix,
        text: nodeText.trim(),
        rawLine: line.trim(),
        level: currentLevel,
        children: [],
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

  // ===== 2. UI 状态管理 =====
  const [isEditing, setIsEditing] = useState(false);
  const [draftText, setDraftText] = useState(value);
  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>({});
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // 同步外部传入的值
  useEffect(() => {
    if (!isEditing) setDraftText(value);
  }, [value, isEditing]);

  // 编辑态聚焦
  useEffect(() => {
    if (isEditing && textareaRef.current) {
      textareaRef.current.focus();
      const len = textareaRef.current.value.length;
      textareaRef.current.setSelectionRange(len, len);
    }
  }, [isEditing]);

  // ===== 3. 暴露的方法 =====
  const enterEditMode = () => {
    if (!isEditing) {
      setIsEditing(true);
      onEditingChange?.(true);
    }
  };

  const handleBlur = () => {
    setIsEditing(false);
    onEditingChange?.(false);
    if (draftText !== value) {
      onChange(draftText);
    }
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