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
import { PageHeader } from "@/containers/PageHeader";
import { Dropdown, MinusButton, PlusButton, SaveButton, useToast } from "@/widgets";
import { CodeNote, ItemTitle, SubTitle } from "../../../main/config/typography";
import { getLabelGraph, saveLabelParams, type LabelParamItem } from "@/services/serviceLabels";
import { useLabelParams } from "./useLabelParams";
import { LabelCanvas, type RailOption } from "./LabelCanvas";
import { graphToLadder, slotOf, type ColSel, type DomainView } from "./graphToLadder";
import { hubToNode, combine, gradeOf, type RuleNode } from "./buildRuleJson";
import { ResultPanel } from "./ResultPanel";

const MAX_COLS = 3;

export function LabelEdit() {
  const { showToast } = useToast();

  /** 定义域读模型：labels 用于分级，groups 保存时原样回写 */
  const { groups, labels, loading, error, reload } = useLabelParams();

  const [graph, setGraph] = useState<DomainView | null>(null);
  const [graphLoading, setGraphLoading] = useState(false);

  const [saving, setSaving] = useState(false);
  const [cols, setCols] = useState<ColSel[]>([]);
  const [name, setName] = useState("");
  const [labelKey, setLabelKey] = useState("");
  const [groupName, setGroupName] = useState("默认组");

  /** 定义域视图：传输形状 → 视图形状，只在这一处转换（槽位由画布自己算） */
  const loadGraph = useCallback(async () => {
    setGraphLoading(true);
    try {
      const d = await getLabelGraph();
      setGraph({ rails: d.rails, graph_excluded: d.graph_excluded });
      if (d.problems?.length) {
        showToast({ type: "info", title: `定义域有 ${d.problems.length} 处问题`, message: "详情见控制台" });
        console.warn("[labels] problems", d.problems);
      }
    } catch (e) {
      setGraph(null);
      showToast({ type: "error", title: "画布未加载", message: e instanceof Error ? e.message : "未知错误" });
    } finally {
      setGraphLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadGraph();
  }, [loadGraph]);

  useEffect(() => {
    if (error) showToast({ type: "error", title: "定义域读取失败", message: error });
  }, [error, showToast]);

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

  useEffect(() => {
    if (!railsOpt.length) return;
    setCols(prev => (prev.length ? prev : railsOpt.slice(0, 2).map(r => ({ rail: r.name, tiers: [] }))));
  }, [railsOpt]);

  const rule = useMemo(
    () => combine(cols.map(c => hubToNode({ group: c.rail, keys: c.tiers, isRef: false }))),
    [cols],
  );
  const grade = gradeOf(rule, labelDefs);
  const view = graph ? graphToLadder(graph, cols, name.trim() || "果", grade) : null;

  /** 每选一组因子出一行：<因子中文名> · <已选档中文名…> */
  const pickLines = useMemo(() => {
    if (!view) return [];
    return view.cols
      .map(c => {
        const picks = view.marks.filter(m => m.x === c.x).map(m => m.display ?? m.tier ?? "");
        if (!picks.length) return null;
        const disp = railsOpt.find(r => r.name === c.rail)?.display ?? c.rail ?? "?";
        return `${disp} · ${picks.join(" / ")}`;
      })
      .filter((x): x is string => !!x);
  }, [view, railsOpt]);

 const toggle = useCallback((x: number, tier: string) => {
    setCols(prev =>
      prev.map((c, i) =>
        i !== x
          ? c
          : {
              ...c,
              tiers: c.tiers.includes(tier) ? c.tiers.filter(t => t !== tier) : [...c.tiers, tier],
            },
      ),
    );
  }, []);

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

  const canSave = grade >= 2 && !!name.trim();

  const handleSave = async () => {
    if (!rule) {
      showToast({ type: "error", title: "条件不完整", message: "至少两列各点一个档" });
      return;
    }
    if (grade < 2) {
      showToast({ type: "error", title: "分级不足", message: `当前 L${grade}，至少要 L2` });
      return;
    }
    if (!name.trim()) {
      showToast({ type: "error", title: "缺少名称", message: "请填写结果标签的中文名" });
      return;
    }

    const newLabel: LabelParamItem = {
      key: labelKey.trim() || `label_${Date.now()}`,
      display_name: name.trim(),
      group: groupName.trim() || "默认组",
      rule,
    };

    setSaving(true);
    try {
      await saveLabelParams({ groups, labels: [...labels, newLabel] });
      showToast({ type: "success", title: "已保存", message: `${newLabel.display_name}（L${grade}）` });
      setName("");
      setLabelKey("");
      setCols(prev => prev.map(c => ({ ...c, tiers: [] })));
      await reload();   // 以服务端为准回读，不在本地拼
      void loadGraph();
    } catch (e) {
      showToast({ type: "error", title: "保存失败", message: e instanceof Error ? e.message : "未知错误" });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="p-10">加载中...</div>;

  return (
    <div className="page h-screen flex flex-col">
      <PageHeader page="LabelEdit" />

      <div className="flex items-center gap-3 px-4 py-2">
        <ItemTitle>画布</ItemTitle>
        <CodeNote>
          {graphLoading
            ? "读取中…"
            : view
              ? `${view.cols.length} 因 + 1 果 · 亮点 ${view.marks.length} · ${grade ? `L${grade}` : "未定级"}`
              : "未成形"}
        </CodeNote>
      </div>

      {/* 左栏=工具条+画布，右栏=面板（顶部同高占位，保持与画布对齐） */}
      <div className="flex flex-1 min-h-[360px] gap-3 px-4 pb-4">
        <div className="flex flex-1 min-w-0 flex-col gap-2">
          <div
            className="relative grid grid-cols-3 h-10 items-center"
          >
            {[0, 1, 2].map(slot => {
              const c = cols[slot];
              return (
                <div key={slot} className="min-w-0 pr-9">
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

          <LabelCanvas view={view} onToggle={toggle} />
        </div>

        <div className="flex w-80 shrink-0 flex-col gap-2">
          <div className="h-10 shrink-0 flex items-center justify-between gap-2">
            <SubTitle>标签编辑结果</SubTitle>
            <SaveButton isDirty={canSave} saving={saving} onClick={handleSave} text="生成并保存" />
          </div>
          <ResultPanel
            name={name}
            onName={setName}
            labelKey={labelKey}
            onKey={setLabelKey}
            group={groupName}
            onGroup={setGroupName}
            pickLines={pickLines}
          />
        </div>
      </div>
    </div>
  );
}
