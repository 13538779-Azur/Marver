import { useState } from "react";
import { Settings, Save, Loader2, ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router";

export function WorkOrderEditor() {
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);

  // 表单状态 (包含默认值，让研究员在巨人的肩膀上改)
  const [formData, setFormData] = useState({
    order_name: "单边下跌_高回撤测试版",
    description: "寻找60天新低，尝试把回撤红线放宽到-20%",
    
    // 全局裁判
    drawdown_max_H: -20,
    stage_s_ratio_H: 30,
    
    // 步骤 S01
    n_days_low_Sample_H: 60,
    strict_mode_S01_H: false,
    
    // 步骤 S02
    d1_min_gap_Sample_H: 30,
    strict_mode_S02_H: false,
    
    // 步骤 S03
    pd2_length_Sample_H: 20,
    strict_mode_S03_H: false,
    
    // 步骤 S04
    verify_days_Sample_H: 5,
    a_chg_ratio_Sample_H: 4.5,
    b_chg_3d_ratio_Sample_H: 7.5,
    qlib_features_list: "x_ratio,y_change",
    strict_mode_S04_H: false,
  });

  const handleChange = (key: string, value: any) => {
    setFormData(prev => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/work_orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      if (!res.ok) throw new Error("保存失败");
      alert("✅ 工作单已保存！可以去前测页使用了。");
      navigate("/previousresearch"); // 保存完跳去执行页
    } catch (err: any) {
      alert("❌ " + err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-4 mb-6">
        <button onClick={() => navigate(-1)} className="p-2 hover:bg-muted rounded-full transition-colors">
          <ArrowLeft className="w-5 h-5 text-muted-foreground" />
        </button>
        <div>
          <h1 className="text-2xl font-semibold flex items-center gap-2">
            <Settings className="w-6 h-6 text-primary" /> 新建策略工作单
          </h1>
          <p className="text-sm text-muted-foreground">定义算法参数与评价阈值，生成可执行的工作单。</p>
        </div>
      </div>

      <div className="bg-card p-6 rounded-lg border border-border space-y-8">
        {/* 基础信息 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-sm text-muted-foreground mb-1 block">工作单名称</label>
            <input 
              type="text" 
              value={formData.order_name} 
              onChange={(e) => handleChange("order_name", e.target.value)}
              className="w-full p-2 bg-background border border-input rounded-md text-sm focus:ring-2 focus:ring-primary" 
            />
          </div>
          <div>
            <label className="text-sm text-muted-foreground mb-1 block">说明</label>
            <input 
              type="text" 
              value={formData.description} 
              onChange={(e) => handleChange("description", e.target.value)}
              className="w-full p-2 bg-background border border-input rounded-md text-sm focus:ring-2 focus:ring-primary" 
            />
          </div>
        </div>

        {/* 全局裁判规则 */}
        <div className="border-t border-border/50 pt-6">
          <h3 className="text-md font-bold text-primary mb-4 flex items-center gap-2">⚖️ 全局裁判规则</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-sm text-muted-foreground mb-1 block">最大回撤红线 (%)</label>
              <input type="number" value={formData.drawdown_max_H} onChange={(e) => handleChange("drawdown_max_H", parseFloat(e.target.value))} className="w-full p-2 bg-background border border-input rounded-md text-sm" />
            </div>
            <div>
              <label className="text-sm text-muted-foreground mb-1 block">S级累积下限 (%)</label>
              <input type="number" value={formData.stage_s_ratio_H} onChange={(e) => handleChange("stage_s_ratio_H", parseFloat(e.target.value))} className="w-full p-2 bg-background border border-input rounded-md text-sm" />
            </div>
          </div>
        </div>

        {/* S01 */}
        <div className="border-t border-border/50 pt-6">
          <h3 className="text-md font-bold mb-4 flex items-center gap-2">📍 S01 找锚点 D0x (N日新低)</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-sm text-muted-foreground mb-1 block">跌破N天参数</label>
              <input type="number" value={formData.n_days_low_Sample_H} onChange={(e) => handleChange("n_days_low_Sample_H", parseInt(e.target.value))} className="w-full p-2 bg-background border border-input rounded-md text-sm" />
            </div>
            <div>
              <label className="text-sm text-muted-foreground mb-1 block">超出上下限控制</label>
              <div className="flex items-center gap-4 h-10">
                <label className="flex items-center gap-1 text-sm cursor-pointer"><input type="radio" checked={formData.strict_mode_S01_H === false} onChange={() => handleChange("strict_mode_S01_H", false)} /> 继续下一步</label>
                <label className="flex items-center gap-1 text-sm cursor-pointer"><input type="radio" checked={formData.strict_mode_S01_H === true} onChange={() => handleChange("strict_mode_S01_H", true)} /> 终止任务</label>
              </div>
            </div>
          </div>
        </div>

        {/* S02 */}
        <div className="border-t border-border/50 pt-6">
          <h3 className="text-md font-bold mb-4 flex items-center gap-2">📍 S02 找拐点 D1 (MA60均线)</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-sm text-muted-foreground mb-1 block">拐点最小间隔 (天)</label>
              <input type="number" value={formData.d1_min_gap_Sample_H} onChange={(e) => handleChange("d1_min_gap_Sample_H", parseInt(e.target.value))} className="w-full p-2 bg-background border border-input rounded-md text-sm" />
            </div>
            <div>
              <label className="text-sm text-muted-foreground mb-1 block">超出上下限控制</label>
              <div className="flex items-center gap-4 h-10">
                <label className="flex items-center gap-1 text-sm cursor-pointer"><input type="radio" checked={formData.strict_mode_S02_H === false} onChange={() => handleChange("strict_mode_S02_H", false)} /> 继续下一步</label>
                <label className="flex items-center gap-1 text-sm cursor-pointer"><input type="radio" checked={formData.strict_mode_S02_H === true} onChange={() => handleChange("strict_mode_S02_H", true)} /> 终止任务</label>
              </div>
            </div>
          </div>
        </div>

        {/* S03 */}
        <div className="border-t border-border/50 pt-6">
          <h3 className="text-md font-bold mb-4 flex items-center gap-2">📍 S03 切分地量 D2 (TA20)</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-sm text-muted-foreground mb-1 block">地量期长度 (天)</label>
              <input type="number" value={formData.pd2_length_Sample_H} onChange={(e) => handleChange("pd2_length_Sample_H", parseInt(e.target.value))} className="w-full p-2 bg-background border border-input rounded-md text-sm" />
            </div>
            <div>
              <label className="text-sm text-muted-foreground mb-1 block">超出上下限控制</label>
              <div className="flex items-center gap-4 h-10">
                <label className="flex items-center gap-1 text-sm cursor-pointer"><input type="radio" checked={formData.strict_mode_S03_H === false} onChange={() => handleChange("strict_mode_S03_H", false)} /> 继续下一步</label>
                <label className="flex items-center gap-1 text-sm cursor-pointer"><input type="radio" checked={formData.strict_mode_S03_H === true} onChange={() => handleChange("strict_mode_S03_H", true)} /> 终止任务</label>
              </div>
            </div>
          </div>
        </div>

        {/* S04 */}
        <div className="border-t border-border/50 pt-6">
          <h3 className="text-md font-bold mb-4 flex items-center gap-2">📍 S04 寻信号与防伪 (异动+防线)</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="text-sm text-muted-foreground mb-1 block">防伪观察期 (天)</label>
              <input type="number" value={formData.verify_days_Sample_H} onChange={(e) => handleChange("verify_days_Sample_H", parseInt(e.target.value))} className="w-full p-2 bg-background border border-input rounded-md text-sm" />
            </div>
            <div>
              <label className="text-sm text-muted-foreground mb-1 block">A类单日涨幅 (%)</label>
              <input type="number" value={formData.a_chg_ratio_Sample_H} onChange={(e) => handleChange("a_chg_ratio_Sample_H", parseFloat(e.target.value))} className="w-full p-2 bg-background border border-input rounded-md text-sm" />
            </div>
            <div>
              <label className="text-sm text-muted-foreground mb-1 block">B类3日涨幅 (%)</label>
              <input type="number" value={formData.b_chg_3d_ratio_Sample_H} onChange={(e) => handleChange("b_chg_3d_ratio_Sample_H", parseFloat(e.target.value))} className="w-full p-2 bg-background border border-input rounded-md text-sm" />
            </div>
            <div className="md:col-span-3">
              <label className="text-sm text-muted-foreground mb-1 block">Qlib 特征列表 (逗号分隔)</label>
              <input type="text" value={formData.qlib_features_list} onChange={(e) => handleChange("qlib_features_list", e.target.value)} className="w-full p-2 bg-background border border-input rounded-md text-sm font-mono" placeholder="x_ratio,y_change" />
            </div>
          </div>
          <div className="mt-4">
            <label className="text-sm text-muted-foreground mb-1 block">超出上下限控制</label>
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-1 text-sm cursor-pointer"><input type="radio" checked={formData.strict_mode_S04_H === false} onChange={() => handleChange("strict_mode_S04_H", false)} /> 继续下一步</label>
              <label className="flex items-center gap-1 text-sm cursor-pointer"><input type="radio" checked={formData.strict_mode_S04_H === true} onChange={() => handleChange("strict_mode_S04_H", true)} /> 终止任务</label>
            </div>
          </div>
        </div>

        {/* 底部按钮 */}
        <div className="flex justify-end gap-3 pt-6 border-t border-border/50">
          <button onClick={() => navigate(-1)} className="px-6 py-2.5 text-sm font-semibold rounded-md border border-border hover:bg-muted transition-colors">取消</button>
          <button onClick={handleSave} disabled={saving} className="flex items-center gap-2 px-6 py-2.5 bg-primary text-primary-foreground text-sm font-semibold rounded-md hover:bg-primary/90 disabled:opacity-50">
            {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />} 保存工作单
          </button>
        </div>
      </div>
    </div>
  );
}
