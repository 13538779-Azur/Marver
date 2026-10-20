import { useState, useEffect } from "react";
import { Settings, Save, Loader2 } from "lucide-react";

export function PipelineParams() {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<Record<string, any>>({});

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
    },
    {
      title: "6. 主升浪校验",
      fields: [
        { key: "rally_min_cum_gain", label: "主升浪最低累积涨幅 (%)" },
        { key: "rally_window_n", label: "主升浪判定窗口 (天)" },
      ]
    }
  ];

  const fetchParams = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/params/params_SampleInput`);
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
      const res = await fetch(`/api/params/params_SampleInput`, {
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
          基础流程 (params_SampleInput)
        </h1>
        <p className="text-sm text-muted-foreground">管理基础流程与形态的专属参数。</p>
      </div>

      <div className="bg-card p-6 rounded-lg border border-border">
        {loading ? (
          <div className="flex justify-center items-center h-40 text-muted-foreground">
            <Loader2 className="w-6 h-6 animate-spin mr-2" /> 加载中...
          </div>
        ) : (
          <div className="space-y-8">
            {pipelineGroups.map((group, gIdx) => (
              <div key={gIdx}>
                <h3 className="text-sm font-bold text-foreground mb-4 pb-2 border-b border-border/50">
                  {group.title}
                </h3>
                <div className="space-y-3">
                  {group.fields.map((field) => (
                    <div key={field.key} className="flex items-center gap-4 w-full">
                      <label className="w-56 text-sm text-muted-foreground shrink-0" title={field.label}>
                        {field.label}
                      </label>
                      
                      {/* 输入框占 40% */}
                      <div className="w-[40%] min-w-[200px]">
                        {field.key === "enable_touch_limit_up" ? (
                          <select
                            value={formData[field.key] ?? "false"}
                            onChange={(e) => handleChange(field.key, e.target.value)}
                            className="w-full p-2 bg-background border border-input rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                          >
                            <option value="true">True (启用)</option>
                            <option value="false">False (禁用)</option>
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

                      {/* 预留备注区占剩余空间 */}
                      <div className="flex-1 text-xs text-muted-foreground/50 italic pl-2">
                        {/* 这里未来放备注内容 */}
                      </div>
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
