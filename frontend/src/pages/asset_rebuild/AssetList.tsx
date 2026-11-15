// 资产清单容器
import { RefreshButton, StateLight } from "@/components/widgets";
import type { AssetRebuildTaskData, AssetRebuildAsset } from "@/types/typesAssetRebuild";

export function AssetList({
  assets,
  taskData,
  loading,
  onRefresh,
}: {
  assets: AssetRebuildAsset[];
  taskData: AssetRebuildTaskData;
  loading: boolean;
  onRefresh: () => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="text-sm text-[#94a3b8]">共 {assets.length} 个函数</div>
        <RefreshButton loading={loading} onClick={onRefresh} />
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

                let color = "";
                let shape: "square" | "circle" = st?.role === "related" ? "circle" : "square";
                if (st) {
                  if (st.status === "hung") color = "text-purple-500";
                  else if (st.status === "modifying") color = st.level === "file" ? "text-orange-500" : "text-red-500";
                  else if (st.status === "smoking") color = st.level === "file" ? "text-blue-500" : "text-green-500";
                }

                return (
                  <tr key={`${a.file}::${a.func}`} className="border-b border-border/40 hover:bg-muted/10">
                    <td className="py-1.5 px-3 flex justify-center items-center">
                      {st && <StateLight color={color} shape={shape} size="md" />}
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
