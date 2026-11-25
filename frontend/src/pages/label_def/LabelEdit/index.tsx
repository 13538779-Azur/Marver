/**
 * pages/label_def/LabelEdit/index.tsx —— 复合标签组装页。
 *
 * 三段：
 *   1. RuleBuilder：因 1 × 因 2 → 果（叶子 {rail,tier}，引用 {label}）
 *   2. 关系图：/api/labels/graph → graphToLadder → LabelGraphChart
 *      （横轴=L1 列+果列，纵轴=档级槽 0–12 + fact 13–17）
 *   3. 保存：POST /api/config/label_params，成功后重拉关系图
 *
 * 数据来源只有一个：/api/config/label_params/latest（定义域）+ /api/labels/graph（事实视图）。
 * 校验问题用 toast 摘要，空态用页内一行文案。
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

  const view = graph ? graphToLadder(graph) : null;

  return (
    <div className="p-6 max-w-[1200px] mx-auto space-y-6">
      <PageHeader page="labelEdit" />

      <RuleBuilder
        groups={groups}
        existingLabels={labels}
        onSave={async (rule, labelName, labelKey, groupName) => {
          const newLabel = { key: labelKey, display_name: labelName, group: groupName, rule };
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
            showToast({ type: "success", title: "已保存", message: `${labelName}（L${countLevel(rule)}）` });
            void loadGraph();
          } catch (e: any) {
            showToast({ type: "error", title: "保存失败", message: e?.message || "未知错误" });
          }
        }}
      />

      {/* ── 关系图 ── */}
      <div className="bg-card border border-border/50 rounded-lg p-6 space-y-3">
        <div className="flex items-center gap-3">
          <span className="font-bold text-xs text-teal-400">定义域关系</span>
          <CodeNote>
            {graphLoading
              ? "读取中…"
              : view
                ? `${view.cols.length} 列 · 档位 ${view.ladders.length} 点 · 标签 ${view.paths.length} 条`
                : "未加载"}
          </CodeNote>
        </div>

        {view && view.paths.length > 0 ? (
          <LabelGraphChart view={view} height={520} />
        ) : (
          <CodeNote>还没有复合标签，先在左侧组装一条，保存后这里给出各列档位的阶梯与标签路径。</CodeNote>
        )}
      </div>
    </div>
  );
}

/** 与 buildRuleJson.gradeOf 同口径的轻量版本，只用于 toast 文案 */
function countLevel(rule: any): number {
  if (!rule || typeof rule !== "object") return 0;
  if ("all" in rule) return rule.all.reduce((n: number, c: any) => n + countLevel(c), 0);
  if ("any" in rule) return rule.any.reduce((n: number, c: any) => n + countLevel(c), 0);
  if ("not" in rule) return countLevel(rule.not);
  if ("rail" in rule && "tier" in rule) return 1;
  return 0;
}
