import { useState, useEffect } from "react";
import { Sliders, Loader2, Tags, GitMerge } from "lucide-react";
import { SaveButton } from "../components/SaveButton";
import { SaveStatusToast } from "../components/SaveStatusToast";

const GROUP_NAMES: Record<string, string> = {
  p_change: "涨跌", gap: "跳空", volume: "量能", amplitude: "振幅",
};
const EXCLUDE_GROUPS = ["share_cap", "mkt_cap", "stage_low", "threshold"];

// 简易的规则渲染器：把 JSON 翻译成文本
function RuleDisplay({ rule }: { rule: any }) {
  if (!rule) return <span className="text-muted-foreground italic">无规则</span>;
  
  if (rule.all) {
    return (
      <div className="pl-4 border-l-2 border-primary/50 space-y-1 my-1">
        <div className="text-xs font-bold text-primary">全部满足 (AND)</div>
        {rule.all.map((r: any, i: number) => <RuleDisplay key={i} rule={r} />)}
      </div>
    );
  }
  if (rule.any) {
    return (
      <div className="pl-4 border-l-2 border-orange-500/50 space-y-1 my-1">
        <div className="text-xs font-bold text-orange-500">任一满足 (OR)</div>
        {rule.any.map((r: any, i: number) => <RuleDisplay key={i} rule={r} />)}
      </div>
    );
  }
  if (rule.left) {
    return (
      <div className="text-sm font-mono bg-muted/30 px-2 py-1 rounded">
        [{GROUP_NAMES[rule.left] || rule.left}] 属于 <span className="text-blue-500">[{rule.eq}]</span>
      </div>
    );
  }
  if (rule.atom) {
    return (
      <div className="text-sm font-mono bg-muted/30 px-2 py-1 rounded text-purple-500">
        原子判定: {rule.atom}
      </div>
    );
  }
  if (rule.label) {
    return (
      <div className="text-sm font-mono bg-muted/30 px-2 py-1 rounded text-green-500">
        引用标签: {rule.label}
      </div>
    );
  }
  return null;
}

export function LabelParams() {
  const [loading, setLoading] = useState(true);
  const [defVersion, setDefVersion] = useState("");
  const [rows, setRows] = useState<any[]>([]);
  
  // 一级 Tab: atomic (原子) / composite (复合)
  const [mainTab, setMainTab] = useState<"atomic" | "composite">("atomic");
  const [activeTab, setActiveTab] = useState<string>("p_change");

  useEffect(() => {
    fetch("/api/label_params/latest")
      .then(r => r.json())
      .then(data => {
        if (data.status === "success" && data.rows) {
          setRows(data.rows);
          setDefVersion(data.def_version);
        }
        setLoading(false);
      });
  }, []);

  if (loading) return <div className="p-10 text-center"><Loader2 className="animate-spin inline mr-2"/>加载中...</div>;

  const atomicRows = rows.filter(r => r.group_name === activeTab && !EXCLUDE_GROUPS.includes(r.group_name));
  const compositeRows = rows.filter(r => r.kind === "feature" || r.kind === "composite");

  return (
    <div className="p-6 max-w-[1200px] mx-auto space-y-6">
      {/* 顶部栏 */}
      <div className="flex justify-between items-end border-b border-border/50 pb-6">
        <div>
          <h1 className="text-[18px] font-bold flex items-center gap-2">
            <Sliders className="w-6 h-6 text-primary" /> 标签配置中心
          </h1>
          <p className="text-sm text-muted-foreground mt-1">当前版本：{defVersion}</p>
        </div>
      </div>

      {/* 一级 Tab */}
      <div className="flex gap-6 border-b border-border/50 pb-2">
        <button onClick={() => setMainTab("atomic")} className={`pb-2 px-2 font-bold text-sm flex items-center gap-2 border-b-2 ${mainTab==='atomic'?'border-primary text-primary':'border-transparent text-muted-foreground'}`}>
          <Sliders className="w-4 h-4" /> 基础评价 (原子)
        </button>
        <button onClick={() => setMainTab("composite")} className={`pb-2 px-2 font-bold text-sm flex items-center gap-2 border-b-2 ${mainTab==='composite'?'border-primary text-primary':'border-transparent text-muted-foreground'}`}>
          <GitMerge className="w-4 h-4" /> 复合标签 (规则)
        </button>
      </div>

      {/* 内容区 */}
      {mainTab === "atomic" ? (
        <>
          <div className="flex gap-2">
            {["p_change", "gap", "volume", "amplitude"].map(g => (
              <button key={g} onClick={() => setActiveTab(g)} className={`px-4 py-2 text-sm rounded-md ${activeTab===g?'bg-primary text-primary-foreground':'bg-muted/30'}`}>
                {GROUP_NAMES[g]}
              </button>
            ))}
          </div>
          {/* 此处省略原子表格的渲染，和你现有代码一致... */}
          <div className="border p-4 rounded text-center text-muted-foreground">
            (原子列表：{atomicRows.length} 档，后续接回表格)
          </div>
        </>
      ) : (
        <div className="space-y-4">
          <div className="text-sm text-muted-foreground">已定义的组合标签（基于原子规则组合）</div>
          {compositeRows.map(row => (
            <div key={row.key} className="border border-border/50 rounded-lg bg-card p-4">
              <div className="flex justify-between items-center mb-4">
                <div>
                  <span className="text-base font-bold mr-2">{row.display_name}</span>
                  <code className="text-xs bg-muted px-2 py-1 rounded">{row.key}</code>
                </div>
                <button className="text-xs text-primary hover:underline">编辑规则</button>
              </div>
              <RuleDisplay rule={row.rule} />
            </div>
          ))}
          {compositeRows.length === 0 && (
            <div className="text-center p-10 text-muted-foreground bg-muted/10 rounded-lg">还没有定义任何复合标签</div>
          )}
        </div>
      )}
    </div>
  );
}