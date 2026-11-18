import type { ReactNode } from "react";

/** 页头模版（蒸馏自 AssetRegistry，全局唯一页头实现）
 *  纯展示：数据不进组件，title/describe/actions 由页面传入
 */
export function PageHeader({ title, describe, actions }: {
  title: string;
  describe?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between pb-6 mb-6 border-b border-border/50">
      <div>
        <h2 className="text-base font-bold text-white">{title}</h2>
        {describe && (
          <p className="text-xs text-muted-foreground mt-1.5">{describe}</p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}
