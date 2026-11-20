import { NavPrimary, CodeFaint } from "../../main/config/typography";

/**
 * 页头标准块 —— 全局唯一规格，页面只传 title / describe，不各自手写
 *
 * 规格（定死，文字样式全部来自 typography 令牌）：
 * 1. PageTitle    = NavPrimary
 * 2. PageDescribe = CodeFaint
 * 3. 行距：标题→描述 mt-1.5；块→正文 mb-6
 * 分割线归下方 card，本块不画 border-b
 */
export function PageHeader({ title, describe }: {
  title: string;
  describe?: string;
}) {
  return (
    <div className="mb-6">
      <NavPrimary className="block">{title}</NavPrimary>
      {describe && <CodeFaint className="block mt-1.5">{describe}</CodeFaint>}
    </div>
  );
}
