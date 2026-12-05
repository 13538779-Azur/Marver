/**
 * 架构树数据（architect_tree 页私有）
 * 唯一职责：拉取遍历结果并做前端展示过滤
 */
import { useState, useCallback, useEffect } from "react";
import { serviceArchitectTree } from "@/services/serviceArchitectTree";
import { useToast } from "@/widgets";
import type { AssetRebuildSummary, AssetRebuildTreeNodeData } from "@/types/typesAssetRebuild";

// 前端硬编码过滤名单（路径相对根目录）
const EXCLUDE_PATHS = [
  "frontend/package-lock.json",
  "frontend/package.json",
  "frontend/postcss.config.js",
  "frontend/tailwind.config.ts",
  "frontend/tsconfig.json",
  "frontend/vite.config.ts",
  "frontend/vitest.config.ts",
  "docs"
];

function filterTree(node?: AssetRebuildTreeNodeData | null): AssetRebuildTreeNodeData | null {
  if (!node) return null;
  if (node.path && EXCLUDE_PATHS.includes(node.path)) return null;
  if (node.children) {
    const filteredChildren = node.children
      .map(filterTree)
      .filter((child): child is AssetRebuildTreeNodeData => child !== null);
    return { ...node, children: filteredChildren };
  }
  return node;
}

export function useArchitectTree() {
  const { showToast } = useToast();
  const [treeData, setTreeData] = useState<AssetRebuildTreeNodeData | null>(null);
  const [loadingTreeData, setLoadingTreeData] = useState(false);
  const [summary, setSummary] = useState<AssetRebuildSummary | null>(null);

  const fetchTree = useCallback(async () => {
    setLoadingTreeData(true);
    try {
      const d = await serviceArchitectTree.fetchTree();
      if (d.status === "success") {
        const snap = d.snapshot || {};
        if (!snap.tree) {
          showToast({ type: "failed", title: "架构树快照为空", message: "请点刷新重跑扫描" });
          return;
        }
        setTreeData(filterTree(snap.tree));
        setSummary(snap.summary || null);
      } else {
        showToast({ type: "failed", title: "获取架构树失败", message: d.msg });
      }
    } catch (e: any) {
      showToast({ type: "failed", title: "网络错误", message: e.message });
    } finally {
      setLoadingTreeData(false);
    }
  }, [showToast]);

  const rebuildTree = useCallback(async () => {
    setLoadingTreeData(true);
    try {
      const d = await serviceArchitectTree.rebuild();
      if (d?.status && d.status !== "success") {
        showToast({ type: "failed", title: "刷新失败", message: d.msg });
        return;
      }
      const snap = d?.snapshot;
      if (snap?.tree) {
        setTreeData(filterTree(snap.tree));
        setSummary(snap.summary || null);
      } else {
        await fetchTree();
      }
    } catch (e: any) {
      showToast({ type: "failed", title: "刷新失败", message: e.message });
    } finally {
      setLoadingTreeData(false);
    }
  }, [fetchTree, showToast]);

  useEffect(() => { void fetchTree(); }, [fetchTree]);

  return { treeData, summary, loadingTreeData, fetchTree, rebuildTree };
}
