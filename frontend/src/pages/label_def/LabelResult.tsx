/**
 * pages/label_def/LabelResult.tsx —— 标签结果页（过渡页，只读）。
 *
 * 只做：展示已保存的标签清单（Key / 中文名）。
 * 不做：跑数据、编辑、保存、删除。分组与分级等“编辑一批”时才需要的信息，后续再加。
 */
import { PageHeader } from "@/containers/PageHeader";
import { CodeNote } from "../../../main/config/typography";
import { useLabelParams } from "./useLabelParams";

const ROW = "grid grid-cols-[1fr_2fr] gap-3 px-3 py-2";

export function LabelResult() {
  const { labels, defVersion, loading, error, reload } = useLabelParams();
  const rows = labels || [];

  return (
    <div className="p-6 max-w-[1100px] mx-auto space-y-6">
      <PageHeader page="LabelResult" describe={`当前版本：${defVersion || "—"}`} />

      {error && (
        <div className="type-meta text-muted-foreground">
          读取失败：{error}{"　"}
          <button className="underline" onClick={reload}>重试</button>
        </div>
      )}

      {!loading && !rows.length && <CodeNote>尚未在标签编辑页生成标签。</CodeNote>}

      {!!rows.length && (
        <div className="bg-card border border-border/50 rounded-lg overflow-hidden">
          <div className={`${ROW} type-meta text-muted-foreground border-b border-border/50`}>
            <span>Key</span>
            <span>中文名</span>
          </div>
          {rows.map(item => (
            <div key={item.key} className={`${ROW} type-meta border-b border-border/40 last:border-0`}>
              <span className="font-mono text-xs truncate">{item.key}</span>
              <span className="truncate">{item.display_name || "—"}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
