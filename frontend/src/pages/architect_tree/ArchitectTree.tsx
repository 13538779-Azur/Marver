// 架构树容器（纯显示层，逻辑由 useActiveTask / useTaskBoard 提供）
// 节点类型：directory（目录）→ file（文件）→ function（函数）/ registry_problem（契约问题）
import { useState } from "react";
import { Folder, FolderOpen, File, Sigma, ChevronRight, ChevronDown, AlertTriangle } from "lucide-react";
import { MarverLogo } from "@/components/MarverLogo";
import { SetAs, LightSlot } from "@/widgets";
import type { AssetRebuildTreeNodeData } from "@/types/typesAssetRebuild";
import type { AssetRebuildViewData } from "@/hooks/useActiveTask";

const ROOT_LABEL = "Marver";

const isFunction = (n: AssetRebuildTreeNodeData) => (n as any).type === "function";
const isNodeFunc = (n: AssetRebuildTreeNodeData) => Boolean((n as any).is_node);
const isProblemRoot = (n: AssetRebuildTreeNodeData) => (n as any).type === "registry_problem";
const isProblemItem = (n: AssetRebuildTreeNodeData) => (n as any).type === "registry_problem_item";
const hasChildren = (n: AssetRebuildTreeNodeData) =>
  !isFunction(n) && ((n.children as any[] | undefined)?.length ?? 0) > 0;

const nodeProblems = (n: AssetRebuildTreeNodeData): string[] => {
  const p = (n as any).problems;
  return Array.isArray(p) ? p : [];
};

function getFilesInDir(node: AssetRebuildTreeNodeData): string[] {
  let files: string[] = [];
  if (!isFunction(node) && node.path) files.push(node.path);
  for (const c of (node.children as any[] | undefined) ?? []) files = files.concat(getFilesInDir(c));
  return files;
}

function TreeNode({ node, level = 0, taskData, onAction, getMenuOptions }: {
  node: AssetRebuildTreeNodeData;
  level?: number;
  taskData: AssetRebuildViewData;
  onAction: (path: string, action: string, node?: AssetRebuildTreeNodeData) => void;
  getMenuOptions: (path: string, isDirectory: boolean) => { value: string; label: string }[];
}) {
  const fn = isFunction(node);
  const problemRoot = isProblemRoot(node);
  const problemItem = isProblemItem(node);
  const problems = nodeProblems(node);
  const expandable = hasChildren(node);
  const autoOpenFile = !fn && node.type === "file" && ((node.children as any[]) ?? []).some(c => isNodeFunc(c));
  // 契约问题默认收起：条数可能很多，展开是人为动作
  const [expanded, setExpanded] = useState(level < 2 && !problemRoot);

  const currentState = node.path ? taskData[node.path] : undefined;
  const isModuleTarget = currentState?.level === "module";
  const forceExpand = !problemRoot && (isModuleTarget || getFilesInDir(node).some(f => taskData[f]));
  const isExpanded = forceExpand ? true : expanded;
  const clickable = expandable && !forceExpand;

  const menuOptions = node.path ? getMenuOptions(node.path, node.type === "directory") : [];
  const lightConfig = problemRoot || problemItem ? undefined : currentState?.lightConfig;

  const Chevron = () =>
    isExpanded ? <ChevronDown className="w-3.5 h-3.5 text-muted-foreground/60" /> : <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/60" />;

  const labelClass = () => {
    if (problemRoot) return "truncate text-sm text-warning";
    if (problemItem) return "truncate text-xs font-mono text-muted-foreground";
    if (node.type === "directory") return "truncate text-sm text-foreground";
    return "truncate text-sm font-mono text-muted-foreground";
  };

  const label = (
    <span className={labelClass()} title={problemItem ? node.name : undefined}>
      {level === 0 ? ROOT_LABEL : node.name}
    </span>
  );

  const icon = () => {
    if (problemRoot) return <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-warning" />;
    if (problemItem) return <span className="w-1 h-1 rounded-full bg-warning/70 shrink-0" />;
    if (fn) {
      return <Sigma className={`w-3.5 h-3.5 shrink-0 ${isNodeFunc(node) ? "text-primary" : "text-muted-foreground/70"}`} />;
    }
    if (node.type === "file") return <File className="w-3.5 h-3.5 text-muted-foreground/70 shrink-0" />;
    if (level === 0) return <MarverLogo size={18} className="ml-0.5" />;
    return isExpanded ? <FolderOpen className="icon shrink-0" /> : <Folder className="icon shrink-0" />;
  };

  return (
    <div className="w-full flex flex-col">
      <div
        className={`group relative flex items-stretch w-full rounded transition-colors min-h-[32px] ${clickable ? "cursor-pointer" : ""}`}
        onClick={() => { if (clickable) setExpanded(!expanded); }}
      >
        {/* 左侧缩进区：只画层级线，永远透明 */}
        <div className="relative shrink-0" style={{ width: `${level * 20}px` }}>
          {level > 0 && <div className="absolute top-0 bottom-0 w-px bg-border/60" style={{ left: `${level * 20 - 6}px` }} />}
        </div>

        {/* 右侧内容区：高亮只包内容，不包含缩进 */}
        <div className="flex-1 min-w-0 relative flex items-stretch hover:bg-foreground/5 transition-colors">
          <div className="flex-1 min-w-0">
            <SetAs
              options={menuOptions}
              onSelect={(action) => { if (node.path && !fn) onAction(node.path, action, node); }}
              disabled={!node.path || fn || menuOptions.length === 0}
              activeClassName="bg-foreground/10"
            >
              <div className="flex items-center gap-2 overflow-hidden py-1 pl-1 pr-8 min-h-[32px]">
                <div className="w-5 flex items-center justify-center shrink-0">
                  {expandable ? <Chevron /> : null}
                </div>
                {icon()}
                {label}
                {isModuleTarget && (
                  <span className="text-[10px] text-muted-foreground/60 border border-muted-foreground/40 px-1 rounded ml-2 whitespace-nowrap">锁定</span>
                )}
                {fn && isNodeFunc(node) && (
                  <span className="text-[10px] text-primary/70 border border-primary/40 px-1 rounded ml-1 whitespace-nowrap">
                    {(node as any).slot}
                  </span>
                )}
                {problems.length > 0 && (
                  <span className="text-[10px] text-warning border border-warning/40 px-1 rounded ml-1 whitespace-nowrap">
                    ⚠ {problems.length}
                  </span>
                )}
              </div>
            </SetAs>
          </div>

          {lightConfig && (
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center justify-center pointer-events-none">
              <LightSlot config={lightConfig} />
            </div>
          )}

          {/* 悬停浮层：该文件自己的问题明细 */}
          {problems.length > 0 && (
            <div className="hidden group-hover:block absolute left-0 top-full mt-1 z-50 max-w-[720px] rounded border border-warning/40 bg-card p-2 shadow-lg">
              {problems.map((p, i) => (
                <div key={i} className="text-xs font-mono text-warning/90 whitespace-nowrap">{p}</div>
              ))}
            </div>
          )}
        </div>
      </div>

      {expandable && isExpanded && (
        <div className="flex flex-col w-full">
          {((node.children as any[]) ?? []).map((child, idx) => (
            <TreeNode
              key={idx}
              node={child}
              level={level + 1}
              taskData={taskData}
              onAction={onAction}
              getMenuOptions={getMenuOptions}
            />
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
      {!treeData && <div className="text-sm text-muted-foreground">暂无架构树</div>}
      {treeData && (
        <div className="border border-border rounded-lg bg-card p-4 overflow-x-auto relative">
          <div className="absolute left-[16px] top-4 bottom-4 w-px bg-border/60 z-0 pointer-events-none" />
          <div className="relative z-10">
            <TreeNode node={treeData} taskData={taskData} onAction={onAction} getMenuOptions={getMenuOptions} />
          </div>
        </div>
      )}
    </div>
  );
}
