/**
 * pages/label_def/LabelResult.tsx —— 标签结果页（只读定义，分组可管）。
 *
 * 只做：按用户组（user_group）分 tab；组可改名（双击，文字+光标）/ 可删（右键，标签降级到「未定义」）；
 *       末位固定「未定义」收孤儿，孤儿右键可归组；
 *       正文按叶子数（L2/L3/L4）分段，每片叶子三行（rail+区间 / 档位中文名 / 英文 key）。
 * 不做：跑数据、改档位定义、改标签规则。
 */
import { Button, CodeTag, ConfirmDialog, InlineEdit, MenuPanel, SetAs, TabBar } from "@/widgets";
import { Page, PageBar } from "@/containers/Page";
import { useState } from "react";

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

/** 一片叶子：rail 中文名 + 继承后的区间；档位中文名；英文 key */
function LeafBlock({ leaf, groups }: { leaf: Leaf; groups: LabelParamGroup[] }) {
  const g = groups.find(x => x.name === leaf.rail);
  const rows = g?.rows || [];
  const texts = boundTexts(rows.map(r => ({ tier: r.key, boundary: r.param_num ?? null })));
  const i = rows.findIndex(r => r.key === leaf.tier);
  const bound = i >= 0 ? texts[i] : null;
  const tierName = i >= 0 ? rows[i].display_name || leaf.tier : leaf.tier;

  return (
    <div className="border-l border-border/60 pl-md py-micro flex flex-col gap-micro">
      <div className="flex items-baseline gap-text">
        <span className="sans-main">{g?.display_name || leaf.rail}</span>
        {bound && <span className="mono-muted">{bound}</span>}
      </div>
      <span className="sans-body">{tierName}</span>
      <div className="flex items-center gap-text">
        <CodeTag tone="sub">{leaf.rail}</CodeTag>
        <CodeTag tone="sub">{leaf.tier}</CodeTag>
      </div>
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
      className="gap-md"
    >
      <PageBar
        start={
          <div className="flex items-center bg-background border border-border rounded-md p-1 w-fit">
            {tabs.map(t => {
              const on = active === t.key;
              return (
                <div
                  key={t.key}
                  onClick={() => {
                    setRenaming(null);
                    setTab(t.key);
                  }}
                  onDoubleClick={() => {
                    if (t.key === ORPHAN) return;
                    setRenaming(t.key);
                  }}
                  onContextMenu={(e) => {
                    if (t.key === ORPHAN) return;
                    e.preventDefault();
                    e.stopPropagation();
                    setMenu({ key: t.key, x: e.clientX, y: e.clientY });
                  }}
                  className={`px-4 py-1.5 text-sm font-medium rounded cursor-pointer transition-colors ${
                    on ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {renaming === t.key ? (
                    <InlineEdit
                      value={t.label}
                      onCommit={v => void commitRename(t.key, v)}
                      onCancel={() => setRenaming(null)}
                    />
                  ) : (
                    t.label
                  )}
                </div>
              );
            })}
          </div>
        }
      />
      {error && (
        <div className="sans-note">
          读取失败：{error}
          <Button variant="ghost" className="btn-bare underline" onClick={() => void reload()}>
            重试
          </Button>
        </div>
      )}

      <ConfirmDialog
        open={!!warn}
        title={warn ? "⚠️ 删除分组「" + warn.key + "」" : ""}
        description={
          warn
            ? "组内 " + warn.count + " 个标签将移入「未定义」，此操作不可撤销。"
            : undefined
        }
        confirmLabel="删除分组"
        cancelLabel="取消"
        confirmDisabled={busy}
        onConfirm={() => {
          if (warn) void doDelete(warn.key);
        }}
        onCancel={() => setWarn(null)}
      />

      {!loading && !userGroups.length && !labels.length && (
        <div className="sans-note">尚无用户组，先在标签编辑页建立分组。</div>
      )}

      {inOrphan && (
        <div className="sans-note">这里是未归组的标签；右键标签可移到其他组。</div>
      )}

      {!graded.length && !inOrphan && (
        <div className="sans-note">该组下还没有标签。</div>
      )}

      {grades.map(g => (
        <section key={g} className="divide-y divide-border/40">
          <div className="flex border-b border-border/50 w-fit mb-md">
            <div className="pb-2 text-xs border-b-2 border-border text-foreground">
              {"L" + g + " · " + g + " 片叶子"}
            </div>
          </div>

          {graded
            .filter(x => x.g === g)
            .map(({ l }) => {
              const head = (
                <div className="flex items-baseline gap-text">
                  <span className="sans-main">{l.display_name || l.key}</span>
                  <CodeTag>{l.key}</CodeTag>
                </div>
              );

              return (
                <div key={l.key} className="space-y-text py-block">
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

                  <div className="flex flex-wrap gap-lg">
                    {toLeaves(toNode(l.rule), refs).map((leaf, i) => (
                      <LeafBlock key={i} leaf={leaf} groups={groups} />
                    ))}
                  </div>
                </div>
              );
            })}
        </section>
      ))}

      {menu && (
        <MenuPanel
          x={menu.x}
          y={menu.y}
          items={[
            { value: "rename", label: "重命名分组" },
            { value: "delete", label: "删除分组" },
          ]}
          onSelect={v => {
            if (!menu) return;
            if (v === "rename") setRenaming(menu.key);
            else setWarn({ key: menu.key, count: labels.filter(x => x.user_group === menu.key).length });
            setMenu(null);
          }}
          onClose={() => setMenu(null)}
        />
      )}
    </Page>
  );
}
