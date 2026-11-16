// 架构树容器（纯显示层，逻辑由 useAssetRebuild 提供）
import { useState } from "react";
import { Folder, FolderOpen, FileCode2, ChevronRight, ChevronDown } from "lucide-react";
import { SetAs, StateLight } from "@/components/widgets";
import type { AssetRebuildTreeNodeData, AssetRebuildTaskData } from "@/types/typesAssetRebuild";

function getFilesInDir(node: AssetRebuildTreeNodeData): string[] {
  let files: string[] = [];
  if (node.type === "file" && node.path) files.push(node.path);
  else if (node.children) for (const c of node.children) files = files.concat(getFilesInDir(c));
  return files;
}

function TreeNode({ node, level = 0, taskData, onAction, getMenuOptions, getLightConfig }: {
  node: AssetRebuildTreeNodeData; 
  level?: number; 
  taskData: AssetRebuildTaskData;
  onAction: (path: string, action: string, node?: AssetRebuildTreeNodeData) => void;
  getMenuOptions: (path: string, isDirectory: boolean) => { value: string; label: string }[];
  getLightConfig: (role?: string, status?: string) => { color: string, shape: any, size: any } | null;
}) {
  const [expanded, setExpanded] = useState(level < 2);
  const currentState = node.path ? taskData[node.path] : undefined;
  const isModuleTarget = currentState?.level === "module";
  const filesInDir = getFilesInDir(node);
  const forceExpand = isModuleTarget || filesInDir.some(f => taskData[f]);
  const isExpanded = forceExpand ? true : expanded;

  const menuOptions = node.path ? getMenuOptions(node.path, node.type === "directory") : [];
  
  const lightConfig = currentState ? getLightConfig(currentState.role, currentState.status) : null;

  const content = node.type === "file" ? (
    <div className="relative flex items-stretch w-full hover:bg-white/5 rounded transition-colors min-h-[32px]">
      {/* 左侧缩进和竖线 */}
      <div className="relative shrink-0" style={{ width: `${level * 24 + 8}px` }}>
         {level > 0 && <div className="absolute top-0 bottom-0 w-px bg-border/60" style={{ left: `${level * 24 - 8}px` }} />}
      </div>
      {/* 内容 */}
      <div className="flex items-center gap-2 flex-1 overflow-hidden py-1 pr-2">
        <FileCode2 className="w-3.5 h-3.5 text-[#94a3b8] shrink-0" />
        <span className="text-sm font-mono text-[#94a3b8] truncate">{node.name}</span>
      </div>
      <div className="flex items-center justify-end shrink-0 gap-2 pr-2">
        {lightConfig && <StateLight color={lightConfig.color} shape={lightConfig.shape} size={lightConfig.size} />}
      </div>
    </div>
  ) : (
    <div className="flex flex-col w-full">
      <div className={`relative flex items-stretch hover:bg-white/5 rounded transition-colors min-h-[32px] ${forceExpand ? "cursor-default" : "cursor-pointer"}`} onClick={() => { if (!forceExpand) setExpanded(!expanded); }}>
        {/* 左侧缩进和竖线 */}
        <div className="relative shrink-0" style={{ width: `${level * 24}px` }}>
           {level > 0 && <div className="absolute top-0 bottom-0 w-px bg-border/60" style={{ left: `${level * 24 - 8}px` }} />}
        </div>
        {/* 内容 */}
        <div className="flex items-center gap-2 flex-1 overflow-hidden py-1 pr-2">
          <div className="w-5 flex items-center justify-center shrink-0">
            {isExpanded ? <ChevronDown className="w-3.5 h-3.5 text-[#475569]" /> : <ChevronRight className="w-3.5 h-3.5 text-[#475569]" />}
          </div>
          {isExpanded ? <FolderOpen className="w-4 h-4 text-[#79a1d4] shrink-0" /> : <Folder className="w-4 h-4 text-[#79a1d4] shrink-0" />}
          <span className="text-sm text-white truncate">{node.name}</span>
          {isModuleTarget && <span className="text-[10px] text-[#475569] border border-[#475569] px-1 rounded ml-2 whitespace-nowrap">锁定</span>}
        </div>
        <div className="flex items-center justify-end shrink-0 gap-2 pr-2">
          {lightConfig && <StateLight color={lightConfig.color} shape={lightConfig.shape} size={lightConfig.size} />}
        </div>
      </div>
      {isExpanded && node.children && (
        <div className="flex flex-col w-full">
          {node.children.map((child, idx) => (
            <TreeNode key={idx} node={child} level={level + 1} taskData={taskData} onAction={onAction} getMenuOptions={getMenuOptions} getLightConfig={getLightConfig} />
          ))}
        </div>
      )}
    </div>
  );

  return (
    <SetAs 
      options={menuOptions} 
      onSelect={(action) => { if (node.path) onAction(node.path, action, node); }} 
      disabled={!node.path || menuOptions.length === 0}
      activeClassName="bg-white/10 rounded"
    >
      {content}
    </SetAs>
  );
}

export function ArchitectTree({
  treeData, taskData, onAction, getMenuOptions, getLightConfig,
}: {
  treeData: AssetRebuildTreeNodeData | null;
  taskData: AssetRebuildTaskData;
  onAction: (path: string, action: string, node?: AssetRebuildTreeNodeData) => void;
  getMenuOptions: (path: string, isDirectory: boolean) => { value: string; label: string }[];
  getLightConfig: (role?: string, status?: string) => { color: string, shape: any, size: any } | null;
}) {
  return (
    <div className="space-y-4">
      {!treeData && <div className="text-sm text-[#94a3b8]">暂无架构树</div>}
      {treeData && (
        <div className="border border-border rounded-lg bg-card p-4 overflow-x-auto relative">
          {/* 最左侧一根线贯穿，不断开 */}
          <div className="absolute left-[16px] top-4 bottom-4 w-px bg-border/60 z-0 pointer-events-none" />
          <div className="relative z-10">
            <TreeNode node={treeData} taskData={taskData} onAction={onAction} getMenuOptions={getMenuOptions} getLightConfig={getLightConfig} />
          </div>
        </div>
      )}
    </div>
  );
}