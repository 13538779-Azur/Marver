// 架构树容器（纯显示层）
// 结构：directory → file → function / registry_problem（契约问题）
// 缩进原则：左边缘 = level*20；目录图标 = 缩进 + 4 + 槽20 + 间距8；文件不占槽、左内距 12，
//          因此文件图标与父目录图标同列（四级五级同理）
// 颜色：全部走令牌（fg-1/2/3、primary、warning、border、card），不出现十六进制
import { useState } from "react";
import { Folder, FolderOpen, File, SquareFunction, ChevronRight, ChevronDown, AlertTriangle } from "lucide-react";
import { MarverLogo } from "@/components/MarverLogo";
import { SetAs, LightSlot, StatusBadge } from "@/widgets";
import type { AssetRebuildTreeNodeData } from "@/types/typesAssetRebuild";
import type { AssetRebuildViewData } from "@/hooks/useActiveTask";
import type { FrontendProblemData, FileProblem } from "@/pages/architect_tree/useFrontendProblem";

// 函数节点：唯一判据是节点本身带契约（后端把 contract 同步进树后才为真）
const ROOT_LABEL = "Marver";

const isFunctionNode = (node: AssetRebuildTreeNodeData) =>
  Boolean((node as any).contract ?? (node as any).slot);
const isProblemRoot = (node: AssetRebuildTreeNodeData) => ["registry_problem", "frontend_problem"].includes((node as any).type);
const isProblemItem = (node: AssetRebuildTreeNodeData) => ["registry_problem_item", "frontend_problem_item"].includes((node as any).type);

const nodeProblems = (node: AssetRebuildTreeNodeData): string[] => {
  const p = (node as any).problems;
  return Array.isArray(p) ? p : [];
};

// 前端问题按 path 落到文件节点：明细行形如 ":131 ui-specter:color"
const frontLines = (node: AssetRebuildTreeNodeData, front?: Map<string, FileProblem>): string[] => {
  if (!front || node.type !== "file" || !node.path) return [];
  const f = front.get(node.path);
  return f ? f.lines.map((l) => `:${l.line} ${l.rule}`) : [];
};

function getFilesInDir(node: AssetRebuildTreeNodeData): string[] {
  let files: string[] = [];
  if (node.type === "file" && node.path) files.push(node.path);
  else if (node.children) for (const c of node.children) files = files.concat(getFilesInDir(c));
  return files;
}

function TreeNode({ node, level = 0, taskData, onAction, getMenuOptions, front }: {
  node: AssetRebuildTreeNodeData;
  level?: number;
  taskData: AssetRebuildViewData;
  onAction: (path: string, action: string, node?: AssetRebuildTreeNodeData) => void;
  getMenuOptions: (path: string, isDirectory: boolean) => { value: string; label: string }[];
  front?: Map<string, FileProblem>;
}) {
  const problemRoot = isProblemRoot(node);
  const problemItem = isProblemItem(node);
  const problems = [...nodeProblems(node), ...frontLines(node, front)];
  const fnChildren = ((node as any).children ?? []).filter((c: any) => c.type === "function");
  const [expanded, setExpanded] = useState((node as any).type === "frontend_problem" || (!problemRoot && (level < 2 || fnChildren.length > 0)));
  const currentState = node.path ? taskData[node.path] : undefined;
  const isModuleTarget = currentState?.level === "module";
  const filesInDir = getFilesInDir(node);
  const forceExpand = !problemRoot && (isModuleTarget || filesInDir.some(f => taskData[f]));
  const isExpanded = forceExpand ? true : expanded;
  const toggleable = (node.type === "directory" || node.type === "file" || problemRoot) && !forceExpand;

  const menuOptions = node.path ? getMenuOptions(node.path, node.type === "directory") : [];
  const lightConfig = problemRoot || problemItem ? undefined : currentState?.lightConfig;

  // 统一的高亮区包装（排除左侧缩进）
  const rightContent = (
    <div className="group flex-1 min-w-0 relative flex items-stretch hover:bg-card transition-colors">
      <div className="flex-1 min-w-0">
        <SetAs
          options={menuOptions}
          onSelect={(action) => { if (node.path) onAction(node.path, action, node); }}
          disabled={!node.path || menuOptions.length === 0}
          activeClassName="bg-card"
        >
          {isFunctionNode(node) ? (
            <div className="flex items-center gap-2 overflow-hidden py-1 pl-3 pr-8 min-h-[32px]">
              <SquareFunction className="w-3.5 h-3.5 text-primary shrink-0" />
              <span className="text-sm font-mono text-primary truncate">{node.name}</span>
              {(node as any).slot && (
                <span className="text-[10px] text-fg-3 ml-1 whitespace-nowrap">{(node as any).slot}</span>
              )}
            </div>
          ) : node.type === "file" ? (
            <div className="flex items-center gap-2 overflow-hidden py-1 pl-3 pr-8 min-h-[32px]">
              {isFunctionNode(node) ? (
                <SquareFunction className="w-3.5 h-3.5 text-primary shrink-0" />
              ) : (
                <File className="w-3.5 h-3.5 text-fg-2 shrink-0" />
              )}
              <span className="text-sm font-mono text-fg-2 truncate">{node.name}</span>
              {fnChildren.length > 0 && (
                <span className="text-sm text-primary ml-1 whitespace-nowrap">{fnChildren.length}</span>
              )}
              {problems.length > 0 && (
                <span className="inline-flex items-center ml-1 text-[10px]">
                  <StatusBadge
                    icon={<AlertTriangle className="w-3 h-3" />}
                    color="text-warning"
                    label={`${problems.length}`}
                  />
                </span>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2 overflow-hidden py-1 pl-1 pr-8 min-h-[32px]">
              <div className="w-5 flex items-center justify-center shrink-0">
                {problemItem ? null : isExpanded ? <ChevronDown className="w-3.5 h-3.5 text-fg-3" /> : <ChevronRight className="w-3.5 h-3.5 text-fg-3" />}
              </div>

              {problemRoot ? (
                <AlertTriangle className="w-3.5 h-3.5 text-warning shrink-0" />
              ) : problemItem ? (
                <span className="w-1 h-1 rounded-full bg-warning shrink-0" />
              ) : level === 0 ? (
                <MarverLogo size={18} className="ml-0.5" />
              ) : isExpanded ? (
                <FolderOpen className="icon shrink-0 text-fg-1" />
              ) : (
                <Folder className="icon shrink-0 text-fg-1" />
              )}

              <span className={`text-sm truncate ${problemRoot ? "text-warning" : problemItem ? "text-xs font-mono text-fg-3" : "text-fg-1"}`}>
                {level === 0 ? ROOT_LABEL : node.name}
              </span>

              {isModuleTarget && (
                <span className="text-[10px] text-fg-3 border border-border px-1 rounded ml-2 whitespace-nowrap">锁定</span>
              )}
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

      {/* 悬停浮层：该文件自己的问题明细 */}
      {problems.length > 0 && (
        <div className="hidden group-hover:block absolute left-0 top-full mt-1 z-50 max-w-[720px] rounded border border-warning bg-card p-2 shadow-lg">
          {problems.map((p, i) => (
            <div key={i} className="text-xs font-mono text-warning whitespace-nowrap">{p}</div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="w-full flex flex-col">
      <div
        className={`relative flex items-stretch w-full rounded transition-colors min-h-[32px] ${toggleable ? "cursor-pointer" : ""}`}
        onClick={() => { if (toggleable) setExpanded(!expanded); }}
      >
        {/* 左侧缩进区：纯粹用来画线，永远透明 */}
        <div className="relative shrink-0" style={{ width: `${level * 20}px` }}>
          {level > 0 && <div className="absolute top-0 bottom-0 w-px bg-border" style={{ left: `${level * 20 - 6}px` }} />}
        </div>

        {/* 右侧高亮与内容区 */}
        {rightContent}
      </div>

      {/* 子节点递归 */}
      {(node.type === "directory" || problemRoot || fnChildren.length > 0) && isExpanded && node.children && (
        <div className="flex flex-col w-full">
          {(node.children as any[]).map((child, idx) => (
            <TreeNode key={idx} node={child} level={level + 1} taskData={taskData} onAction={onAction} getMenuOptions={getMenuOptions} front={front} />
          ))}
        </div>
      )}
    </div>
  );
}

export function ArchitectTree({
  treeData, taskData, onAction, getMenuOptions, problem,
}: {
  treeData: AssetRebuildTreeNodeData | null;
  taskData: AssetRebuildViewData;
  onAction: (path: string, action: string, node?: AssetRebuildTreeNodeData) => void;
  getMenuOptions: (path: string, isDirectory: boolean) => { value: string; label: string }[];
  problem?: FrontendProblemData | null;
}) {
  const front = problem?.byFile;

  // 树头合成节点：前端问题 → vite / rules / 未挂载（渲染层生成，不进 architect.json）
  const frontRoot = problem
    ? ({
        name: `前端问题 ${problem.total}`,
        type: "frontend_problem",
        children: [
          { name: `vite ${problem.vite}`, type: "frontend_problem_item" },
          { name: `rules ${problem.rules}`, type: "frontend_problem_item" },
          ...(problem.unmounted ? [{ name: `未挂载 ${problem.unmounted}`, type: "frontend_problem_item" }] : []),
        ],
      } as any)
    : null;

  const merged = frontRoot && treeData
    ? ({ ...treeData, children: [frontRoot, ...((treeData as any).children ?? [])] } as AssetRebuildTreeNodeData)
    : treeData;

  return (
    <div className="space-y-4">
      {!merged && <div className="text-sm text-fg-3">暂无架构树</div>}
      {merged && (
        <div className="border border-border rounded-lg bg-card p-4 overflow-x-auto relative">
          <div className="absolute left-[16px] top-4 bottom-4 w-px bg-border z-0 pointer-events-none" />
          <div className="relative z-10">
            <TreeNode node={merged} taskData={taskData} onAction={onAction} getMenuOptions={getMenuOptions} front={front} />
          </div>
        </div>
      )}
    </div>
  );
}
