import { useState, useEffect } from "react";
import { useLocation } from "react-router";
import { Settings, Save, Loader2 } from "lucide-react";

export function ParamSettings() {
  const location = useLocation();
  const isPipeline = location.pathname.includes("pipeline");
  const [activeTab, setActiveTab] = useState<"Global_Eval" | "params_SampleInput">(
    isPipeline ? "params_SampleInput" : "Global_Eval"
  );
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<Record<string, any>>({});

  // 定义两套参数的默认结构，严格按照分组罗列
  const globalGroups = [
    {
      title: "1. 基准评价 - 日线级别 (已固化)",
      fields: [
        { key: "day_S", label: "涨停 (S) 阈值 (%)" },
        { key: "day_A", label: "大涨 (A) 阈值 (%)" },
        { key: "day_B", label: "微涨 (B) 阈值 (%)" },
        { key: "day_C", label: "平盘 (C) 阈值 (%)" },
        { key: "day_D", label: "微跌 (D) 阈值 (%)" },
        { key: "day_E", label: "中跌 (E) 阈值 (%)" },
        { key: "day_F", label: "大跌 (F) 阈值 (%)" },
        { key: "day_G", label: "跌停 (G) 阈值 (%)" },
        { key: "amp_min_limit", label: "振幅合理下限 (%) [占位]" },
        { key: "amp_max_limit", label: "振幅极值过滤 (%) [占位]" },
      ]
    },
    {
      title: "2. 收益评价 - 阶段级别 (已确认)",
      fields: [
        { key: "stage_S", label: "阶段 S级下限 (%)" },
        { key: "stage_A", label: "阶段 A级下限 (%)" },
        { key: "stage_B", label: "阶段 B级下限 (%)" },
        { key: "stage_C", label: "阶段 C级下限 (%)" },
        { key: "stage_daily_ret", label: "日均涨幅下限 (%)" },
      ]
    },
    {
      title: "3. 风险评价 - 阶段级别 (已确认)",
      fields: [
        { key: "stage_max_dd", label: "阶段最大回撤限制 (%)" },
        { key: "risk_downward_vol", label: "下行波动率 [占位]" },
      ]
    },
    {
      title: "4. 振幅评价 - 有效性 (占位)",
      fields: [
        { key: "amp_valid_ratio", label: "有效放量振幅比 [占位]" },
      ]
    },
    {
      title: "5. 量变指标 - 资金行为 (占位)",
      fields: [
        { key: "vol_change_ratio", label: "换手异动比 [占位]" },
      ]
    },
    {
      title: "6. 绩效评价 - 资金级别 (占位)",
      fields: [
        { key: "fund_sharpe", label: "夏普比率目标" },
        { key: "fund_sortino", label: "索提诺比率目标" },
        { key: "fund_calmar", label: "卡玛比率目标" },
        { key: "prob_threshold", label: "信号发生概率门槛 (%)" },
      ]
    },
  ];

  const pipelineGroups = [
    {
      title: "1. 形态与阶段",
      fields: [
        { key: "n_back_low", label: "跌破 N 天新低" },
        { key: "min_d1_gap", label: "D1 最小间隔 (天)" },
        { key: "ta_window", label: "TA20 计算窗口" },
        { key: "pd2_length", label: "PD2 地量期长度" },
        { key: "x_days", label: "防伪观察期 (天)" },
      ]
    },
    {
      title: "2. 异动信号",
      fields: [
        { key: "a_chg", label: "A类 单日涨幅 (%)" },
        { key: "a_ratio_lo", label: "A类 量比下限" },
        { key: "a_ratio_hi", label: "A类 量比上限" },
        { key: "b_chg_3d", label: "B类 3日涨幅 (%)" },
        { key: "b_ratio_lo", label: "B类 量比下限" },
        { key: "b_ratio_hi", label: "B类 量比上限" },
      ]
    },
    {
      title: "3. 流通股本",
      fields: [
        { key: "share_cap_min_limit", label: "关卡下限" },
        { key: "share_cap_max_limit", label: "关卡上限" },
        { key: "share_cap_ref_low", label: "合理区间下限" },
        { key: "share_cap_ref_high", label: "合理区间上限" },
      ]
    },
    {
      title: "4. 阶段低价",
      fields: [
        { key: "stage_low_min_limit", label: "关卡下限" },
        { key: "stage_low_max_limit", label: "关卡上限" },
        { key: "stage_low_ref_low", label: "合理区间下限" },
        { key: "stage_low_ref_high", label: "合理区间上限" },
      ]
    },
    {
      title: "5. 流通市值",
      fields: [
        { key: "mkt_cap_min_limit", label: "关卡下限" },
        { key: "mkt_cap_max_limit", label: "关卡上限" },
        { key: "mkt_cap_ref_low", label: "合理区间下限" },
        { key: "mkt_cap_ref_high", label: "合理区间上限" },
      ]
    }
  ];

  const currentGroups = activeTab === "Global_Eval" ? globalGroups : pipelineGroups;

  // 拉取参数
  const fetchParams = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/params/${activeTab}`);
      const data = await res.json();
      if (data.status === "success") {
        setFormData(data.params || {});
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (location.pathname.includes("pipeline")) {
      setActiveTab("params_SampleInput");
    } else {
      setActiveTab("Global_Eval");
    }
  }, [location.pathname]);

  useEffect(() => {
    fetchParams();
  }, [activeTab]);

  const handleChange = (key: string, value: string) => {
    setFormData(prev => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch(`/api/params/${activeTab}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (data.status === "success") {
        alert("✅ 保存成功！");
      } else {
        alert("❌ 保存失败：" + data.msg);
      }
    } catch (err) {
      console.error(err);
      alert("保存请求异常");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold mb-2 flex items-center gap-2">
          <Settings className="w-6 h-6 text-primary" />
          参数设置
        </h1>
        <p className="text-sm text-muted-foreground">管理系统顶层准则与基础流程的专属参数。</p>
      </div>

      {/* Tab 切换 */}
      <div className="flex border-b border-border">
        <button
          onClick={() => { setActiveTab("Global_Eval"); window.history.pushState({}, "", "/strategy/global"); }}
          className={`px-6 py-3 font-medium text-sm transition-colors border-b-2 ${
            activeTab === "Global_Eval" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          通用规则 (Global_Eval)
        </button>
        <button
          onClick={() => { setActiveTab("params_SampleInput"); window.history.pushState({}, "", "/strategy/pipeline"); }}
          className={`px-6 py-3 font-medium text-sm transition-colors border-b-2 ${
            activeTab === "params_SampleInput" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          基础流程 (params_SampleInput)
        </button>
      </div>

      {/* 表单区 */}
      <div className="bg-card p-6 rounded-lg border border-border">
        {loading ? (
          <div className="flex justify-center items-center h-40 text-muted-foreground">
            <Loader2 className="w-6 h-6 animate-spin mr-2" /> 加载中...
          </div>
        ) : (
          <div className="space-y-8">
            {currentGroups.map((group, gIdx) => (
              <div key={gIdx}>
                <h3 className="text-sm font-bold text-foreground mb-4 pb-2 border-b border-border/50">
                  {group.title}
                </h3>
                <div className="space-y-3">
                  {group.fields.map((field) => (
                    <div key={field.key} className="flex items-center gap-4">
                      <label className="w-48 text-sm text-muted-foreground shrink-0">{field.label}</label>
                      <input
                        type="number"
                        step="any"
                        value={formData[field.key] ?? ""}
                        onChange={(e) => handleChange(field.key, e.target.value)}
                        className="flex-1 p-2 bg-background border border-input rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-8 flex justify-end border-t border-border/50 pt-4">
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
    </div>
  );
}
