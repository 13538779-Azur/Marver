import { useState, useCallback } from "react";
import { serviceAssetRebuild } from "@/services/serviceAssetRebuild";
import { useToast } from "@/widgets";
import type {
  AssetRebuildTreeNodeData,
  AssetRebuildAsset
} from "@/types/typesAssetRebuild";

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

function filterTree(node: AssetRebuildTreeNodeData): AssetRebuildTreeNodeData | null {
  if (node.path && EXCLUDE_PATHS.includes(node.path)) {
    return null;
  }
  if (node.children) {
    const filteredChildren = node.children
      .map(filterTree)
      .filter((child): child is AssetRebuildTreeNodeData => child !== null);
    return { ...node, children: filteredChildren };
  }
  return node;
}

export function useAssetTrees() {
  const { showToast } = useToast();

  const [treeData, setTreeData] = useState<AssetRebuildTreeNodeData | null>(null);
  const [loadingTreeData, setLoadingTreeData] = useState(false);

  const [assetsData, setAssetsData] = useState<AssetRebuildAsset[]>([]);
  const [loadingAssetsData, setLoadingAssetsData] = useState(false);

  const fetchTree = useCallback(async () => {
    setLoadingTreeData(true);
    try {
      const d = await serviceAssetRebuild.fetchArchitectTree();
      if (d.status === "success") {
        const filteredData = filterTree(d.tree);
        setTreeData(filteredData);
      } else {
        showToast({ type: "error", title: "获取架构树失败", message: d.msg });
      }
    } catch (e: any) {
      showToast({ type: "error", title: "网络错误", message: e.message });
    } finally {
      setLoadingTreeData(false);
    }
  }, [showToast]);

  const fetchAssets = useCallback(async () => {
    setLoadingAssetsData(true);
    try {
      const d = await serviceAssetRebuild.scanAssets();
      if (d.status === "success") setAssetsData(d.assets);
      else showToast({ type: "error", title: "扫描失败", message: d.msg });
    } catch (e: any) {
      showToast({ type: "error", title: "网络错误", message: e.message });
    } finally {
      setLoadingAssetsData(false);
    }
  }, [showToast]);

  return {
    treeData,
    loadingTreeData,
    fetchTree,
    assetsData,
    loadingAssetsData,
    fetchAssets,
  };
}