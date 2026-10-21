import { useState, useEffect } from "react";
import { Settings, Save, Loader2 } from "lucide-react";

export function GlobalParams() {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [activeTab, setActiveTab] = useState(0);
  
  

  // 将所有标签页的数据结构改造为支持多张表（sections）
  const tabs = [
    {
      title: "1. 日线基础",
      sections: [
        {
          title: "1.1 日线级别特征",
          fields: [
            { key: "day_S", label: "涨停 (S) 阈值 (%)" },
            { key: "day_A", label: "大涨 (A) 阈值 (%)" },
            { key: "day_B", label: "微涨 (B) 阈值 (%)" },
            { key: "day_C", label: "平盘 (C) 阈值 (%)" },
            { key: "day_D", label: "微跌 (D) 阈值 (%)" },
            { key: "day_F", label: "大跌 (F) 阈值 (%)" },
            { key: "day_G", label: "跌停 (G) 阈值 (%)" },
            { key: "enable_touch_limit_up", label: "是否启用触及涨停" },
            { key: "enable_touch_limit_down", label: "是否启用触及跌停" },
          ]
        },
        {
          title: "1.2 振幅与量比特征",
          fields: [
            { key: "base_amp_min", label: "振幅合理下限 (%)" },
            { key: "base_amp_max", label: "振幅极值过滤 (%)" },
            { key: "base_vol_ratio", label: "量比异动参考线" },
          ]
        },
        {
          title: "1.3 扩展预留特征",
          fields: [
            { key: "reserved_feature_1", label: "预留评价特征 A" },
            { key: "reserved_feature_2", label: "预留评价特征 B" },
          ]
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
            { key: "daily_S", label: "日均涨幅 S级下限 (%)" },
            { key: "daily_A", label: "日均涨幅 A级下限 (%)" },
            { key: "daily_B", label: "日均涨幅 B级下限 (%)" },
            { key: "daily_C", label: "日均涨幅 C级下限 (%)" },
            { key: "single_day_drawdown_s_H", label: "单日回撤 S级下限 (%)" },
            { key: "single_day_drawdown_a_H", label: "单日回撤 A级下限 (%)" },
            { key: "daily_drawdown_H", label: "日均回撤下限 (%)" },
            { key: "stage_max_dd", label: "阶段最大回撤红线 (%)" },
          ]
        },
        {
          title: "2.2 主升浪评价规则 (组合条件)",
          type: "rally_groups",
          fields: []
        }
      ]
    },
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
  const baseFields = tabs[1].sections[0].fields;
  const condOptions = baseFields.map((f: any) => ({
    value: f.key,
    label: f.label
  }));

  const fetchParams = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/params/Global_Eval`);
      const data = await res.json();
      if (data.status === "success") {
        const loadedData = data.params || {};
        const initializedData = { ...loadedData };
        
        // 🚨 核心补丁：遍历所有 tabs 和 fields，强制初始化缺失的字段
        tabs.forEach(tab => {
          tab.sections.forEach(section => {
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

  const handleChange = (key: string, value: string) => {
    setFormData(prev => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch(`/api/params/Global_Eval`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (data.status === "success") alert("✅ 保存成功！");
      else alert("❌ 保存失败：" + data.msg);
    } catch (err) {
      console.error(err);
      alert("保存请求异常");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      {/* 页面标题 */}
      <div>
        <h1 className="text-2xl font-semibold mb-2 flex items-center gap-2">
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
            {tab.title}
          </button>
        ))}
      </div>

      {/* 表单内容区：多张表的循环渲染 */}
      <div className="space-y-6">
        {loading ? (
          <div className="flex justify-center items-center h-40 text-muted-foreground">
            <Loader2 className="w-6 h-6 animate-spin mr-2" /> 加载中...
          </div>
        ) : (
          tabs[activeTab].sections.map((section, sIdx) => (
            <div key={sIdx} className="bg-card p-6 rounded-lg border border-border">
              <h3 className="text-sm font-bold text-foreground mb-4 pb-2 border-b border-border/50">
                {section.title}
              </h3>
              <div className="space-y-3">
                {section.type === "rally_groups" && (
                  <div className="space-y-4">
                    {Array.from({ length: 16 }).map((_, i) => {
                      const idx = i + 1;
                      const groupName = formData[`rally_group_${idx}_name_H`] ?? "";
                      
                      return (
                        <div key={idx} className="flex flex-col gap-3 p-4 border border-border/50 rounded-lg bg-muted/5">
                          
                          {/* 第1行：标题与名称 */}
                          <div className="flex items-center gap-3">
                            <span className="text-sm font-bold text-primary w-20">主升浪{String(idx).padStart(2, '0')}</span>
                            <input
                              type="text"
                              placeholder="输入评级(如 S+)，留空则禁用"
                              value={groupName}
                              onChange={(e) => handleChange(`rally_group_${idx}_name_H`, e.target.value)}
                              className="w-64 p-2 bg-background border border-input rounded-md text-sm focus:ring-2 focus:ring-primary"
                            />
                            {!groupName && <span className="text-xs text-muted-foreground">(未填写，自动禁用)</span>}
                          </div>
                          
                          {/* 第2行：收益条件 */}
                          <div className="flex items-center gap-2 flex-wrap text-sm text-foreground">
                            <span className="w-12 text-right font-medium text-muted-foreground">收益</span>
                            <span className="text-lg text-muted-foreground">（</span>
                            <select value={formData[`rally_group_${idx}_cond_a_H`] || "stage_S"} onChange={(e) => handleChange(`rally_group_${idx}_cond_a_H`, e.target.value)} className="p-2 bg-background border border-input rounded-md text-sm">
                              {condOptions.filter(o => !o.value.includes('drawdown')).map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                            </select>
                            <select value={formData[`rally_group_${idx}_op1_H`] || "AND"} onChange={(e) => handleChange(`rally_group_${idx}_op1_H`, e.target.value)} className="p-2 bg-background border border-input rounded-md text-xs font-mono font-bold text-blue-400">
                              <option value="AND">AND</option>
                              <option value="OR">OR</option>
                            </select>
                            <select value={formData[`rally_group_${idx}_cond_b_H`] || "daily_S"} onChange={(e) => handleChange(`rally_group_${idx}_cond_b_H`, e.target.value)} className="p-2 bg-background border border-input rounded-md text-sm">
                              {condOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                            </select>
                            <span className="text-lg text-muted-foreground">）</span>
                          </div>

                          {/* 第3行：中间大逻辑 */}
                          <div className="flex items-center gap-2 pl-[76px]">
                            <select value={formData[`rally_group_${idx}_op2_H`] || "AND"} onChange={(e) => handleChange(`rally_group_${idx}_op2_H`, e.target.value)} className="p-2 bg-background border border-input rounded-md text-xs font-mono font-bold text-amber-500">
                              <option value="AND">AND</option>
                              <option value="OR">OR</option>
                              <option value="NOT">NOT</option>
                            </select>
                          </div>
                          
                          {/* 第4行：回撤条件 */}
                          <div className="flex items-center gap-2 flex-wrap text-sm text-foreground">
                            <span className="w-12 text-right font-medium text-muted-foreground">回撤</span>
                            <span className="text-lg text-muted-foreground">（</span>
                            <select value={formData[`rally_group_${idx}_cond_c_H`] || "daily_drawdown_H"} onChange={(e) => handleChange(`rally_group_${idx}_cond_c_H`, e.target.value)} className="p-2 bg-background border border-input rounded-md text-sm">
                              {condOptions.filter(o => o.value.includes('drawdown')).map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                            </select>
                            <select value={formData[`rally_group_${idx}_op3_H`] || "AND"} onChange={(e) => handleChange(`rally_group_${idx}_op3_H`, e.target.value)} className="p-2 bg-background border border-input rounded-md text-xs font-mono font-bold text-blue-400">
                              <option value="AND">AND</option>
                              <option value="OR">OR</option>
                            </select>
                            
                            <span className="text-sm text-muted-foreground ml-2">天数 &gt;</span>
                            <input
                              type="number"
                              placeholder="天数"
                              value={formData[`rally_group_${idx}_cond_d_H`] ?? ""}
                              onChange={(e) => handleChange(`rally_group_${idx}_cond_d_H`, e.target.value)}
                              className="w-24 p-2 bg-background border border-input rounded-md text-sm text-center"
                            />
                            <span className="text-lg text-muted-foreground">）</span>
                          </div>
                          
                        </div>
                      );
                    })}
                  </div>
                )}

                {section.description && (
                  <div className="text-sm text-muted-foreground bg-muted/20 p-4 rounded-md whitespace-pre-wrap font-mono">
                    {section.description}
                  </div>
                )}
                {section.fields.map((field) => (
                  <div key={field.key} className="flex items-center gap-1 w-full">
                    <label className="w-[140px] text-sm text-muted-foreground shrink-0 truncate" title={field.label}>
                      {field.label}
                    </label>
                    <div className="w-[200px] shrink-0">
                      {field.type === "select" ? (
                        <select
                          value={formData[field.key] ?? ""}
                          onChange={(e) => handleChange(field.key, e.target.value)}
                          className="w-full p-2 bg-background border border-input rounded-md text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary appearance-none cursor-pointer"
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
                          className="w-full p-2 bg-background border border-input rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                      ) : (
                        <input
                          type="number"
                          step="any"
                          value={formData[field.key] ?? ""}
                          onChange={(e) => handleChange(field.key, e.target.value)}
                          className="w-full p-2 bg-background border border-input rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                      )}
                    </div>
                    {/* 右侧预留备注区 */}
                    <div className="flex-1 text-xs text-muted-foreground/40 italic pl-2">
                      {/* 备注 */}
                    </div>
                  </div>
                ))}
              </div>
              
              {/* 独立的保存按钮 */}
              <div className="mt-6 flex justify-end border-t border-border/50 pt-4">
                <button
                  onClick={handleSave}
                  disabled={loading || saving}
                  className="flex items-center gap-2 px-6 py-2.5 bg-primary text-primary-foreground font-semibold rounded-md hover:bg-primary/90 transition-colors disabled:opacity-50"
                >
                  {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                  {saving ? "保存中..." : "保存参数"}
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
