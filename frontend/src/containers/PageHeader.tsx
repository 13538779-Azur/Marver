import { PageTitle, CodeNote } from "../../main/config/typography";

/**
 * 页头标准块 —— 全局唯一规格，页面只传 title / describe，不各自手写
 * 规格（全部来自 typography 语义类，本文件不写任何字号/颜色/字重）：
 * 1. 标题 = PageTitle（18/24 bold 主色）
 * 2. 描述 = CodeNote（14/20 normal 次辅 80%，等宽）
 * 3. 行距：标题→描述 mt-1.5；块→正文由 .page 的 gap 统一管，本块不加外边距
 * 分割线归下方 card，本块不画 border-b
 */
export function PageHeader({ title, describe }: {
  title: string;
  describe?: string;
}) {
  return (
    <div>
      <PageTitle className="block">{title}</PageTitle>
      {describe && <CodeNote className="block mt-1.5">{describe}</CodeNote>}
    </div>
  );
}
