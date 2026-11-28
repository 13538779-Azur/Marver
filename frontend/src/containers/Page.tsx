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
  bar?: { start?: React.ReactNode; end?: React.ReactNode; divider?: boolean; startTop?: boolean };
  tail?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const entry = PAGES[page];
  const head = entry?.title ?? `⟨${page}⟩`;
  const note = describe ?? entry?.describe ?? "";

  return (
    <div className={["page", fluid && "page--fluid", className].filter(Boolean).join(" ")}>
      <div className="page-head">
        <h1 className="page-title">{head}</h1>
        {note && <span className="sans-note text-fg-2">{note}</span>}
      </div>

      {bar && (
        <div className={["page-bar", bar.divider === false && "page-bar--plain"].filter(Boolean).join(" ")}>
          <div className={["page-bar-start", bar.startTop && "page-bar-start--top"].filter(Boolean).join(" ")}>{bar.start}</div>
          <div className="page-bar-end">{bar.end}</div>
        </div>
      )}

      {children}

      {tail && <div className="page-tail">{tail}</div>}
    </div>
  );
}
