/**
 * 标准时序折叠行（三行结构标准件）
 * 行1：主标题区（自由节点，你自行拆成多段文字）
 * 行2：次级摘要行，带箭头，点击展开
 * 行3：折叠详情插槽（展开后显示）
 * 左侧自带时序引导竖线
 */
 
import React, { useState } from "react";
import { ChevronRight, ChevronDown } from "lucide-react";
 
type TimelineCollapseRowProps = {
  primary: React.ReactNode;
  summary: React.ReactNode;
  children?: React.ReactNode;
};
export function TimelineCollapseRow({ primary, summary, children }: TimelineCollapseRowProps) {
  const [open, setOpen] = useState(false);
  const hasDetail = !!children;

  return (
    <div className="w-full mb-3 relative">
      {/* 左侧贯穿引导主线，主线由外层统一控制，这里是占位对齐 */}
      <div className="absolute left-0 top-0 bottom-0 w-[2px] bg-border/50 rounded-full z-0 pointer-events-none -translate-x-1/2" />
      <div className="pl-4 relative z-10">
        {/* 第1行：主标题 */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-sm font-mono px-2 py-1 hover:bg-white/5 rounded transition-colors min-h-[32px]">
          {primary}
        </div>

        {/* 第2行：摘要+箭头（点击折叠控制） */}
        <div
          className={`flex items-start gap-1 pl-6 mt-1 text-xs font-mono text-[#475569] ${
            hasDetail ? "cursor-pointer hover:text-white transition-colors" : ""
          }`}
          onClick={() => hasDetail && setOpen(!open)}
        >
          <div className="w-4 flex items-center justify-center shrink-0 h-5">
            {hasDetail && (open
              ? <ChevronDown className="w-3.5 h-3.5 text-[#94a3b8]" />
              : <ChevronRight className="w-3.5 h-3.5 text-[#94a3b8]" />
            )}
          </div>
          <span>{summary}</span>
        </div>

        {/* 第3行：折叠详情插槽 */}
        {hasDetail && open && (
          <div className="w-full mt-1 mb-2">
            {children}
          </div>
        )}
      </div>
    </div>
  );
}
