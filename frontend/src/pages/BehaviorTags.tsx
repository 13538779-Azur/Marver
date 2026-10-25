import { useState, useEffect } from "react";
import { Tags, Save, Loader2 } from "lucide-react";

export function BehaviorTags() {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [activeTab, setActiveTab] = useState(0);

  // 扁平化存储，方便直接对接后端宽表
  const [formData, setFormData] = useState<Record<string, any>>({
    // 涨幅阈值分档
    p_limit_up: 9.8,
    p_up: 5.0,
    p_flat_up: 2.0,
    p_flat_down: -2.0,
    p_down: -5.0,
    p_limit_down: -9.8,
    // 量比阈值分档
    v_explode: 3.0,
    v_expand: 1.5,
    v_normal: 0.8,
    // 振幅阈值分档
    a_extreme: 9.0,
    a_wide: 5.0,
    a_normal: 2.0,
  });

  // 与全局参数页保持一致的布局结构
  const tabs = [
    {
      title: "1. 涨跌幅分档",
      sections: [
        {
          title: "1.1 日涨跌幅阈值 (%)",
          fields: [
            { key: "p_limit_up", label: "涨停 / 极端上限" },
            { key: "p_up", label: "大涨 下限" },
            { key: "p_flat_up", label: "微涨 下限" },
            { key: "p_flat_down", label: "微跌 上限" },
            { key: "p_down", label: "大跌 上限" },
            { key: "p_limit_down", label: "跌停 / 极端下限" },
          ]
        }
      ]
    },
    {
      title: "2. 量比分档",
      sections: [
        {
          title: "2.1 量比阈值",
          fields: [
            { key: "v_explode", label: "天量 下限" },
            { key: "v_expand", label: "温和放量 下限" },
            { key: "v_normal", label: "平量 下限" },
          ]
        }
      ]
    },
    {
      title: "3. 振幅分档",
      sections: [
        {
          title: "3.1 振幅阈值 (%)",
          fields: [
            { key: "a_extreme", label: "极端宽幅 下限" },
            { key: "a_wide", label: "宽幅震荡 下限" },
            { key: "a_normal", label: "正常波动 下限" },
          ]
        }
      ]
    },
    {
      title: "4. 极值特征",
      sections: [
        {
          title: "4.1 客观布尔标识",
          fields: [
            { key: "readonly_limit_up", label: "收盘封死涨停", type: "text_only", value: "收盘价 = 涨停价" },
            { key: "readonly_hit_up", label: "触及涨停未封", type: "text_only", value: "最高价 >= 涨停价 且 收盘 < 涨停价" },
            { key: "readonly_limit_down", label: "收盘封死跌停", type: "text_only", value: "收盘价 = 跌停价" },
            { key: "readonly_hit_down", label: "触及跌停未封", type: "text_only", value: "最低价 <= 跌停价 且 收盘 > 跌停价" }
          ]
        }
      ]
    }
  ];

  const fetchParams = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/params/Probe_Tags`);
      const data = await res.json();
      if (data.status === "success" && data.params) {
        setFormData(prev => ({ ...prev, ...data.params }));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchParams(); }, []);

  const handleChange = (key: string, value: any) => {
    setFormData(prev => ({ ...prev, [key]: value }));
    setIsDirty(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch(`/api/params/Probe_Tags`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (data.status === "success") {
        setIsDirty(false);
        alert(`✅ 探针维度已保存！\n版本号: ${data.run_id || "未知"}`);
      } else {
        alert("❌ 保存失败：" + data.msg);
      }
    } catch (err: any) {
      alert("请求异常: " + (err.message || "网络错误"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-[18px] font-semibold mb-2 flex items-center gap-2">
          <Tags className="w-6 h-6 text-primary" />
          探针基础维度 (Probe_Tags)
        </h1>
        <p className="text-sm text-muted-foreground">定义客观日线量价特征的阈值分割点。</p>
      </div>

      {/* 顶部标签栏 */}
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

      {/* 内容区 */}
      <div className="bg-card p-6 rounded-lg border border-border min-h-[400px]">
        {loading ? (
          <div className="flex justify-center items-center h-40 text-muted-foreground">
            <Loader2 className="w-6 h-6 animate-spin mr-2" /> 加载中...
          </div>
        ) : (
          <div className="space-y-8">
            {tabs[activeTab].sections.map((section, sIdx) => (
              <div key={sIdx} className={sIdx > 0 ? "pt-6 border-t border-border/50" : ""}>
                <h3 className="text-base font-bold text-foreground mb-4 pb-2 border-b border-border/50">
                  {section.title}
                </h3>
                
                <div className="space-y-3">
                  {section.fields.map((field: any) => (
                    <div key={field.key} className="flex items-center gap-4 w-full">
                      <label className="w-[160px] text-sm shrink-0 truncate text-muted-foreground" title={field.label}>
                        {field.label}
                      </label>
                      
                      <div className="w-[450px] shrink-0">
                        {field.type === "text_only" ? (
                          <div className="text-sm text-muted-foreground/70 h-9 flex items-center">
                            {field.value}
                          </div>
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
              </div>
            ))}
          </div>
        )}

        {/* 保存按钮 */}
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
