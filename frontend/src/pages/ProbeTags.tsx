import { useState, useEffect } from "react";
import { Activity, Save, Loader2 } from "lucide-react";
import { CodeTag } from "../components/common/CodeTag";
import { NumberInput } from "../components/common/NumberInput";
import { SaveStatusToast } from "../components/common/SaveStatusToast";

export function ProbeTags() {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [activeTab, setActiveTab] = useState(0);
  const [toastData, setToastData] = useState<any>(null);

  const [formData, setFormData] = useState<Record<string, any>>({
    p_limit_up: 9.8, p_big_up: 5.0, p_mid_up: 2.5, p_small_up: 0.0, p_flat: 0.0, 
    p_small_down: -2.5, p_mid_down: -5.0, p_big_down: -9.8, p_limit_down: -9.8,
    
    v_ma_huge_surge: 2.14, v_ma_big_surge: 1.67, v_ma_mild_surge: 1.25, v_ma_small_surge: 1.00,
    v_ma_flat: 1.00, v_ma_small_shrink: 0.83, v_ma_mild_shrink: 0.56, v_ma_extreme_shrink: 0.56,
    v_dod_huge_surge: 3.00, v_dod_big_surge: 2.00, v_dod_mild_surge: 1.25, v_dod_small_surge: 1.00,
    v_dod_flat: 1.00, v_dod_small_shrink: 0.80, v_dod_mild_shrink: 0.50, v_dod_extreme_shrink: 0.50,
    
    a_extreme: 19.6, a_huge: 15.0, a_wide: 10.0, a_normal: 5.0, a_narrow: 0.0, a_flat: 0.0,
    gap_limit_up: 9.8, gap_big_high: 5.0, gap_mid_high: 2.5, gap_small_high: 0.0,
    gap_small_low: -2.5, gap_mid_low: -5.0, gap_big_low: -9.8, gap_limit_down: -9.8,
    
    w_output_normal: true,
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
      title: "2. 量能对比 (V)",
      isSplit: true,
      left: {
        title: "均量比 (TR/TA5) - 主",
        fields: [
          { key: "v_ma_huge_surge", ch: "巨幅放量", symbol: ">" },
          { key: "v_ma_big_surge", ch: "大幅放量", symbol: ">" },
          { key: "v_ma_mild_surge", ch: "温和放量", symbol: ">" },
          { key: "v_ma_small_surge", ch: "轻微放量", symbol: ">" },
          { key: "v_ma_flat", ch: "平量", symbol: "=", isFixed: true, fixedVal: "1.00" },
          { key: "v_ma_small_shrink", ch: "轻微缩量", symbol: ">" },
          { key: "v_ma_mild_shrink", ch: "温和缩量", symbol: ">" },
          { key: "v_ma_extreme_shrink", ch: "极致缩量", symbol: "<=", isLinked: true },
        ]
      },
      right: {
        title: "单日环比 (TRi/TRi-1) - 联动",
        fields: [
          { key: "v_dod_huge_surge", ch: "巨幅放量", symbol: ">" },
          { key: "v_dod_big_surge", ch: "大幅放量", symbol: ">" },
          { key: "v_dod_mild_surge", ch: "温和放量", symbol: ">" },
          { key: "v_dod_small_surge", ch: "轻微放量", symbol: ">" },
          { key: "v_dod_flat", ch: "平量", symbol: "=", isFixed: true, fixedVal: "1.00" },
          { key: "v_dod_small_shrink", ch: "轻微缩量", symbol: ">" },
          { key: "v_dod_mild_shrink", ch: "温和缩量", symbol: ">" },
          { key: "v_dod_extreme_shrink", ch: "极致缩量", symbol: "<=", isLinked: true },
        ]
      }
    },
    {
      title: "3. 振幅与开盘 (A)",
      isSplit: true,
      left: {
        title: "全天振幅 (Amplitude)",
        fields: [
          { key: "a_extreme", ch: "极端", symbol: ">" },
          { key: "a_huge", ch: "巨幅", symbol: ">" },
          { key: "a_wide", ch: "宽幅", symbol: ">" },
          { key: "a_normal", ch: "正常", symbol: ">" },
          { key: "a_narrow", ch: "极窄", symbol: ">" },
          { key: "a_flat", ch: "无波动", symbol: "=", isAmplitudeZero: true },
        ]
      },
      right: {
        title: "开盘高低开 (Gap)",
        fields: [
          { key: "gap_limit_up", ch: "涨停开", symbol: ">" },
          { key: "gap_big_high", ch: "大幅高开", symbol: ">" },
          { key: "gap_mid_high", ch: "中幅高开", symbol: ">" },
          { key: "gap_small_high", ch: "微幅高开", symbol: ">" },
          { key: "gap_flat", ch: "平开", symbol: "=", isFixed: true, fixedVal: "0.00" },
          { key: "gap_small_low", ch: "微幅低开", symbol: ">=" },
          { key: "gap_mid_low", ch: "中幅低开", symbol: ">=" },
          { key: "gap_big_low", ch: "大幅低开", symbol: ">=" },
          { key: "gap_limit_down", ch: "跌停开", symbol: "<" },
        ]
      }
    },
    {
      title: "4. K线结构 (W)",
      isCustomKline: true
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
    const newFormData = { ...formData, [key]: value };
    
    const calcVma = (v_dod: any) => {
      const m = parseFloat(v_dod);
      return (m && m > 0) ? Number((5 * m / (4 + m)).toFixed(2)) : 0;
    };
    const calcVdod = (v_ma: any) => {
      const a = parseFloat(v_ma);
      return (a && a < 5) ? Number((4 * a / (5 - a)).toFixed(2)) : 0;
    };

    const pairs = [
      ["v_dod_huge_surge", "v_ma_huge_surge"], ["v_dod_big_surge", "v_ma_big_surge"], ["v_dod_mild_surge", "v_ma_mild_surge"],
      ["v_dod_small_surge", "v_ma_small_surge"], ["v_dod_small_shrink", "v_ma_small_shrink"], ["v_dod_mild_shrink", "v_ma_mild_shrink"]
    ];
    for (const [mKey, aKey] of pairs) {
      if (key === mKey) newFormData[aKey] = calcVma(value);
      else if (key === aKey) newFormData[mKey] = calcVdod(value);
    }
    
    newFormData.v_dod_extreme_shrink = newFormData.v_dod_mild_shrink;
    newFormData.v_ma_extreme_shrink = newFormData.v_ma_mild_shrink;
    if (key === "p_small_up") newFormData.p_flat = value;

    setFormData(newFormData);
    setIsDirty(true); 
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch(`/api/params/Probe_Tags`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(formData) });
      const data = await res.json();
      if (data.status === "success") {
        setIsDirty(false);
        if (data.json_saved && data.db_saved) {
          setToastData({ success: true, msg: "双写成功 (JSON + DB)" });
        } else if (data.json_saved) {
          setToastData({ success: true, msg: "仅写 JSON (DB 未写入)" });
        } else {
          setToastData({ success: true, msg: "保存成功" });
        }
      } else {
        setToastData({ success: false, msg: data.msg || "保存失败" });
      }
    } catch (err: any) { 
      setToastData({ success: false, msg: err.message || "请求异常" }); 
    } finally { 
      setSaving(false); 
    }
  };

  const renderFieldList = (fields: any[]) => {
    return fields.map((field: any) => {
      if (field.isFixed || field.isAmplitudeZero) {
        return (
          <div key={field.key} className="flex items-center gap-3 py-1.5 px-2 -mx-2">
            <div className="w-[85px] shrink-0"><span className={`text-sm font-bold ${field.isFixed ? 'text-muted-foreground' : 'text-foreground'}`}>{field.ch}</span></div>
            <div className="w-[150px] shrink-0 flex items-center gap-2">
              <span className="text-sm font-mono text-muted-foreground font-bold w-6 text-center">{field.symbol}</span>
              <span className={`text-sm font-mono px-2 ${field.isFixed ? 'text-muted-foreground' : 'text-primary'}`}>
                {field.fixedVal || "0.00"}
              </span>
            </div>
            <div className="flex-1 flex items-center opacity-50"><CodeTag>{field.isFixed ? '固定基准' : field.key}</CodeTag></div>
          </div>
        );
      }

      if (field.isLinked) {
        return (
          <div key={field.key} className="flex items-center gap-3 py-1.5 px-2 -mx-2">
            <div className="w-[85px] shrink-0"><span className="text-sm font-bold text-foreground">{field.ch}</span></div>
            <div className="w-[150px] shrink-0 flex items-center gap-2">
              <span className="text-sm font-mono text-muted-foreground font-bold w-6 text-center">{field.symbol}</span>
              <span className="text-sm font-mono text-muted-foreground px-2">{formData[field.key] || ""}</span>
            </div>
            <div className="flex-1 flex items-center opacity-70"><CodeTag>{field.key}</CodeTag></div>
          </div>
        );
      }

      return (
        <div key={field.key} className="flex items-center gap-3 py-1.5 hover:bg-muted/5 transition-colors px-2 -mx-2 rounded-md">
          <div className="w-[85px] shrink-0"><span className="text-sm font-bold text-foreground">{field.ch}</span></div>
          <div className="w-[150px] shrink-0 flex items-center gap-2">
            <span className="text-sm font-mono text-muted-foreground font-bold w-6 text-center">{field.symbol}</span>
            <NumberInput value={formData[field.key]} onChange={(val) => handleChange(field.key, val)} />
          </div>
          <div className="flex-1 flex items-center"><CodeTag>{field.key}</CodeTag></div>
        </div>
      );
    });
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-[18px] font-semibold mb-2 flex items-center gap-2">
          <Activity className="w-6 h-6 text-primary" /> 基础评价
        </h1>
        <p className="text-sm text-muted-foreground">定义客观日线量价特征的纯数值分界点。K线形态底层采用双比值严密识别，只输出极端情况。</p>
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
            
            <div className="flex-1">
              {tabs[activeTab].isSplit ? (
                <div className="flex gap-6">
                  <div className="flex-1 space-y-1">
                    <h3 className="text-sm font-bold text-primary mb-3 pb-2 border-b border-border/50">{tabs[activeTab].left.title}</h3>
                    {renderFieldList(tabs[activeTab].left.fields)}
                  </div>
                  <div className="flex-1 space-y-1">
                    <h3 className="text-sm font-bold text-muted-foreground mb-3 pb-2 border-b border-border/50">{tabs[activeTab].right.title}</h3>
                    {renderFieldList(tabs[activeTab].right.fields)}
                  </div>
                </div>
              ) : tabs[activeTab].isCustomKline ? (
                <div className="space-y-6">
                  <div className="p-4 bg-primary/5 border border-primary/20 rounded-lg">
                    <h3 className="text-base font-bold text-primary mb-2">双比值严密识别 (无主观阈值)</h3>
                    <p className="text-sm text-foreground mb-4">
                      K线形态由实体、上影、下影的占比决定。底层算法先将三者排序为 <strong>Max / Mid / Min</strong>，然后仅计算两个比值来识别极端状态。平庸形态直接丢弃给 Qlib 当噪音。
                    </p>
                    <div className="flex gap-8 text-sm font-mono bg-background p-3 rounded border border-border/50">
                      <div><span className="text-muted-foreground">主导度 =</span> Max / (Mid + Min)</div>
                      <div><span className="text-muted-foreground">边缘度 =</span> Min / (Max + Mid)</div>
                    </div>
                  </div>

                  <div className="border border-border/50 rounded-lg bg-muted/5 overflow-hidden">
                    <div className="p-4 bg-muted/20 border-b border-border/50">
                      <h4 className="text-sm font-bold text-foreground">底层将自动输出以下稀疏标签</h4>
                    </div>
                    
                    <div className="p-6 flex flex-col gap-8 text-sm bg-background/50">
                      
                      {/* 极值类 */}
                      <div>
                        <div className="text-primary font-semibold tracking-wider text-sm mb-4 pb-2 border-b border-border/50 flex items-center gap-2">
                          <span className="w-1.5 h-3 bg-primary rounded-full"></span> 极值 / 准极值
                          <span className="text-xs text-muted-foreground font-normal ml-2">(边缘度 &lt;= 0.05)</span>
                        </div>
                        <div className="grid grid-cols-3 gap-6">
                          <div className="flex flex-col gap-2 p-4 bg-muted/20 rounded-lg border border-border/30">
                            <span className="text-base font-bold text-foreground">绝对光头光脚</span>
                            <span className="text-xs text-muted-foreground leading-relaxed">上下影线皆 == 0，极端单边</span>
                            <div className="mt-1"><CodeTag>k_marubozu</CodeTag></div>
                          </div>
                          <div className="flex flex-col gap-2 p-4 bg-muted/20 rounded-lg border border-border/30">
                            <span className="text-base font-bold text-foreground">准光头光脚</span>
                            <span className="text-xs text-muted-foreground leading-relaxed">影线极小，强烈单边</span>
                            <div className="mt-1"><CodeTag>k_marubozu_near</CodeTag></div>
                          </div>
                        </div>
                      </div>

                      {/* 主导类 */}
                      <div>
                        <div className="text-primary font-semibold tracking-wider text-sm mb-4 pb-2 border-b border-border/50 flex items-center gap-2">
                          <span className="w-1.5 h-3 bg-primary rounded-full"></span> 绝对单主角
                          <span className="text-xs text-muted-foreground font-normal ml-2">(主导度 &gt;= 2.0)</span>
                        </div>
                        <div className="grid grid-cols-3 gap-6">
                          <div className="flex flex-col gap-2 p-4 bg-muted/20 rounded-lg border border-border/30">
                            <span className="text-base font-bold text-foreground">实体主导</span>
                            <span className="text-xs text-muted-foreground leading-relaxed">Max 是实体，毫无反抗</span>
                            <div className="mt-1"><CodeTag>k_body_dominant</CodeTag></div>
                          </div>
                          <div className="flex flex-col gap-2 p-4 bg-muted/20 rounded-lg border border-border/30">
                            <span className="text-base font-bold text-foreground">上影主导</span>
                            <span className="text-xs text-muted-foreground leading-relaxed">Max 是上影，冲高回落</span>
                            <div className="mt-1"><CodeTag>k_upper_dominant</CodeTag></div>
                          </div>
                          <div className="flex flex-col gap-2 p-4 bg-muted/20 rounded-lg border border-border/30">
                            <span className="text-base font-bold text-foreground">下影主导</span>
                            <span className="text-xs text-muted-foreground leading-relaxed">Max 是下影，探底回升</span>
                            <div className="mt-1"><CodeTag>k_lower_dominant</CodeTag></div>
                          </div>
                        </div>
                      </div>

                      {/* 博弈类 */}
                      <div>
                        <div className="text-primary font-semibold tracking-wider text-sm mb-4 pb-2 border-b border-border/50 flex items-center gap-2">
                          <span className="w-1.5 h-3 bg-primary rounded-full"></span> 双主角博弈
                          <span className="text-xs text-muted-foreground font-normal ml-2">(主导度 &lt; 2.0，边缘度 &lt;= 0.10)</span>
                        </div>
                        <div className="grid grid-cols-3 gap-6">
                          <div className="flex flex-col gap-2 p-4 bg-muted/20 rounded-lg border border-border/30">
                            <span className="text-base font-bold text-foreground">冲高回落</span>
                            <span className="text-xs text-muted-foreground leading-relaxed">实体 + 上影博弈</span>
                            <div className="mt-1"><CodeTag>k_upper_heavy</CodeTag></div>
                          </div>
                          <div className="flex flex-col gap-2 p-4 bg-muted/20 rounded-lg border border-border/30">
                            <span className="text-base font-bold text-foreground">探底回升</span>
                            <span className="text-xs text-muted-foreground leading-relaxed">实体 + 下影博弈</span>
                            <div className="mt-1"><CodeTag>k_lower_heavy</CodeTag></div>
                          </div>
                          <div className="flex flex-col gap-2 p-4 bg-muted/20 rounded-lg border border-border/30">
                            <span className="text-base font-bold text-foreground">长脚十字星</span>
                            <span className="text-xs text-muted-foreground leading-relaxed">上影 + 下影博弈</span>
                            <div className="mt-1"><CodeTag>k_long_legged</CodeTag></div>
                          </div>
                        </div>
                      </div>

                      {/* 过滤类 */}
                      <div>
                        <div className="text-muted-foreground font-semibold tracking-wider text-sm mb-4 pb-2 border-b border-border/50 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="w-1.5 h-3 bg-muted-foreground/50 rounded-full"></span> 平庸形态 (如 51/24.5/24.5)
                          </div>
                          <label className="flex items-center gap-2 cursor-pointer text-foreground font-normal text-sm bg-background px-3 py-1.5 rounded-md border border-border/50 hover:bg-muted/50 transition-colors">
                            <input 
                              type="checkbox" 
                              checked={formData.w_output_normal || false} 
                              onChange={(e) => handleChange("w_output_normal", e.target.checked)} 
                              className="w-4 h-4 rounded text-primary accent-primary"
                            />
                            是否输出该标签 (默认过滤)
                          </label>
                        </div>
                        <div className="grid grid-cols-3 gap-6 opacity-60">
                          <div className="flex flex-col gap-2 p-4 bg-muted/10 rounded-lg border border-dashed border-border/50">
                            <span className="text-base font-bold text-foreground">普通震荡</span>
                            <span className="text-xs text-muted-foreground leading-relaxed">边缘度 &gt; 0.10 且 主导度 &lt; 2.0</span>
                            <div className="mt-1"><CodeTag>k_normal</CodeTag></div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-foreground mb-3">{tabs[activeTab].sections[0].title}</h3>
                  <div className="flex flex-col gap-1 max-w-md">
                    {renderFieldList(tabs[activeTab].sections[0].fields)}
                  </div>
                </div>
              )}
            </div>

            {activeTab === 0 && (
              <div className="w-[340px] shrink-0 border-l border-border/50 pl-8 space-y-6">
                <h3 className="text-base font-bold text-foreground mb-4">节点与形态说明</h3>
                <div className="space-y-6">
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center gap-2"><span className="text-sm font-bold text-foreground">涨停</span><CodeTag>is_close_limit_up</CodeTag></div>
                    <span className="text-xs text-muted-foreground">涨跌幅 &gt; 9.8，且收盘 = 最高</span>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center gap-2"><span className="text-sm font-bold text-foreground">触及涨停 (炸板)</span><CodeTag>hit_limit_up</CodeTag></div>
                    <span className="text-xs text-muted-foreground">最高 &gt; 9.8，且收盘 &lt; 最高</span>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center gap-2"><span className="text-sm font-bold text-foreground">触及跌停 (翘板)</span><CodeTag>hit_limit_down</CodeTag></div>
                    <span className="text-xs text-muted-foreground">最低 &lt; -9.8，且收盘 &gt; 最低</span>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center gap-2"><span className="text-sm font-bold text-foreground">跌停</span><CodeTag>is_close_limit_down</CodeTag></div>
                    <span className="text-xs text-muted-foreground">涨跌幅 &lt; -9.8，且收盘 = 最低</span>
                  </div>
                </div>
              </div>
            )}

          </div>
        )}

        <div className="mt-8 flex justify-end pt-6 border-t border-border/50">
          <button onClick={handleSave} disabled={saving || !isDirty} className={`flex items-center gap-2 px-4 py-1.5 text-sm font-semibold rounded-md transition-all ${(isDirty && !saving) ? "bg-primary text-primary-foreground hover:bg-primary/90" : "bg-muted text-muted-foreground/50"}`}>
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} {saving ? "保存中..." : "保存参数"}
          </button>
        </div>
      </div>

      <SaveStatusToast isOpen={!!toastData} onClose={() => setToastData(null)} data={toastData} />
    </div>
  );
}
