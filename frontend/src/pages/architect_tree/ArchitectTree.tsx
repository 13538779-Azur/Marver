// 架构树容器（纯显示层，逻辑由 useAssetRebuild 提供）
import { useState } from "react";
import { Folder, FolderOpen, File, Sigma, ChevronRight, ChevronDown } from "lucide-react";
import { MarverLogo } from "@/components/MarverLogo";

import { SetAs, LightSlot } from "@/widgets";
import type { AssetRebuildTreeNodeData } from "@/types/typesAssetRebuild";
import type { AssetRebuildViewData } from "@/hooks/useActiveTask";
// 函数节点：唯一判据是节点本身带契约（后端把 __contract__ 同步进树后才为真）
const ROOT_LABEL = "Marver";

const isFunctionNode = (node: AssetRebuildTreeNodeData) =>
  Boolean((node as any).contract ?? (node as any).slot);


function getFilesInDir(node: AssetRebuildTreeNodeData): string[] {
  let files: string[] = [];
  if (node.type === "file" && node.path) files.push(node.path);
  else if (node.children) for (const c of node.children) files = files.concat(getFilesInDir(c));
  return files;
}

function TreeNode({ node, level = 0, taskData, onAction, getMenuOptions }: {
  node: AssetRebuildTreeNodeData; 
  level?: number; 
  taskData: AssetRebuildViewData;
  onAction: (path: string, action: string, node?: AssetRebuildTreeNodeData) => void;
  getMenuOptions: (path: string, isDirectory: boolean) => { value: string; label: string }[];
}) {
  const [expanded, setExpanded] = useState(level < 2);
  const currentState = node.path ? taskData[node.path] : undefined;
  const isModuleTarget = currentState?.level === "module";
  const filesInDir = getFilesInDir(node);
  const forceExpand = isModuleTarget || filesInDir.some(f => taskData[f]);
  const isExpanded = forceExpand ? true : expanded;

  const menuOptions = node.path ? getMenuOptions(node.path, node.type === "directory") : [];
  const lightConfig = currentState?.lightConfig;

  // 统一的高亮区包装（排除左侧缩进）
  const rightContent = (
    <div className="flex-1 min-w-0 relative flex items-stretch hover:bg-white/5 transition-colors">
      <div className="flex-1 min-w-0">
        <SetAs 
          options={menuOptions} 
          onSelect={(action) => { if (node.path) onAction(node.path, action, node); }} 
          disabled={!node.path || menuOptions.length === 0}
          activeClassName="bg-white/10"
        >
          {node.type === "file" ? (
            <div className="flex items-center gap-2 overflow-hidden py-1 pl-3 pr-8 min-h-[32px]">
              {isFunctionNode(node) ? (
                <Sigma className="w-3.5 h-3.5 text-primary shrink-0" />
              ) : (
                <File className="w-3.5 h-3.5 text-[#64748b] shrink-0" />
              )}
              <span className="text-sm font-mono text-[#94a3b8] truncate">{node.name}</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 overflow-hidden py-1 pl-1 pr-8 min-h-[32px]">
              <div className="w-5 flex items-center justify-center shrink-0">
                {isExpanded ? <ChevronDown className="w-3.5 h-3.5 text-[#475569]" /> : <ChevronRight className="w-3.5 h-3.5 text-[#475569]" />}
              </div>
              {level === 0
                ? <MarverLogo size={18} className="ml-0.5" />
                : isExpanded ? <FolderOpen className="icon shrink-0" /> : <Folder className="icon shrink-0" />}
              <span className="text-sm text-white truncate">{level === 0 ? ROOT_LABEL : node.name}</span>
              {isModuleTarget && <span className="text-[10px] text-[#475569] border border-[#475569] px-1 rounded ml-2 whitespace-nowrap">锁定</span>}
            </div>
          )}
        </SetAs>
      </div>

      {/* 状态灯绝对定位，完美垂直居中 */}
      {lightConfig && (
        <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center justify-center pointer-events-none">
          <LightSlot config={lightConfig} />
        </div>
      )}
    </div>
  );

  return (
    <div className="w-full flex flex-col">
      <div
        className={`relative flex items-stretch w-full rounded transition-colors min-h-[32px] ${node.type === "directory" && !forceExpand ? "cursor-pointer" : ""}`}
        onClick={() => { if (node.type === "directory" && !forceExpand) setExpanded(!expanded); }}
      >
        {/* 左侧缩进区：纯粹用来画线，永远透明 */}
        <div 
          className="relative shrink-0" 
          style={{ width: `${level * 20}px` }}
        >
           {level > 0 && <div className="absolute top-0 bottom-0 w-px bg-border/60" style={{ left: `${level * 20 - 6}px` }} />}
        </div>
        
        {/* 右侧高亮与内容区 */}
        {rightContent}
      </div>

      {/* 子节点递归 */}
      {node.type === "directory" && isExpanded && node.children && (
        <div className="flex flex-col w-full">
          {node.children.map((child, idx) => (
            <TreeNode key={idx} node={child} level={level + 1} taskData={taskData} onAction={onAction} getMenuOptions={getMenuOptions} />
          ))}
        </div>
      )}
    </div>
  );
}

export function ArchitectTree({
  treeData, taskData, onAction, getMenuOptions,
}: {
  treeData: AssetRebuildTreeNodeData | null;
  taskData: AssetRebuildViewData;
  onAction: (path: string, action: string, node?: AssetRebuildTreeNodeData) => void;
  getMenuOptions: (path: string, isDirectory: boolean) => { value: string; label: string }[];
}) {
  return (
    <div className="space-y-4">
      {!treeData && <div className="text-sm text-[#94a3b8]">暂无架构树</div>}
      {treeData && (
        <div className="border border-border rounded-lg bg-card p-4 overflow-x-auto relative">
          {/* 最左侧一根线贯穿，不断开 */}
          <div className="absolute left-[16px] top-4 bottom-4 w-px bg-border/60 z-0 pointer-events-none" />
          <div className="relative z-10">
            <TreeNode node={treeData} taskData={taskData} onAction={onAction} getMenuOptions={getMenuOptions} />
          </div>
        </div>
      )}
    </div>
  );
}