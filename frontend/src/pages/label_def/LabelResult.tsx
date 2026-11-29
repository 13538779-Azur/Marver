/**
 * pages/label_def/LabelResult.tsx —— 标签结果页（只读定义，分组可管）。
 *
 * 只做：按用户组（user_group）分 tab；组可改名（双击，文字+光标）/ 可删（右键，标签降级到「未定义」）；
 *       末位固定「未定义」收孤儿，孤儿右键可归组；
 *       正文按叶子数（L2/L3/L4）分段，每片叶子三行（rail+区间 / 档位中文名 / 英文 key）。
 * 不做：跑数据、改档位定义、改标签规则。
 */
import { Button, SetAs, TabBar } from "@/widgets";
import { Panel } from "@/containers/Panel";
import { Page } from "@/containers/Page";
import { useEffect, useRef, useState } from "react";

import { boundTexts } from "./graphToLadder";
import { gradeOf, type RuleNode } from "./buildRuleJson";
import { useLabelParams } from "./useLabelParams";
import {
  saveLabelParams,
  type LabelParamGroup,
  type LabelParamItem,
} from "@/services/serviceLabels";

type Leaf = { rail: string; tier: string };

/** 末位固定 tab：收 user_group 为空、或不在注册表里的孤儿标签 */
const ORPHAN = "__orphan__";
const ORPHAN_LABEL = "未定义";

/** 后端 rule 是 unknown，这里只做类型收口，形状由后端保证 */
function toNode(rule: unknown): RuleNode | null {
  return (rule ?? null) as RuleNode | null;
}

/** 规则树 → 叶子清单；all/any 都展开，label 引用递归展开（防环） */
function toLeaves(node: RuleNode | null, labels: { key: string; rule?: RuleNode }[]): Leaf[] {
  const walk = (n: RuleNode | null, path: Set<string>): Leaf[] => {
    if (!n || typeof n !== "object") return [];
    const o = n as Record<string, unknown>;
    if (Array.isArray(o.all)) return (o.all as RuleNode[]).flatMap(c => walk(c, path));
    if (Array.isArray(o.any)) return (o.any as RuleNode[]).flatMap(c => walk(c, path));
    if (o.not) return walk(o.not as RuleNode, path);
    if (typeof o.label === "string") {
      if (path.has(o.label)) return [];
      const next = new Set(path);
      next.add(o.label);
      return walk(labels.find(l => l.key === o.label)?.rule ?? null, next);
    }
    if (typeof o.rail === "string" && typeof o.tier === "string") {
      return [{ rail: o.rail, tier: o.tier }];
    }
    return [];
  };
  return walk(node, new Set());
}

/** 改名编辑区：纯文字 + 光标，无框；Enter 提交，Esc/失焦取消 */
function NameEditor({
  value,
  onCommit,
  onCancel,
}: {
  value: string;
  onCommit: (v: string) => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.textContent = value;
    el.focus();
    const range = document.createRange();
    range.selectNodeContents(el);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
  }, [value]);

  return (
    <span
      ref={ref}
      contentEditable
      suppressContentEditableWarning
      className="outline-none"
      onClick={e => e.stopPropagation()}
      onDoubleClick={e => e.stopPropagation()}
      onKeyDown={e => {
        if (e.key === "Enter") {
          e.preventDefault();
          onCommit((e.currentTarget.textContent || "").trim());
        } else if (e.key === "Escape") {
          e.preventDefault();
          onCancel();
        }
      }}
      onBlur={e => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) onCancel();
      }}
    />
  );
}

/** 一片叶子：rail 中文名 + 继承后的区间；档位中文名；英文 key */
function LeafBlock({ leaf, groups }: { leaf: Leaf; groups: LabelParamGroup[] }) {
  const g = groups.find(x => x.name === leaf.rail);
  const rows = g?.rows || [];
  const texts = boundTexts(rows.map(r => ({ tier: r.key, boundary: r.param_num ?? null })));
  const i = rows.findIndex(r => r.key === leaf.tier);
  const bound = i >= 0 ? texts[i] : null;
  const tierName = i >= 0 ? rows[i].display_name || leaf.tier : leaf.tier;

  return (
    <div className="border-l border-border/60 pl-3 py-0.5 flex flex-col gap-1">
      <div className="flex items-baseline gap-2">
        <span className="sans-body">{g?.display_name || leaf.rail}</span>
        {bound && <span className="sans-body text-muted-foreground">{bound}</span>}
      </div>
      <span className="sans-body text-muted-foreground">{tierName}</span>
      <span className="sans-body text-muted-foreground">{leaf.rail + " / " + leaf.tier}</span>
    </div>
  );
}

export function LabelResult() {
  const { groups, labels, userGroups, defVersion, loading, error, reload } = useLabelParams();

  const [tab, setTab] = useState<string>("");
  const [renaming, setRenaming] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ key: string; x: number; y: number } | null>(null);
  const [warn, setWarn] = useState<{ key: string; count: number } | null>(null);
  const [busy, setBusy] = useState(false);

  const tabs = [
    ...userGroups.map(g => ({ key: g, label: g })),
    { key: ORPHAN, label: ORPHAN_LABEL },
  ];
  const active = tab || userGroups[0] || ORPHAN;
  const inOrphan = active === ORPHAN;

  const mine: LabelParamItem[] = labels.filter(l =>
    inOrphan ? !l.user_group || !userGroups.includes(l.user_group) : l.user_group === active,
  );

  const refs = labels.map(l => ({ key: l.key, rule: toNode(l.rule) ?? undefined }));
  const graded = mine.map(l => ({ l, g: gradeOf(toNode(l.rule), refs) }));
  const grades = Array.from(new Set(graded.map(x => x.g))).sort((a, b) => a - b);

  const commit = async (
    nextLabels: LabelParamItem[],
    names: string[],
    nextTab: string,
    remove?: string[],
  ) => {
    setBusy(true);
    try {
      await saveLabelParams({ groups, labels: nextLabels, user_groups: names, userGroupsRemove: remove });
      setTab(nextTab);
      await reload();
    } finally {
      setBusy(false);
    }
  };

  const commitRename = async (group: string, raw: string) => {
    setRenaming(null);
    const next = raw.trim();
    if (!next || next === group) return;
    const names = userGroups.map(n => (n === group ? next : n));
    const nextLabels = labels.map(l => (l.user_group === group ? { ...l, user_group: next } : l));
    await commit(nextLabels, names, next, [group]);
  };

  const doDelete = async (group: string) => {
    const names = userGroups.filter(n => n !== group);
    const nextLabels = labels.map(l => (l.user_group === group ? { ...l, user_group: "" } : l));
    setWarn(null);
    await commit(nextLabels, names, ORPHAN, [group]);
  };

  const moveTo = async (labelKey: string, to: string) => {
    const nextLabels = labels.map(l => (l.key === labelKey ? { ...l, user_group: to } : l));
    await commit(nextLabels, userGroups, to);
  };

  return (
    <Page
      page="LabelResult"
      describe={"当前版本：" + (defVersion || "—")}
      bar={{
        start: (
          <TabBar
            items={tabs}
            value={active}
            onChange={k => {
              setRenaming(null);
              setTab(k);
            }}
            onItemDoubleClick={k => {
              if (k === ORPHAN) return;
              setRenaming(k);
            }}
            onItemContextMenu={(k, e) => {
              if (k === ORPHAN) return;
              e.preventDefault();
              setMenu({ key: k, x: e.clientX, y: e.clientY });
            }}
            renderLabel={t =>
              renaming === t.key ? (
                <NameEditor
                  value={t.label}
                  onCommit={v => void commitRename(t.key, v)}
                  onCancel={() => setRenaming(null)}
                />
              ) : (
                t.label
              )
            }
          />
        ),
      }}
    >
      {error && (
        <div className="sans-note text-muted-foreground">
          读取失败：{error}
          <Button variant="ghost" className="btn-bare underline" onClick={() => void reload()}>
            重试
          </Button>
        </div>
      )}

      {warn && (
        <div className="flex items-center gap-3 flex-wrap">
          <span className="sans-body text-destructive">
            {"⚠️ 删除「" + warn.key + "」后，组内 " + warn.count + " 个标签将移入「未定义」"}
          </span>
          <Button variant="ghost" className="btn-bare" disabled={busy} onClick={() => void doDelete(warn.key)}>
            确认删除
          </Button>
          <Button variant="ghost" className="btn-bare" onClick={() => setWarn(null)}>
            取消
          </Button>
        </div>
      )}

      {!loading && !userGroups.length && !labels.length && (
        <div className="sans-note text-muted-foreground">尚无用户组，先在标签编辑页建立分组。</div>
      )}

      {inOrphan && (
        <div className="sans-note text-muted-foreground">这里是未归组的标签；右键标签可移到其他组。</div>
      )}

      {!graded.length && !inOrphan && (
        <div className="sans-note text-muted-foreground">该组下还没有标签。</div>
      )}

      {grades.map(g => (
        <section key={g} className="space-y-5">
          <div className="sans-note text-muted-foreground">{"L" + g + " · " + g + " 片叶子"}</div>

          {graded
            .filter(x => x.g === g)
            .map(({ l }) => {
              const head = (
                <div className="flex items-baseline gap-2">
                  <span className="item-title">{l.display_name || l.key}</span>
                  <span className="sans-body text-muted-foreground">{l.key}</span>
                </div>
              );

              return (
                <div key={l.key} className="space-y-2">
                  {inOrphan ? (
                    <SetAs
                      options={userGroups.map(gr => ({ value: gr, label: gr }))}
                      onSelect={v => void moveTo(l.key, v)}
                    >
                      {head}
                    </SetAs>
                  ) : (
                    head
                  )}

                  {toLeaves(toNode(l.rule), refs).map((leaf, i) => (
                    <LeafBlock key={i} leaf={leaf} groups={groups} />
                  ))}
                </div>
              );
            })}
        </section>
      ))}

      {menu && (
        <Panel
          placement="floating"
          size="sm"
          pad="tight"
          style={{ left: menu.x, top: menu.y }}
          onClick={(e: React.MouseEvent) => e.stopPropagation()}
        >
          <Button
            variant="ghost"
            className="item item-block hover"
            onClick={() => {
              setRenaming(menu.key);
              setMenu(null);
            }}
          >
            <span className="truncate">重命名分组</span>
          </Button>
          <Button
            variant="ghost"
            className="item item-block hover"
            onClick={() => {
              const k = menu.key;
              setWarn({ key: k, count: labels.filter(x => x.user_group === k).length });
              setMenu(null);
            }}
          >
            <span className="truncate">删除分组</span>
          </Button>
        </Panel>
      )}
    </Page>
  );
}
