/**
 * pages/label_def/LabelEdit.tsx —— 标签编辑页：上画布、下定义条，两层都常显。
 *
 * 依赖方向（单向，页面在末端）
 *   ./useLabelParams ← 定义域读模型（只读，labels / defVersion）
 *   services/serviceLabels ← 唯一网络出口（graph / save）
 *   ./graphToLadder  ← 定义域 + 列状态 → 画布视图（纯函数，槽位口径在这里）
 *   ./buildRuleJson  ← 列状态 → 规则树（唯一拼树入口，纯函数）
 *   ./LabelCanvas    ← 只渲染点阵、上抛点选
 *   ./ResultPanel    ← 只收集人输入
 * 本页只做编排：持列状态与输入，调 service，把结果喂给下面四个。
 *
 * 本页不写：fetch、URL、返回壳解包、颜色、令牌、槽位计算、参数装载。
 */
import { useState, useEffect, useCallback, useMemo } from "react";
import { Page } from "@/containers/Page";
import { PageSection } from "@/containers/Page";
import { Dropdown, MinusButton, PlusButton, SaveButton, useToast } from "@/widgets";

import { getLabelGraph, getLabelParams, getRatioBlocked, saveLabelParams, saveUserGroups, type LabelParamItem } from "@/services/serviceLabels";
import { useLabelParams } from "./useLabelParams";
import { LabelCanvas, type RailOption } from "./LabelCanvas";
import { graphToLadder, slotOf, type ColSel, type DomainView } from "./graphToLadder";
import { mergePick, spanOf, spanText, type TierNum } from "./useRangeSelect";
import { hubToNode, combine, gradeOf, type RuleNode } from "./buildRuleJson";
import { ResultPanel } from "./ResultPanel";

const MAX_COLS = 3;

/** 记住上次选择的三列 */
const COLS_KEY = "label_edit_cols";

export function LabelEdit() {
  const { showToast } = useToast();

  /** 定义域读模型：labels 用于分级，groups 保存时原样回写 */
  const { groups, labels, loading, error, reload } = useLabelParams();

  /** 用户组注册表（分组层自己的状态，独立于标签） */
  const [savedGroups, setSavedGroups] = useState<string[]>([]);


  const [graph, setGraph] = useState<DomainView | null>(null);

  const [saving, setSaving] = useState(false);
  const [cols, setCols] = useState<ColSel[]>([]);
  const [name, setName] = useState("");
  const [labelKey, setLabelKey] = useState("");
  const [userGroup, setUserGroup] = useState("");

  /** 定义域视图：传输形状 → 视图形状，只在这一处转换（槽位由画布自己算） */
  const loadGraph = useCallback(async () => {
    try {
      const d = await getLabelGraph();
      setGraph({ rails: d.rails, graph_excluded: d.graph_excluded });
      if (d.problems?.length) {
        showToast({ type: "info", title: `定义域有 ${d.problems.length} 处问题`, message: "详情见控制台" });
        console.warn("[labels] problems", d.problems);
      }
    } catch (e) {
      setGraph(null);
      showToast({ type: "failed", title: "画布未加载", message: e instanceof Error ? e.message : "未知错误" });
    } finally {
    }
  }, [showToast]);

  useEffect(() => {
    void loadGraph();
  }, [loadGraph]);

  useEffect(() => {
    if (error) showToast({ type: "failed", title: "定义域读取失败", message: error });
  }, [error, showToast]);

  /** 历史用户组：取自已存标签的 user_group，不另存 */
  /** 候选用户组：文件里的 user_groups + 标签的 user_group + 当前新建 */
  const userGroups = useMemo(() => {
    const out: string[] = [...savedGroups];
    for (const l of labels) {
      const g = l.user_group?.trim();
      if (g && !out.includes(g)) out.push(g);
    }
    const now = userGroup.trim();
    if (now && !out.includes(now)) out.push(now);
    return out;
  }, [savedGroups, labels, userGroup]);

  /** 规则树只认 key + rule，别的字段留在 service 形状里 */
  const labelDefs = useMemo(
    () => labels.map(l => ({ key: l.key, rule: l.rule as RuleNode | undefined })),
    [labels],
  );

  /** 行数 = 能算出槽位的档数（口径同 graphToLadder.slotOf） */
  const railsOpt = useMemo<RailOption[]>(() => {
    if (!graph) return [];
    const ex = new Set(graph.graph_excluded || []);
    return graph.rails
      .filter(r => !ex.has(r.name))
      .map(r => ({
        name: r.name,
        kind: r.kind,
        display: r.display_name ?? r.name,
        rows: r.tiers.filter((t, i) => slotOf(r.side, t.tier, i) !== null).length,
      }));
  }, [graph]);

  /** 上次选的三列（rail 名）存在本地，刷新后优先恢复；不存在或已失效再退回默认两列 */
  useEffect(() => {
    if (!railsOpt.length) return;
    setCols(prev => {
      if (prev.length) return prev;
      try {
        const saved = JSON.parse(localStorage.getItem(COLS_KEY) || "[]");
        if (Array.isArray(saved) && saved.length) {
          const valid = saved.filter((n: unknown): n is string =>
            typeof n === "string" && railsOpt.some(r => r.name === n),
          );
          if (valid.length) return valid.map(rail => ({ rail, tiers: [] }));
        }
      } catch {
        /* 本地数据坏了就走默认 */
      }
      return railsOpt.slice(0, 2).map(r => ({ rail: r.name, tiers: [] }));
    });
  }, [railsOpt]);

  /** 每次列变化写回本地（只存 rail 名，不存已选档） */
  useEffect(() => {
    if (!cols.length) return;
    try {
      localStorage.setItem(COLS_KEY, JSON.stringify(cols.map(c => c.rail)));
    } catch {
      /* 隐私模式下写不进去就放弃 */
    }
  }, [cols]);

  const rule = useMemo(
    () => combine(cols.map(c => hubToNode({ group: c.rail, keys: c.tiers, isRef: false }))),
    [cols],
  );
  const grade = gradeOf(rule, labelDefs);
  const view = graph ? graphToLadder(graph, cols, name.trim() || "果", grade) : null;

  /** 占比三组：任一列覆盖到档 0（> 上限）时，其余各列可用的额度 = 100 - 其它列区间上界 */
  /**
   * 占比三组：剩余额度按各列的**区间下界**算（> 66.66 的最少占用是 66.66，不是 100）。
   * 候选档能放下，当且仅当它的取值上界不超过剩余额度。
   */
  /**
   * 占比三组：三列合计 100%。
   * 每列已占 = 选中最低档的显示上界（>66.66 记 66.66，≤50 记 50，=0 记 0）；
   * 其余列的剩余额度 = 100 - 已占之和；候选档能否放下，看它的取值上界是否超过剩余额度。
   * 理论边界比较，不做四舍五入容差。
   */
  /** 占比三组：放不下的档由后端算（口径唯一），前端只接结果置灰 */
  const [blocked, setBlocked] = useState<Set<string>>(new Set());
  useEffect(() => {
    const RATIO = ["kline_body_ratio", "upper_shadow_ratio", "lower_shadow_ratio"];
    const cols3 = cols.map((c, x) => ({ ...c, x })).filter(c => RATIO.includes(c.rail));
    const picked = cols3.filter(c => c.tiers.length > 0);
    if (!picked.length) {
      setBlocked(new Set());
      return;
    }
    const selections: Record<string, string[]> = {};
    for (const c of picked) selections[c.rail] = c.tiers;
    let alive = true;
    getRatioBlocked(selections)
      .then(r => {
        if (!alive) return;
        const s = new Set<string>();
        for (const c of cols3) {
          for (const t of r.blocked?.[c.rail] ?? []) s.add(`${c.x}:${t}`);
        }
        setBlocked(s);
      })
      .catch(() => {
        if (alive) setBlocked(new Set());
      });
    return () => {
      alive = false;
    };
  }, [cols]);

  /** 每选一列因子出一块：上行轨名 + 合并后的阈值区间，下行选中的档名（>2 档只显示首尾） */
  /** 每选一列因子出一块：上行轨名 + 合并后的阈值区间，下行档名（>2 档只显示首尾） */
  const pickBlocks = useMemo(() => {
    if (!view) return [];
    const railMap = new Map((graph?.rails ?? []).map(r => [r.name, r]));
    return view.cols
      .map(c => {
        const sel = c.tiers ?? [];
        if (!sel.length) return null;
        const rows = view.ladders
          .filter(l => l.x === c.x && l.tier)
          .sort((a, b) => a.y - b.y)
          .map(l => l.tier as string);
        const ordered = rows.filter(t => sel.includes(t));
        const tiers = (railMap.get(c.rail ?? "")?.tiers ?? []) as TierNum[];
        const sp = spanOf(sel, tiers);
        const disp = railsOpt.find(r => r.name === c.rail)?.display ?? c.rail ?? "?";
        /** 两行：中文名 / 英文 key，都按全列列出 */
        const keys = ordered.filter(t => sel.includes(t));
        const names2 = keys.map(k => tiers.find(x => x.tier === k)?.display ?? k);
        return { rail: disp, bound: spanText(sp), lines: [names2.join(" / "), keys.join(" / ")] };
      })
      .filter((x): x is { rail: string; bound: string; lines: string[] } => !!x);
  }, [view, railsOpt, graph]);

 /** 点选即区间：该列首个点单点选中，之后点第二个点则两点之间自动补齐 */
  const toggle = useCallback((x: number, tier: string) => {
    if (blocked.has(`${x}:${tier}`)) {
      showToast({ type: "failed", title: "超出上限", message: "三组占比合计不得超过 100%" });
      return;
    }
    const rows = (view?.ladders ?? [])
      .filter(l => l.x === x && l.tier)
      .sort((a, b) => a.y - b.y)
      .map(l => l.tier as string);

    setCols(prev =>
      prev.map((c, i) => (i === x ? { ...c, tiers: mergePick(c.tiers, rows, tier) } : c)),
    );
  }, [view, blocked, showToast]);

  const add = useCallback(() => {
    setCols(prev => {
      if (prev.length >= MAX_COLS) return prev;
      const used = new Set(prev.map(c => c.rail));
      const free = railsOpt.find(r => !used.has(r.name));
      if (!free) return prev;
      return [...prev, { rail: free.name, tiers: [] }];
    });
  }, [railsOpt]);

  const remove = useCallback((x: number) => {
    setCols(prev => (prev.length <= 2 ? prev : prev.filter((_, i) => i !== x)));
  }, []);

  const switchRail = useCallback((x: number, rail: string) => {
    setCols(prev => {
      const other = prev.findIndex((c, i) => i !== x && c.rail === rail);
      if (other >= 0) {
        return prev.map((c, i) => {
          if (i === x) return { rail, tiers: [] };
          if (i === other) return { rail: prev[x].rail, tiers: [] };
          return c;
        });
      }
      return prev.map((c, i) => (i === x ? { rail, tiers: [] } : c));
    });
  }, []);

  /** 用户组注册表（分组层自己的状态，独立于标签） */
  const loadUserGroups = useCallback(async () => {
    try {
      const d = await getLabelParams();
      setSavedGroups(d.user_groups ?? []);
    } catch {
      /* 分组读取失败不阻断主流程 */
    }
  }, []);
  useEffect(() => { void loadUserGroups(); }, [loadUserGroups]);

  /** 新建分组即落盘：不等标签保存 */
  const createGroup = useCallback(
    async (name: string) => {
      const n = name.trim();
      if (!n) return;
      setUserGroup(n);
      try {
        const next = [...new Set([...savedGroups, n])];
        await saveUserGroups(next);
        setSavedGroups(next);
        showToast({ type: "done", title: "已新建分组", message: n });
      } catch (err) {
        showToast({ type: "failed", title: "分组保存失败", message: err instanceof Error ? err.message : "未知错误" });
      }
    },
    [savedGroups, showToast],
  );

  const canSave = !!name.trim() && cols.some(c => c.tiers.length > 0);

  const handleSave = async () => {
    if (!rule) {
      showToast({ type: "failed", title: "条件不完整", message: "至少两列各点一个档" });
      return;
    }
    if (!name.trim()) {
      showToast({ type: "failed", title: "缺少名称", message: "请填写结果标签的中文名" });
      return;
    }

    const newLabel: LabelParamItem = {
      key: labelKey.trim() || `label_${Date.now()}`,
      display_name: name.trim(),
      user_group: userGroup.trim() || undefined,
      rule,
    };

    setSaving(true);
    try {
      const ugNow = userGroup.trim();
      const nextGroups = ugNow && !savedGroups.includes(ugNow) ? [...savedGroups, ugNow] : savedGroups;
      await saveLabelParams({ groups, labels: [...labels, newLabel], user_groups: nextGroups });
      setSavedGroups(nextGroups);
      showToast({ type: "done", title: "已保存", message: `${newLabel.display_name}（L${grade}）` });
      setName("");
      setLabelKey("");
      setCols(prev => prev.map(c => ({ ...c, tiers: [] })));
      await reload();   // 以服务端为准回读，不在本地拼
      void loadGraph();
    } catch (e) {
      showToast({ type: "failed", title: "保存失败", message: e instanceof Error ? e.message : "未知错误" });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="p-2xl">加载中...</div>;

  return (
    <Page page="LabelEdit" className="page--canvas h-full min-h-0">


      {/* 左栏=工具条+画布，右栏=面板（顶部同高占位，保持与画布对齐） */}
      <div className="flex flex-1 min-h-0 gap-md">
        <div className="flex flex-1 min-w-0 flex-col gap-text">
          <div
            className="relative grid grid-cols-3 h-10 items-center"
          >
            {[0, 1, 2].map(slot => {
              const c = cols[slot];
              return (
                <div key={slot} className="min-w-0 pr-2xl">
                  {c && (
                    <Dropdown
                      className="w-full min-w-0"
                      value={c.rail}
                      onChange={v => switchRail(slot, v)}
                      options={railsOpt.map(r => ({ value: r.name, label: `${r.display} · ${r.rows}` }))}
                    />
                  )}
                </div>
              );
            })}

            {/* 右边缘：满三列给 -，否则给 +（互斥） */}
            <div className="absolute right-0 top-1/2 -translate-y-1/2">
              {cols.length >= MAX_COLS ? (
                <MinusButton onClick={() => remove(2)} title="移除这一因" />
              ) : (
                <PlusButton onClick={add} />
              )}
            </div>
          </div>

          <LabelCanvas view={view} onToggle={toggle} blocked={blocked} />
        </div>

        <div className="flex w-panel shrink-0 flex-col gap-text">
          <div className="h-10 shrink-0 flex items-center justify-between gap-text">
            <PageSection title="标签编辑结果" />
            <SaveButton
              isDirty={canSave}
              saving={saving}
              onClick={handleSave}
              text="生成并保存"
            />
          </div>
          <ResultPanel
            name={name}
            onName={setName}
            labelKey={labelKey}
            onKey={setLabelKey}
            userGroup={userGroup}
            onUserGroup={setUserGroup}
            onCreateGroup={createGroup}
            userGroups={userGroups}
            pickBlocks={pickBlocks}
          />
        </div>
      </div>
    </Page>
  );
}
