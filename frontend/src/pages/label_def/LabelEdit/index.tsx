/**
 * pages/label_def/LabelEdit/index.tsx —— 标签编辑页：上画布、下定义条，两层都常显。
 *
 * 布局沿用 WorkFlow 的页面写法：page h-screen + flex-1 画布区 + 底部常显层。
 *
 * 结构
 *   上：LabelCanvas（一列一个组，列内档位点可点选，最多 4 因 + 1 果）
 *   下：ResultPanel（人输入中文名 / key / 组，触发保存）
 *
 * 数据
 *   定义域事实：/api/labels/graph（rails/slots/graph_excluded）
 *   列状态：本页持有（初始两列，最多四列）
 *   规则树：buildRuleJson 的 hubToNode + combine（唯一拼树入口），只用于分级与保存
 *   画布视图：graphToLadder(定义域, 列状态, 结果名, 分级)
 */
import { useState, useEffect, useCallback, useMemo } from "react";
import { PageHeader } from "@/containers/PageHeader";
import { useToast } from "@/widgets";
import { CodeNote } from "../../../../main/config/typography";
import { LabelCanvas, type RailOption } from "./LabelCanvas";
import { graphToLadder, type ColSel, type DomainView } from "./graphToLadder";
import { hubToNode, combine, gradeOf, treeText } from "./buildRuleJson";
import { ResultPanel } from "./ResultPanel";

const MAX_COLS = 4;

export function LabelEdit() {
  const { showToast } = useToast();
  const [labels, setLabels] = useState<any[]>([]);
  const [groups, setGroups] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [graph, setGraph] = useState<DomainView | null>(null);
  const [graphLoading, setGraphLoading] = useState(false);

  const [cols, setCols] = useState<ColSel[]>([]);
  const [name, setName] = useState("");
  const [labelKey, setLabelKey] = useState("");
  const [groupName, setGroupName] = useState("默认组");

  const loadGraph = useCallback(async () => {
    setGraphLoading(true);
    try {
      const r = await fetch(`/api/labels/graph?t=${Date.now()}`);
      const d = await r.json();
      if (d.status !== "success") throw new Error(d.msg || "读取定义域视图失败");
      const p = d.payload;
      setGraph({
        nodes: p.nodes || [],
        edges: p.edges || [],
        rails: p.rails || [],
        slots: p.slots || [],
        graph_excluded: p.graph_excluded || [],
      });
      if (p.problems?.length) {
        showToast({ type: "info", title: `定义域有 ${p.problems.length} 处问题`, message: "详情见控制台" });
        console.warn("[labels] problems", p.problems);
      }
    } catch (e: any) {
      setGraph(null);
      showToast({ type: "error", title: "画布未加载", message: e?.message || "未知错误" });
    } finally {
      setGraphLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetch("/api/config/label_params/latest")
      .then(r => r.json())
      .then(data => {
        if (data.status === "success") {
          setGroups(data.payload?.groups || []);
          setLabels(data.payload?.labels || []);
        } else {
          showToast({ type: "error", title: "定义域读取失败", message: data.msg || "" });
        }
        setLoading(false);
      })
      .catch(e => {
        setLoading(false);
        showToast({ type: "error", title: "定义域读取失败", message: e?.message || "" });
      });
    void loadGraph();
  }, [loadGraph, showToast]);

  const railsOpt = useMemo<RailOption[]>(() => {
    if (!graph) return [];
    const ex = new Set(graph.graph_excluded || []);
    return graph.rails
      .filter(r => !ex.has(r.name))
      .map(r => ({ name: r.name, kind: r.kind, rows: r.tiers.filter(t => t.slot !== null).length }));
  }, [graph]);

  useEffect(() => {
    if (!railsOpt.length) return;
    setCols(prev => (prev.length ? prev : railsOpt.slice(0, 2).map(r => ({ rail: r.name, tiers: [] }))));
  }, [railsOpt]);

  const rule = useMemo(
    () => combine(cols.map(c => hubToNode({ group: c.rail, keys: c.tiers, isRef: false }))),
    [cols],
  );
  const grade = gradeOf(rule, labels);
  const treeLines = treeText(rule, labels);
  const view = graph ? graphToLadder(graph, cols, name, grade) : null;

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

    const newLabel = {
      key: labelKey.trim() || `label_${Date.now()}`,
      display_name: name.trim(),
      group: groupName.trim() || "默认组",
      rule,
    };
    const newLabels = [...labels, newLabel];
    setLabels(newLabels);

    try {
      const r = await fetch("/api/config/label_params", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payload: { groups, labels: newLabels } }),
      });
      const d = await r.json();
      if (d.status !== "success") throw new Error(d.msg || "保存失败");
      showToast({ type: "success", title: "已保存", message: `${newLabel.display_name}（L${grade}）` });
      setName("");
      setLabelKey("");
      setCols(prev => prev.map(c => ({ ...c, tiers: [] })));
      void loadGraph();
    } catch (e: any) {
      showToast({ type: "error", title: "保存失败", message: e?.message || "未知错误" });
    }
  };

  if (loading) return <div className="p-10">加载中...</div>;

  return (
    <div className="page h-screen flex flex-col">
      <PageHeader page="labelEdit" />

      <div className="flex items-center gap-3 px-4 py-2">
        <span className="font-bold text-xs text-teal-400">画布</span>
        <CodeNote>
          {graphLoading
            ? "读取中…"
            : view
              ? `${view.cols.length} 因 + 1 果 · 亮点 ${view.marks.length} · L${grade || "-"}`
              : "未成形"}
        </CodeNote>
      </div>

      {/* 画布层：上下两层都常显，不做弹出 */}
      <div className="flex-1 min-h-[360px] px-4 pb-2">
        <LabelCanvas
          view={view}
          rails={railsOpt}
          canAdd={cols.length < MAX_COLS}
          height={520}
          onToggle={toggle}
          onAdd={add}
          onRemove={remove}
          onSwitch={switchRail}
        />
        {(!view || view.marks.length === 0) && (
          <CodeNote>在每一列点一个档；至少两列有点，线才会逐列连到果。</CodeNote>
        )}
      </div>

      <ResultPanel
        grade={grade}
        name={name}
        onName={setName}
        labelKey={labelKey}
        onKey={setLabelKey}
        group={groupName}
        onGroup={setGroupName}
        treeLines={treeLines}
        canSave={canSave}
        onSave={handleSave}
      />
    </div>
  );
}
