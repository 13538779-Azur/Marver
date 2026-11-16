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
  // ===== 1. 文本解析逻辑 =====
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

  // ===== 2. 状态与 Ref =====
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

  // ===== 3. 动作控制 =====
  const enterEditMode = () => {
    if (!isEditing) {
      setIsEditing(true);
      onEditingChange?.(true);
    }
  };

  const exitEditMode = () => {
    if (!isEditing) return;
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

  // ===== 4. 核心：监听全局点击，判断是否失焦 =====
  useEffect(() => {
    if (!isEditing) return;

    const handleClickOutside = (event: MouseEvent) => {
      // 如果点击的不是 textarea 区域，则退出编辑
      if (textareaRef.current && !textareaRef.current.contains(event.target as Node)) {
        exitEditMode();
      }
    };

    // 使用 mousedown 确保在点击瞬间就判断，避免 click 的延迟
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isEditing, draftText, value]); // 依赖 draftText 和 value 以便拿到最新值执行 exit

  return {
    treeData,
    isEditing,
    draftText,
    setDraftText,
    expandedNodes,
    textareaRef,
    enterEditMode,
    handleBlur: exitEditMode, // 暴露出去让原生 onBlur 也能用
    toggleExpand,
  };
}