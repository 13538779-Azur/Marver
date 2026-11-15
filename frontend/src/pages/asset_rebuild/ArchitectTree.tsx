// 架构树容器（物理填充：数据本地占位，动作暂不接后端）
import { useMemo, useState } from "react";
import { Folder, FolderOpen, FileCode2, ChevronRight, ChevronDown } from "lucide-react";
import { Dropdown, DropdownOption, RefreshButton } from "@/components/widgets";

export type TreeNodeData = { name: string; type: "directory" | "file"; children?: TreeNodeData[]; path?: string; };
export type TaskState = { role: "main" | "related"; level: "file" | "module"; status: "modifying" | "hung" | "smoking" | "done"; group_id?: string; };
export type TaskData = Record<string, TaskState>;

function getFilesInDir(node: TreeNodeData): string[] {
  let files: string[] = [];
  if (node.type === "file" && node.path) files.push(node.path);
  else if (node.children) for (const c of node.children) files = files.concat(getFilesInDir(c));
  return files;
}

function TreeNode({ node, level = 0, taskData, activeMenuPath, setActiveMenuPath, onAction }: {
  node: TreeNodeData; level?: number; taskData: TaskData; activeMenuPath: string | null;
  setActiveMenuPath: (p: string | null) => void;
  onAction: (path: string, action: string, node?: TreeNodeData) => void;
}) {
  const [expanded, setExpanded] = useState(level < 2);
  const currentState = node.path ? taskData[node.path] : undefined;
  const isModuleTarget = currentState?.level === "module";
  const filesInDir = useMemo(() => node.type === "directory" ? getFilesInDir(node) : [], [node]);
  const forceExpand = isModuleTarget || filesInDir.some(f => taskData[f]);
  const isExpanded = forceExpand ? true : expanded;

  const activeMainKey = Object.keys(taskData).find(k => taskData[k].role === "main" && taskData[k].status === "modifying");
  const activeMain = activeMainKey ? taskData[activeMainKey] : null;

  const getIcon = () => {
    if (!currentState) return null;
    const isMain = currentState.role === "main";
    let bg = "";
    if (currentState.status === "hung") bg = "bg-purple-500";
    else if (currentState.status === "modifying") bg = currentState.level === "file" ? "bg-orange-500" : "bg-red-500";
    else if (currentState.status === "smoking") bg = currentState.level === "file" ? "bg-blue-500" : "bg-green-500";
    if (!bg) return null;
    return <span className={`inline-block w-2.5 h-2.5 shrink-0 ${bg} ${isMain ? "rounded-none" : "rounded-full"}`} />;
  };

  const getMenuOptions = (): DropdownOption[] => {
    if (!currentState) {
      if (node.type === "directory") return [{ value: activeMain ? "related_module" : "main_module", label: activeMain ? "设为关联(模块)" : "设为主(模块)" }];
      if (activeMain) return [{ value: activeMain.level === "file" ? "related_file" : "related_module", label: activeMain.level === "file" ? "设为关联(文件)" : "设为关联(模块)" }];
      return [{ value: "main_file", label: "设为主(文件)" }, { value: "main_module", label: "设为主(模块)" }];
    }
    if (currentState.role === "main") {
      if (currentState.status === "modifying") return [{ value: "smoke", label: "切为待冒烟" }, { value: "hung", label: "挂起" }];
      if (currentState.status === "smoking") return [{ value: "done", label: "完成并归档" }];
      if (currentState.status === "hung") return [{ value: "smoke", label: "恢复并切为待冒烟" }];
    }
    if (currentState.role === "related") return [{ value: "cancel_related", label: "取消关联" }];
    return [];
  };

  const isActive = activeMenuPath === node.path;

  if (node.type === "file") {
    return (
      <div className="relative flex items-center py-1 hover:bg-white/5 rounded px-2 w-full" style={{ paddingLeft: `${level * 16 + 8}px`, paddingRight: '16px' }}>
        <div className="flex items-center gap-2 cursor-pointer flex-1 overflow-hidden" onClick={(e) => { e.stopPropagation(); setActiveMenuPath(isActive ? null : (node.path || null)); }}>
          <FileCode2 className="w-3.5 h-3.5 text-[#94a3b8] shrink-0" />
          <span className="text-sm font-mono text-[#94a3b8] truncate">{node.name}</span>
        </div>
        <div className="flex items-center justify-end shrink-0 gap-2">
          {isActive && node.path && getMenuOptions().length > 0 && (
            <div className="w-36" onClick={(e) => e.stopPropagation()}>
              <Dropdown value="" placeholder="操作..." options={getMenuOptions()} onChange={(action) => { onAction(node.path!, action, node); setActiveMenuPath(null); }} className="h-6" />
            </div>
          )}
          {getIcon()}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col w-full">
      <div className={`flex items-center py-1 hover:bg-white/5 rounded px-2 select-none w-full ${forceExpand ? "cursor-default" : "cursor-pointer"}`} style={{ paddingLeft: `${level * 16}px`, paddingRight: '16px' }} onClick={(e) => { e.stopPropagation(); if (!forceExpand) setExpanded(!expanded); setActiveMenuPath(isActive ? null : (node.path || null)); }}>
        <div className="flex items-center gap-2 flex-1 overflow-hidden">
          {isExpanded ? <ChevronDown className="w-3.5 h-3.5 text-[#475569] shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 text-[#475569] shrink-0" />}
          {isExpanded ? <FolderOpen className="w-4 h-4 text-[#79a1d4] shrink-0" /> : <Folder className="w-4 h-4 text-[#79a1d4] shrink-0" />}
          <span className="text-sm text-white truncate">{node.name}</span>
          {isModuleTarget && <span className="text-[10px] text-[#475569] border border-[#475569] px-1 rounded ml-2 whitespace-nowrap">锁定</span>}
        </div>
        <div className="flex items-center justify-end shrink-0 gap-2">
          {isActive && node.path && getMenuOptions().length > 0 && (
            <div className="w-36" onClick={(e) => e.stopPropagation()}>
              <Dropdown value="" placeholder="操作..." options={getMenuOptions()} onChange={(action) => { onAction(node.path!, action, node); setActiveMenuPath(null); }} className="h-6" />
            </div>
          )}
          {getIcon()}
        </div>
      </div>
      {isExpanded && node.children && (
        <div className="flex flex-col w-full">
          {node.children.map((child, idx) => (
            <TreeNode key={idx} node={child} level={level + 1} taskData={taskData} activeMenuPath={activeMenuPath} setActiveMenuPath={setActiveMenuPath} onAction={onAction} />
          ))}
        </div>
      )}
    </div>
  );
}

export function ArchitectTree() {
  const [treeData] = useState<TreeNodeData | null>(null);
  const [taskData] = useState<TaskData>({});
  const [activeMenuPath, setActiveMenuPath] = useState<string | null>(null);

  const handleAction = (_path: string, _action: string, _node?: TreeNodeData) => {
    // TODO: 接后端状态机
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <RefreshButton loading={false} onClick={() => { /* TODO */ }} />
      </div>
      {!treeData && <div className="text-sm text-[#94a3b8]">暂无架构树（待接入）</div>}
      {treeData && (
        <div className="border border-border rounded-lg bg-card p-4 overflow-x-auto" onClick={() => setActiveMenuPath(null)}>
          <TreeNode node={treeData} taskData={taskData} activeMenuPath={activeMenuPath} setActiveMenuPath={setActiveMenuPath} onAction={handleAction} />
        </div>
      )}
    </div>
  );
}
