// 资产清单容器（骨架：数据本地占位，只继承状态展示；信号灯计算后续剥离到 use）
import { useState } from "react";
import { RefreshButton } from "@/components/widgets";
import type { AssetRebuildTaskData } from "@/types/typesAssetRebuild";

type Asset = { category: string; file: string; func: string; };

export function AssetList() {
  const [assets] = useState<Asset[]>([]);
  const [taskData] = useState<AssetRebuildTaskData>({});
  const [loading] = useState(false);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="text-sm text-[#94a3b8]">共 {assets.length} 个函数</div>
        <RefreshButton loading={loading} onClick={() => { /* TODO */ }} />
      </div>

      {!loading && assets.length === 0 && (
        <div className="text-sm text-[#94a3b8]">暂无数据，请点击“扫描资产”</div>
      )}

      {!loading && assets.length > 0 && (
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
                    <td className="py-1.5 font-mono">{a.func}</td>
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
