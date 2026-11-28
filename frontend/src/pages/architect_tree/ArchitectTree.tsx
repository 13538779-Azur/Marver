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
import type { AssetRebuildViewData } from "@/hooks/useCurrentTask";
import { countUnder, listOf } from "@/pages/architect_tree/useFrontendProblem";
import type { FrontendProblemData, FileProblem } from "@/pages/architect_tree/useFrontendProblem";

// 函数节点：唯一判据是节点本身带契约（后端把 contract 同步进树后才为真）
const ROOT_LABEL = "Marver";

const isFunctionNode = (node: AssetRebuildTreeNodeData) =>
  Boolean((node as any).contract ?? (node as any).slot);
const isProblemRoot = (node: AssetRebuildTreeNodeData) => ["registry_problem", "frontend_problem"].includes((node as any).type);
const isProblemItem = (node: AssetRebuildTreeNodeData) => ["registry_problem_item", "frontend_problem_item"].includes((node as any).type);
const isProblemGroup = (node: AssetRebuildTreeNodeData) => (node as any).type === "frontend_problem_group";
// 契约问题的后端名带计数括号（契约问题（21）），渲染层统一成 契约问题 21
// 目录层只报数：子树内契约问题条数逐层回卷（同一棵树，不另算一份）
const contractUnder = (node: AssetRebuildTreeNodeData): number =>
  nodeProblems(node).length +
  ((node.children ?? []) as AssetRebuildTreeNodeData[]).reduce((n, c) => n + contractUnder(c), 0);

const displayName = (node: AssetRebuildTreeNodeData): string =>
  (node as any).type === "registry_problem"
    ? node.name.replace(/（\s*(\d+)\s*）/g, " $1").trim()
    : node.name;

const nodeProblems = (node: AssetRebuildTreeNodeData): string[] => {
  const p = (node as any).problems;
  return Array.isArray(p) ? p : [];
};

// 前端问题按 path 落到文件节点：文件上只显示 问题 + 出现的行数
const frontOf = (node: AssetRebuildTreeNodeData, front?: Map<string, FileProblem>): FileProblem | null => {
  if (!front || node.type !== "file" || !node.path) return null;
  return front.get(node.path) ?? null;
};

function getFilesInDir(node: AssetRebuildTreeNodeData): string[] {
  let files: string[] = [];
  if (node.type === "file" && node.path) files.push(node.path);
  else if (node.children) for (const c of node.children) files = files.concat(getFilesInDir(c));
  return files;
}

function TreeNode({ node, level = 0, taskData, onAction, getMenuOptions, problem }: {
  node: AssetRebuildTreeNodeData;
  level?: number;
  taskData: AssetRebuildViewData;
  onAction: (path: string, action: string, node?: AssetRebuildTreeNodeData) => void;
  getMenuOptions: (path: string, isDirectory: boolean) => { value: string; label: string }[];
  problem?: FrontendProblemData | null;
}) {
  const front = problem?.byFile;
  const isDir = node.type === "directory";
  const dirContract = isDir ? contractUnder(node) : 0;
  const dirFront = isDir && node.path ? countUnder(problem ?? null, node.path) : 0;
  const problemRoot = isProblemRoot(node);
  const problemGroup = isProblemGroup(node);
  const problemItem = isProblemItem(node);
  const backendProblems = nodeProblems(node);
  const fp = frontOf(node, front);
  const frontHits = fp ? fp.hits.map((h) => `${h.rule} · ${h.lines.join(", ")}`) : [];
  const hasProblems = backendProblems.length + frontHits.length > 0;
  const fnChildren = ((node as any).children ?? []).filter((c: any) => c.type === "function");
  const [expanded, setExpanded] = useState(!problemRoot && !problemGroup && (level < 2 || fnChildren.length > 0));
  const currentState = node.path ? taskData[node.path] : undefined;
  const isModuleTarget = currentState?.level === "module";
  const filesInDir = getFilesInDir(node);
  const forceExpand = !problemRoot && (isModuleTarget || filesInDir.some(f => taskData[f]));
  const isExpanded = (node as any).type === "registry_problem" ? expanded : forceExpand ? true : expanded;
  const toggleable = (node.type === "directory" || node.type === "file" || problemRoot || problemGroup) && !forceExpand;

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
              {backendProblems.length > 0 && (
                <span className="inline-flex items-center ml-1 text-[10px]">
                  <StatusBadge icon={<AlertTriangle className="w-3 h-3" />} color="text-warning" label={`${backendProblems.length}`} />
                </span>
              )}
              {frontHits.length > 0 && (
                <span className="inline-flex items-center ml-1 text-[10px]">
                  <StatusBadge icon={<AlertTriangle className="w-3 h-3" />} color="text-warning" label={`${fp?.count ?? 0}`} />
                </span>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2 overflow-hidden py-1 pl-1 pr-8 min-h-[32px]">
              <div className="w-5 flex items-center justify-center shrink-0">
                {problemItem ? null : isExpanded ? <ChevronDown className="w-3.5 h-3.5 text-fg-3" /> : <ChevronRight className="w-3.5 h-3.5 text-fg-3" />}
              </div>

              {problemRoot || problemGroup ? (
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

              <span className={`text-sm truncate ${problemRoot || problemGroup ? "text-warning" : problemItem ? "text-xs font-mono text-fg-3" : "text-fg-1"}`}>
                {level === 0 ? ROOT_LABEL : displayName(node)}
              </span>

              {dirContract > 0 && (
                <span className="text-sm text-warning ml-1 whitespace-nowrap">{dirContract}</span>
              )}
              {dirFront > 0 && (
                <span className="text-sm text-warning ml-1 whitespace-nowrap">{dirFront}</span>
              )}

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
      {hasProblems && (
        <div className="hidden group-hover:block absolute left-0 top-full mt-1 z-50 max-w-[720px] rounded border border-border bg-card p-2 shadow-lg space-y-0.5">
          {backendProblems.map((p, i) => (
            <div key={`c${i}`} className="text-xs font-mono text-warning whitespace-nowrap">{p}</div>
          ))}
          {frontHits.map((p, i) => (
            <div key={`f${i}`} className="text-xs font-mono text-warning whitespace-nowrap">{p}</div>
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
      {(node.type === "directory" || problemRoot || problemGroup || fnChildren.length > 0) && isExpanded && node.children && (
        <div className="flex flex-col w-full">
          {(node.children as any[]).map((child, idx) => (
            <TreeNode key={(child as any).path ?? (child as any).name ?? idx} node={child} level={level + 1} taskData={taskData} onAction={onAction} getMenuOptions={getMenuOptions} problem={problem} />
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
  // 树头合成节点：前端问题 → vite / rules / other，每组挂清单（渲染层生成，不进 architect.json）
  const groupNode = (key: "vite" | "rules" | "other", label: string, n: number) => ({
    name: `${label} ${n}`,
    type: "frontend_problem_group",
    children: listOf(problem, key).map((e) => ({
      name: e.path != null && e.line != null ? `${e.path}: ${e.line}: ${e.rule}` : `${e.frame}｜${e.rule}`,
      type: "frontend_problem_item",
    })),
  });

  const frontRoot = problem
    ? ({
        name: `前端问题 ${problem.total}`,
        type: "frontend_problem",
        children: [
          groupNode("vite", "vite", problem.vite),
          groupNode("rules", "rules", problem.rules),
          groupNode("other", "other", problem.other),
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
            <TreeNode node={merged} taskData={taskData} onAction={onAction} getMenuOptions={getMenuOptions} problem={problem} />
          </div>
        </div>
      )}
    </div>
  );
}
