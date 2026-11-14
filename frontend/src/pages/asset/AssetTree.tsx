import { useMemo, useState } from "react";
import { Folder, FolderOpen, FileCode2, ChevronRight, ChevronDown } from "lucide-react";
import { Dropdown, DropdownOption } from "@/components/widgets";

export type TreeNodeData = { name: string; type: "directory" | "file"; children?: TreeNodeData[]; path?: string; };
export type TaskState = { role: "main" | "related"; level: "file" | "module"; status: "modifying" | "hung" | "smoking" | "done"; group_id?: string; };
export type TaskData = Record<string, TaskState>;

function getFilesInDir(node: TreeNodeData): string[] {
  let files: string[] = [];
  if (node.type === "file" && node.path) {
    files.push(node.path);
  } else if (node.children) {
    for (const child of node.children) {
      files = files.concat(getFilesInDir(child));
    }
  }
  return files;
}

export function TreeNode({ 
  node, level = 0, taskData, activeMenuPath, setActiveMenuPath, onAction
}: { 
  node: TreeNodeData; level?: number; taskData: TaskData; activeMenuPath: string | null;
  setActiveMenuPath: (path: string | null) => void;
  onAction: (path: string, action: string, node?: TreeNodeData) => void;
}) {
  const [expanded, setExpanded] = useState(level < 2);
  const currentState = node.path ? taskData[node.path] : undefined;
  const isModuleTarget = currentState?.level === "module";
  
  const filesInDir = useMemo(() => node.type === "directory" ? getFilesInDir(node) : [], [node]);
  const hasActiveChild = filesInDir.some(f => taskData[f]);
  const forceExpand = isModuleTarget || hasActiveChild;
  const isExpanded = forceExpand ? true : expanded;

  const activeMainKey = Object.keys(taskData).find(k => taskData[k].role === "main" && taskData[k].status === "modifying");
  const activeMain = activeMainKey ? taskData[activeMainKey] : null;

  const getIcon = () => {
    if (!currentState) return null;
    const isMain = currentState.role === "main";
    const isMod = currentState.status === "modifying";
    const isSmoke = currentState.status === "smoking";
    const isHung = currentState.status === "hung";
    let bgClass = "";
    if (isHung) bgClass = "bg-purple-500";
    else if (isMod) bgClass = currentState.level === "file" ? "bg-orange-500" : "bg-red-500";
    else if (isSmoke) bgClass = currentState.level === "file" ? "bg-blue-500" : "bg-green-500";
    if (!bgClass) return null;
    return <span className={`inline-block w-2.5 h-2.5 shrink-0 ${bgClass} ${isMain ? "rounded-none" : "rounded-full"}`} />;
  };

  const getMenuOptions = (): DropdownOption[] => {
    if (!currentState) {
      if (node.type === "directory") {
        if (activeMain) return [{ value: "related_module", label: "设为关联(模块)" }];
        return [{ value: "main_module", label: "设为主(模块)" }];
      } else {
        if (activeMain) return [{ value: activeMain.level === "file" ? "related_file" : "related_module", label: activeMain.level === "file" ? "设为关联(文件)" : "设为关联(模块)" }];
        else return [{ value: "main_file", label: "设为主(文件)" }, { value: "main_module", label: "设为主(模块)" }];
      }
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
      <div className="relative flex items-center py-1 hover:bg-white/5 rounded px-2 group w-full" style={{ paddingLeft: `${level * 16 + 8}px`, paddingRight: '16px' }}>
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