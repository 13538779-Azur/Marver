/**
 * 页面骨架标准件 —— .page / .page-head / .page-bar 的唯一渲染入口。
 * 本组件只管四段的顺序与有无；几何与样式归 main/config/page.css。
 * 文案唯一来源是 registry/pageRegistry.ts；page 不存在时显示 ⟨page⟩，不白屏。
 * 页内不手写骨架标记：一律通过本组件；外壳差异走 className / fluid。
 */
import { PAGES, type PageKey } from "@/registry/pageRegistry";

export function Page({ page, describe, className, fluid, bar, tail, children }: {
  page: PageKey;
  describe?: string;
  className?: string;
  fluid?: boolean;
  bar?: { start?: React.ReactNode; end?: React.ReactNode; startTop?: boolean };
  tail?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const entry = PAGES[page];
  const head = entry?.title ?? `⟨${page}⟩`;
  const note = describe ?? entry?.describe ?? "";

  return (
    <div className={["page", fluid && "page--fluid", className].filter(Boolean).join(" ")}>
      <div className="w-full shrink-0 mb-2xl">
        <PageTitle title={head} note={note} />
      </div>
      
      {bar && (
        <div className="w-full shrink-0 mb-lg">
          <PageBar start={bar.start} end={bar.end} startTop={bar.startTop} />
        </div>
      )}
      
      {children}
      
      {tail && <div className="page-tail mt-lg">{tail}</div>}
    </div>
  );
}


/** 页面级标题：page-head 的唯一渲染入口。文案来自 pageRegistry，页面不手写 h1。 */
export function PageTitle({
  title,
  note,
  className = "",
}: {
  title: React.ReactNode;
  note?: string;
  className?: string;
}) {
  return (
    <div className={["page-head", className].filter(Boolean).join(" ")}>
      <h1 className="page-title">{title}</h1>
      {note && <span className="sans-body">{note}</span>}
    </div>
  );
}

/** 页条标准件：两端分布，高度统一。 */
export function PageBar({
  start,
  end,
  startTop = false,
  className = "",
}: {
  start?: React.ReactNode;
  end?: React.ReactNode;
  startTop?: boolean;
  className?: string;
}) {
  if (!start && !end) return null;
  return (
    <div className={["page-bar", className].filter(Boolean).join(" ")}>
      <div className={["page-bar-start", startTop && "page-bar-start--top"].filter(Boolean).join(" ")}>{start}</div>
      <div className="page-bar-end">{end}</div>
    </div>
  );
}

/** 区块级标题：subtitle 的唯一渲染入口。end 放右侧槽位（状态灯、按钮）。 */
export function PageSection({
  title,
  end,
  className = "",
  children,
}: {
  title: React.ReactNode;
  end?: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <section className={["page-section", className].filter(Boolean).join(" ")}>
      <div className="section-head">
        <h2 className="subtitle">{title}</h2>
        {end}
      </div>
      {children}
    </section>
  );
}
