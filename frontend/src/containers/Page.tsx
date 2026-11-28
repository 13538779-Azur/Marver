/**
 * 页面骨架标准件 —— .page / .page-head 的唯一渲染入口。
 * 文案唯一来源是 pages/pageRegistry.ts；page 不存在时显示 ⟨page⟩，不白屏。
 * 页内不手写骨架标记：一律通过本组件。
 */
import { PAGES, type PageKey } from "@/pages/pageRegistry";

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
