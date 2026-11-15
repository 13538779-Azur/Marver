// src/hooks/useMarkdownTree.ts
import { useMemo } from "react";

export interface MarkdownTreeNode {
  id: string;          // 唯一标识，用于 React key 和右键定位
  prefix: string;      // 前缀，如 "1.", "a.", "-"
  text: string;        // 去掉前缀的正文
  rawLine: string;     // 原始整行文本（编辑态/设为任务时用）
  level: number;       // 层级，从 0 开始
  children: MarkdownTreeNode[];
}

export function useMarkdownTree(text: string) {
  const treeData = useMemo(() => {
    if (!text) return [];

    const lines = text.split("\n");
    const rootNodes: MarkdownTreeNode[] = [];
    // 栈：用于跟踪每一级的父节点，栈顶是当前行的直接父节点
    const stack: { level: number; node: MarkdownTreeNode }[] = [];

    lines.forEach((line, index) => {
      if (!line.trim()) return; // 忽略空行

      // 1. 计算缩进层级（1个缩进 = 2个空格，兼容 tab）
      const leadingSpaces = line.match(/^(\s*)/)?.[0].replace(/\t/g, "  ").length || 0;
      const level = Math.floor(leadingSpaces / 2);

      // 2. 解析前缀和正文
      const content = line.trim();
      // 匹配：数字. / 字母. / - / 纯文本
      const match = content.match(/^(\d+\.|[a-zA-Z]\.|-)\s*(.*)/);
      
      let prefix = "";
      let nodeText = content;
      if (match) {
        prefix = match[1];
        nodeText = match[2];
      }

      const newNode: MarkdownTreeNode = {
        id: `line-${index}`,
        prefix,
        text: nodeText,
        rawLine: content,
        level,
        children: [],
      };

      // 3. 根据层级挂载到树上
      while (stack.length > 0 && stack[stack.length - 1].level >= level) {
        stack.pop();
      }

      if (stack.length === 0) {
        // 没有更高级的父节点，作为根节点
        rootNodes.push(newNode);
      } else {
        // 挂载到父节点下
        stack[stack.length - 1].node.children.push(newNode);
      }

      // 当前节点入栈
      stack.push({ level, node: newNode });
    });

    return rootNodes;
  }, [text]);

  return { treeData };
}