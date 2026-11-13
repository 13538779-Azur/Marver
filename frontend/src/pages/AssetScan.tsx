import { useMemo, useState } from "react";
import { Title } from "../components/widgets";
import { Button } from "../components/widgets/Button";
import { ExportButton } from "../components/widgets/ExportButton";

type Asset = {
  category: string;
  file: string;
  func: string;
};

export function AssetScan() {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportMsg, setExportMsg] = useState<string | null>(null);

  const keyOf = (a: Asset) => `${a.category}::${a.file}::${a.func}`;

  const handleScan = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/assets/scan");
      if (!res.ok) {
        throw new Error(`HTTP status: ${res.status}`);
      }
      const d = await res.json();
      if (d.status === "success") {
        setAssets(d.assets);
      } else {
        setError(d.msg ?? "扫描失败");
      }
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

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <Title>calculators 资产清单</Title>
          <p className="text-xs text-[#94a3b8]">
            物理目录扫描 ｜ 共 {assets.length} 个函数 ｜ 已选 {selectedAssets.length}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={handleScan} disabled={loading}>
            {loading ? "扫描中…" : "扫描"}
          </Button>
          <ExportButton
            disabled={selectedAssets.length === 0 || exporting}
            onClick={handleExport}
            text={exporting ? "导出中…" : "导出修改方案"}
          />
        </div>
      </div>

      {exportMsg && (
        <div className="text-xs text-[#79a1d4]">{exportMsg}</div>
      )}

      {error && <div className="text-xs text-red-400">报错：{error}</div>}

      {!loading && !error && assets.length === 0 && (
        <div className="text-xs text-[#94a3b8]">暂无数据，请点击“扫描”</div>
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
  );
}