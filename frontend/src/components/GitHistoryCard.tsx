/**
 * 多行文字外层包装Card，遵守统一card规范：mb-6 pb-6 border-b border-border/50
 */
 
import type { AssetRebuildGitLogItem } from "@/types/typesAssetRebuild";
import { MultiLineText } from "@/containers/MultiLineText";
 
type GitHistoryCardProps = {
  data: AssetRebuildGitLogItem[];
};
export function GitHistoryCard({ data }: GitHistoryCardProps) {
  if (!data || data.length === 0) {
    return (
      <div className="mb-6 pb-6 border-b border-border/50">
        <div className="text-sm text-[#94a3b8]">暂无记录</div>
      </div>
    );
  }

  return (
    <div className="mb-6 pb-6 border-b border-border/50">
      {/* 外层统一的一条连续主线，代替每行单独竖线 */}
      <div className="relative min-h-[200px] py-2">
        <div className="absolute left-0 top-0 bottom-0 w-[2px] bg-border/50 rounded-full z-0 pointer-events-none" />
        <div className="pl-4 relative z-10">
          {data.map((item) => (
            <MultiLineText
              key={item.hash}
              primary={
                <>
                  <span className="text-[#79a1d4] font-bold shrink-0">{item.hash}</span>
                  <span className="text-[#94a3b8] shrink-0">{item.time}</span>
                  <span className="text-[#94a3b8] truncate">{item.message}</span>
                </>
              }
              summary={
                <>
                  {item.stats.files_changed} files changed, {item.stats.insertions} insertions(+), {item.stats.deletions} deletions(-)
                </>
              }
              detail={
                item.files?.map((file, idx) => (
                  <div key={idx} className="relative flex items-stretch w-full hover:bg-white/5 rounded transition-colors min-h-[24px]">
                    <div className="relative shrink-0 w-[40px]">
                      <div className="absolute top-0 bottom-0 w-px bg-border/60 left-[30px]" />
                    </div>
                    <div className="flex items-center px-2 text-sm font-mono text-[#475569] truncate">
                      {file}
                    </div>
                  </div>
                ))
              }
            />
          ))}
        </div>
      </div>
    </div>
  );
}
