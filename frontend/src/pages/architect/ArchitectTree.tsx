import { useState } from "react";
import { Folder, FolderOpen, File, SquareFunction, ChevronRight, ChevronDown, AlertTriangle } from "lucide-react";
import { MarverLogo } from "@/layouts/MarverLogo";
import { StatusBadge } from "@/widgets";
import type { AssetTreeNode } from "@/types/typesAssets";

// 架构树容器（纯显示层）
// 结构：directory → file → function / registry_problem（契约问题）
// 缩进原则：左边缘 = level*20；目录图标 = 缩进 + 4 + 槽20 + 间距8；文件不占槽、左内距 12，
//          因此文件图标与父目录图标同列（四级五级同理）
// 颜色：全部走令牌（fg-1/2/3、primary、warning、border、card），不出现十六进制

// 函数节点：唯一判据是节点本身带契约（后端把 contract 同步进树后才为真）
const ROOT_LABEL = "Marver";

const isFunctionNode = (node: AssetTreeNode) =>
  Boolean((node as any).contract ?? (node as any).slot);
const isProblemRoot = (node: AssetTreeNode) => (node as any).type === "problem_group";
const isProblemItem = (node: AssetTreeNode) => (node as any).type === "problem_item";
// 契约问题的组名由后端给「契约问题 N」，渲染层不加工
// 目录层只报数：子树内契约问题条数逐层回卷（同一棵树，不另算一份）
const countContract = (node: AssetTreeNode): number => {
  const p = (node as any).problems;
  if (!Array.isArray(p)) return 0;
  return p.filter((x: any) => typeof x === "object" && x && x.kind === "contract").length;
};
const contractUnder = (node: AssetTreeNode): number =>
  countContract(node) +
  ((node.children ?? []) as AssetTreeNode[]).reduce((n, c) => n + contractUnder(c), 0)
// 根节点只给总数：子树内全部问题条数（四支相加），目录层仍只数契约
const countAll = (node: AssetTreeNode): number => {
  const p = (node as any).problems;
  const own = Array.isArray(p) ? p.length : 0;
  return own + ((node.children ?? []) as AssetTreeNode[]).reduce((n, c) => n + countAll(c), 0);
};

// 后端口径：problems = [{ line, code, level, msg }]；渲染层只要一句话
const nodeProblems = (node: AssetTreeNode): string[] => {
  const p = (node as any).problems;
  if (!Array.isArray(p)) return [];
  return p.map((x: any) =>
    typeof x === "string" ? x : `${x.msg}${x.line ? `（第 ${x.line} 行）` : ""}`,
  );
};

/** 文件三行资料：职责 / not do / 技术债 */
function FileInfo({ node }: { node: AssetTreeNode }) {
  return (
    <span className="flex flex-col shrink-0 gap-micro py-micro ml-text">
      <span className="sans-body whitespace-nowrap">—— {node.role || "无"}</span>
      <span className="sans-body whitespace-nowrap">—— {node.not_do || "无"}</span>
      <span className="inline-flex items-center gap-micro sans-body whitespace-nowrap">
        ——
        <AlertTriangle className="w-3 h-3 text-warning shrink-0" />
        {node.debt || "无"}
      </span>
    </span>
  );
}

function TreeNode({ node, level = 0 }: {
  node: AssetTreeNode;
  level?: number;
}) {
  const isDir = node.type === "directory";
  const dirProblems = isDir ? (level === 0 ? countAll(node) : contractUnder(node)) : 0;
  const problemRoot = isProblemRoot(node);
  const problemItem = isProblemItem(node);
  const backendProblems = nodeProblems(node);
  const fnChildren = ((node as any).children ?? []).filter((c: any) => c.type === "function");
  const [expanded, setExpanded] = useState(!problemRoot && (level < 2 || fnChildren.length > 0));
  const isExpanded = expanded;
  const toggleable = node.type === "directory" || node.type === "file" || problemRoot;

  // 文件的职责 / 技术债：悬停显示，点击钉住，再点收起
  const isFile = node.type === "file";
  const [hover, setHover] = useState(false);
  const [pinned, setPinned] = useState(false);


  // 统一的高亮区包装（排除左侧缩进）
  const rightContent = (
    <div className="group flex-1 min-w-0 relative flex items-stretch hover:bg-card transition-colors">
      <div className="flex-1 min-w-0">
          {isFunctionNode(node) ? (
            <div className="flex items-center gap-text py-micro pl-md pr-2xl min-h-sm">
              <SquareFunction className="w-3.5 h-3.5 text-primary shrink-0" />
              <span className="text-sm font-mono text-primary truncate">{node.name}</span>
              {(node as any).slot && (
                <span className="text-[10px] text-fg-3 ml-micro whitespace-nowrap">{(node as any).slot}</span>
              )}
            </div>
          ) : node.type === "file" ? (
            <div className="flex items-start gap-text py-micro pl-md pr-2xl min-h-sm">
              {isFunctionNode(node) ? (
                <SquareFunction className="w-3.5 h-3.5 text-primary shrink-0" />
              ) : (
                <File className="w-3.5 h-3.5 text-fg-2 shrink-0" />
              )}
              <span className="relative min-w-0">
                <span data-name className="text-sm font-mono text-fg-2 truncate">{node.name}</span>
              </span>
              {fnChildren.length > 0 && (
                <span className="text-sm text-primary ml-micro mt-micro whitespace-nowrap">{fnChildren.length}</span>
              )}
              {backendProblems.length > 0 && (
                <span className="inline-flex items-center ml-micro mt-micro text-[10px]">
                  <StatusBadge icon={<AlertTriangle className="w-3 h-3" />} color="text-warning" label={`${backendProblems.length}`} />
                </span>
              )}
                          </div>
          ) : (
            <div className="flex items-center gap-text overflow-hidden py-micro pl-micro pr-2xl min-h-sm">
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
                <FolderOpen className="w-icon h-icon shrink-0 text-fg-1" />
              ) : (
                <Folder className="w-icon h-icon shrink-0 text-fg-1" />
              )}

              <span className={`text-sm truncate ${problemRoot ? "text-warning" : problemItem ? "text-xs font-mono text-fg-3" : "text-fg-1"}`}>
                {level === 0 ? ROOT_LABEL : node.name}
              </span>

              {dirProblems > 0 && (
                <span className="text-sm text-warning ml-micro whitespace-nowrap">{dirProblems}</span>
              )}
            </div>
          )}
      </div>
    </div>
  );

  return (
    <div className="w-full flex flex-col">
      <div
        className={`relative flex items-stretch w-full rounded-sm transition-colors min-h-sm ${toggleable ? "cur-pointer" : ""}`}
        onClick={() => {
          if (!toggleable) return;
          if (isFile) { setPinned(!pinned); return; }
          setExpanded(!expanded);
        }}
        onMouseEnter={() => { if (isFile) setHover(true); }}
        onMouseLeave={() => { if (isFile) setHover(false); }}
      >
        {/* 左侧缩进区：纯粹用来画线，永远透明 */}
        <div className="relative shrink-0" style={{ width: `${level * 20}px` }}>
          {level > 0 && <div className="absolute top-0 bottom-0 w-px bg-border" style={{ left: `${level * 20 - 6}px` }} />}
        </div>

        {/* 右侧高亮与内容区 */}
        {rightContent}

        {/* 三行资料：唯一渲染点，按行容器宽度 35% 定位 */}
        {(hover || pinned) && node.type === "file" && (
          <span className="absolute top-0" style={{ left: "35%" }}>
            <FileInfo node={node} />
          </span>
        )}

      </div>

      {/* 点击后：文件下方留 2 个空行占位，树整体下推 */}
      {pinned && (
        <div className="w-full" style={{ height: "calc(var(--row) * 2)" }} />
      )}

      {/* 子节点递归 */}
      {(node.type === "directory" || problemRoot || fnChildren.length > 0) && isExpanded && node.children && (
        <div className="flex flex-col w-full">
          {(node.children as any[]).map((child, idx) => (
            <TreeNode key={(child as any).path ?? (child as any).name ?? idx} node={child} level={level + 1} />
          ))}
        </div>
      )}
    </div>
  );
}

export function ArchitectTree({ treeData }: { treeData: AssetTreeNode | null }) {
  return (
    <div className="space-y-4">
      {!treeData && <div className="text-sm text-fg-3">暂无架构树</div>}
      {treeData && (
        <div className="border border-border rounded-lg bg-card p-block overflow-x-auto relative">
          <div className="absolute left-[16px] top-4 bottom-4 w-px bg-border z-0 pointer-events-none" />
          <div className="relative z-10">
            <TreeNode node={treeData} />
          </div>
        </div>
      )}
    </div>
  );
}
