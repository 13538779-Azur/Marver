import { useEffect, useMemo, useState } from "react";
import { Title } from "../components/widgets";
import { Button } from "../components/widgets/Button";
import { ExportButton } from "../components/widgets/ExportButton";
import { Dropdown, DropdownOption } from "../components/widgets/Dropdown";
import { Folder, FolderOpen, FileCode2, RefreshCw, ChevronRight, ChevronDown } from "lucide-react";

type Asset = {
  category: string;
  file: string;
  func: string;
};

type TreeNodeData = {
  name: string;
  type: "directory" | "file";
  children?: TreeNodeData[];
  path?: string;
};

type TaskState = {
  role: "main" | "related";
  level: "file" | "module";
  status: "modifying" | "hung" | "smoking" | "done";
  group_id?: string;
};

type TaskData = Record<string, TaskState>;

// 辅助：获取某个目录下的所有文件路径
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

// ================= 树形组件 =================
function TreeNode({ 
  node, 
  level = 0,
  taskData,
  activeMenuPath,
  setActiveMenuPath,
  onAction
}: { 
  node: TreeNodeData; 
  level?: number;
  taskData: TaskData;
  activeMenuPath: string | null;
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
    
    return (
      <span 
        className={`inline-block w-2.5 h-2.5 shrink-0 ${bgClass} ${isMain ? "rounded-none" : "rounded-full"}`} 
        title={isMain ? "主修改标的" : "关联文件"} 
      />
    );
  };

  const getMenuOptions = (): DropdownOption[] => {
    if (!currentState) {
      if (node.type === "directory") {
        if (activeMain) {
          // 全局有主，且当前是文件夹，只给关联模块选项
          return [{ value: "related_module", label: "设为关联(模块)" }];
        }
        return [{ value: "main_module", label: "设为主(模块)" }];
      } else {
        if (activeMain) {
          // 全局有主，且当前是文件，只给关联文件选项
          return [{ value: "related_file", label: "设为关联(文件)" }];
        } else {
          return [
            { value: "main_file", label: "设为主(文件)" },
            { value: "main_module", label: "设为主(模块)" },
          ];
        }
      }
    }
    
    if (currentState.role === "main") {
      if (currentState.status === "modifying") {
        return [
          { value: "smoke", label: "切为待冒烟" },
          { value: "hung", label: "挂起" }
        ];
      }
      if (currentState.status === "smoking") {
        return [{ value: "done", label: "完成并归档" }];
      }
      if (currentState.status === "hung") {
         return [{ value: "smoke", label: "恢复并切为待冒烟" }];
      }
    }
    
    if (currentState.role === "related") {
      return [{ value: "cancel_related", label: "取消关联" }];
    }
    
    return [];
  };

  const isActive = activeMenuPath === node.path;

  if (node.type === "file") {
    return (
      <div 
        className="relative flex items-center py-1 hover:bg-white/5 rounded px-2 group w-full" 
        style={{ paddingLeft: `${level * 16 + 8}px`, paddingRight: '16px' }}
      >
        <div 
          className="flex items-center gap-2 cursor-pointer flex-1 overflow-hidden"
          onClick={(e) => {
            e.stopPropagation();
            setActiveMenuPath(isActive ? null : (node.path || null));
          }}
        >
          <FileCode2 className="w-3.5 h-3.5 text-[#94a3b8] shrink-0" />
          <span className="text-sm font-mono text-[#94a3b8] truncate">{node.name}</span>
        </div>

        <div className="flex items-center justify-end shrink-0 gap-2">
          {isActive && node.path && getMenuOptions().length > 0 && (
            <div className="w-36" onClick={(e) => e.stopPropagation()}>
              <Dropdown
                value=""
                placeholder="操作..."
                options={getMenuOptions()}
                onChange={(action) => {
                  onAction(node.path!, action, node);
                  setActiveMenuPath(null);
                }}
                className="h-6"
              />
            </div>
          )}
          {getIcon()}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col w-full">
      <div 
        className={`flex items-center py-1 hover:bg-white/5 rounded px-2 select-none w-full ${forceExpand ? "cursor-default" : "cursor-pointer"}`} 
        style={{ paddingLeft: `${level * 16}px`, paddingRight: '16px' }}
        onClick={(e) => {
           e.stopPropagation();
           if (!forceExpand) setExpanded(!expanded);
           setActiveMenuPath(isActive ? null : (node.path || null));
        }}
      >
        <div className="flex items-center gap-2 flex-1 overflow-hidden">
          {isExpanded ? <ChevronDown className="w-3.5 h-3.5 text-[#475569] shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 text-[#475569] shrink-0" />}
          {isExpanded ? <FolderOpen className="w-4 h-4 text-[#79a1d4] shrink-0" /> : <Folder className="w-4 h-4 text-[#79a1d4] shrink-0" />}
          <span className="text-sm text-white truncate">{node.name}</span>
          {isModuleTarget && <span className="text-[10px] text-[#475569] border border-[#475569] px-1 rounded ml-2 whitespace-nowrap">锁定</span>}
        </div>
        
        <div className="flex items-center justify-end shrink-0 gap-2">
          {isActive && node.path && getMenuOptions().length > 0 && (
            <div className="w-36" onClick={(e) => e.stopPropagation()}>
              <Dropdown
                value=""
                placeholder="操作..."
                options={getMenuOptions()}
                onChange={(action) => {
                  onAction(node.path!, action, node);
                  setActiveMenuPath(null);
                }}
                className="h-6"
              />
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

// ================= 主页面 =================
export function AssetScan() {
  const [activeTab, setActiveTab] = useState<"list" | "tree">("tree");
  
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportMsg, setExportMsg] = useState<string | null>(null);

  const [treeData, setTreeData] = useState<TreeNodeData | null>(null);
  const [treeLoading, setTreeLoading] = useState(false);
  const [treeError, setTreeError] = useState<string | null>(null);

  const [taskData, setTaskData] = useState<TaskData>({});
  const [activeMenuPath, setActiveMenuPath] = useState<string | null>(null);

  useEffect(() => {
    loadTaskData();
    handleLoadTree();
  }, []);

  const handleGlobalClick = () => {
    setActiveMenuPath(null);
  };

  const loadTaskData = async () => {
    try {
      const res = await fetch("/api/assets/tasks");
      const d = await res.json();
      if (d.status === "success") setTaskData(d.data || {});
    } catch (e) { console.error(e); }
  };

  const saveTaskData = async (newData: TaskData) => {
    setTaskData({ ...newData }); 
    try {
      await fetch("/api/assets/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newData),
      });
    } catch(e) {
      console.error("保存状态失败", e);
    }
  };

  const handleLoadTree = async () => {
    setTreeLoading(true); setTreeError(null);
    try {
      const res = await fetch("/api/assets/architect");
      const d = await res.json();
      if (d.status === "success") setTreeData(d.tree);
      else setTreeError(d.msg ?? "生成架构树失败");
    } catch (e: any) { setTreeError(e.message || String(e)); } finally { setTreeLoading(false); }
  };

  const handleScan = async () => {
    setLoading(true); setError(null);
    try {
      const res = await fetch("/api/assets/scan");
      const d = await res.json();
      if (d.status === "success") setAssets(d.assets);
      else setError(d.msg ?? "扫描失败");
    } catch (e: any) { setError(e.message || String(e)); } finally { setLoading(false); }
  };

  const handleAction = (path: string, action: string, node?: TreeNodeData) => {
    let newData = { ...taskData };

    if (action === "main_file") {
      const hasModifying = Object.values(newData).some(s => s.status === "modifying");
      if (hasModifying) {
        if (!window.confirm("当前有正在修改的组，是否将其挂起（变紫）并开启新组？")) return;
        Object.keys(newData).forEach(k => {
          if (newData[k].status === "modifying") newData[k] = { ...newData[k], status: "hung" };
        });
      }
      
      const newGroupId = `g_${Date.now()}`;
      newData[path] = { role: "main", level: "file", status: "modifying", group_id: newGroupId };
      
    } else if (action === "main_module" && node) {
      const hasModifying = Object.values(newData).some(s => s.status === "modifying");
      if (hasModifying) {
        if (!window.confirm("当前有正在修改的组，是否将其挂起（变紫）并开启新组？")) return;
        Object.keys(newData).forEach(k => {
          if (newData[k].status === "modifying") newData[k] = { ...newData[k], status: "hung" };
        });
      }

      const newGroupId = `g_${Date.now()}`;
      newData[path] = { role: "main", level: "module", status: "modifying", group_id: newGroupId };
      
      const files = getFilesInDir(node).sort();
      files.forEach((f, idx) => {
        newData[f] = {
          role: idx === 0 ? "main" : "related",
          level: "file",
          status: idx === 0 ? "modifying" : "hung",
          group_id: newGroupId
        };
      });

    // 🌟 修复：同时处理 related_file 和 related_module
    } else if (action === "related_file" || action === "related_module") {
      const activeMainKey = Object.keys(newData).find(k => newData[k].role === "main" && newData[k].status === "modifying");
      if (!activeMainKey) return;
      newData[path] = {
        role: "related",
        level: action === "related_file" ? "file" : "module",
        status: "modifying",
        group_id: newData[activeMainKey].group_id,
      };
      
    } else if (action === "smoke") {
      const gid = newData[path]?.group_id;
      if (!gid) return;

      const isCurrentModule = newData[path].level === "module";

      if (isCurrentModule) {
        Object.keys(newData).forEach(k => {
          if (newData[k].group_id === gid) {
            newData[k] = { ...newData[k], status: "smoking" };
          }
        });
      } else {
        newData[path] = { ...newData[path], status: "smoking", role: "related" };
        const nextHungFile = Object.keys(newData).find(k => 
          newData[k].group_id === gid && newData[k].status === "hung" && newData[k].level === "file"
        );
        if (nextHungFile) {
           newData[nextHungFile] = { ...newData[nextHungFile], status: "modifying", role: "main" };
        }
      }

    } else if (action === "hung") {
      const gid = newData[path]?.group_id;
      if (gid) {
        Object.keys(newData).forEach(k => {
          if (newData[k].group_id === gid) {
            newData[k] = { ...newData[k], status: "hung" };
          }
        });
      }
      
    } else if (action === "done") {
      const gid = newData[path]?.group_id;
      if (gid) {
        Object.keys(newData).forEach(k => {
          if (newData[k].group_id === gid) delete newData[k];
        });
      }
      delete newData[path];
      
    } else if (action === "cancel_related") {
      delete newData[path];
    }

    saveTaskData(newData);
  };

  const handleExport = async () => {
    setExporting(true); setExportMsg(null);
    try {
      const res = await fetch("/api/assets/export-plan", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items: assets }),
      });
      const d = await res.json();
      setExportMsg(d.status === "success" ? `已导出 ${d.count} 项 → ${d.path}` : `导出失败：${d.msg}`);
    } catch (e: any) { setExportMsg(`导出失败：${e.message || String(e)}`); } finally { setExporting(false); }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6" onClick={handleGlobalClick}>
      <div className="flex items-end justify-between">
        <div>
          <Title>calculators 资产与架构</Title>
          <p className="text-sm text-[#94a3b8]">物理目录扫描 ｜ 数据永远是本地最新状态</p>
        </div>
        <div className="flex gap-2">
          {activeTab === "list" && (
            <>
              <Button variant="secondary" onClick={(e) => { e.stopPropagation(); handleScan(); }} disabled={loading}>{loading ? "扫描中…" : "扫描资产"}</Button>
              <ExportButton disabled={assets.length === 0 || exporting} onClick={(e) => { e.stopPropagation(); handleExport(); }} text={exporting ? "导出中…" : "导出全量"} />
            </>
          )}
          {activeTab === "tree" && (
            <Button variant="secondary" onClick={(e) => { e.stopPropagation(); handleLoadTree(); }} disabled={treeLoading} icon={<RefreshCw />}>
              {treeLoading ? "生成中…" : "刷新架构树"}
            </Button>
          )}
        </div>
      </div>

      <div className="flex border-b border-border/50">
        <button className={`px-4 py-2 text-sm transition-colors border-b-2 ${activeTab === "tree" ? "border-[#79a1d4] text-[#79a1d4] font-medium" : "border-transparent text-[#94a3b8] hover:text-white"}`} onClick={() => setActiveTab("tree")}>项目架构</button>
        <button className={`px-4 py-2 text-sm transition-colors border-b-2 ${activeTab === "list" ? "border-[#79a1d4] text-[#79a1d4] font-medium" : "border-transparent text-[#94a3b8] hover:text-white"}`} onClick={() => setActiveTab("list")}>资产清单</button>
      </div>

      {activeTab === "tree" && (
        <div className="space-y-4">
          {treeError && <div className="text-sm text-red-400">报错：{treeError}</div>}
          {treeLoading && !treeData && <div className="text-sm text-[#94a3b8]">生成中…</div>}
          {treeData && (
            <div className="border border-border rounded-lg bg-card p-4 overflow-x-auto">
              <TreeNode node={treeData} taskData={taskData} activeMenuPath={activeMenuPath} setActiveMenuPath={setActiveMenuPath} onAction={handleAction} />
              {/* 🌟 关键：底部留出 300px 的绝对空行，让靠近底部的下拉框有空间展开，防止撑开页面 */}
              <div style={{ height: '300px' }}></div>
            </div>
          )}
        </div>
      )}

      {activeTab === "list" && (
        <div className="space-y-4">
          <div className="text-sm text-[#94a3b8]">共 {assets.length} 个函数</div>
          {exportMsg && <div className="text-sm text-[#79a1d4]">{exportMsg}</div>}
          {error && <div className="text-sm text-red-400">报错：{error}</div>}
          {!loading && !error && assets.length === 0 && <div className="text-sm text-[#94a3b8]">暂无数据，请点击“扫描资产”</div>}

          {!loading && !error && assets.length > 0 && (
            <div className="border border-border rounded-lg bg-card overflow-hidden">
              <table className="w-full text-left border-collapse text-sm">
                <thead className="bg-muted/10 text-[#94a3b8]">
                  <tr>
                    <th className="py-2 px-3 w-12 text-center">状态</th>
                    <th className="py-2 px-3">category</th>
                    <th className="py-2 px-3">文件</th>
                    <th className="py-2 px-3">函数</th>
                  </tr>
                </thead>
                <tbody>
                  {assets.map((a) => {
                    const funcPath = `calculators/${a.file}::${a.func}`;
                    const filePath = `calculators/${a.file}`;
                    const catPath = `calculators/${a.category}`;
                    const st = taskData[funcPath] || taskData[filePath] || taskData[catPath];
                    
                    return (
                      <tr key={`${a.file}::${a.func}`} className="border-b border-border/40 hover:bg-muted/10">
                        <td className="py-1.5 px-3 text-center">
                          {st && (
                            <span className={`inline-block w-2.5 h-2.5 ${st.status === "modifying" ? (st.level === "file" ? "bg-orange-500" : "bg-red-500") : st.status === "hung" ? "bg-purple-500" : st.status === "smoking" ? (st.level === "file" ? "bg-blue-500" : "bg-green-500") : "bg-transparent"} ${st.role === "related" ? "rounded-full" : ""}`} />
                          )}
                        </td>
                        <td className="py-1.5 px-3 font-mono text-[#94a3b8]">{a.category}</td>
                        <td className="py-1.5 px-3 font-mono text-[#94a3b8]">{a.file}</td>
                        <td className="py-1.5 px-3 font-mono">{a.func}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}