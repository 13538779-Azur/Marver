import { useState } from "react";
import { Tags, Plus, Trash2, Save, Layers, ShieldAlert } from "lucide-react";

// 模拟从 ProbeTags 读取的区间选项 (未来可改为从后端动态拉取)
const PROBE_OPTIONS = {
  p: ["任意", "暴跌(<-9.8)", "大跌(-9.8~-5)", "微跌(-5~-2)", "平盘(-2~2)", "微涨(2~5)", "大涨(5~9.8)", "涨停(>9.8)"],
  v: ["任意", "极度缩量(<0.5)", "温和缩量(0.5~0.8)", "平量(0.8~1.5)", "温和放量(1.5~3)", "天量(>3)"],
  a: ["任意", "极窄(<2)", "正常(2~5)", "宽幅(5~9)", "极端(>9)"]
};

export function ProbeTags() {
  // 行为标签状态，用 p_zone, v_zone, a_zone 替代自由文本
  const [tags, setTags] = useState<any[]>([
    { id: 1, key: "X_LockedLimitUp", name: "缩量一字板", p_zone: "涨停(>9.8)", v_zone: "极度缩量(<0.5)", a_zone: "极窄(<2)", desc: "极强锁仓" },
    { id: 2, key: "X_ShrinkSurge", name: "缩量大涨", p_zone: "大涨(5~9.8)", v_zone: "极度缩量(<0.5)", a_zone: "任意", desc: "反常识强势" },
    { id: 3, key: "X_ViolentWash", name: "暴力洗盘", p_zone: "大跌(-9.8~-5)", v_zone: "温和放量(1.5~3)", a_zone: "宽幅(5~9)", desc: "深水炸弹" }
  ]);

  const [saving, setSaving] = useState(false);

  const handleAdd = () => {
    setTags([...tags, { id: Date.now(), key: "", name: "", p_zone: "任意", v_zone: "任意", a_zone: "任意", desc: "" }]);
  };

  const handleRemove = (id: number) => {
    setTags(tags.filter(t => t.id !== id));
  };

  const handleChange = (id: number, field: string, value: any) => {
    setTags(tags.map(t => t.id === id ? { ...t, [field]: value } : t));
  };

  const handleSave = async () => {
    setSaving(true);
    await new Promise(resolve => setTimeout(resolve, 500));
    setSaving(false);
    alert("✅ 行为标签字典已保存！");
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-8">
      {/* 顶部标题 */}
      <div className="flex items-center justify-between border-b border-border/50 pb-6">
        <div>
          <h1 className="text-[18px] font-bold flex items-center gap-2">
            <Tags className="w-6 h-6 text-primary" /> 标签管理
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            基于底层探针维度，组合构建盘口语言字典。
          </p>
        </div>
        <button onClick={handleSave} disabled={saving} className="flex items-center gap-2 px-6 py-2 text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 rounded-md transition-colors">
          <Save className="w-4 h-4" /> {saving ? "保存中..." : "保存配置"}
        </button>
      </div>

      {/* 表 1：大类标签 */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-[16px] font-bold">
          <Layers className="w-5 h-5 text-blue-500" /> 1. 大类标签 (顶层评价)
        </div>
        <div className="border border-border/50 rounded-xl bg-card overflow-hidden">
          <table className="w-full text-sm text-left">
            <thead className="bg-muted/20 border-b border-border/50 text-muted-foreground">
              <tr>
                <th className="py-3 px-4 font-medium w-[25%]">大类名称 (Key)</th>
                <th className="py-3 px-4 font-medium w-[25%]">显示名称</th>
                <th className="py-3 px-4 font-medium text-center">正例 (1)</th>
                <th className="py-3 px-4 font-medium text-center">反例 (-1)</th>
                <th className="py-3 px-4 font-medium text-center">边缘 (0)</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-border/20">
                <td className="py-3 px-4 font-mono text-xs">v_reversal_base</td>
                <td className="py-3 px-4">V型反转基类</td>
                <td className="py-3 px-4 text-center text-green-500">✔</td>
                <td className="py-3 px-4 text-center text-red-500">✔</td>
                <td className="py-3 px-4 text-center text-yellow-500">✔</td>
              </tr>
              <tr className="border-b border-border/20">
                <td className="py-3 px-4 font-mono text-xs">to_be_research</td>
                <td className="py-3 px-4">假底待研究</td>
                <td className="py-3 px-4 text-center text-muted-foreground">-</td>
                <td className="py-3 px-4 text-center text-green-500">✔</td>
                <td className="py-3 px-4 text-center text-yellow-500">✔</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* 表 2：细类标签 */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-[16px] font-bold">
          <Layers className="w-5 h-5 text-purple-500" /> 2. 细类标签 (子分类)
        </div>
        <div className="border border-border/50 border-dashed rounded-xl bg-muted/5 p-8 flex flex-col items-center justify-center text-muted-foreground">
          <ShieldAlert className="w-8 h-8 mb-2 opacity-50" />
          <p>细类标签体系待开发...</p>
        </div>
      </div>

      {/* 表 3：行为标签 (重点改造区) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-[16px] font-bold">
            <Tags className="w-5 h-5 text-orange-500" /> 3. 行为/事件标签 (微观组合)
          </div>
          <button onClick={handleAdd} className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium bg-orange-500/10 text-orange-500 hover:bg-orange-500/20 rounded-md transition-colors border border-orange-500/20">
            <Plus className="w-4 h-4" /> 新增行为标签
          </button>
        </div>
        
        <div className="border border-border/50 rounded-xl bg-card overflow-hidden">
          <table className="w-full text-sm text-left">
            <thead className="bg-muted/20 border-b border-border/50 text-muted-foreground">
              <tr>
                <th className="py-3 px-4 font-medium w-[15%]">标签 Key</th>
                <th className="py-3 px-4 font-medium w-[15%]">显示名称</th>
                <th className="py-3 px-4 font-medium w-[12%]">涨幅 (P)</th>
                <th className="py-3 px-4 font-medium w-[12%]">量比 (V)</th>
                <th className="py-3 px-4 font-medium w-[12%]">振幅 (A)</th>
                <th className="py-3 px-4 font-medium">备注说明</th>
                <th className="py-3 px-4 font-medium w-[50px] text-center">操作</th>
              </tr>
            </thead>
            <tbody>
              {tags.map(t => (
                <tr key={t.id} className="border-b border-border/20 hover:bg-muted/5">
                  <td className="py-2 px-4">
                    <input type="text" value={t.key} onChange={e => handleChange(t.id, "key", e.target.value)} className="w-full h-8 px-2 bg-transparent border border-transparent hover:border-border/50 focus:border-orange-500 rounded text-xs font-mono outline-none transition-colors" placeholder="X_LockedLimitUp" />
                  </td>
                  <td className="py-2 px-4">
                    <input type="text" value={t.name} onChange={e => handleChange(t.id, "name", e.target.value)} className="w-full h-8 px-2 bg-transparent border border-transparent hover:border-border/50 focus:border-orange-500 rounded text-sm outline-none transition-colors" placeholder="缩量一字" />
                  </td>
                  <td className="py-2 px-4">
                    <select value={t.p_zone} onChange={e => handleChange(t.id, "p_zone", e.target.value)} className="w-full h-8 px-1 bg-background border border-border/50 rounded text-xs focus:border-orange-500 outline-none">
                      {PROBE_OPTIONS.p.map(o => <option key={o} value={o}>{o}</option>)}
                    </select>
                  </td>
                  <td className="py-2 px-4">
                    <select value={t.v_zone} onChange={e => handleChange(t.id, "v_zone", e.target.value)} className="w-full h-8 px-1 bg-background border border-border/50 rounded text-xs focus:border-orange-500 outline-none">
                      {PROBE_OPTIONS.v.map(o => <option key={o} value={o}>{o}</option>)}
                    </select>
                  </td>
                  <td className="py-2 px-4">
                    <select value={t.a_zone} onChange={e => handleChange(t.id, "a_zone", e.target.value)} className="w-full h-8 px-1 bg-background border border-border/50 rounded text-xs focus:border-orange-500 outline-none">
                      {PROBE_OPTIONS.a.map(o => <option key={o} value={o}>{o}</option>)}
                    </select>
                  </td>
                  <td className="py-2 px-4">
                    <input type="text" value={t.desc} onChange={e => handleChange(t.id, "desc", e.target.value)} className="w-full h-8 px-2 bg-transparent border border-transparent hover:border-border/50 focus:border-orange-500 rounded text-xs text-muted-foreground outline-none transition-colors" placeholder="描述该盘口..." />
                  </td>
                  <td className="py-2 px-4 text-center">
                    <button onClick={() => handleRemove(t.id)} className="p-1.5 text-muted-foreground hover:text-red-500 hover:bg-red-500/10 rounded-md transition-colors">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {tags.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-muted-foreground">
                    暂无行为标签，点击右上角“新增行为标签”开始定义。
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
