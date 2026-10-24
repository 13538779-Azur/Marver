import { useState } from "react";
import { Settings, Save, Loader2, ArrowLeft, Layers, ShieldCheck, Database } from "lucide-react";
import { useNavigate } from "react-router";

// 左侧菜单结构：按业务结果归类，用序号标明真实执行顺序
const LEFT_MENU = [
  {
    group: "1 基本评估 (T01)",
    items: [
      { id: "T01_fill", label: "阶段低价 / 市值 / 股本", step: 3, desc: "依赖 S01 找到的 D0x" },
    ]
  },
  {
    group: "2 形态拆解 (T02)",
    items: [
      { id: "S01", label: "S01 找锚点日 D0x", step: 2 },
      { id: "S02", label: "S02 MA60拐点日 D1", step: 5 },
      { id: "S03", label: "S03 找地量日 D2", step: 6 },
      { id: "S04", label: "S04 找信号日 D3", step: 7 },
      { id: "S05", label: "S05 找买入日 D_best", step: 8 },
    ]
  },
  {
    group: "3 阶段划分 (T03)",
    items: [
      { id: "T03", label: "阶段特征统计", step: 9 },
    ]
  }
];

export function WorkOrderEditor() {
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [activeNode, setActiveNode] = useState("S01");

  const [formData, setFormData] = useState({
    order_name: "单边下跌_新策略",
    description: "测试编排功能",
    
    // S01 参数
    n_days_low_Sample_H: 60,
    strict_mode_S01_H: false,
    
    // S02 参数
    d1_min_gap_Sample_H: 30,
    strict_mode_S02_H: false,
    
    // S03 参数
    pd2_length_Sample_H: 20,
    strict_mode_S03_H: false,
    
    // S04 参数
    a_chg_ratio_Sample_H: 4.5,
    b_chg_3d_ratio_Sample_H: 7.5,
    verify_days_Sample_H: 5,
    strict_mode_S04_H: false,
    
    // 特征输出与 Qlib 配置
    qlib_features_list: "x_ratio,y_change",
  });

  const handleChange = (key: string, value: any) => {
    setFormData(prev => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    if (!formData.order_name.trim()) {
      alert("请填写工作单名称");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/work_orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (data.status === "error") throw new Error(data.msg || "保存失败");
      alert("✅ 工作单已保存！");
      navigate("/previousresearch");
    } catch (err: any) {
      alert("❌ " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const renderStrictMode = (key: string) => (
    <div className="flex items-center gap-6 mt-3">
      <label className="flex items-center gap-2 text-sm cursor-pointer hover:text-foreground">
        <input type="radio" checked={formData[key] === false} onChange={() => handleChange(key, false)} className="w-4 h-4 text-primary" /> 继续下一步
      </label>
      <label className="flex items-center gap-2 text-sm cursor-pointer hover:text-foreground">
        <input type="radio" checked={formData[key] === true} onChange={() => handleChange(key, true)} className="w-4 h-4 text-red-500" /> 终止任务
      </label>
    </div>
  );

  return (
    <div className="p-6 max-w-[1400px] mx-auto space-y-6">
      {/* 顶部标题与保存按钮 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate(-1)} className="p-2 hover:bg-muted rounded-full transition-colors">
            <ArrowLeft className="w-5 h-5 text-muted-foreground" />
          </button>
          <div>
            <h1 className="text-2xl font-semibold flex items-center gap-2">
              <Settings className="w-6 h-6 text-primary" /> 新建策略工作单
            </h1>
            <p className="text-sm text-muted-foreground">编排实际业务顺序，配置算法阈值与校验规则。</p>
          </div>
        </div>
        <button onClick={handleSave} disabled={saving} className="flex items-center gap-2 px-6 py-2.5 bg-primary text-primary-foreground font-semibold rounded-md hover:bg-primary/90 transition-colors disabled:opacity-50">
          {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
          {saving ? "保存中..." : "保存工作单"}
        </button>
      </div>

      {/* 基础信息区 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <label className="text-sm text-muted-foreground mb-1 block">工作单名称</label>
          <input 
            type="text" 
            value={formData.order_name} 
            onChange={(e) => handleChange("order_name", e.target.value)}
            className="w-full h-9 px-3 bg-background border-b border-border/50 focus:border-primary focus:outline-none text-sm transition-colors" 
          />
        </div>
        <div>
          <label className="text-sm text-muted-foreground mb-1 block">说明</label>
          <input 
            type="text" 
            value={formData.description} 
            onChange={(e) => handleChange("description", e.target.value)}
            className="w-full h-9 px-3 bg-background border-b border-border/50 focus:border-primary focus:outline-none text-sm transition-colors" 
          />
        </div>
      </div>

      {/* 三栏主体工作区（大框，无滚动条，垂直分隔线） */}
      <div className="bg-card rounded-lg border border-border p-6">
        <div className="flex flex-col md:flex-row gap-8 relative items-stretch">
          
          {/* 左侧：流程编排 */}
          <div className="w-[320px] shrink-0">
            {LEFT_MENU.map((group, gIdx) => (
              <div key={gIdx} className="mb-8 last:mb-0">
                <div className="flex items-center gap-2 mb-4 text-sm font-bold text-muted-foreground">
                  <Layers className="w-4 h-4 text-primary/70" />
                  {group.group}
                </div>
                <div className="space-y-2 ml-[7px] border-l border-border/50 pl-4">
                  {group.items.map((item) => (
                    <div 
                      key={item.id} 
                      onClick={() => setActiveNode(item.id)}
                      className={`relative flex flex-col justify-center min-h-[44px] px-3 py-2 rounded-md cursor-pointer transition-colors ${
                        activeNode === item.id ? "bg-primary/10 text-primary font-medium" : "text-foreground/80 hover:bg-muted"
                      }`}
                    >
                      <div className="absolute -left-[17px] w-3 border-t border-border/50 top-1/2"></div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold text-primary/60">[{item.step}]</span>
                        <span className="text-sm truncate">{item.label}</span>
                      </div>
                      {item.desc && <div className="text-xs text-muted-foreground/60 pl-6 mt-1">{item.desc}</div>}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* 垂直分隔线 */}
          <div className="hidden md:block w-px bg-border/50 self-stretch"></div>

          {/* 中间：参数与输出管理 */}
          <div className="flex-1 min-w-0">
            <h3 className="text-lg font-bold mb-6 flex items-center gap-2">
              <Settings className="w-5 h-5 text-primary" /> 参数配置与输出项
            </h3>
            
            {activeNode === "S01" && (
              <div className="space-y-6">
                <div className="p-5 border border-border/50 rounded-lg bg-muted/5">
                  <h4 className="text-sm font-bold mb-4 text-primary">S01 找锚点日 D0x 配置</h4>
                  <div className="flex items-center gap-4">
                    <label className="w-40 text-sm text-muted-foreground shrink-0">跌破 N 天新低 (天)</label>
                    <input type="number" value={formData.n_days_low_Sample_H} onChange={(e) => handleChange("n_days_low_Sample_H", parseInt(e.target.value))} className="w-[200px] h-9 px-3 bg-background border border-input rounded-md text-sm" />
                  </div>
                  <div className="mt-4">
                    <label className="w-40 text-sm text-muted-foreground shrink-0">超出上下限控制</label>
                    {renderStrictMode("strict_mode_S01_H")}
                  </div>
                </div>
              </div>
            )}

            {activeNode === "T01_fill" && (
              <div className="p-5 border border-border/50 rounded-lg bg-muted/5">
                <h4 className="text-sm font-bold mb-4 text-primary">回填 T01 基础指标</h4>
                <p className="text-sm text-muted-foreground">此步骤依赖 S01 找到的 D0x 坐标，自动计算股本、市值等基础指标，并回填至 T01 区域。无需手动配置阈值。</p>
              </div>
            )}

            {activeNode === "S02" && (
              <div className="p-5 border border-border/50 rounded-lg bg-muted/5">
                <h4 className="text-sm font-bold mb-4 text-primary">S02 MA60拐点日 D1 配置</h4>
                <div className="flex items-center gap-4">
                  <label className="w-40 text-sm text-muted-foreground shrink-0">拐点最小间隔 (天)</label>
                  <input type="number" value={formData.d1_min_gap_Sample_H} onChange={(e) => handleChange("d1_min_gap_Sample_H", parseInt(e.target.value))} className="w-[200px] h-9 px-3 bg-background border border-input rounded-md text-sm" />
                </div>
                <div className="mt-4">
                  <label className="w-40 text-sm text-muted-foreground shrink-0 block mb-2">附加二级调用</label>
                  <div className="flex gap-6">
                    <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="w-4 h-4 rounded" /> 挂载振幅检查</label>
                    <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="w-4 h-4 rounded" /> 挂载量比检查</label>
                  </div>
                </div>
              </div>
            )}

            {activeNode === "S03" && (
              <div className="p-5 border border-border/50 rounded-lg bg-muted/5">
                <h4 className="text-sm font-bold mb-4 text-primary">S03 找地量日 D2 配置</h4>
                <div className="flex items-center gap-4">
                  <label className="w-40 text-sm text-muted-foreground shrink-0">地量期长度 (天)</label>
                  <input type="number" value={formData.pd2_length_Sample_H} onChange={(e) => handleChange("pd2_length_Sample_H", parseInt(e.target.value))} className="w-[200px] h-9 px-3 bg-background border border-input rounded-md text-sm" />
                </div>
                <div className="mt-4">
                  <label className="w-40 text-sm text-muted-foreground shrink-0">超出上下限控制</label>
                  {renderStrictMode("strict_mode_S03_H")}
                </div>
              </div>
            )}

            {activeNode === "S04" && (
              <div className="space-y-6">
                <div className="p-5 border border-border/50 rounded-lg bg-muted/5">
                  <h4 className="text-sm font-bold mb-4 text-primary">S04 找信号日 D3 配置</h4>
                  <div className="flex items-center gap-4 mb-4">
                    <label className="w-40 text-sm text-muted-foreground shrink-0">A类单日涨幅 (%)</label>
                    <input type="number" value={formData.a_chg_ratio_Sample_H} onChange={(e) => handleChange("a_chg_ratio_Sample_H", parseFloat(e.target.value))} className="w-[200px] h-9 px-3 bg-background border border-input rounded-md text-sm" />
                  </div>
                  <div className="flex items-center gap-4">
                    <label className="w-40 text-sm text-muted-foreground shrink-0">B类3日涨幅 (%)</label>
                    <input type="number" value={formData.b_chg_3d_ratio_Sample_H} onChange={(e) => handleChange("b_chg_3d_ratio_Sample_H", parseFloat(e.target.value))} className="w-[200px] h-9 px-3 bg-background border border-input rounded-md text-sm" />
                  </div>
                  <div className="mt-4">
                    <label className="w-40 text-sm text-muted-foreground shrink-0">超出上下限控制</label>
                    {renderStrictMode("strict_mode_S04_H")}
                  </div>
                </div>
              </div>
            )}
            
            {!["S01", "T01_fill", "S02", "S03", "S04"].includes(activeNode) && (
              <div className="flex items-center justify-center h-40 text-muted-foreground border border-dashed border-border rounded-lg bg-muted/5">
                该步骤暂无需配置的参数或正在开发中...
              </div>
            )}

            {/* 底部输出项管理 */}
            <div className="mt-10 pt-6 border-t border-border/50">
               <h4 className="text-sm font-bold mb-3 flex items-center gap-2"><Database className="w-4 h-4" /> 全局输出项管理 (传给 Qlib)</h4>
               <input 
                 type="text" 
                 value={formData.qlib_features_list} 
                 onChange={(e) => handleChange("qlib_features_list", e.target.value)}
                 className="w-full max-w-xl h-9 px-3 bg-background border border-input rounded-md text-sm font-mono" 
                 placeholder="x_ratio,y_change,cumulative_return..."
               />
            </div>
          </div>

          {/* 垂直分隔线 */}
          <div className="hidden md:block w-px bg-border/50 self-stretch"></div>

          {/* 右侧：防伪校验 */}
          <div className="w-[300px] shrink-0">
            <h3 className="text-md font-bold mb-6 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-primary" /> 防伪校验设置
            </h3>
            
            <div className="space-y-6">
              <div className="p-5 border border-border/50 rounded-lg bg-muted/5">
                <label className="flex items-center gap-2 cursor-pointer font-bold text-sm mb-4 text-primary">
                  <input type="checkbox" defaultChecked className="w-4 h-4 rounded text-primary" />
                  启用 T02_04_Verify_D0x
                </label>
                <div className="flex items-center gap-2 pl-6 mb-2">
                  <span className="text-sm text-muted-foreground shrink-0">观察期</span>
                  <input type="number" value={formData.verify_days_Sample_H} onChange={(e) => handleChange("verify_days_Sample_H", parseInt(e.target.value))} className="w-16 h-8 px-2 bg-background border border-input rounded-md text-sm text-center" />
                  <span className="text-sm text-muted-foreground">天</span>
                </div>
                <div className="text-xs text-muted-foreground pl-6">判定：跌破 D0x 即失败</div>
              </div>

              <div className="p-5 border border-border/50 rounded-lg bg-muted/5">
                <label className="flex items-center gap-2 cursor-pointer font-bold text-sm mb-4 text-primary">
                  <input type="checkbox" defaultChecked className="w-4 h-4 rounded text-primary" />
                  启用 T02_05_Verify_D3
                </label>
                <div className="text-xs text-muted-foreground pl-6">判定：D3 期间跌破 D0x 即失败</div>
              </div>
              
              <div className="text-xs text-muted-foreground italic text-center mt-10">
                提示：校验规则独立于左侧执行顺序，属于贯穿全程的防线。
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
