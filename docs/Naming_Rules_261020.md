这就给你一份清晰的“施工清单”和“一键执行脚本”。

由于改动涉及前后端全链路，我们分为两部分：**后端重命名解耦**、**前端拆分与路由调整**。

---

### 📋 全项目物理文件变更清单

#### 🐍 后端 (Python)
| 旧文件 (废弃) | 新文件 (创建) | 作用 |
| :--- | :--- | :--- |
| `common/params_global.py` | `common/global_params.py` | 全局参数定义 |
| `common/evaluate_global.py` | `common/global_evaluate.py` | 全局指标纯计算 |
| `pipeline/params_sampleinput.py` | `pipeline/sample_input_params.py` | 流程参数定义 |
| `pipeline/basic_evaluate.py` | `pipeline/sample_input_evaluate.py` | 基础指标纯计算 |

*连带修改：* `params_control.py` (总控) 和 `process_sample.py` (主流程) 中的 `import` 引用。

#### ⚛️ 前端 (React)
| 旧文件 (废弃) | 新文件 (创建) | 作用 |
| :--- | :--- | :--- |
| `src/pages/ParamSettings.tsx` | `src/pages/GlobalParams.tsx` | 全局参数表单页面 |
| | `src/pages/SampleInputParams.tsx` | 样本参数表单页面 |

*连带修改：*
- `src/router.tsx`：替换组件引用，`/params` 重定向到 `/params/global`。
- `src/components/layout/Layout.tsx`：修改菜单文字为 `全局参数 (Global_Params)` 和 `样本参数 (Sample_Input_Params)`，并指向新路由。

---

### 🚀 一键安全执行脚本

请在 `~/Desktop/Marver` 目录下执行以下脚本。它包含了：**建新文件、修引用、删旧文件** 的全部动作。

```bash
cd ~/Desktop/Marver

# =========================================
# 1. 后端：生成新文件并修改 Import
# =========================================
# (1) 创建 global_params.py
mv Strategies/common/params_global.py Strategies/common/global_params.py 2>/dev/null || true

# (2) 创建 global_evaluate.py
mv Strategies/common/evaluate_global.py Strategies/common/global_evaluate.py 2>/dev/null || true

# (3) 创建 sample_input_params.py
mv Strategies/pipeline/params_sampleinput.py Strategies/pipeline/sample_input_params.py 2>/dev/null || true

# (4) 创建 sample_input_evaluate.py
mv Strategies/pipeline/basic_evaluate.py Strategies/pipeline/sample_input_evaluate.py 2>/dev/null || true
rm -f Strategies/pipeline/evaluate_shape.py

# (5) 修复后端 Import 引用
python3 << 'PYEOF'
import os
import re

# 修复 params_control.py
path1 = os.path.expanduser("~/Desktop/Marver/Strategies/params_control.py")
with open(path1, "r") as f: c1 = f.read()
c1 = c1.replace("from .common.params_global", "from .common.global_params")
c1 = c1.replace("from .pipeline.params_sampleinput", "from .pipeline.sample_input_params")
with open(path1, "w") as f: f.write(c1)

# 修复 process_sample.py
path2 = os.path.expanduser("~/Desktop/Marver/Strategies/pipeline/process_sample.py")
with open(path2, "r") as f: c2 = f.read()
c2 = c2.replace("from Strategies.common.evaluate_global", "from Strategies.common.global_evaluate")
c2 = c2.replace("from Strategies.pipeline.basic_evaluate", "from Strategies.pipeline.sample_input_evaluate")
with open(path2, "w") as f: f.write(c2)
print("✅ 后端重命名与依赖更新完成！")
PYEOF


# =========================================
# 2. 前端：拆分页面、删旧文件、改路由
# =========================================
cd ~/Desktop/Marver/frontend

# 归档并删除旧文件
mkdir -p ~/Desktop/Marver/deprecated_bak/frontend_pages
mv src/pages/ParamSettings.tsx ~/Desktop/Marver/deprecated_bak/frontend_pages/ 2>/dev/null || true

# (1) 新建 GlobalParams.tsx
cat << 'TSXEOF' > src/pages/GlobalParams.tsx
import { useState, useEffect } from "react";
import { Settings, Save, Loader2 } from "lucide-react";

export function GlobalParams() {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<Record<string, any>>({});

  const groups = [
    {
      title: "1. 日线基础 (纯客观) - [部分占位]",
      fields: [
        { key: "base_amp_min", label: "振幅合理下限 (%)" },
        { key: "base_amp_max", label: "振幅极值过滤 (%)" },
        { key: "base_vol_ratio", label: "量比异动参考线" },
      ]
    },
    {
      title: "2. 收益与风险 (相对客观) - [当前启用]",
      fields: [
        { key: "stage_S", label: "累积涨幅 S级下限 (%)" },
        { key: "stage_A", label: "累积涨幅 A级下限 (%)" },
        { key: "stage_B", label: "累积涨幅 B级下限 (%)" },
        { key: "stage_daily_ret", label: "日均涨幅下限 (%)" },
        { key: "stage_max_dd", label: "阶段最大回撤红线 (%)" },
        { key: "enable_touch_limit_up", label: "是否启用触及涨停加分" },
      ]
    },
    {
      title: "3. 资金与概率 (结果挂钩) - [未来扩展仓位]",
      fields: [
        { key: "fund_sharpe", label: "夏普比率目标" },
        { key: "fund_sortino", label: "索提诺比率目标" },
        { key: "fund_calmar", label: "卡玛比率目标" },
        { key: "prob_threshold", label: "信号发生概率门槛 (%)" },
        { key: "target_position", label: "目标仓位定义 (小数)" },
      ]
    },
    {
      title: "4. 意图识别 (主观量化) - [占位]",
      fields: [
        { key: "intent_absorb_score", label: "吸筹识别分数门槛" },
        { key: "intent_washout_score", label: "洗盘识别分数门槛" },
      ]
    },
    {
      title: "5. 外部响应 (情绪面) - [占位]",
      fields: [
        { key: "ext_signal_turnover", label: "信号/启动日换手比门槛" },
        { key: "ext_market_resonance", label: "市场共振情绪阈值" },
      ]
    },
  ];

  const fetchParams = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/params/Global_Eval`);
      const data = await res.json();
      if (data.status === "success") setFormData(data.params || {});
    } catch (err) { console.error(err); } finally { setLoading(false); }
  };

  useEffect(() => { fetchParams(); }, []);

  const handleChange = (key: string, value: string) => setFormData(prev => ({ ...prev, [key]: value }));

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch(`/api/params/Global_Eval`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (data.status === "success") alert("✅ 全局参数保存成功！");
      else alert("❌ 保存失败：" + data.msg);
    } catch (err) { alert("保存请求异常"); } finally { setSaving(false); }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold mb-2 flex items-center gap-2">
          <Settings className="w-6 h-6 text-primary" /> 全局参数 (Global_Params)
        </h1>
        <p className="text-sm text-muted-foreground">管理系统顶层准则与基础评价规则。</p>
      </div>
      <div className="bg-card p-6 rounded-lg border border-border">
        {loading ? (
          <div className="flex justify-center items-center h-40 text-muted-foreground"><Loader2 className="w-6 h-6 animate-spin mr-2" /> 加载中...</div>
        ) : (
          <div className="space-y-8">
            {groups.map((group, gIdx) => (
              <div key={gIdx}>
                <h3 className="text-sm font-bold text-foreground mb-4 pb-2 border-b border-border/50">{group.title}</h3>
                <div className="space-y-3">
                  {group.fields.map((field) => (
                    <div key={field.key} className="flex items-center gap-4">
                      <label className="w-56 text-sm text-muted-foreground shrink-0">{field.label}</label>
                      <input type="text" value={formData[field.key] ?? ""} onChange={(e) => handleChange(field.key, e.target.value)} className="flex-1 p-2 bg-background border border-input rounded-md text-sm focus:ring-2 focus:ring-primary" />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="mt-8 flex justify-end border-t border-border/50 pt-4">
          <button onClick={handleSave} disabled={loading || saving} className="flex items-center gap-2 px-6 py-2.5 bg-primary text-primary-foreground font-semibold rounded-md hover:bg-primary/90 disabled:opacity-50">
            {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />} {saving ? "保存中..." : "保存参数"}
          </button>
        </div>
      </div>
    </div>
  );
}
TSXEOF

# (2) 新建 SampleInputParams.tsx
cat << 'TSXEOF' > src/pages/SampleInputParams.tsx
import { useState, useEffect } from "react";
import { Settings, Save, Loader2 } from "lucide-react";

export function SampleInputParams() {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<Record<string, any>>({});

  const groups = [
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

  const fetchParams = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/params/params_SampleInput`);
      const data = await res.json();
      if (data.status === "success") setFormData(data.params || {});
    } catch (err) { console.error(err); } finally { setLoading(false); }
  };

  useEffect(() => { fetchParams(); }, []);

  const handleChange = (key: string, value: string) => setFormData(prev => ({ ...prev, [key]: value }));

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch(`/api/params/params_SampleInput`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (data.status === "success") alert("✅ 样本参数保存成功！");
      else alert("❌ 保存失败：" + data.msg);
    } catch (err) { alert("保存请求异常"); } finally { setSaving(false); }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold mb-2 flex items-center gap-2">
          <Settings className="w-6 h-6 text-primary" /> 样本参数 (Sample_Input_Params)
        </h1>
        <p className="text-sm text-muted-foreground">管理基础流程与形态的专属参数。</p>
      </div>
      <div className="bg-card p-6 rounded-lg border border-border">
        {loading ? (
          <div className="flex justify-center items-center h-40 text-muted-foreground"><Loader2 className="w-6 h-6 animate-spin mr-2" /> 加载中...</div>
        ) : (
          <div className="space-y-8">
            {groups.map((group, gIdx) => (
              <div key={gIdx}>
                <h3 className="text-sm font-bold text-foreground mb-4 pb-2 border-b border-border/50">{group.title}</h3>
                <div className="space-y-3">
                  {group.fields.map((field) => (
                    <div key={field.key} className="flex items-center gap-4">
                      <label className="w-56 text-sm text-muted-foreground shrink-0">{field.label}</label>
                      <input type="number" step="any" value={formData[field.key] ?? ""} onChange={(e) => handleChange(field.key, e.target.value)} className="flex-1 p-2 bg-background border border-input rounded-md text-sm focus:ring-2 focus:ring-primary" />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="mt-8 flex justify-end border-t border-border/50 pt-4">
          <button onClick={handleSave} disabled={loading || saving} className="flex items-center gap-2 px-6 py-2.5 bg-primary text-primary-foreground font-semibold rounded-md hover:bg-primary/90 disabled:opacity-50">
            {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />} {saving ? "保存中..." : "保存参数"}
          </button>
        </div>
      </div>
    </div>
  );
}
TSXEOF

# (3) 修改 router.tsx
python3 << 'PYEOF'
import os
path = os.path.expanduser("~/Desktop/Marver/frontend/src/router.tsx")
with open(path, "r") as f: content = f.read()

# 替换懒加载
content = content.replace('const ParamSettings = lazy(() => import("@/pages/ParamSettings").then((m) => ({ default: m.ParamSettings })));', 
'''
const GlobalParams = lazy(() => import("@/pages/GlobalParams").then((m) => ({ default: m.GlobalParams })));
const SampleInputParams = lazy(() => import("@/pages/SampleInputParams").then((m) => ({ default: m.SampleInputParams })));
''')

# 引入 Navigate (如果没有)
if 'Navigate' not in content:
    content = content.replace('import { createBrowserRouter } from "react-router";', 'import { createBrowserRouter, Navigate } from "react-router";')

# 替换路由
content = content.replace('{ path: "/params", element: wrap(ParamSettings) },', '{ path: "/params", element: <Navigate to="/params/global" replace /> },')
content = content.replace('{ path: "/params/global", element: wrap(ParamSettings) },', '{ path: "/params/global", element: wrap(GlobalParams) },')
content = content.replace('{ path: "/params/pipeline", element: wrap(ParamSettings) },', '{ path: "/params/sample-input", element: wrap(SampleInputParams) },')

with open(path, "w") as f: f.write(content)
print("✅ router.tsx 更新成功！")
PYEOF

# (4) 修改 Layout.tsx 菜单
python3 << 'PYEOF'
import os
path = os.path.expanduser("~/Desktop/Marver/frontend/src/components/layout/Layout.tsx")
with open(path, "r") as f: content = f.read()

content = content.replace('''    { to: "/params", icon: Layers, label: "参数配置", children: [
      { to: "/params/global", label: "全局参数" },
      { to: "/params/pipeline", label: "样本参数" },
    ]},''', '''    { to: "/params", icon: Layers, label: "参数配置", children: [
      { to: "/params/global", label: "全局参数 (Global_Params)" },
      { to: "/params/sample-input", label: "样本参数 (Sample_Input_Params)" },
    ]},''')

with open(path, "w") as f: f.write(content)
print("✅ Layout.tsx 菜单更新成功！")
PYEOF

echo "🎉 所有文件重建、重命名、路由、菜单更新完毕！"
```
