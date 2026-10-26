import { useState, useEffect } from "react";
import { Settings, Save, Loader2 } from "lucide-react";

export function GlobalParams() {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [activeTab, setActiveTab] = useState(0);
  const [isDirty, setIsDirty] = useState(false);
  
  

  // 将所有标签页的数据结构改造为支持多张表（sections）
  const tabs = [
    {
      title: "1. 基础评价",
      sections: [
        {
          title: "1.1 日线特征标识",
          fields: [
            { key: "readonly_limit_up", label: "涨停", type: "text_only", value: "" },
            { key: "readonly_limit_down", label: "跌停", type: "text_only", value: "" },
            { key: "readonly_touch_up", label: "触及涨停", type: "text_only", value: "" },
            { key: "readonly_touch_down", label: "触及跌停", type: "text_only", value: "" }
          ]
        },
        {
          title: "1.2 日线涨跌幅",
          fields: [
            { key: "day_S", label: "涨停 (S) 阈值 (%)" },
            { key: "day_A", label: "大涨 (A) 阈值 (%)" },
            { key: "day_B", label: "微涨 (B) 阈值 (%)" },
            { key: "day_C", label: "平盘 (C) 阈值 (%)" },
            { key: "day_D", label: "微跌 (D) 阈值 (%)" },
            { key: "day_F", label: "大跌 (F) 阈值 (%)" },
            { key: "day_G", label: "跌停 (G) 阈值 (%)" },
            { key: "hit_limit_up_H", label: "启用触及涨停", type: "select", options: ["true", "false"] },
            { key: "hit_limit_down_H", label: "启用触及跌停", type: "select", options: ["true", "false"] },
          ]
        },
        {
          title: "1.3 预留分时线评价",
          fields: [],
          description: `占位
占位
占位`
        },
        {
          title: "1.4 振幅评价",
          fields: [
            { key: "amp_extreme_S_H", label: "极端震荡 (S) 阈值 (%)" },
            { key: "amp_huge_S_H", label: "巨幅震荡 (S) 阈值 (%)" },
            { key: "amp_wide_S_H", label: "宽幅震荡 (S) 阈值 (%)" },
            { key: "amp_narrow_S_H", label: "窄幅震荡 (S) 阈值 (%)" },
            { key: "amp_none_S_H", label: "无震荡 (S) 阈值 (%)" },
          ]
        },
        {
          title: "1.5 量比评价 (预留)",
          fields: [],
          description: `占位
占位
占位`
        }
      ]
    },
    {
      title: "2. 收益风险",
      sections: [
        {
          title: "2.1 收益与风险参数",
          fields: [
            { key: "stage_S", label: "累积涨幅 S级下限 (%)" },
            { key: "stage_A", label: "累积涨幅 A级下限 (%)" },
            { key: "stage_B", label: "累积涨幅 B级下限 (%)" },
            { key: "stage_C", label: "累积涨幅 C级下限 (%)" },
            { key: "readonly_stage_D", label: "累积涨幅 D级上限", type: "text_only" },
            { key: "daily_S", label: "日均涨幅 S级下限 (%)" },
            { key: "daily_A", label: "日均涨幅 A级下限 (%)" },
            { key: "daily_B", label: "日均涨幅 B级下限 (%)" },
            { key: "daily_C", label: "日均涨幅 C级下限 (%)" },
            { key: "daily_drawdown_b_H", label: "日均回撤 -B级下限 (%)" },
            { key: "daily_drawdown_a_H", label: "日均回撤 -A级下限 (%)" },
            { key: "daily_drawdown_s_H", label: "日均回撤 -S级下限 (%)" },
            { key: "stage_max_dd", label: "阶段最大回撤红线 (%)" },
          ]
        },
        {
          title: "2.2 主升浪评价 (自定义规则)",
          fields: [],
          type: "rally_editor"
        }
      ]
    },,
    {
      title: "3. 资金效率",
      sections: [
        {
          title: "3.1 资金与概率参数",
          fields: [
            { key: "fund_sharpe", label: "夏普比率目标" },
            { key: "fund_sortino", label: "索提诺比率目标" },
            { key: "fund_calmar", label: "卡玛比率目标" },
            { key: "prob_threshold", label: "信号发生概率门槛 (%)" },
            { key: "target_position", label: "目标仓位定义 (小数)" },
          ]
        }
      ]
    },
    {
      title: "4. 意图识别",
      sections: [
        {
          title: "4.1 意图识别参数",
          fields: [
            { key: "intent_absorb_score", label: "吸筹识别分数门槛" },
            { key: "intent_washout_score", label: "洗盘识别分数门槛" },
          ]
        }
      ]
    },
    {
      title: "5. 外部响应",
      sections: [
        {
          title: "5.1 外部响应参数",
          fields: [
            { key: "ext_signal_turnover", label: "信号/启动日换手比门槛" },
            { key: "ext_market_resonance", label: "市场共振情绪阈值" },
          ]
        }
      ]
    }
  ];

  // 动态从“表1 (收益与风险参数)”提取选项
  const baseFields = tabs[1]?.sections?.[0]?.fields ?? [];
  const condOptions = baseFields.map((f: any) => ({
    value: f.key,
    label: f.label
  }));

  const getReadonlyText = (key: string) => {
    // 继承自 2.1 的参数值
    const sCum = formData.stage_S ?? 75;
    const aCum = formData.stage_A ?? 50;
    const bCum = formData.stage_B ?? 25;
    const sDaily = formData.daily_S ?? 7.5;
    const aDaily = formData.daily_A ?? 5;
    const bDaily = formData.daily_B ?? 2.5;

    if (key === "readonly_stage_D") return `${formData.stage_C ?? 0}`;
    if (key === "readonly_limit_up") return `涨跌幅 > ${formData.day_S ?? 9.8}%，且最高=收盘`;
    if (key === "readonly_limit_down") return `涨跌幅 < ${formData.day_G ?? -9.8}%，且最低=收盘`;
    if (key === "readonly_touch_up") return `最高 > ${formData.day_S ?? 9.8}%，且最高>收盘`;
    if (key === "readonly_touch_down") return `最低 < ${formData.day_G ?? -9.8}%，且最低<收盘`;
    
    // 主升浪 9 种评级
    if (key === "rally_s_plus") return `累积涨幅 ≥ ${sCum}% AND 日均涨幅 ≥ ${sDaily}%`;
    if (key === "rally_s") return `累积涨幅 ≥ ${sCum}% AND 日均涨幅 ≥ ${aDaily}%`;
    if (key === "rally_s_minus") return `累积涨幅 ≥ ${sCum}% AND 日均涨幅 ≥ ${bDaily}%`;
    if (key === "rally_a_plus") return `累积涨幅 ≥ ${aCum}% AND 日均涨幅 ≥ ${sDaily}%`;
    if (key === "rally_a") return `累积涨幅 ≥ ${aCum}% AND 日均涨幅 ≥ ${aDaily}%`;
    if (key === "rally_a_minus") return `累积涨幅 ≥ ${aCum}% AND 日均涨幅 ≥ ${bDaily}%`;
    if (key === "rally_b_plus") return `累积涨幅 ≥ ${bCum}% AND 日均涨幅 ≥ ${sDaily}%`;
    if (key === "rally_b") return `累积涨幅 ≥ ${bCum}% AND 日均涨幅 ≥ ${aDaily}%`;
    if (key === "rally_b_minus") return `累积涨幅 ≥ ${bCum}% AND 日均涨幅 ≥ ${bDaily}%`;
    
    return "";
  };

  const fetchParams = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/params/Global_Eval`);
      const data = await res.json();
      if (data.status === "success") {
        setIsDirty(false);
        const loadedData = data.params || {};
        const initializedData = { ...loadedData };
        
        // 🚨 核心补丁：遍历所有 tabs 和 fields，强制初始化缺失的字段
        tabs.forEach(tab => {
          tab?.sections.forEach(section => {
            if (section.fields) {
              section.fields.forEach((field: any) => {
                if (initializedData[field.key] === undefined || initializedData[field.key] === null) {
                  if (field.key === "single_day_drawdown_s_H") initializedData[field.key] = -5.0;
                  else if (field.key === "single_day_drawdown_a_H") initializedData[field.key] = -8.0;
                  else if (field.key === "daily_drawdown_H") initializedData[field.key] = -3.0;
                  else if (field.type === "select") initializedData[field.key] = field.options?.[0] || "AND";
                  else if (field.key.startsWith("rally_group_") && field.key.endsWith("_name_H")) initializedData[field.key] = "";
                  else initializedData[field.key] = "";
                }
              });
            }
          });
        });
        
        // 手动补齐 16 组公式所需的缺失字段 (cond_a, cond_b, op1, op3 等)
        for (let i = 1; i <= 16; i++) {
          if (initializedData[`rally_group_${i}_cond_a_H`] === undefined) initializedData[`rally_group_${i}_cond_a_H`] = "stage_S";
          if (initializedData[`rally_group_${i}_cond_b_H`] === undefined) initializedData[`rally_group_${i}_cond_b_H`] = "daily_S";
          if (initializedData[`rally_group_${i}_op1_H`] === undefined) initializedData[`rally_group_${i}_op1_H`] = "AND";
          if (initializedData[`rally_group_${i}_op3_H`] === undefined) initializedData[`rally_group_${i}_op3_H`] = "AND";
          if (initializedData[`rally_group_${i}_cond_c_H`] === undefined) initializedData[`rally_group_${i}_cond_c_H`] = "daily_drawdown_H";
          if (initializedData[`rally_group_${i}_cond_d_H`] === undefined) initializedData[`rally_group_${i}_cond_d_H`] = "";
        }
        
        setFormData(initializedData);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchParams();
  }, []);

  const handleChange = (key: string, value: any) => {
    setFormData(prev => ({ ...prev, [key]: value }));
    setIsDirty(true);
  };

  const handleSave = async () => {
    console.log('🔥 [DEBUG] 前端即将提交的参数:', formData);
    setSaving(true);
    try {
      const res = await fetch(`/api/params/Global_Eval`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      
      if (data.status === "success") {
        setIsDirty(false);
        alert(`✅ 参数已保存！
版本号(快照): ${data.run_id || "未知"}`);
      } else {
        alert("❌ 保存失败：" + data.msg);
      }
    } catch (err: any) {
      alert("请求异常: " + (err.message || "网络错误"));
    } finally {
      // 核心修复：无论成功还是失败，必须在 finally 里解除 loading 状态
      setSaving(false);
    }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      {/* 页面标题 */}
      <div>
        <h1 className="text-[18px]  font-semibold mb-2 flex items-center gap-2">
          <Settings className="w-6 h-6 text-primary" />
          通用规则 (Global_Eval)
        </h1>
        <p className="text-sm text-muted-foreground">管理系统顶层准则与基础评价规则。</p>
      </div>

      {/* 标签栏 */}
      <div className="flex border-b border-border mb-6">
        {tabs.map((tab, idx) => (
          <button
            key={idx}
            onClick={() => setActiveTab(idx)}
            className={`px-6 py-3 font-medium text-sm transition-colors border-b-2 ${
              activeTab === idx
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab?.title}
          </button>
        ))}
      </div>

      {/* 唯一的全局大卡片 */}
      <div className="bg-card p-6 rounded-lg border border-border">
        {loading ? (
          <div className="flex justify-center items-center h-40 text-muted-foreground">
            <Loader2 className="w-6 h-6 animate-spin mr-2" /> 加载中...
          </div>
        ) : (
          <div className="space-y-8">
            {tabs[activeTab]?.sections.map((section: any, sIdx: number) => (
              <div key={sIdx} className={sIdx > 0 ? "pt-6 border-t border-border/50" : ""}>
                <h3 className="text-base font-bold text-foreground mb-4 pb-2 border-b border-border/50">
                  {section.title}
                </h3>
                
                {section.type === "rally_editor" ? (
                  <div className="space-y-3">
                    {Array.from({ length: 9 }).map((_, i) => {
                      const idx = i + 1;
                      return (
                        <div key={idx} className="flex items-center gap-4 w-full pl-8">
                          <span className="w-[100px] text-sm text-muted-foreground shrink-0 font-medium">主升浪{String(idx).padStart(2, '0')}</span>
                          
                          <div className="flex items-center gap-2 flex-1">
                            <select 
                              value={formData[`rally_rule_${idx}_cum_H`] || "stage_S"} 
                              onChange={(e) => handleChange(`rally_rule_${idx}_cum_H`, e.target.value)} 
                              className="h-9 px-3 bg-background border border-input rounded-md text-sm w-[140px]"
                            >
                              <option value="stage_S">累积涨幅 S级</option>
                              <option value="stage_A">累积涨幅 A级</option>
                              <option value="stage_B">累积涨幅 B级</option>
                            </select>
                            <span className="text-sm font-bold text-muted-foreground px-2">AND</span>
                            <select 
                              value={formData[`rally_rule_${idx}_daily_H`] || "daily_S"} 
                              onChange={(e) => handleChange(`rally_rule_${idx}_daily_H`, e.target.value)} 
                              className="h-9 px-3 bg-background border border-input rounded-md text-sm w-[140px]"
                            >
                              <option value="daily_S">日均涨幅 S级</option>
                              <option value="daily_A">日均涨幅 A级</option>
                              <option value="daily_B">日均涨幅 B级</option>
                            </select>
                            <span className="text-sm font-bold text-muted-foreground px-2">评级：</span>
                            <input 
                              type="text" 
                              value={formData[`rally_rule_${idx}_grade_H`] ?? ""} 
                              onChange={(e) => handleChange(`rally_rule_${idx}_grade_H`, e.target.value)} 
                              className="h-9 px-3 bg-background border border-input rounded-md text-sm w-[100px] text-center font-mono" 
                              placeholder="如 S+"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : section.type === "rally_groups" ? (
                  <div className="space-y-4">
                    {Array.from({ length: 16 }).map((_, i) => {
                      const idx = i + 1;
                      const groupName = formData[`rally_group_${idx}_name_H`] ?? "";
                      return (
                        <div key={idx} className="flex flex-col gap-3 p-4 border border-border/50 rounded-lg bg-muted/5">
                          <div className="flex items-center gap-3">
                            <span className="text-sm font-bold text-primary w-20">主升浪{String(idx).padStart(2, '0')}</span>
                            <input
                              type="text"
                              placeholder="输入评级(如 S+)，留空则禁用"
                              value={groupName}
                              onChange={(e) => handleChange(`rally_group_${idx}_name_H`, e.target.value)}
                              className="w-64 h-9 px-3 bg-background border border-input rounded-md text-sm focus:ring-2 focus:ring-primary"
                            />
                            {!groupName && <span className="text-xs text-muted-foreground">(未填写，自动禁用)</span>}
                          </div>
                          
                          <div className="flex items-center gap-2 flex-wrap text-sm text-foreground">
                            <span className="w-12 text-right font-medium text-muted-foreground">收益</span>
                            <span className="text-lg text-muted-foreground">（</span>
                            <select value={formData[`rally_group_${idx}_cond_a_H`] || "stage_S"} onChange={(e) => handleChange(`rally_group_${idx}_cond_a_H`, e.target.value)} className="h-9 px-3 bg-background border border-input rounded-md text-sm">
                              {condOptions.filter((o: any) => !o.value.includes('drawdown')).map((o: any) => <option key={o.value} value={o.value}>{o.label}</option>)}
                            </select>
                            <select value={formData[`rally_group_${idx}_op1_H`] || "AND"} onChange={(e) => handleChange(`rally_group_${idx}_op1_H`, e.target.value)} className="h-9 px-2 bg-background border border-input rounded-md text-xs font-mono font-bold text-blue-400">
                              <option value="AND">AND</option>
                              <option value="OR">OR</option>
                            </select>
                            <select value={formData[`rally_group_${idx}_cond_b_H`] || "daily_S"} onChange={(e) => handleChange(`rally_group_${idx}_cond_b_H`, e.target.value)} className="h-9 px-3 bg-background border border-input rounded-md text-sm">
                              {condOptions.filter((o: any) => !o.value.includes('drawdown')).map((o: any) => <option key={o.value} value={o.value}>{o.label}</option>)}
                            </select>
                            <span className="text-lg text-muted-foreground">）</span>
                          </div>

                          <div className="flex items-center gap-2 pl-[76px]">
                            <select value={formData[`rally_group_${idx}_op2_H`] || "AND"} onChange={(e) => handleChange(`rally_group_${idx}_op2_H`, e.target.value)} className="h-9 px-2 bg-background border border-input rounded-md text-xs font-mono font-bold text-amber-500">
                              <option value="AND">AND</option>
                              <option value="OR">OR</option>
                              <option value="NOT">NOT</option>
                            </select>
                          </div>
                          
                          <div className="flex items-center gap-2 flex-wrap text-sm text-foreground">
                            <span className="w-12 text-right font-medium text-muted-foreground">回撤</span>
                            <span className="text-lg text-muted-foreground">（</span>
                            <select value={formData[`rally_group_${idx}_cond_c_H`] || "daily_drawdown_H"} onChange={(e) => handleChange(`rally_group_${idx}_cond_c_H`, e.target.value)} className="h-9 px-3 bg-background border border-input rounded-md text-sm">
                              {condOptions.filter((o: any) => o.value.includes('drawdown')).map((o: any) => <option key={o.value} value={o.value}>{o.label}</option>)}
                            </select>
                            <select value={formData[`rally_group_${idx}_op3_H`] || "AND"} onChange={(e) => handleChange(`rally_group_${idx}_op3_H`, e.target.value)} className="h-9 px-2 bg-background border border-input rounded-md text-xs font-mono font-bold text-blue-400">
                              <option value="AND">AND</option>
                              <option value="OR">OR</option>
                            </select>
                            
                            <span className="text-sm text-muted-foreground ml-2">天数 &gt;</span>
                            <input
                              type="number"
                              placeholder="天数"
                              value={formData[`rally_group_${idx}_cond_d_H`] ?? ""}
                              onChange={(e) => handleChange(`rally_group_${idx}_cond_d_H`, e.target.value)}
                              className="w-24 h-9 px-3 bg-background border border-input rounded-md text-sm text-center"
                            />
                            <span className="text-lg text-muted-foreground">）</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {section.fields.length === 0 && section.description && (
                      <div className="text-sm text-muted-foreground bg-muted/20 p-4 rounded-md whitespace-pre-wrap font-mono">
                        {section.description}
                      </div>
                    )}
                    {section.fields.map((field: any) => (
                      <div key={field.key} className="flex items-center gap-4 w-full">
                        <label className="w-[160px] text-sm shrink-0 truncate text-muted-foreground" title={field.label}>
                          {field.label}
                        </label>
                        
                        <div className="w-[450px] shrink-0">
                          {field.type === "text_only" ? (
                        <div className="text-sm text-muted-foreground/70 h-9 flex items-center whitespace-nowrap">
                          {getReadonlyText(field.key)}
                        </div>
                      ) : field.type === "select" ? (
                            <select
                              value={formData[field.key] ?? ""}
                              onChange={(e) => handleChange(field.key, e.target.value)}
                              className="w-full h-9 px-3 bg-background border border-input rounded-md text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary appearance-none cursor-pointer"
                              style={{ backgroundImage: 'url("data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22292.4%22%20height%3D%22292.4%22%3E%3Cpath%20fill%3D%22%23888%22%20d%3D%22M287%2069.4a17.6%2017.6%200%200%200-13-5.4H18.4c-5%200-9.3%201.8-12.9%205.4A17.6%2017.6%200%200%200%200%2082.2c0%205%201.8%209.3%205.4%2012.9l128%20127.9c3.6%203.6%207.8%205.4%2012.8%205.4s9.2-1.8%2012.8-5.4L287%2095c3.5-3.5%205.4-7.8%205.4-12.8%200-5-1.9-9.2-5.5-12.8z%22%2F%3E%3C%2Fsvg%3E")', backgroundRepeat: 'no-repeat', backgroundPosition: 'right 0.75rem center', backgroundSize: '0.6em' }}
                            >
                              {field.options?.map((opt: string) => (
                                <option key={opt} value={opt} className="bg-background text-foreground">{opt}</option>
                              ))}
                            </select>
                          ) : field.type === "text" ? (
                            <input
                              type="text"
                              value={formData[field.key] ?? ""}
                              onChange={(e) => handleChange(field.key, e.target.value)}
                              className="w-full h-9 px-3 bg-background border border-input rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                            />
                          ) : (
                            <input
                              type="number"
                              step="any"
                              value={formData[field.key] ?? ""}
                              onChange={(e) => handleChange(field.key, e.target.value)}
                              className="w-full h-9 px-3 bg-background border border-input rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                            />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* 全局唯一保存按钮 */}
        <div className="mt-8 flex justify-end border-t border-border/50 pt-6">
          <button
            onClick={handleSave}
            disabled={saving || !isDirty}
            className={`flex items-center gap-2 px-4 py-1.5 text-sm font-semibold rounded-md transition-all ${
              (isDirty && !saving)
                ? "bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer" 
                : "bg-muted text-muted-foreground/50 cursor-not-allowed"
            }`}
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {saving ? "保存中..." : "保存参数"}
          </button>
        </div>
      </div>
    </div>
  );
}
