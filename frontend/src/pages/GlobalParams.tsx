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
            { key: "stage_daily_ret", label: "日均涨幅下限 (%)" },
            { key: "stage_max_dd", label: "阶段最大回撤红线 (%)" },
          ]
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

  const fetchParams = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/params/Global_Eval`);
      const data = await res.json();
      if (data.status === "success") setFormData(data.params || {});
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
                {section.fields.map((field) => (
                  <div key={field.key} className="flex items-center gap-1 w-full">
                    <label className="w-[140px] text-sm text-muted-foreground shrink-0 truncate" title={field.label}>
                      {field.label}
                    </label>
                    <div className="w-[200px] shrink-0">
                      {(field.key === "enable_touch_limit_up" || field.key === "enable_touch_limit_down") ? (
                        <select
                          value={formData[field.key] ?? "false"}
                          onChange={(e) => handleChange(field.key, e.target.value)}
                          className="w-full p-2 bg-background border border-input rounded-md text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary appearance-none cursor-pointer"
                          style={{ backgroundImage: 'url("data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22292.4%22%20height%3D%22292.4%22%3E%3Cpath%20fill%3D%22%23888%22%20d%3D%22M287%2069.4a17.6%2017.6%200%200%200-13-5.4H18.4c-5%200-9.3%201.8-12.9%205.4A17.6%2017.6%200%200%200%200%2082.2c0%205%201.8%209.3%205.4%2012.9l128%20127.9c3.6%203.6%207.8%205.4%2012.8%205.4s9.2-1.8%2012.8-5.4L287%2095c3.5-3.5%205.4-7.8%205.4-12.8%200-5-1.9-9.2-5.5-12.8z%22%2F%3E%3C%2Fsvg%3E")', backgroundRepeat: 'no-repeat', backgroundPosition: 'right 0.75rem center', backgroundSize: '0.6em' }}
                        >
                          <option value="true" className="bg-background text-foreground">True (启用)</option>
                          <option value="false" className="bg-background text-foreground">False (禁用)</option>
                        </select>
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
