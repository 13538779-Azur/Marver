import { useState, useEffect } from "react";
import { Database, Search, Loader2, Link2, ArrowRight } from "lucide-react";

export function AssetRegistry() {
  const [assets, setAssets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("all");

  useEffect(() => {
    fetch("/api/assets/all")
      .then(res => res.json())
      .then(data => {
        if (data.status === "success") setAssets(data.assets || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  // 过滤逻辑
  const filteredAssets = assets.filter(a => {
    const matchSearch = a.key.toLowerCase().includes(search.toLowerCase()) || 
                        a.display_name.includes(search);
    const matchType = filterType === "all" || a.asset_type === filterType;
    return matchSearch && matchType;
  });

  // 统计各类型数量
  const typeCounts = assets.reduce((acc, a) => {
    acc[a.asset_type] = (acc[a.asset_type] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  if (loading) {
    return <div className="p-10 flex items-center justify-center"><Loader2 className="animate-spin mr-2" /> 加载资产台账中...</div>;
  }

  return (
    <div className="p-6 max-w-[1400px] mx-auto space-y-6">
      <div className="border-b border-border/50 pb-6 flex justify-between items-end">
        <div>
          <h1 className="text-[18px] font-bold flex items-center gap-2">
            <Database className="w-6 h-6 text-primary" /> 数据资产台账
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            全局资产总数：{assets.length} 个（包含函数、标签等元数据字典）
          </p>
        </div>
      </div>

      {/* 顶部工具栏 */}
      <div className="flex items-center gap-4">
        <div className="relative w-64">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="搜索 Key 或 中文名..."
            className="w-full pl-9 pr-3 py-2 bg-card border border-border/50 rounded-lg text-sm focus:outline-none focus:border-primary"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        <div className="flex gap-2">
          <button onClick={() => setFilterType("all")} className={`px-3 py-1.5 rounded-md text-sm border ${filterType === 'all' ? 'bg-primary text-primary-foreground border-primary' : 'bg-card border-border/50 hover:bg-muted'}`}>
            全部 ({assets.length})
          </button>
          {Object.entries(typeCounts).map(([type, count]) => (
            <button key={type} onClick={() => setFilterType(type)} className={`px-3 py-1.5 rounded-md text-sm border ${filterType === type ? 'bg-primary text-primary-foreground border-primary' : 'bg-card border-border/50 hover:bg-muted'}`}>
              {type} ({count as number})
            </button>
          ))}
        </div>
      </div>

      {/* 资产表格 */}
      <div className="border border-border/50 rounded-lg overflow-hidden bg-card">
        <table className="w-full text-left border-collapse">
          <thead className="bg-muted/20 border-b border-border/50 text-xs text-muted-foreground">
            <tr>
              <th className="py-3 px-4 w-[60px]">ID</th>
              <th className="py-3 px-4 w-[150px]">类型</th>
              <th className="py-3 px-4 w-[200px]">Key</th>
              <th className="py-3 px-4 w-[180px]">中文名</th>
              <th className="py-3 px-4 w-[150px]">分类</th>
              <th className="py-3 px-4">依赖 (Inputs)</th>
              <th className="py-3 px-4">输出 (Outputs)</th>
              <th className="py-3 px-4 w-[100px] text-center">状态</th>
            </tr>
          </thead>
          <tbody className="text-sm">
            {filteredAssets.map(asset => (
              <tr key={asset.id} className="border-b border-border/20 hover:bg-muted/10 transition-colors">
                <td className="py-2 px-4 text-muted-foreground font-mono">{asset.id}</td>
                <td className="py-2 px-4">
                  <span className="text-xs font-mono bg-blue-500/10 text-blue-500 px-2 py-0.5 rounded border border-blue-500/20">
                    {asset.asset_type}
                  </span>
                </td>
                <td className="py-2 px-4 font-mono text-xs text-foreground">{asset.key}</td>
                <td className="py-2 px-4 font-medium">{asset.display_name}</td>
                <td className="py-2 px-4 text-xs text-muted-foreground">{asset.category}</td>
                <td className="py-2 px-4">
                  <div className="flex flex-wrap gap-1">
                    {asset.dependencies.length > 0 ? asset.dependencies.map((d: string) => (
                      <span key={d} className="text-[10px] bg-muted px-1.5 py-0.5 rounded font-mono">{d}</span>
                    )) : <span className="text-xs text-muted-foreground italic">无</span>}
                  </div>
                </td>
                <td className="py-2 px-4">
                  <div className="flex flex-wrap gap-1">
                    {asset.outputs.length > 0 ? asset.outputs.map((o: string) => (
                      <span key={o} className="text-[10px] bg-green-500/10 text-green-500 border border-green-500/20 px-1.5 py-0.5 rounded font-mono">{o}</span>
                    )) : <span className="text-xs text-muted-foreground italic">无</span>}
                  </div>
                </td>
                <td className="py-2 px-4 text-center">
                  {asset.is_active === 1 ? (
                     <span className="text-xs text-green-500 font-bold">启用</span>
                  ) : (
                     <span className="text-xs text-red-500 font-bold">停用</span>
                  )}
                </td>
              </tr>
            ))}
            {filteredAssets.length === 0 && (
              <tr>
                <td colSpan={8} className="py-10 text-center text-muted-foreground">没有匹配的资产数据</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
