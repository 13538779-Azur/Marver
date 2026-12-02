import { PAGES, type PageKey } from "@/registry/pageRegistry";


/**
 * 页头标准件 —— 唯一渲染入口，只做渲染与占位，不承载文案。
 *
 * 用法：<PageHeader page="LabelDefine" />
 * 覆盖：<PageHeader page="LabelDefine" describe={`当前版本：${ver}`} />
 * 文案唯一来源是 registry/pageRegistry.ts；page 不存在时显示 ⟨page⟩，不白屏。
 */
type Props = {
  page?: PageKey;
  title?: string;
  describe?: string;
};

export function PageHeader({ page, title, describe }: Props) {
  const entry = page ? PAGES[page] : undefined;
  const head = title ?? entry?.title ?? (page ? `⟨${page}⟩` : "");
  const note = describe ?? entry?.describe ?? "";

  return (
    <div>
      <h1 className="page-title block">{head}</h1>
      {note && <code className="mono-muted block mt-(--gap-inline)">{note}</code>}
    </div>
  );
}
