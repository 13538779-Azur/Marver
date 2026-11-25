/**
 * pages/label_def/LabelEdit/index.tsx —— 复合标签组装页。
 *
 * 三段：
 *   1. RuleBuilder：因 1 × 因 2 → 果（叶子 {rail,tier}，引用 {label}）
 *      —— 同时以 onChange 单向上报当前规则与结果名
 *   2. 收敛面板：/api/labels/graph 的事实 + 当前规则 → graphToLadder → LabelGraphChart
 *      （一因一列，最多 4 列 + 1 果；纵向按最大档数 13 行封顶）
 *   3. 保存：POST /api/config/label_params，成功后重拉定义域
 *
 * 数据来源只有一个：/api/config/label_params/latest（定义域）+ /api/labels/graph（事实视图）。
 */
import { useState, useEffect, useCallback } from "react";
import { PageHeader } from "../../../containers/PageHeader";
import { useToast } from "@/widgets";
import { CodeNote } from "../../../../main/config/typography";
import { LabelGraphChart } from "@/widgets/charts/LabelGraphChart";
import { graphToLadder, type DomainView } from "@/widgets/charts/graphToLadder";
import { RuleBuilder } from "./RuleBuilder";

export function LabelEdit() {
  const { showToast } = useToast();
  const [groups, setGroups] = useState<any[]>([]);
  const [labels, setLabels] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [graph, setGraph] = useState<DomainView | null>(null);
  const [graphLoading, setGraphLoading] = useState(false);

  // RuleBuilder 单向报上来的当前规则与结果名，只读不改
  const [rule, setRule] = useState<any>(null);
  const [ruleName, setRuleName] = useState("");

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
        showToast({
          type: "info",
          title: `定义域有 ${p.problems.length} 处问题`,
          message: "详情见控制台",
        });
        console.warn("[labels] problems", p.problems);
      }
    } catch (e: any) {
      setGraph(null);
      showToast({ type: "error", title: "关系图未加载", message: e?.message || "未知错误" });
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

  if (loading) return <div className="p-10">加载中...</div>;

  const view = graph && rule ? graphToLadder(graph, rule, ruleName) : null;

  return (
    <div className="p-6 max-w-[1200px] mx-auto space-y-6">
      <PageHeader page="labelEdit" />

      <RuleBuilder
        groups={groups}
        existingLabels={labels}
        onChange={(r, name) => {
          setRule(r);
          setRuleName(name);
        }}
        onSave={async (ruleJson, labelName, labelKey, groupName) => {
          const newLabel = { key: labelKey, display_name: labelName, group: groupName, rule: ruleJson };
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
            showToast({ type: "success", title: "已保存", message: labelName });
            void loadGraph();
          } catch (e: any) {
            showToast({ type: "error", title: "保存失败", message: e?.message || "未知错误" });
          }
        }}
      />

      {/* ── 收敛面板 ── */}
      <div className="bg-card border border-border/50 rounded-lg p-6 space-y-3">
        <div className="flex items-center gap-3">
          <span className="font-bold text-xs text-teal-400">收敛面板</span>
          <CodeNote>
            {graphLoading
              ? "读取中…"
              : view
                ? `${view.cols.length} 因 + 1 果 · 亮点 ${view.marks.length} · L${view.result.grade}`
                : "未成形"}
          </CodeNote>
        </div>

        {view && view.marks.length > 0 ? (
          <LabelGraphChart view={view} height={520} />
        ) : (
          <CodeNote>在左侧选出至少一个完整的因，右侧填上结果名，这里画出一因一列的档位阶梯与收敛线。</CodeNote>
        )}
      </div>
    </div>
  );
}
