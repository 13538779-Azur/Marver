import { PAGES, type PageKey } from "@/pages/pageRegistry";
import { PageTitle, CodeNote } from "../../main/config/typography";

/**
 * 页头标准件 —— 唯一渲染入口，只做渲染与占位，不承载文案。
 *
 * 用法：<PageHeader page="LabelDefine" />
 * 覆盖：<PageHeader page="LabelDefine" describe={`当前版本：${ver}`} />
 * 文案唯一来源是 pages/pageRegistry.ts；page 不存在时显示 ⟨page⟩，不白屏。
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
      <PageTitle className="block">{head}</PageTitle>
      {note && <CodeNote className="block mt-1.5">{note}</CodeNote>}
    </div>
  );
}
