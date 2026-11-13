import { useEffect, useMemo, useState } from "react";
import { Title } from "../components/widgets";
import { Button } from "../components/widgets/Button";
import { ExportButton } from "../components/widgets/ExportButton";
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
};

// ================= 树形组件 =================
function TreeNode({ node, level = 0 }: { node: TreeNodeData; level?: number }) {
  const [expanded, setExpanded] = useState(level < 2);

  if (node.type === "file") {
    return (
      <div className="flex items-center gap-2 py-0.5 hover:bg-white/5 rounded px-2" style={{ paddingLeft: `${level * 16 + 8}px` }}>
        <FileCode2 className="w-3.5 h-3.5 text-[#94a3b8] shrink-0" />
        <span className="text-xs font-mono text-[#94a3b8]">{node.name}</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <div 
        className="flex items-center gap-2 py-0.5 hover:bg-white/5 rounded px-2 cursor-pointer select-none" 
        style={{ paddingLeft: `${level * 16}px` }}
        onClick={() => setExpanded(!expanded)}
      >
        {expanded ? <ChevronDown className="w-3.5 h-3.5 text-[#475569] shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 text-[#475569] shrink-0" />}
        {expanded ? <FolderOpen className="w-4 h-4 text-[#79a1d4] shrink-0" /> : <Folder className="w-4 h-4 text-[#79a1d4] shrink-0" />}
        <span className="text-xs text-white">{node.name}</span>
      </div>
      
      {expanded && node.children && (
        <div className="flex flex-col">
          {node.children.map((child, idx) => (
            <TreeNode key={idx} node={child} level={level + 1} />
          ))}
        </div>
      )}
    </div>
  );
}

// ================= 主页面 =================
export function AssetScan() {
  const [activeTab, setActiveTab] = useState<"list" | "tree">("list");
  
  // 资产列表状态
  const [assets, setAssets] = useState<Asset[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportMsg, setExportMsg] = useState<string | null>(null);

  // 架构树状态
  const [treeData, setTreeData] = useState<TreeNodeData | null>(null);
  const [treeLoading, setTreeLoading] = useState(false);
  const [treeError, setTreeError] = useState<string | null>(null);

  const keyOf = (a: Asset) => `${a.category}::${a.file}::${a.func}`;

  // --- 资产列表逻辑 ---
  const handleScan = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/assets/scan");
      const d = await res.json();
      if (d.status === "success") setAssets(d.assets);
      else setError(d.msg ?? "扫描失败");
    } catch (e: any) {
      setError(e.message || String(e));
    } finally {
      setLoading(false);
    }
  };

  const toggle = (k: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(k) ? next.delete(k) : next.add(k);
      return next;
    });
  };

  const selectedAssets = useMemo(
    () => assets.filter((a) => selected.has(keyOf(a))),
    [assets, selected]
  );

  const handleExport = async () => {
    setExporting(true);
    setExportMsg(null);
    try {
      const res = await fetch("/api/assets/export-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: selectedAssets }),
      });
      const d = await res.json();
      if (d.status === "success") {
        setExportMsg(`已导出 ${d.count} 项 → ${d.path}`);
      } else {
        setExportMsg(`导出失败：${d.msg}`);
      }
    } catch (e: any) {
      setExportMsg(`导出失败：${e.message || String(e)}`);
    } finally {
      setExporting(false);
    }
  };

  // --- 架构树逻辑 ---
  const handleLoadTree = async () => {
    setTreeLoading(true);
    setTreeError(null);
    try {
      const res = await fetch("/api/assets/architect");
      const d = await res.json();
      if (d.status === "success") {
        setTreeData(d.tree);
      } else {
        setTreeError(d.msg ?? "生成架构树失败");
      }
    } catch (e: any) {
      setTreeError(e.message || String(e));
    } finally {
      setTreeLoading(false);
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      
      {/* 1. 标题与功能按钮区 */}
      <div className="flex items-end justify-between">
        <div>
          <Title>calculators 资产与架构</Title>
          <p className="text-xs text-[#94a3b8]">
            物理目录扫描 ｜ 数据永远是本地最新状态
          </p>
        </div>
        
        {/* 右侧仅保留功能按钮 */}
        <div className="flex gap-2">
          {activeTab === "list" && (
            <>
              <Button variant="secondary" onClick={handleScan} disabled={loading}>
                {loading ? "扫描中…" : "扫描资产"}
              </Button>
              <ExportButton
                disabled={selectedAssets.length === 0 || exporting}
                onClick={handleExport}
                text={exporting ? "导出中…" : "导出修改方案"}
              />
            </>
          )}
          {activeTab === "tree" && (
            <Button variant="secondary" onClick={handleLoadTree} disabled={treeLoading} icon={<RefreshCw />}>
              {treeLoading ? "生成中…" : "刷新架构树"}
            </Button>
          )}
        </div>
      </div>

      {/* 2. Tab 切换区 (移到了下方) */}
      <div className="flex border-b border-border/50">
        <button
          className={`px-4 py-2 text-xs transition-colors border-b-2 ${activeTab === "list" ? "border-[#79a1d4] text-[#79a1d4] font-medium" : "border-transparent text-[#94a3b8] hover:text-white"}`}
          onClick={() => setActiveTab("list")}
        >
          资产清单
        </button>
        <button
          className={`px-4 py-2 text-xs transition-colors border-b-2 ${activeTab === "tree" ? "border-[#79a1d4] text-[#79a1d4] font-medium" : "border-transparent text-[#94a3b8] hover:text-white"}`}
          onClick={() => setActiveTab("tree")}
        >
          项目架构
        </button>
      </div>

      {/* 3. 内容区域：资产清单 */}
      {activeTab === "list" && (
        <div className="space-y-4">
          <div className="text-xs text-[#94a3b8]">
            共 {assets.length} 个函数 ｜ 已选 {selectedAssets.length}
          </div>
          {exportMsg && <div className="text-xs text-[#79a1d4]">{exportMsg}</div>}
          {error && <div className="text-xs text-red-400">报错：{error}</div>}

          {!loading && !error && assets.length === 0 && (
            <div className="text-xs text-[#94a3b8]">暂无数据，请点击“扫描资产”</div>
          )}

          {!loading && !error && assets.length > 0 && (
            <div className="border border-border rounded-lg bg-card overflow-hidden">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-muted/10 text-[#94a3b8]">
                  <tr>
                    <th className="py-2 px-3 w-8"></th>
                    <th className="py-2 px-3">category</th>
                    <th className="py-2 px-3">文件</th>
                    <th className="py-2 px-3">函数</th>
                  </tr>
                </thead>
                <tbody>
                  {assets.map((a) => {
                    const k = keyOf(a);
                    return (
                      <tr
                        key={k}
                        className="border-b border-border/40 hover:bg-muted/10 cursor-pointer"
                        onClick={() => toggle(k)}
                      >
                        <td className="py-1.5 px-3">
                          <input type="checkbox" checked={selected.has(k)} readOnly />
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

      {/* 4. 内容区域：项目架构 */}
      {activeTab === "tree" && (
        <div className="space-y-4">
          {treeError && <div className="text-xs text-red-400">报错：{treeError}</div>}
          {!treeLoading && !treeError && !treeData && (
            <div className="text-xs text-[#94a3b8]">暂无数据，请点击“刷新架构树”</div>
          )}
          {treeData && (
            <div className="border border-border rounded-lg bg-card p-4 overflow-auto max-h-[70vh]">
              <TreeNode node={treeData} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}