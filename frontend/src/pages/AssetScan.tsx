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
  onAction
}: { 
  node: TreeNodeData; 
  level?: number;
  taskData: TaskData;
  onAction: (path: string, action: string, node?: TreeNodeData) => void;
}) {
  const [expanded, setExpanded] = useState(level < 2);
  const [activeNode, setActiveNode] = useState<string | null>(null);
  
  const currentState = node.path ? taskData[node.path] : undefined;
  
  // 锁定检查：如果当前目录或其中任何一个子文件在状态机里，就强制展开
  const filesInDir = useMemo(() => node.type === "directory" ? getFilesInDir(node) : [], [node]);
  const isLocked = filesInDir.some(f => taskData[f]);
  const isExpanded = isLocked ? true : expanded;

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
    // 如果节点没有任何状态
    if (!currentState) {
      if (node.type === "directory") {
        // 文件夹初始态：只能设为主模块
        return [{ value: "main_module", label: "设为主(模块)" }];
      } else {
        // 文件初始态
        if (activeMain) {
          return [{ value: activeMain.level === "file" ? "related_file" : "related_module", label: activeMain.level === "file" ? "设为关联(文件)" : "设为关联(模块)" }];
        } else {
          return [
            { value: "main_file", label: "设为主(文件)" },
            { value: "main_module", label: "设为主(模块)" },
          ];
        }
      }
    }
    
    // 如果是主方块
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
    
    // 如果是关联
    if (currentState.role === "related") {
      return [{ value: "cancel_related", label: "取消关联" }];
    }
    
    return [];
  };

  if (node.type === "file") {
    return (
      <div 
        className="relative flex items-center py-1 hover:bg-white/5 rounded px-2 group" 
        style={{ paddingLeft: `${level * 16 + 8}px`, paddingRight: '16px' }}
      >
        <div 
          className="flex items-center gap-2 cursor-pointer flex-1 overflow-hidden"
          onClick={(e) => {
            e.stopPropagation();
            setActiveNode(activeNode === node.path ? null : (node.path || null));
          }}
        >
          <FileCode2 className="w-3.5 h-3.5 text-[#94a3b8] shrink-0" />
          <span className="text-sm font-mono text-[#94a3b8] truncate">{node.name}</span>
        </div>

        <div className="flex items-center justify-end shrink-0 gap-2">
          {activeNode === node.path && node.path && (
            <div className="w-36" onClick={(e) => e.stopPropagation()}>
              <Dropdown
                value=""
                placeholder="操作..."
                options={getMenuOptions()}
                onChange={(action) => {
                  onAction(node.path!, action, node);
                  setActiveNode(null);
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
    <div className="flex flex-col">
      <div 
        className={`flex items-center py-1 hover:bg-white/5 rounded px-2 select-none ${isLocked ? "cursor-default" : "cursor-pointer"}`} 
        style={{ paddingLeft: `${level * 16}px`, paddingRight: '16px' }}
        onClick={(e) => {
           if (isLocked) {
             // 锁定时不允许折叠，但可以打开菜单
             e.stopPropagation();
             setActiveNode(activeNode === node.path ? null : (node.path || null));
           } else {
             setExpanded(!expanded);
             setActiveNode(activeNode === node.path ? null : (node.path || null));
           }
        }}
      >
        <div className="flex items-center gap-2 flex-1 overflow-hidden">
          {isExpanded ? <ChevronDown className="w-3.5 h-3.5 text-[#475569] shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 text-[#475569] shrink-0" />}
          {isExpanded ? <FolderOpen className="w-4 h-4 text-[#79a1d4] shrink-0" /> : <Folder className="w-4 h-4 text-[#79a1d4] shrink-0" />}
          <span className="text-sm text-white truncate">{node.name}</span>
          {isLocked && <span className="text-[10px] text-[#475569] border border-[#475569] px-1 rounded ml-2">锁定</span>}
        </div>
        
        <div className="flex items-center justify-end shrink-0 gap-2">
          {activeNode === node.path && node.path && (
            <div className="w-36" onClick={(e) => e.stopPropagation()}>
              <Dropdown
                value=""
                placeholder="操作..."
                options={getMenuOptions()}
                onChange={(action) => {
                  onAction(node.path!, action, node);
                  setActiveNode(null);
                }}
                className="h-6"
              />
            </div>
          )}
          {getIcon()}
        </div>
      </div>
      
      {isExpanded && node.children && (
        <div className="flex flex-col">
          {node.children.map((child, idx) => (
            <TreeNode key={idx} node={child} level={level + 1} taskData={taskData} onAction={onAction} />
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
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportMsg, setExportMsg] = useState<string | null>(null);

  const [treeData, setTreeData] = useState<TreeNodeData | null>(null);
  const [treeLoading, setTreeLoading] = useState(false);
  const [treeError, setTreeError] = useState<string | null>(null);

  const [taskData, setTaskData] = useState<TaskData>({});

  const keyOf = (a: Asset) => `${a.category}::${a.file}::${a.func}`;

  useEffect(() => {
    loadTaskData();
    handleLoadTree();
  }, []);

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

    // 1. 设为主文件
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
      
    // 2. 设为主模块（文件夹排队）
    } else if (action === "main_module" && node) {
      const hasModifying = Object.values(newData).some(s => s.status === "modifying");
      if (hasModifying) {
        if (!window.confirm("当前有正在修改的组，是否将其挂起（变紫）并开启新组？")) return;
        Object.keys(newData).forEach(k => {
          if (newData[k].status === "modifying") newData[k] = { ...newData[k], status: "hung" };
        });
      }

      const newGroupId = `g_${Date.now()}`;
      // 文件夹本身作为主模块
      newData[path] = { role: "main", level: "module", status: "modifying", group_id: newGroupId };
      
      // 读取内部的所有文件，排队
      const files = getFilesInDir(node).sort(); // 按字母顺序排
      files.forEach((f, idx) => {
        newData[f] = {
          role: idx === 0 ? "main" : "related",
          level: "file",
          status: idx === 0 ? "modifying" : "hung", // 第一个修改，其余挂起
          group_id: newGroupId
        };
      });

    // 3. 关联文件
    } else if (action === "related_file") {
      const activeMainKey = Object.keys(newData).find(k => newData[k].role === "main" && newData[k].status === "modifying");
      if (!activeMainKey) return;
      newData[path] = {
        role: "related",
        level: "file",
        status: "modifying",
        group_id: newData[activeMainKey].group_id,
      };
      
    // 4. 切为待冒烟（核心：父子级联推平 vs 文件滚动）
    } else if (action === "smoke") {
      const gid = newData[path]?.group_id;
      if (!gid) return;

      const isCurrentModule = newData[path].level === "module";

      if (isCurrentModule) {
        // --- 文件夹级：强制推平 ---
        Object.keys(newData).forEach(k => {
          if (newData[k].group_id === gid) {
            newData[k] = { ...newData[k], status: "smoking" };
          }
        });
      } else {
        // --- 文件级：滚动排队 ---
        // 当前文件变冒烟
        newData[path] = { ...newData[path], status: "smoking", role: "related" };

        // 找这个组里是否有下一个挂起的文件
        const nextHungFile = Object.keys(newData).find(k => 
          newData[k].group_id === gid && newData[k].status === "hung" && newData[k].level === "file"
        );
        
        if (nextHungFile) {
           // 接力：下一个变主修改
           newData[nextHungFile] = { ...newData[nextHungFile], status: "modifying", role: "main" };
        }
      }

    // 5. 挂起
    } else if (action === "hung") {
      const gid = newData[path]?.group_id;
      if (gid) {
        // 挂起也是推平
        Object.keys(newData).forEach(k => {
          if (newData[k].group_id === gid) {
            newData[k] = { ...newData[k], status: "hung" };
          }
        });
      }
      
    // 6. 完成并归档（全员消失）
    } else if (action === "done") {
      const gid = newData[path]?.group_id;
      if (gid) {
        Object.keys(newData).forEach(k => {
          if (newData[k].group_id === gid) delete newData[k];
        });
      }
      delete newData[path];
      
    // 7. 取消关联（只删自己，同时如果自己之前是主，要提下一个）
    } else if (action === "cancel_related") {
      delete newData[path];
    }

    saveTaskData(newData);
  };

  const toggle = (k: string) => {
    setSelected((prev) => { const next = new Set(prev); next.has(k) ? next.delete(k) : next.add(k); return next; });
  };
  const selectedAssets = useMemo(() => assets.filter((a) => selected.has(keyOf(a))), [assets, selected]);
  
  const handleExport = async () => {
    setExporting(true); setExportMsg(null);
    try {
      const res = await fetch("/api/assets/export-plan", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items: selectedAssets }),
      });
      const d = await res.json();
      setExportMsg(d.status === "success" ? `已导出 ${d.count} 项 → ${d.path}` : `导出失败：${d.msg}`);
    } catch (e: any) { setExportMsg(`导出失败：${e.message || String(e)}`); } finally { setExporting(false); }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <Title>calculators 资产与架构</Title>
          <p className="text-sm text-[#94a3b8]">物理目录扫描 ｜ 数据永远是本地最新状态</p>
        </div>
        <div className="flex gap-2">
          {activeTab === "list" && (
            <>
              <Button variant="secondary" onClick={handleScan} disabled={loading}>{loading ? "扫描中…" : "扫描资产"}</Button>
              <ExportButton disabled={selectedAssets.length === 0 || exporting} onClick={handleExport} text={exporting ? "导出中…" : "导出修改方案"} />
            </>
          )}
          {activeTab === "tree" && (
            <Button variant="secondary" onClick={handleLoadTree} disabled={treeLoading} icon={<RefreshCw />}>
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
            <div className="border border-border rounded-lg bg-card p-4 overflow-auto max-h-[70vh]">
              <TreeNode node={treeData} taskData={taskData} onAction={handleAction} />
            </div>
          )}
        </div>
      )}

      {activeTab === "list" && (
        <div className="space-y-4">
          <div className="text-sm text-[#94a3b8]">共 {assets.length} 个函数 ｜ 已选 {selectedAssets.length}</div>
          {exportMsg && <div className="text-sm text-[#79a1d4]">{exportMsg}</div>}
          {error && <div className="text-sm text-red-400">报错：{error}</div>}
          {!loading && !error && assets.length === 0 && <div className="text-sm text-[#94a3b8]">暂无数据，请点击“扫描资产”</div>}

          {!loading && !error && assets.length > 0 && (
            <div className="border border-border rounded-lg bg-card overflow-hidden">
              <table className="w-full text-left border-collapse text-sm">
                <thead className="bg-muted/10 text-[#94a3b8]">
                  <tr>
                    <th className="py-2 px-3 w-8"></th>
                    <th className="py-2 px-3 w-12">状态</th>
                    <th className="py-2 px-3">category</th>
                    <th className="py-2 px-3">文件</th>
                    <th className="py-2 px-3">函数</th>
                  </tr>
                </thead>
                <tbody>
                  {assets.map((a) => {
                    const k = keyOf(a);
                    const stateKey = `${a.file}::${a.func}`;
                    const st = taskData[stateKey];
                    
                    return (
                      <tr key={k} className="border-b border-border/40 hover:bg-muted/10 cursor-pointer" onClick={() => toggle(k)}>
                        <td className="py-1.5 px-3"><input type="checkbox" checked={selected.has(k)} readOnly /></td>
                        <td className="py-1.5 px-3">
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