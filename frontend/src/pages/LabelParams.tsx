import { useState, useEffect } from "react";
import { Sliders, Loader2, GitMerge, Trash2 } from "lucide-react";
import { SaveButton } from "../components/SaveButton";
import { SaveStatusToast } from "../components/SaveStatusToast";
import { RuleBuilder } from "../components/label/RuleBuilder";

const GROUP_NAMES: Record<string, string> = {
  close_pct: "涨跌幅", open_pct: "跳空", high_pct: "最高", low_pct: "最低",
  amplitude: "振幅", body: "实体", shadow: "影线", volume: "量能", boolean: "其他",
  kline_classify: "kline_classify",
  upper_shadow: "上影线", lower_shadow: "下影线", 
  turnover_dod: "换手率日比较", turnover_ma5: "换手率均值比较", 
};

const GROUP_ORDER = ["close_pct", "open_pct", "high_pct", "low_pct", "amplitude", "body", "shadow", "volume", "boolean", "kline_classify"];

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
  const [activeTab, setActiveTab] = useState<string>("close_pct");
  const [groups, setGroups] = useState<any[]>([]);
  const [labels, setLabels] = useState<any[]>([]);

  useEffect(() => {
    fetch("/api/module_config/label_params/latest")
      .then(r => r.json())
      .then(data => {
        if (data.status === "success") {
          setGroups(data.payload?.groups || []);
          setLabels(data.payload?.labels || []);
          setDefVersion(data.def_version);
        }
        setLoading(false);
      })
      .catch(err => {
        console.error("加载失败", err);
        setLoading(false);
      });
  }, []);

  const uiTabs = groups.reduce((acc: any[], g) => {
    if (g.name === "upper_shadow" || g.name === "lower_shadow") {
      if (!acc.find(t => t.name === "shadow")) acc.push({ name: "shadow" });
    } else if (g.name === "turnover_dod" || g.name === "turnover_ma5") {
      if (!acc.find(t => t.name === "volume")) acc.push({ name: "volume" });
    } else {
      acc.push({ name: g.name });
    }
    return acc;
  }, []).sort((a, b) => {
    const idxA = GROUP_ORDER.indexOf(a.name);
    const idxB = GROUP_ORDER.indexOf(b.name);
    return (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);
  });

  const activeGroups = activeTab === "shadow"
    ? groups.filter(g => g.name === "upper_shadow" || g.name === "lower_shadow")
    : activeTab === "volume"
    ? groups.filter(g => g.name === "turnover_dod" || g.name === "turnover_ma5")
    : groups.filter(g => g.name === activeTab);

  const compositeRows = groups
    .filter(g => g.kind === "feature" || g.kind === "composite")
    .flatMap(g => g.rows);

  const handleNumChange = (groupName: string, key: string, val: number) => {
    setGroups(prev => {
      const PRICE_GROUPS = ["close_pct", "open_pct", "high_pct", "low_pct"];
      const SHADOW_GROUPS = ["upper_shadow", "lower_shadow"];
      
      const currentGroup = prev.find(g => g.name === groupName);
      const rowIndex = currentGroup?.rows.findIndex((r: any) => r.key === key);

      let roundedVal = val;
      if (val !== null && val !== undefined && !isNaN(val)) {
         roundedVal = parseFloat(val.toFixed(2));
      }

      return prev.map(g => {
        // A. 四价整行联动
        if (PRICE_GROUPS.includes(groupName) && PRICE_GROUPS.includes(g.name) && rowIndex !== -1 && rowIndex !== undefined) {
          return {
            ...g,
            rows: g.rows.map((r: any, i: number) => {
              if (i === rowIndex) return { ...r, param_num: roundedVal };
              return r;
            })
          };
        }
        // B. 影线整行联动
        if (SHADOW_GROUPS.includes(groupName) && SHADOW_GROUPS.includes(g.name) && rowIndex !== -1 && rowIndex !== undefined) {
          return {
            ...g,
            rows: g.rows.map((r: any, i: number) => i === rowIndex ? { ...r, param_num: roundedVal } : r)
          };
        }
        
        // C. 换手率双向换算
        if ((groupName === "turnover_dod" || groupName === "turnover_ma5") && rowIndex !== -1 && rowIndex !== undefined) {
          let targetVal = roundedVal;
          if (roundedVal !== null) {
            if (groupName === "turnover_dod" && g.name === "turnover_ma5") {
              targetVal = (roundedVal * 5) / (4 + roundedVal);
            } else if (groupName === "turnover_ma5" && g.name === "turnover_dod") {
              targetVal = roundedVal === 5 ? null : (4 * roundedVal) / (5 - roundedVal);
            }
            if (targetVal !== null) targetVal = parseFloat(targetVal.toFixed(2));
          }
          if (["turnover_dod", "turnover_ma5"].includes(g.name)) {
            return {
              ...g,
              rows: g.rows.map((r: any, i: number) => i === rowIndex ? { ...r, param_num: targetVal } : r)
            };
          }
        }

        // D. 普通更新与组内局部联动（修正边界值）
        if (g.name === groupName) {
          return {
            ...g,
            rows: g.rows.map((r: any) => {
              let newVal = r.param_num;
              // 如果改的是微涨，顺带改平盘
              if (r.key === key && (key === "negligible_up" || key === "negligible_gap_up")) newVal = roundedVal;
              if (r.key === key && (key === "flat" || key === "flat_gap")) newVal = roundedVal;
              
              if ((key === "negligible_up" || key === "negligible_gap_up") && (r.key === "flat" || r.key === "flat_gap")) newVal = roundedVal;
              if ((key === "flat" || key === "flat_gap") && (r.key === "negligible_up" || r.key === "negligible_gap_up")) newVal = roundedVal;

              // 如果改的是极跌，顺带改跌停
              if (r.key === key && (key === "extreme_down" || key === "extreme_gap_down")) newVal = roundedVal;
              if (r.key === key && (key === "limit_down" || key === "limit_gap_down")) newVal = roundedVal;
              
              if ((key === "extreme_down" || key === "extreme_gap_down") && (r.key === "limit_down" || r.key === "limit_gap_down")) newVal = roundedVal;
              if ((key === "limit_down" || key === "limit_gap_down") && (r.key === "extreme_down" || r.key === "extreme_gap_down")) newVal = roundedVal;

              return { ...r, param_num: newVal };
            })
          };
        }
        return g;
      });
    });
  };

  const handleEnabledChange = (groupName: string, key: string, checked: boolean) => {
    setGroups(prev => prev.map(g => {
      if (g.name !== groupName) return g;
      return { ...g, rows: g.rows.map((r: any) => r.key === key ? { ...r, enabled: checked ? 1 : 0 } : r) };
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    const formattedGroups = groups.map(g => ({
      ...g,
      rows: g.rows.map((r: any) => {
        let val = r.param_num;
        if (val !== null && val !== undefined && val !== "") {
          val = parseFloat(Number(val).toFixed(2));
        }
        return { ...r, param_num: val };
      })
    }));

    try {
      const res = await fetch("/api/module_config/label_params", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payload: { groups: formattedGroups, labels: labels } })
      });
      const data = await res.json();
      if (data.status === "success") {
        setToastData({ success: true, msg: `保存成功，生成版本: ${data.def_version}` });
        setDefVersion(data.def_version);
        if (data.payload && data.payload.groups) {
          setGroups(data.payload.groups);
          setLabels(data.payload.labels || []);
        }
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
        <SaveButton isDirty={true} saving={saving} onClick={handleSave} text="保存为新版本" data-save-trigger="true" />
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
            {uiTabs.map(g => (
              <button key={g.name} onClick={() => setActiveTab(g.name)} className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${activeTab === g.name ? "bg-primary text-primary-foreground" : "bg-muted/30 text-muted-foreground hover:bg-muted"}`}>
                {GROUP_NAMES[g.name] || g.name}
              </button>
            ))}
          </div>

          {activeGroups.length > 0 ? (
            <div className="space-y-6">
              {activeGroups.map(group => (
                <div key={group.name} className="border border-border/50 rounded-lg overflow-hidden bg-card">
                  {(activeTab === "shadow" || activeTab === "volume") && (
                    <div className="bg-muted/10 px-4 py-2 font-bold text-sm text-muted-foreground border-b border-border/50">
                      {GROUP_NAMES[group.name]}
                    </div>
                  )}
                  {/* 1. 如果是 kline_classify，拆分为两个表格 */}
                  {activeTab === "kline_classify" ? (
                    <div className="space-y-6 p-4 bg-background">
                      {["body_ratio", "shadow_ratio"].map((blockPrefix) => {
                        const blockRows = group.rows.filter((r: any) => r.key.startsWith(blockPrefix));
                        if (blockRows.length === 0) return null;
                        return (
                          <div key={blockPrefix} className="border border-border/50 rounded-lg overflow-hidden">
                            <div className="bg-muted/20 px-4 py-3 font-bold text-sm text-foreground border-b border-border/50">
                              {blockPrefix === "body_ratio" ? "实体占比阈值 (降序)" : "上下影线比值阈值"}
                            </div>
                            <table className="w-full text-left border-collapse">
                              <thead className="bg-muted/10 border-b border-border/50 text-xs text-muted-foreground">
                                <tr>
                                  <th className="py-2 px-4 w-[220px]">业务判定</th>
                                  <th className="py-2 px-4 w-[200px]">Key</th>
                                  <th className="py-2 px-4 w-[150px]">阈值</th>
                                  <th className="py-2 px-4 w-[80px] text-center">启用</th>
                                </tr>
                              </thead>
                              <tbody className="text-sm">
                                {blockRows.map((row: any) => (
                                  <tr key={row.key} className="border-b border-border/20 hover:bg-muted/10 transition-colors">
                                    <td className="py-2 px-4 font-medium">{row.display_name}</td>
                                    <td className="py-2 px-4 font-mono text-xs text-muted-foreground">{row.key}</td>
                                    <td className="py-2 px-4">
                                      <input
                                        type="number"
                                        className="w-full bg-background border border-border/50 rounded px-2 py-1 focus:outline-none focus:border-primary text-sm text-foreground"
                                        value={row.param_num === null || row.param_num === undefined ? "" : row.param_num}
                                        onChange={(e) => handleNumChange(group.name, row.key, e.target.value === "" ? null : parseFloat(e.target.value))}
                                      />
                                    </td>
                                    <td className="py-2 px-4 text-center">
                                      <input type="checkbox" checked={row.enabled === 1} onChange={(e) => handleEnabledChange(group.name, row.key, e.target.checked)} className="w-4 h-4 cursor-pointer" />
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    /* 2. 其他组照常统一渲染单表 */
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
                        {group.rows.map((row: any) => (
                          <tr key={row.key} className="border-b border-border/20 hover:bg-muted/10 transition-colors">
                            <td className="py-2 px-4 font-medium">{row.display_name || row.key}</td>
                            <td className="py-2 px-4 font-mono text-xs text-muted-foreground">{row.key}</td>
                            <td className="py-2 px-4">
                              {activeTab !== "boolean" && (
                                <input
                                  type="number"
                                  className="w-full bg-background border border-border/50 rounded px-2 py-1 focus:outline-none focus:border-primary text-sm text-foreground"
                                  value={row.param_num === null || row.param_num === undefined ? "" : row.param_num}
                                  onChange={(e) => handleNumChange(group.name, row.key, e.target.value === "" ? null : parseFloat(e.target.value))}
                                />
                              )}
                            </td>
                            <td className="py-2 px-4 text-center">
                              <input type="checkbox" checked={row.enabled === 1} onChange={(e) => handleEnabledChange(group.name, row.key, e.target.checked)} className="w-4 h-4 cursor-pointer" />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="p-10 text-center text-muted-foreground bg-muted/5 border border-dashed rounded-lg">
              暂无数据，或当前分组下无参数配置。
            </div>
          )}
        </>
      ) : (
        <div className="space-y-8">
          <RuleBuilder 
            groups={groups} 
            existingLabels={labels}
            onSave={(rule, labelName) => {
              const newLabel = {
                key: `label_${Date.now()}`,
                display_name: labelName,
                rule: rule
              };
              
              // 1. 更新 state
              setLabels(prev => [...prev, newLabel]);
              
              // 2. 自动触发保存
              setTimeout(() => {
                const btn = document.querySelector('button[data-save-trigger="true"]') as HTMLButtonElement;
                if (btn) btn.click();
              }, 100);
            }} 
          />
          
          <div className="border-t border-border/50 pt-8">
            <h3 className="text-lg font-bold mb-4">已保存的复合标签</h3>
            {labels.length === 0 ? (
              <div className="p-10 text-center text-muted-foreground bg-muted/5 border border-dashed rounded-lg">还没有定义任何复合标签</div>
            ) : (
              Object.entries(
                labels.reduce((acc: any, label: any) => {
                  const g = label.group || "默认组";
                  if (!acc[g]) acc[g] = [];
                  acc[g].push(label);
                  return acc;
                }, {})
              ).map(([groupName, groupLabels]: [string, any]) => (
                <div key={groupName} className="mb-8">
                  <div className="flex items-center gap-2 mb-4">
                    <span className="bg-primary/20 text-primary font-bold px-3 py-1 rounded-md text-sm">
                      编组：{groupName}
                    </span>
                    <span className="text-xs text-muted-foreground">共 {groupLabels.length} 个标签</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {groupLabels.map((row: any) => (
                <div key={row.key} className="border border-border/50 rounded-lg bg-card p-4 mb-4">
                  <div className="flex justify-between items-center mb-4">
                    <div>
                      <span className="text-base font-bold mr-2">{row.display_name}</span>
                      <code className="text-xs bg-muted px-2 py-1 rounded">{row.key}</code>
                      <span className="text-xs text-muted-foreground ml-2">[{row.group || '默认组'}]</span>
                    </div>
                    <button 
                      onClick={() => {
                        if (confirm("确定删除此复合标签吗？")) {
                          setLabels(prev => prev.filter(l => l.key !== row.key));
                          setTimeout(() => {
                            const btn = document.querySelector('button[data-save-trigger="true"]') as HTMLButtonElement;
                            if (btn) btn.click();
                          }, 100);
                        }
                      }}
                      className="text-destructive hover:bg-destructive/10 p-1.5 rounded"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                      <RuleDisplay rule={row.rule} />
                    </div>
                  ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      <SaveStatusToast isOpen={!!toastData} onClose={() => setToastData(null)} data={toastData} />
    </div>
  );
}