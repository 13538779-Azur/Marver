import { Button } from "@/widgets";
/**
 * pages/label_def/LabelResult.tsx —— 标签结果页（过渡页，只读）。
 *
 * 只做：按 族 → 子组 → rail 三层展示已保存的定义；多 rail 子组（kline_ratio）并排。
 * 不做：跑数据、编辑、保存、删除。
 */
import { PageHeader } from "@/containers/PageHeader";

import { useLabelParams } from "./useLabelParams";
import type { LabelParamGroup } from "@/services/serviceLabels";

const CARD = "inline-flex items-center gap-2 rounded border border-border/50 bg-card px-2 py-1";

function RailCard({ group, name }: { group?: LabelParamGroup; name: string }) {
  if (!group) {
    return (
      <span className={`${CARD} opacity-60`} title="该 rail 尚未定义">
        <span className="font-mono text-xs">{name}</span>
        <span className="sans-note text-muted-foreground">未定义</span>
      </span>
    );
  }
  return (
    <span className={`${CARD} border-border/70`}>
      <span className="sans-note">{group.display_name || group.name}</span>
      <span className="font-mono text-xs text-muted-foreground">{(group.rows || []).length} 档</span>
    </span>
  );
}

export function LabelResult() {
  const { groups, subgroups, families, defVersion, loading, error, reload } = useLabelParams();

  const famKeys = Object.keys(families).sort(
    (a, b) => (families[a]?.order ?? 99) - (families[b]?.order ?? 99),
  );
  const groupOf = (name: string) => groups.find(g => g.name === name);

  return (
    <div className="p-6 max-w-[1100px] mx-auto space-y-6">
      <PageHeader page="LabelResult" describe={`当前版本：${defVersion || "—"}`} />

      {error && (
        <div className="sans-note text-muted-foreground">
          读取失败：{error}{"　"}
          <Button variant="ghost" className="btn-bare underline" onClick={reload}>重试</Button>
        </div>
      )}

      {!loading && !famKeys.length && <code className="mono-muted">尚无定义数据。</code>}

      {famKeys.map(fam => {
        const subs = subgroups
          .filter(s => s.family === fam)
          .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
        const loose = groups.filter(g => g.kind === fam && !g.subgroup);

        return (
          <section key={fam} className="bg-card border border-border/50 rounded-lg p-4 space-y-3">
            <div className="item-title">{families[fam]?.display_name || fam}</div>

            {subs.map(sub => (
              <div key={sub.key} className="space-y-1.5">
                <div className="sans-note text-muted-foreground">{sub.display_name || sub.key}</div>
                <div className="flex flex-wrap gap-2">
                  {sub.rails.map(rail => (
                    <RailCard key={rail} name={rail} group={groupOf(rail)} />
                  ))}
                </div>
              </div>
            ))}

            {!!loose.length && (
              <div className="space-y-1.5">
                <div className="flex flex-wrap gap-2">
                  {loose.map(g => (
                    <RailCard key={g.name} name={g.name || ""} group={g} />
                  ))}
                </div>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
