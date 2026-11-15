import { useMemo } from "react";

export interface MarkdownTreeNode {
  id: string;          
  prefix: string;      
  text: string;        
  rawLine: string;     
  level: number;       
  children: MarkdownTreeNode[];
}

export function useMarkdownTree(text: string) {
  const treeData = useMemo(() => {
    if (!text) return [];

    const lines = text.split("\n");
    const rootNodes: MarkdownTreeNode[] = [];
    const stack: { level: number; node: MarkdownTreeNode }[] = [];

    // 默认层级为 1
    let currentLevel = 1;

    lines.forEach((line, index) => {
      if (!line.trim()) return; 

      let prefix = "";
      let nodeText = line.trim();

      // 1. 识别前缀，决定当前行的层级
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
      } else {
        // 纯文本，继承上一行解析出来的层级
      }

      const newNode: MarkdownTreeNode = {
        id: `line-${index}`,
        prefix,
        text: nodeText.trim(),
        rawLine: line.trim(),
        level: currentLevel,
        children: [],
      };

      // 2. 根据层级挂载到树上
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
  }, [text]);

  return { treeData };
}