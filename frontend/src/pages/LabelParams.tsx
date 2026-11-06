import { useState, useEffect } from "react";
import { Sliders, Loader2, GitMerge } from "lucide-react";
import { SaveButton } from "../components/SaveButton";
import { SaveStatusToast } from "../components/SaveStatusToast";
import { NumberInput } from "../shared";

const GROUP_NAMES: Record<string, string> = {
  open_pct: "开盘涨幅", high_pct: "最高涨幅", low_pct: "最低涨幅", close_pct: "收盘涨幅",
  body: "实体", amplitude: "振幅", upper_shadow: "上影线", lower_shadow: "下影线",
  volume: "量能", boolean: "布尔陈述",
};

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
    return <div className="text-sm font-mono bg-muted/30 px-2 py-1 rounded text-purple-500">原子判定: {rule.atom}</div>;
  }
  if (rule.label) {
    return <div className="text-sm font-mono bg-muted/30 px-2 py-1 rounded text-green-500">引用标签: {rule.label}</div>;
  }
  return null;
}

export function LabelParams() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toastData, setToastData] = useState<any>(null);
  const [defVersion, setDefVersion] = useState("");
  
  const [mainTab, setMainTab] = useState<"atomic" | "composite">("atomic");
  // 默认激活第一个价格组
  const [activeTab, setActiveTab] = useState<string>("open_pct");
  
  const [groups, setGroups] = useState<any[]>([]);

  useEffect(() => {
    fetch("/api/label_params/latest")
      .then(r => r.json())
      .then(data => {
        if (data.status === "success") {
          setGroups(data.groups || []);
          setDefVersion(data.def_version);
        }
        setLoading(false);
      })
      .catch(err => {
        console.error("加载失败", err);
        setLoading(false);
      });
  }, []);

  const activeGroup = groups.find(g => g.name === activeTab);
  const atomicRows = activeGroup ? activeGroup.rows : [];

  const compositeRows = groups
    .filter(g => g.kind === "feature" || g.kind === "composite")
    .flatMap(g => g.rows);

  const handleNumChange = (groupName: string, key: string, val: number) => {
    setGroups(prev => prev.map(g => {
      if (g.name !== groupName) return g;
      return {
        ...g,
        rows: g.rows.map((r: any) => r.key === key ? { ...r, param_num: val } : r)
      };
    }));
  };

  const handleEnabledChange = (groupName: string, key: string, checked: boolean) => {
    setGroups(prev => prev.map(g => {
      if (g.name !== groupName) return g;
      return {
        ...g,
        rows: g.rows.map((r: any) => r.key === key ? { ...r, enabled: checked ? 1 : 0 } : r)
      };
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    const flatRows = groups.flatMap(g => g.rows);
    
    try {
      const res = await fetch("/api/label_params", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows: flatRows })
      });
      const data = await res.json();
      if (data.status === "success") {
        setToastData({ success: true, msg: `保存成功，生成版本: ${data.def_version}` });
        setDefVersion(data.def_version);
      } else {
        setToastData({ success: false, msg: data.msg });
      }
    } catch (e: any) {
      setToastData({ success: false, msg: e.message });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="p-10 flex items-center justify-center"><Loader2 className="animate-spin mr-2" /> 加载参数中...</div>;
  }

  return (
    <div className="p-6 max-w-[1200px] mx-auto space-y-6">
      <div className="flex justify-between items-end border-b border-border/50 pb-6">
        <div>
          <h1 className="text-[18px] font-bold flex items-center gap-2">
            <Sliders className="w-6 h-6 text-primary" /> 标签与参数配置
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            当前版本：<span className="font-mono bg-muted px-2 py-0.5 rounded">{defVersion || "无数据"}</span>
          </p>
        </div>
        <SaveButton isDirty={true} saving={saving} onClick={handleSave} text="保存为新版本" />
      </div>

      <div className="flex gap-6 border-b border-border/50 pb-2">
        <button onClick={() => setMainTab("atomic")} className={`pb-2 px-2 font-bold text-sm flex items-center gap-2 border-b-2 ${mainTab==='atomic'?'border-primary text-primary':'border-transparent text-muted-foreground'}`}>
          <Sliders className="w-4 h-4" /> 基础评价 (原子)
        </button>
        <button onClick={() => setMainTab("composite")} className={`pb-2 px-2 font-bold text-sm flex items-center gap-2 border-b-2 ${mainTab==='composite'?'border-primary text-primary':'border-transparent text-muted-foreground'}`}>
          <GitMerge className="w-4 h-4" /> 复合标签 (规则)
        </button>
      </div>

      {mainTab === "atomic" ? (
        <>
          <div className="flex flex-wrap gap-2">
            {/* 动态遍历后端返回的 groups */}
            {groups.map(g => (
              <button key={g.name} onClick={() => setActiveTab(g.name)} className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${activeTab === g.name ? "bg-primary text-primary-foreground" : "bg-muted/30 text-muted-foreground hover:bg-muted"}`}>
                {GROUP_NAMES[g.name] || g.name}
              </button>
            ))}
          </div>

          {atomicRows.length === 0 ? (
            <div className="p-10 text-center text-muted-foreground bg-muted/5 border border-dashed rounded-lg">
              暂无数据，或当前分组下无参数配置。
            </div>
          ) : (
            <div className="border border-border/50 rounded-lg overflow-hidden bg-card">
              <table className="w-full text-left border-collapse">
                <thead className="bg-muted/20 border-b border-border/50 text-sm">
                  <tr>
                    <th className="py-3 px-4 w-[180px]">中文名</th>
                    <th className="py-3 px-4 w-[200px]">Key</th>
                    <th className="py-3 px-4 w-[150px]">阈值 (Value)</th>
                    <th className="py-3 px-4 w-[80px] text-center">启用</th>
                  </tr>
                </thead>
                <tbody className="text-sm">
                  {atomicRows.map((row: any) => (
                    <tr key={row.key} className="border-b border-border/20 hover:bg-muted/10 transition-colors">
                      <td className="py-2 px-4 font-medium">{row.display_name || row.key}</td>
                      <td className="py-2 px-4 font-mono text-xs text-muted-foreground">{row.key}</td>
                      <td className="py-2 px-4">
                        <NumberInput
                          className="w-full bg-background border border-border/50 rounded px-2 py-1 focus:outline-none focus:border-primary text-sm"
                          value={row.param_num}
                          onChange={(val) => handleNumChange(activeGroup.name, row.key, val)}
                        />
                      </td>
                      <td className="py-2 px-4 text-center">
                        <input type="checkbox" checked={row.enabled === 1} onChange={(e) => handleEnabledChange(activeGroup.name, row.key, e.target.checked)} className="w-4 h-4 cursor-pointer" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : (
        <div className="space-y-4">
          {compositeRows.map((row: any) => (
            <div key={row.key} className="border border-border/50 rounded-lg bg-card p-4">
              <div className="flex justify-between items-center mb-4">
                <div>
                  <span className="text-base font-bold mr-2">{row.display_name}</span>
                  <code className="text-xs bg-muted px-2 py-1 rounded">{row.key}</code>
                </div>
              </div>
              <RuleDisplay rule={row.rule} />
            </div>
          ))}
          {compositeRows.length === 0 && (
            <div className="p-10 text-center text-muted-foreground bg-muted/5 border border-dashed rounded-lg">还没有定义任何复合标签</div>
          )}
        </div>
      )}

      <SaveStatusToast isOpen={!!toastData} onClose={() => setToastData(null)} data={toastData} />
    </div>
  );
}
