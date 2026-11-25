import { useUiText } from "@/hooks/useUiText";
import { PageTitle, CodeNote } from "../../main/config/typography";

/**
 * 页头标准件 —— 唯一渲染入口，只做渲染与占位，不承载文案。
 *
 * 用法（推荐，文案全由 useUiText 提供，页面不再 import uiText / typography）
 *   <PageHeader page="labelEdit" />
 *
 * 用法（覆盖，只有动态内容才用，例如带版本号）
 *   <PageHeader page="labelDefine" describe={`当前版本：${ver}`} />
 *
 * 占位：page 在 uiText.pages 里没有时，标题显示 ⟨page⟩，不白屏、不报错。
 * subtitle / subtitle2 / subtitle3 保留：非空才渲染。
 * 规格全部来自 typography 语义类（PageTitle 18/24 bold、CodeNote 14/20 次辅），本文件不写字号颜色。
 */
type Props = {
  page?: string;
  title?: string;
  describe?: string;
};

export function PageHeader({ page, title, describe }: Props) {
  const text = useUiText();
  const entry = page ? (text.pages as Record<string, any>)[page] : undefined;
  const head = title ?? entry?.title ?? (page ? `⟨${page}⟩` : "");
  const note = describe ?? entry?.describe ?? "";
  const subs: string[] = [entry?.subtitle, entry?.subtitle2, entry?.subtitle3].filter(Boolean);

  return (
    <div>
      <PageTitle className="block">{head}</PageTitle>
      {subs.map((s, i) => (
        <CodeNote key={i} className="block mt-1.5">
          {s}
        </CodeNote>
      ))}
      {note && <CodeNote className="block mt-1.5">{note}</CodeNote>}
    </div>
  );
}
