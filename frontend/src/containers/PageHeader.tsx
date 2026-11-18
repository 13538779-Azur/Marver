import type { ReactNode } from "react";

/** 页头 card —— 全局唯一规格，页面标题文字区
 *
 *  规格三行（定死）：
 *  1. PageTitle   ：text-white / font-bold / text-base
 *  2. PageDescribe：text-muted-foreground / text-xs
 *  3. 行距：标题→描述 mt-1.5；card→正文 mb-6；底线 border-b border-border/50
 */
export function PageHeader({ title, describe, actions }: {
  title: string;
  describe?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 pb-6 border-b border-border/50 flex items-end justify-between">
      <div>
        <h2 className="text-base font-bold text-white">{title}</h2>
        {describe && (
          <p className="text-xs text-muted-foreground mt-1.5">{describe}</p>
        )}
      </div>
      {actions && <div className="shrink-0">{actions}</div>}
    </div>
  );
}
