import { useState, useEffect } from "react";
import { Search, Loader2 } from "lucide-react";
import { Button } from "@/widgets";
import { CodeLabel } from "../../main/config/typography";
import { PageHeader } from "@/containers/PageHeader";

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

  const filteredAssets = assets.filter(a => {
    const matchSearch = a.key.toLowerCase().includes(search.toLowerCase()) || a.display_name.includes(search);
    const matchType = filterType === "all" || a.asset_type === filterType;
    return matchSearch && matchType;
  });

  const typeCounts = assets.reduce((acc, a) => {
    acc[a.asset_type] = (acc[a.asset_type] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  if (loading) {
    return (
      <div className="p-10 flex items-center justify-center text-muted-foreground">
        <Loader2 className="animate-spin mr-2" /> 加载资产台账中...
      </div>
    );
  }

  return (
    <div className="p-8">
      <PageHeader
        title="数据资产台账"
        describe={`全局资产总数：${assets.length} 个（包含函数、标签等元数据字典）`}
      />

      {/* 顶部工具栏 */}
      <div className="flex items-center gap-4 mb-6">
        <div className="relative w-64">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="搜索 Key 或 中文名..."
            className="w-full pl-9 pr-3 py-2 bg-card border border-border/50 rounded-lg text-xs focus:outline-none focus:border-primary"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <div className="flex gap-2">
          <Button variant={filterType === "all" ? "primary" : "secondary"} onClick={() => setFilterType("all")}>
            全部 ({assets.length})
          </Button>
          {Object.entries(typeCounts).map(([type, count]) => (
            <Button key={type} variant={filterType === type ? "primary" : "secondary"} onClick={() => setFilterType(type)}>
              {type} ({count as number})
            </Button>
          ))}
        </div>
      </div>

      {/* 资产表格 */}
      <div className="border border-border/50 rounded-lg overflow-hidden bg-card">
        <table className="w-full text-left border-collapse">
          <thead className="bg-muted/20 border-b border-border/50 text-xs text-muted-foreground">
            <tr>
              <th className="py-3 px-4 w-[60px]"><CodeLabel>ID</CodeLabel></th>
              <th className="py-3 px-4 w-[150px]"><CodeLabel>类型</CodeLabel></th>
              <th className="py-3 px-4 w-[200px]"><CodeLabel>Key</CodeLabel></th>
              <th className="py-3 px-4 w-[180px]"><CodeLabel>中文名</CodeLabel></th>
              <th className="py-3 px-4 w-[150px]"><CodeLabel>分类</CodeLabel></th>
              <th className="py-3 px-4"><CodeLabel>依赖 (Inputs)</CodeLabel></th>
              <th className="py-3 px-4"><CodeLabel>输出 (Outputs)</CodeLabel></th>
              <th className="py-3 px-4 w-[100px] text-center"><CodeLabel>状态</CodeLabel></th>
            </tr>
          </thead>
          <tbody className="text-xs">
            {filteredAssets.map(asset => (
              <tr key={asset.id} className="border-b border-border/50 hover:bg-muted/50 transition-colors">
                <td className="py-2 px-4 text-muted-foreground font-mono">{asset.id}</td>
                <td className="py-2 px-4">
                  <span className="text-xs font-mono bg-info/10 text-info px-2 py-0.5 rounded border border-info/20">
                    {asset.asset_type}
                  </span>
                </td>
                <td className="py-2 px-4 font-mono text-xs text-white">{asset.key}</td>
                <td className="py-2 px-4 font-medium">{asset.display_name}</td>
                <td className="py-2 px-4 text-xs text-muted-foreground">{asset.category}</td>
                <td className="py-2 px-4">
                  <div className="flex flex-wrap gap-1">
                    {asset.dependencies.length > 0
                      ? asset.dependencies.map((d: string) => (
                          <span key={d} className="text-xs bg-muted px-1.5 py-0.5 rounded font-mono">{d}</span>
                        ))
                      : <span className="text-xs text-muted-foreground italic">无</span>}
                  </div>
                </td>
                <td className="py-2 px-4">
                  <div className="flex flex-wrap gap-1">
                    {asset.outputs.length > 0
                      ? asset.outputs.map((o: string) => (
                          <span key={o} className="text-xs bg-success/10 text-success border border-success/20 px-1.5 py-0.5 rounded font-mono">{o}</span>
                        ))
                      : <span className="text-xs text-muted-foreground italic">无</span>}
                  </div>
                </td>
                <td className="py-2 px-4 text-center">
                  {asset.is_active === 1
                    ? <span className="text-xs text-success font-bold">启用</span>
                    : <span className="text-xs text-danger font-bold">停用</span>}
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
