/**
 * MultiLineText.tsx — 标准文字结构化容器（时序折叠行）
 *
 * 三级结构（调用方可只用前两级）：
 *   1 primary  必填，主行插槽
 *   2 summary  可选，次行插槽；有则显示箭头、可点击展开
 *   3 detail   可选，展开后显示的详情插槽
 *
 * 纯容器：不认识任何内容组件，内容由调用方注入 ReactNode。
 * 自带：左侧时序引导线、缩进、行间距、展开/收起交互。
 * 颜色/间距令牌化，禁止硬编码十六进制。
 */
import React, { useState } from "react";
import { ChevronRight, ChevronDown } from "lucide-react";

type Props = {
  primary: React.ReactNode;
  summary?: React.ReactNode;
  detail?: React.ReactNode;
};

export function MultiLineText({ primary, summary, detail }: Props) {
  const [open, setOpen] = useState(false);
  const hasSummary = summary !== undefined && summary !== null;
  const hasDetail = hasSummary && detail !== undefined && detail !== null;

  return (
    <div className="w-full mb-(--gap-md) relative">
      {/* 左侧贯穿引导主线 */}
      <div className="absolute left-0 top-0 bottom-0 w-(--w-thin) bg-border/50 rounded-(--radius-full) z-0 pointer-events-none -translate-x-1/2" />

      <div className="pl-(--gap-block) relative z-10">
        {/* 第1行：主行 */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-(--gap-text) px-(--gap-text) py-(--gap-micro) hover rounded-(--radius-sm) transition-colors minh-sm">
          {primary}
        </div>

        {/* 第2行：摘要 + 箭头（可选） */}
        {hasSummary && (
          <div
            className={`flex items-start gap-(--gap-micro) pl-(--gap-lg) mt-(--gap-micro) ${
              hasDetail ? "cur-pointer hover-text transition-colors" : ""
            }`}
            onClick={() => hasDetail && setOpen(!open)}
          >
            <div className="w-(--icon) flex items-center justify-center shrink-0 h-(--icon-lg)">
              {hasDetail &&
                (open ? (
                  <ChevronDown className="w-(--icon-xs) h-(--icon-xs) text-muted-foreground" />
                ) : (
                  <ChevronRight className="w-(--icon-xs) h-(--icon-xs) text-muted-foreground" />
                ))}
            </div>
            <span>{summary}</span>
          </div>
        )}

        {/* 第3行：详情插槽 */}
        {hasDetail && open && <div className="w-full mt-(--gap-micro) mb-(--gap-text)">{detail}</div>}
      </div>
    </div>
  );
}
