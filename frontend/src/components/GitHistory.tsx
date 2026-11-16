import { useState } from "react";
import { ChevronRight, ChevronDown } from "lucide-react";
import type { AssetRebuildGitLogItem } from "@/types/typesAssetRebuild";

export function GitHistory({ data }: { data: AssetRebuildGitLogItem[] }) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const toggleExpand = (hash: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpanded(prev => ({ ...prev, [hash]: !prev[hash] }));
  };

  if (!data || data.length === 0) {
    return <div className="text-sm text-[#94a3b8]">暂无记录</div>;
  }

  return (
    <div className="relative min-h-[200px] py-2">
      {/* 最外层贯穿的大竖线 */}
      <div className="absolute left-0 top-0 bottom-0 w-[2px] bg-border/50 rounded-full z-0 pointer-events-none" />
      <div className="pl-4 relative z-10">
        {data.map((item) => {
          const isExpanded = expanded[item.hash] === true;
          const hasFiles = item.files && item.files.length > 0;

          return (
            <div key={item.hash} className="w-full mb-3">
              {/* 第一层：hash 前置加粗 + 时间 + message */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-sm font-mono px-2 py-1 hover:bg-white/5 rounded transition-colors min-h-[32px]">
                <span className="text-[#79a1d4] font-bold shrink-0">{item.hash}</span>
                <span className="text-[#94a3b8] shrink-0">{item.time}</span>
                <span className="text-[#94a3b8] truncate">{item.message}</span>
              </div>

              {/* 第二层：缩进 + 箭头 + stats */}
              <div
                className={`flex items-start gap-1 pl-6 mt-1 text-xs font-mono text-[#475569] ${hasFiles ? "cursor-pointer hover:text-white transition-colors" : ""}`}
                onClick={(e) => hasFiles && toggleExpand(item.hash, e)}
              >
                <div className="w-4 flex items-center justify-center shrink-0 h-5">
                  {hasFiles && (isExpanded ? <ChevronDown className="w-3.5 h-3.5 text-[#94a3b8]" /> : <ChevronRight className="w-3.5 h-3.5 text-[#94a3b8]" />)}
                </div>
                <span>
                  {item.stats.files_changed} files changed, {item.stats.insertions} insertions(+), {item.stats.deletions} deletions(-)
                </span>
              </div>

              {/* 第三层：文件列表 */}
              {hasFiles && isExpanded && (
                <div className="w-full mt-1 mb-2">
                  {item.files.map((file, idx) => (
                    <div key={idx} className="relative flex items-stretch w-full hover:bg-white/5 rounded transition-colors min-h-[24px]">
                      {/* 左侧缩进和竖线 */}
                      <div className="relative shrink-0 w-[40px]">
                        <div className="absolute top-0 bottom-0 w-px bg-border/60 left-[30px]" />
                      </div>
                      <div className="flex items-center px-2 text-sm font-mono text-[#475569] truncate">
                        {file}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}