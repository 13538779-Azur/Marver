import { useState, useEffect } from "react";
import { ArrowLeft, Settings, ListFilter } from "lucide-react";
import { ROUNDS_CONFIG } from "../config/pipeline";
import { PARAMS_CONFIG } from "../config/paramsConfig";
import { SaveButton } from "../components/common/SaveButton";
import { SaveStatusToast } from "../components/common/SaveStatusToast";
import { StepTree } from "../components/work-order/StepTree";
import { ParamPanel } from "../components/work-order/ParamPanel";
import { OutputPanel } from "../components/work-order/OutputPanel";

export function WorkOrderEditor() {
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [toastData, setToastData] = useState<any>(null);
  const [activeRound, setActiveRound] = useState<"round1"|"round2"|"round3"|"round4"|"round5">("round2");
  const [activeNode, setActiveNode] = useState("S01");

  const [formData, setFormData] = useState<any>({
    order_name: "v_reversal_base", description: "测试编排功能",
    share_cap_min_edge_H: 0.5, share_cap_min_core_H: 1.0, share_cap_max_core_H: 50.0, share_cap_max_edge_H: 60.0,
    stage_low_min_edge_H: 0.5, stage_low_min_core_H: 1.0, stage_low_max_core_H: 50.0, stage_low_max_edge_H: 60.0,
    mkt_cap_min_edge_H: 0.5, mkt_cap_min_core_H: 0.75, mkt_cap_max_core_H: 240.0, mkt_cap_max_edge_H: 300.0,
    n_back_low_H: 60, defense_window_H: 5,
    regime_main_min_edge_H: 15, regime_main_min_core_H: 30, regime_main_max_core_H: 120, regime_main_max_edge_H: 150,
    d2_rule_A_seg_H: 60, d2_rule_A_step_H: 5, d2_rule_B_seg_H: 30, d2_rule_B_step_H: 5, d2_rule_C_seg_H: 15, d2_rule_C_step_H: 3,
    a_chg: 4.5, a_ratio_lo: 0.8, a_ratio_hi: 2.0, b_chg_3d: 7.5, b_ratio_lo: 1.0, b_ratio_hi: 1.5,
    d2_offset_min_edge_H: 0, d2_offset_min_core_H: 0, d2_offset_max_core_H: 10, d2_offset_max_edge_H: 15,
    d4_offset_min_edge_H: 0, d4_offset_min_core_H: 0, d4_offset_max_core_H: 3, d4_offset_max_edge_H: 5,
  });

  useEffect(() => {
    fetch(`/api/work_orders/v_reversal_base`).then(res => res.json()).then(data => {
      if (data.status === "success" && data.params) {
        setFormData((prev: any) => ({ ...prev, ...data.params }));
        setIsDirty(false);
      }
    }).catch(err => console.error("拉取工单参数失败", err));
  }, []);

  const handleChange = (key: string, value: any) => {
    setFormData((prev: any) => ({ ...prev, [key]: value }));
    setIsDirty(true);
  };

  const handleSave = async () => {
    if (!formData.order_name?.trim()) return alert("请填写工作单名称");
    setSaving(true);
    try {
      const res = await fetch("/api/work_orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (data.status === "error") throw new Error(data.msg || "保存失败");
      setIsDirty(false);
      if (data.json_saved && data.db_saved) setToastData({ success: true, msg: "双写成功 (JSON + DB)" });
      else if (data.json_saved) setToastData({ success: true, msg: "仅写 JSON (DB 未写入)" });
    } catch (err: any) {
      setToastData({ success: false, msg: err.message });
    } finally {
      setSaving(false);
    }
  };

  // 计算当前节点和父节点
  let parentNodeId = activeNode, currentNodeObj: any = null, parentNodeObj: any = null;
  const currentSteps = ROUNDS_CONFIG[activeRound] || [];
  for (const group of currentSteps) {
    for (const step of group.steps) {
      if (step.id === activeNode) { currentNodeObj = step; parentNodeId = step.id; break; }
      if (step.children) {
        const child = step.children.find((c: any) => c.id === activeNode);
        if (child) { currentNodeObj = child; parentNodeObj = step; parentNodeId = step.id; break; }
      }
    }
  }

  // 特殊处理：如果父节点只是个纯分组（没有参数），而当前子节点有参数，则把当前节点视为独立节点
  if (parentNodeObj && !PARAMS_CONFIG[parentNodeObj.id] && PARAMS_CONFIG[activeNode]) {
    parentNodeObj = null;
    parentNodeId = activeNode;
  }

  const currentConfig = PARAMS_CONFIG[parentNodeId] || {};
  let displayOutputs = parentNodeObj ? parentNodeObj.children : (currentNodeObj?.children || []);
  const mainOut = parentNodeObj ? parentNodeObj.mainOutput : currentNodeObj?.mainOutput;
  if (mainOut) displayOutputs = [{ ...mainOut, type: "main" }, ...displayOutputs];
  const displayConfigOutputs = parentNodeObj ? (parentNodeObj.configOutputs || []) : (currentNodeObj?.configOutputs || []);

  return (
    <div className="p-6 max-w-[1400px] mx-auto space-y-6">
      {/* 顶部信息栏 */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/50 pb-6">
        <div className="flex items-center gap-4">
          <button onClick={() => window.history.back()} className="p-2 hover:bg-muted rounded-full"><ArrowLeft className="w-5 h-5" /></button>
          <div>
            <h1 className="text-[18px]  font-bold flex items-center gap-2"><Settings className="w-6 h-6 text-primary" /> 工单配置</h1>
            <p className="text-sm text-muted-foreground mt-1">统一管理策略参数、边界控制与输出项</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex flex-col">
            <label className="text-[10px] text-muted-foreground ml-1">策略大类</label>
            <input type="text" value={formData.order_name} onChange={(e) => handleChange("order_name", e.target.value)} className="h-8 px-3 font-semibold bg-muted/20 border-b border-border/50 focus:outline-none" />
          </div>
          <SaveButton isDirty={isDirty} saving={saving} onClick={handleSave} text="保存工作单" />
        </div>
      </div>

      {/* 顶部 Tabs */}
      <div className="flex items-center justify-between border-b border-border/50 pb-2">
        <div className="flex flex-wrap gap-2">
          {["round1", "round2", "round3", "round4", "round5"].map(id => {
            const labels: any = { round1: "R1 基本面", round2: "R2 特征日与校验", round3: "R3 阶段统计", round4: "R4 升维计算", round5: "R5 tick级分时" };
            return (
              <button key={id} onClick={() => { setActiveRound(id as any); const conf = ROUNDS_CONFIG[id as keyof typeof ROUNDS_CONFIG]; if (conf?.[0]?.steps[0]) { const fs = conf[0].steps[0]; setActiveNode(fs.children?.[0]?.id || fs.id); } }}
                className={`px-4 py-2 text-[16px] font-medium rounded-t-md transition-colors ${activeRound === id ? "bg-primary/10 text-primary border-b-2 border-primary" : "text-muted-foreground hover:bg-muted"}`}>
                {labels[id]}
              </button>
            );
          })}
        </div>
        <button className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-blue-500 bg-blue-500/10 hover:bg-blue-500/20 rounded-md border border-blue-500/20 mb-1">
          <ListFilter className="w-3.5 h-3.5" /> 默认输出 12 列
        </button>
      </div>

      {/* 主体三栏布局 */}
      <div className="flex border border-border/50 rounded-xl bg-card shadow-sm min-h-[700px] overflow-hidden">
        <StepTree currentSteps={currentSteps} activeNode={activeNode} setActiveNode={setActiveNode} />
        <ParamPanel currentConfig={currentConfig} formData={formData} handleChange={handleChange} isDirty={isDirty} saving={saving} handleSave={handleSave} parentNodeObj={parentNodeObj} />
        <OutputPanel displayOutputs={displayOutputs} displayConfigOutputs={displayConfigOutputs} activeNode={activeNode} />
      </div>

      <SaveStatusToast isOpen={!!toastData} onClose={() => setToastData(null)} data={toastData} />
    </div>
  );
}
