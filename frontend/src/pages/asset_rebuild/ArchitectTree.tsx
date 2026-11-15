// 架构树容器（纯显示层，逻辑由 useAssetRebuild 提供）
import { useState } from "react";
import {
  Folder,
  FolderOpen,
  FileCode2,
  ChevronRight,
  ChevronDown,
} from "lucide-react";
import { RefreshButton, SetAs, StateLight } from "@/components/widgets";
import type {
  AssetRebuildTreeNodeData,
  AssetRebuildTaskData,
} from "@/types/typesAssetRebuild";

function getFilesInDir(node: AssetRebuildTreeNodeData): string[] {
  let files: string[] = [];
  if (node.type === "file" && node.path) files.push(node.path);
  else if (node.children)
    for (const c of node.children) files = files.concat(getFilesInDir(c));
  return files;
}

function TreeNode({
  node,
  level = 0,
  taskData,
  onAction,
  getStateLight,
  getMenuOptions,
}: {
  node: AssetRebuildTreeNodeData;
  level?: number;
  taskData: AssetRebuildTaskData;
  onAction: (
    path: string,
    action: string,
    node?: AssetRebuildTreeNodeData,
  ) => void;
  getStateLight: (
    path: string,
  ) => { color: string; shape: "square" | "circle" } | null;
  getMenuOptions: (
    path: string,
    isDirectory: boolean,
  ) => { value: string; label: string }[];
}) {
  const [expanded, setExpanded] = useState(level < 2);
  const currentState = node.path ? taskData[node.path] : undefined;
  const isModuleTarget = currentState?.level === "module";
  const filesInDir = getFilesInDir(node);
  const forceExpand = isModuleTarget || filesInDir.some((f) => taskData[f]);
  const isExpanded = forceExpand ? true : expanded;

  const light = node.path ? getStateLight(node.path) : null;
  const menuOptions = node.path
    ? getMenuOptions(node.path, node.type === "directory")
    : [];

  const content =
    node.type === "file" ? (
      <div
        className="relative flex items-center py-1 hover:bg-white/5 rounded px-2 w-full"
        style={{ paddingLeft: `${level * 16 + 8}px`, paddingRight: "16px" }}
      >
        <div className="flex items-center gap-2 flex-1 overflow-hidden">
          <FileCode2 className="w-3.5 h-3.5 text-[#94a3b8] shrink-0" />
          <span className="text-sm font-mono text-[#94a3b8] truncate">
            {node.name}
          </span>
        </div>
        <div className="flex items-center justify-end shrink-0 gap-2">
          {light && (
            <StateLight color={light.color} shape={light.shape} size="md" />
          )}
        </div>
      </div>
    ) : (
      <div className="flex flex-col w-full">
        <div
          className={`flex items-center py-1 hover:bg-white/5 rounded px-2 select-none w-full ${forceExpand ? "cursor-default" : "cursor-pointer"}`}
          style={{ paddingLeft: `${level * 16}px`, paddingRight: "16px" }}
          onClick={(e) => {
            if (!forceExpand) setExpanded(!expanded);
          }}
        >
          <div className="flex items-center gap-2 flex-1 overflow-hidden">
            {isExpanded ? (
              <ChevronDown className="w-3.5 h-3.5 text-[#475569] shrink-0" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-[#475569] shrink-0" />
            )}
            {isExpanded ? (
              <FolderOpen className="w-4 h-4 text-[#79a1d4] shrink-0" />
            ) : (
              <Folder className="w-4 h-4 text-[#79a1d4] shrink-0" />
            )}
            <span className="text-sm text-white truncate">{node.name}</span>
            {isModuleTarget && (
              <span className="text-[10px] text-[#475569] border border-[#475569] px-1 rounded ml-2 whitespace-nowrap">
                锁定
              </span>
            )}
          </div>
          <div className="flex items-center justify-end shrink-0 gap-2">
            {light && (
              <StateLight color={light.color} shape={light.shape} size="md" />
            )}
          </div>
        </div>
        {isExpanded && node.children && (
          <div className="flex flex-col w-full">
            {node.children.map((child, idx) => (
              <TreeNode
                key={idx}
                node={child}
                level={level + 1}
                taskData={taskData}
                onAction={onAction}
                getStateLight={getStateLight}
                getMenuOptions={getMenuOptions}
              />
            ))}
          </div>
        )}
      </div>
    );

  return (
    <SetAs
      options={menuOptions}
      onSelect={(action) => {
        if (node.path) onAction(node.path, action, node);
      }}
      disabled={!node.path || menuOptions.length === 0}
      activeClassName="bg-white/10 rounded"
    >
      {content}
    </SetAs>
  );
}

export function ArchitectTree({
  treeData,
  taskData,
  loading,
  onRefresh,
  onAction,
  getStateLight,
  getMenuOptions,
}: {
  treeData: AssetRebuildTreeNodeData | null;
  taskData: AssetRebuildTaskData;
  loading: boolean;
  onRefresh: () => void;
  onAction: (
    path: string,
    action: string,
    node?: AssetRebuildTreeNodeData,
  ) => void;
  getStateLight: (
    path: string,
  ) => { color: string; shape: "square" | "circle" } | null;
  getMenuOptions: (
    path: string,
    isDirectory: boolean,
  ) => { value: string; label: string }[];
}) {
  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <RefreshButton loading={loading} onClick={onRefresh} />
      </div>
      {!treeData && !loading && (
        <div className="text-sm text-[#94a3b8]">暂无架构树</div>
      )}
      {treeData && (
        <div className="border border-border rounded-lg bg-card p-4 overflow-x-auto">
          <TreeNode
            node={treeData}
            taskData={taskData}
            onAction={onAction}
            getStateLight={getStateLight}
            getMenuOptions={getMenuOptions}
          />
        </div>
      )}
    </div>
  );
}
