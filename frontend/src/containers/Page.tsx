/**
 * 页面骨架标准件 —— .page 的唯一渲染入口。
 * 页头实现只此一处：委托 containers/PageHeader（它读 pageRegistry 取文案）。
 * Page 只负责外层容器与组装，不重复实现 .page-head。
 */
import { PageHeader } from "@/containers/PageHeader";
import type { PageKey } from "@/pages/pageRegistry";

export function Page({ page, describe, children }: {
  page: PageKey;
  describe?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="page">
      <PageHeader page={page} describe={describe} />
      {children}
    </div>
  );
}
