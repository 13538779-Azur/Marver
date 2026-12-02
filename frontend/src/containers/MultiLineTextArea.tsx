/**
 * MultiLineTextArea.tsx — 时序列表容器
 *
 * 职责：排列多个 <MultiLineText>，只负责：
 *   - 左侧连续贯穿主线
 *   - 条目间距
 *   - 整体容器外边距/底部分隔线
 *
 * 纯容器：不认识任何业务字段，条目由调用方以 children 注入。
 * 业务方通过 use 组装 <MultiLineText> 后塞进来。
 *
 * TODO(已知): 外层主线与 MultiLineText 内层线存在视觉重叠（占位对齐），待后续统一收敛。
 */
import React from "react";

type Props = {
  children: React.ReactNode;
};

export function MultiLineTextArea({ children }: Props) {
  return (
    <div className="mb-(--gap-lg) pb-(--gap-lg) border-b border-border/50">
      <div className="relative minh-xl py-(--gap-text)">
        {/* 外层连续主线 */}
        <div className="absolute left-0 top-0 bottom-0 w-(--w-thin) bg-border/50 rounded-(--radius-full) z-0 pointer-events-none" />
        <div className="pl-(--gap-block) relative z-10 space-y-3">
          {children}
        </div>
      </div>
    </div>
  );
}
