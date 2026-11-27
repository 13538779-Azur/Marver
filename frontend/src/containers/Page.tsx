import { PAGES, type PageKey } from "@/pages/pageRegistry";

/**
 * 页面骨架标准件 —— .page + .page-head 的唯一渲染入口。
 * 标题/描述默认取 pageRegistry；describe 允许页面覆盖；页面只负责下面的内容块。
 */
export function Page({ page, describe, children }: {
  page: PageKey;
  describe?: string;
  children?: React.ReactNode;
}) {
  const entry = PAGES[page];
  const head = entry?.title ?? `⟨${page}⟩`;
  const note = describe ?? entry?.describe ?? "";

  return (
    <div className="page">
      <div className="page-head">
        <h1 className="page-title">{head}</h1>
        {note && <span className="sans-note text-fg-2">{note}</span>}
      </div>
      {children}
    </div>
  );
}
