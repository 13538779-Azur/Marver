// 资产清单容器（纯展示，数据与状态由 useAssetRebuild 提供）
import { StateLight } from "@/components/widgets";
import type { AssetRebuildTaskData, AssetRebuildAsset } from "@/types/typesAssetRebuild";

export function AssetList({
  assets,
  taskData,
  getLightConfig,
}: {
  assets: AssetRebuildAsset[];
  taskData: AssetRebuildTaskData;
  getLightConfig: (role?: string, status?: string) => { color: string, shape: any, size: any } | null;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="text-sm text-[#94a3b8]">共 {assets.length} 个函数</div>
      </div>

      {assets.length === 0 && (
        <div className="text-sm text-[#94a3b8]">暂无数据，请点击右上角刷新</div>
      )}

      {assets.length > 0 && (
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

                // 👈 从 use 里拿配置，自己包组件
                const lightConfig = st ? getLightConfig(st.role, st.status) : null;

                return (
                  <tr key={`${a.file}::${a.func}`} className="border-b border-border/40 hover:bg-muted/10">
                    <td className="py-1.5 px-3 flex justify-center items-center">
                      {lightConfig && (
                        <StateLight color={lightConfig.color} shape={lightConfig.shape} size={lightConfig.size} />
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