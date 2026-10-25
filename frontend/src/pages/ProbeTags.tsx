import { useState, useEffect } from "react";
import { Activity, Save, Loader2 } from "lucide-react";
import { CodeTag } from "../components/common/CodeTag";
import { NumberInput } from "../components/common/NumberInput";

export function ProbeTags() {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [activeTab, setActiveTab] = useState(0);

  const [formData, setFormData] = useState<Record<string, any>>({
    p_limit_up: 9.8, p_big_up: 5.0, p_mid_up: 2.5, p_small_up: 0.0,
    p_flat: 0.0, 
    p_small_down: -2.5, p_mid_down: -5.0, p_big_down: -9.8, p_limit_down: -9.8,
    v_extreme_expand: 3.0, v_expand: 2.0, v_mild_expand: 1.5, v_normal: 1.2, v_shrink: 0.8, v_extreme_shrink: 0.5,
    a_extreme: 10.0, a_huge: 7.0, a_wide: 5.0, a_normal: 3.0, a_narrow: 1.5,
  });

  const tabs = [
    {
      title: "1. 涨跌幅 (P)",
      sections: [{
        fields: [
          { key: "p_limit_up", ch: "涨停", symbol: ">" },
          { key: "p_big_up", ch: "大涨", symbol: ">" },
          { key: "p_mid_up", ch: "中涨", symbol: ">" },
          { key: "p_small_up", ch: "微涨", symbol: ">" },
          { key: "p_flat", ch: "平盘", symbol: "=" },
          { key: "p_small_down", ch: "微跌", symbol: ">=" },
          { key: "p_mid_down", ch: "中跌", symbol: ">=" },
          { key: "p_big_down", ch: "大跌", symbol: ">=" },
          { key: "p_limit_down", ch: "跌停", symbol: "<" },
        ]
      }]
    },
    {
      title: "2. 量比 (V)",
      sections: [{
        fields: [
          { key: "v_extreme_expand", ch: "天量", symbol: ">=" },
          { key: "v_expand", ch: "明显放量", symbol: ">=" },
          { key: "v_mild_expand", ch: "温和放量", symbol: ">=" },
          { key: "v_normal", ch: "平量", symbol: ">=" },
          { key: "v_shrink", ch: "明显缩量", symbol: ">=" },
          { key: "v_extreme_shrink", ch: "极度缩量", symbol: "<" },
        ]
      }]
    },
    {
      title: "3. 振幅 (A)",
      sections: [{
        fields: [
          { key: "a_extreme", ch: "极端", symbol: ">=" },
          { key: "a_huge", ch: "巨幅", symbol: ">=" },
          { key: "a_wide", ch: "宽幅", symbol: ">=" },
          { key: "a_normal", ch: "正常", symbol: ">=" },
          { key: "a_narrow", ch: "极窄", symbol: "<" },
        ]
      }]
    }
  ];

  const fetchParams = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/params/Probe_Tags`);
      const data = await res.json();
      if (data.status === "success" && data.params) setFormData(prev => ({ ...prev, ...data.params }));
    } catch (err) { console.error(err); } finally { setLoading(false); }
  };

  useEffect(() => { fetchParams(); }, []);

  const handleChange = (key: string, value: any) => { 
    setFormData(prev => ({ ...prev, [key]: value })); 
    if (key === "p_small_up") setFormData(prev => ({ ...prev, p_flat: value }));
    setIsDirty(true); 
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch(`/api/params/Probe_Tags`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(formData) });
      const data = await res.json();
      if (data.status === "success") { setIsDirty(false); alert(`✅ 基础维度已保存！`); } else { alert("❌ 保存失败：" + data.msg); }
    } catch (err: any) { alert("请求异常"); } finally { setSaving(false); }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-[18px] font-semibold mb-2 flex items-center gap-2">
          <Activity className="w-6 h-6 text-primary" /> 基础评价
        </h1>
        <p className="text-sm text-muted-foreground">定义客观日线量价特征的纯数值分界点。由底层算法直接生成标签。</p>
      </div>

      <div className="flex border-b border-border mb-6">
        {tabs.map((tab, idx) => (
          <button key={idx} onClick={() => setActiveTab(idx)} className={`px-6 py-3 font-medium text-sm transition-colors border-b-2 ${activeTab === idx ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
            {tab.title}
          </button>
        ))}
      </div>

      <div className="bg-card p-6 rounded-lg border border-border min-h-[400px]">
        {loading ? (
          <div className="flex justify-center items-center h-40 text-muted-foreground"><Loader2 className="w-6 h-6 animate-spin mr-2" /> 加载中...</div>
        ) : (
          <div className="flex flex-col md:flex-row gap-8">
            
            {/* 左侧：阈值瀑布流 */}
            <div className="flex-1 space-y-1">
              <h3 className="text-base font-bold text-foreground mb-3">区间阈值</h3>
              {tabs[activeTab].sections.map((section, sIdx) => (
                <div key={sIdx} className="flex flex-col gap-1">
                  {section.fields.map((field: any, idx: number) => (
                    <div key={field.key} className="flex items-center gap-4 py-1.5 hover:bg-muted/5 transition-colors px-2 -mx-2 rounded-md">
                      <div className="w-[80px] shrink-0">
                        <span className="text-sm font-bold text-foreground">{field.ch}</span>
                      </div>
                      <div className="w-[200px] shrink-0 flex items-center gap-2">
                        <span className="text-sm font-mono text-muted-foreground font-bold w-6 text-center">{field.symbol}</span>
                        <NumberInput value={formData[field.key]} onChange={(val) => handleChange(field.key, val)} />
                      </div>
                      <div className="flex-1 flex items-center">
                        <CodeTag>{field.key}</CodeTag>
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>

            {/* 右侧：特殊/节点说明 */}
            <div className="w-[340px] shrink-0 border-l border-border/50 pl-8 space-y-6">
              <h3 className="text-base font-bold text-foreground mb-4">节点与形态说明</h3>
              
              <div className="space-y-6">
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-foreground">涨停</span>
                    <CodeTag>is_close_limit_up</CodeTag>
                  </div>
                  <span className="text-xs text-muted-foreground">涨跌幅 &gt; 9.8，且收盘 = 最高</span>
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-foreground">触及涨停 (炸板)</span>
                    <CodeTag>hit_limit_up</CodeTag>
                  </div>
                  <span className="text-xs text-muted-foreground">最高 &gt; 9.8，且收盘 &lt; 最高</span>
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-foreground">触及跌停 (翘板)</span>
                    <CodeTag>hit_limit_down</CodeTag>
                  </div>
                  <span className="text-xs text-muted-foreground">最低 &lt; -9.8，且收盘 &gt; 最低</span>
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-foreground">跌停</span>
                    <CodeTag>is_close_limit_down</CodeTag>
                  </div>
                  <span className="text-xs text-muted-foreground">涨跌幅 &lt; -9.8，且收盘 = 最低</span>
                </div>
              </div>
            </div>

          </div>
        )}

        <div className="mt-8 flex justify-end pt-6 border-t border-border/50">
          <button onClick={handleSave} disabled={saving || !isDirty} className={`flex items-center gap-2 px-4 py-1.5 text-sm font-semibold rounded-md transition-all ${(isDirty && !saving) ? "bg-primary text-primary-foreground hover:bg-primary/90" : "bg-muted text-muted-foreground/50"}`}>
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} {saving ? "保存中..." : "保存参数"}
          </button>
        </div>
      </div>
    </div>
  );
}
