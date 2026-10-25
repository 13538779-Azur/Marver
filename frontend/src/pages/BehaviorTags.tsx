import { useState } from "react";
import { Tags, Plus, Trash2, Save, Layers, ShieldAlert } from "lucide-react";

const PROBE_OPTIONS = {
  p: ["任意", "涨停", "暴涨", "大涨", "微涨", "平盘", "微跌", "大跌", "暴跌", "跌停"],
  v: ["任意", "极度缩量", "明显缩量", "平量", "温和放量", "明显放量", "天量"],
  a: ["任意", "极窄", "正常", "宽幅", "巨幅", "极端"]
};

export function BehaviorTags() {
  const [tags, setTags] = useState<any[]>([
    { id: 1, key: "X_LockedLimitUp", name: "缩量一字板", p_zone: "涨停", v_zone: "极度缩量", a_zone: "极窄", desc: "极强锁仓" },
    { id: 2, key: "X_ShrinkSurge", name: "缩量大涨", p_zone: "大涨", v_zone: "极度缩量", a_zone: "任意", desc: "反常识强势" },
    { id: 3, key: "X_ViolentWash", name: "暴力洗盘", p_zone: "大跌", v_zone: "温和放量", a_zone: "宽幅", desc: "深水炸弹" }
  ]);
  const [saving, setSaving] = useState(false);
  const handleAdd = () => setTags([...tags, { id: Date.now(), key: "", name: "", p_zone: "任意", v_zone: "任意", a_zone: "任意", desc: "" }]);
  const handleRemove = (id: number) => setTags(tags.filter(t => t.id !== id));
  const handleChange = (id: number, field: string, value: any) => setTags(tags.map(t => t.id === id ? { ...t, [field]: value } : t));
  const handleSave = async () => { setSaving(true); await new Promise(r => setTimeout(r, 500)); setSaving(false); alert("✅ 行为标签字典已保存！"); };
  return (
    <div className="p-6 max-w-6xl mx-auto space-y-8">
      <div className="flex items-center justify-between border-b border-border/50 pb-6">
        <div><h1 className="text-[18px] font-bold flex items-center gap-2"><Tags className="w-6 h-6 text-primary" /> 标签管理</h1><p className="text-sm text-muted-foreground mt-1">基于底层探针维度，组合构建盘口语言字典。</p></div>
        <button onClick={handleSave} disabled={saving} className="flex items-center gap-2 px-6 py-2 text-sm font-medium bg-primary text-primary-foreground rounded-md"><Save className="w-4 h-4" /> {saving ? "保存中..." : "保存配置"}</button>
      </div>
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-[16px] font-bold"><Layers className="w-5 h-5 text-blue-500" /> 1. 大类标签 (顶层评价)</div>
        <div className="border border-border/50 rounded-xl bg-card overflow-hidden">
          <table className="w-full text-sm text-left"><thead className="bg-muted/20 border-b border-border/50 text-muted-foreground"><tr><th className="py-3 px-4 font-medium w-[25%]">大类名称 (Key)</th><th className="py-3 px-4 font-medium w-[25%]">显示名称</th><th className="py-3 px-4 font-medium text-center">正例 (1)</th><th className="py-3 px-4 font-medium text-center">反例 (-1)</th><th className="py-3 px-4 font-medium text-center">边缘 (0)</th></tr></thead>
            <tbody><tr className="border-b border-border/20"><td className="py-3 px-4 font-mono text-xs">v_reversal_base</td><td className="py-3 px-4">V型反转基类</td><td className="py-3 px-4 text-center text-green-500">✔</td><td className="py-3 px-4 text-center text-red-500">✔</td><td className="py-3 px-4 text-center text-yellow-500">✔</td></tr>
            <tr className="border-b border-border/20"><td className="py-3 px-4 font-mono text-xs">to_be_research</td><td className="py-3 px-4">假底待研究</td><td className="py-3 px-4 text-center text-muted-foreground">-</td><td className="py-3 px-4 text-center text-green-500">✔</td><td className="py-3 px-4 text-center text-yellow-500">✔</td></tr></tbody></table>
        </div>
      </div>
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-[16px] font-bold"><Layers className="w-5 h-5 text-purple-500" /> 2. 细类标签 (子分类)</div>
        <div className="border border-border/50 border-dashed rounded-xl bg-muted/5 p-8 flex flex-col items-center justify-center text-muted-foreground"><ShieldAlert className="w-8 h-8 mb-2 opacity-50" /><p>细类标签体系待开发...</p></div>
      </div>
      <div className="space-y-3">
        <div className="flex items-center justify-between"><div className="flex items-center gap-2 text-[16px] font-bold"><Tags className="w-5 h-5 text-orange-500" /> 3. 行为/事件标签 (微观组合)</div><button onClick={handleAdd} className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium bg-orange-500/10 text-orange-500 rounded-md"><Plus className="w-4 h-4" /> 新增行为标签</button></div>
        <div className="border border-border/50 rounded-xl bg-card overflow-hidden">
          <table className="w-full text-sm text-left"><thead className="bg-muted/20 border-b border-border/50 text-muted-foreground"><tr><th className="py-3 px-4 font-medium w-[15%]">标签 Key</th><th className="py-3 px-4 font-medium w-[15%]">显示名称</th><th className="py-3 px-4 font-medium w-[12%]">涨幅 (P)</th><th className="py-3 px-4 font-medium w-[12%]">量比 (V)</th><th className="py-3 px-4 font-medium w-[12%]">振幅 (A)</th><th className="py-3 px-4 font-medium">备注说明</th><th className="py-3 px-4 font-medium text-center">操作</th></tr></thead>
            <tbody>{tags.map(t => (<tr key={t.id} className="border-b border-border/20">
              <td className="py-2 px-4"><input type="text" value={t.key} onChange={e => handleChange(t.id, "key", e.target.value)} className="w-full h-8 px-2 bg-transparent text-xs font-mono" placeholder="X_Key" /></td>
              <td className="py-2 px-4"><input type="text" value={t.name} onChange={e => handleChange(t.id, "name", e.target.value)} className="w-full h-8 px-2 bg-transparent text-sm" placeholder="名称" /></td>
              <td className="py-2 px-4"><select value={t.p_zone} onChange={e => handleChange(t.id, "p_zone", e.target.value)} className="w-full h-8 px-1 bg-background border border-border/50 rounded text-xs">{PROBE_OPTIONS.p.map(o => <option key={o} value={o}>{o}</option>)}</select></td>
              <td className="py-2 px-4"><select value={t.v_zone} onChange={e => handleChange(t.id, "v_zone", e.target.value)} className="w-full h-8 px-1 bg-background border border-border/50 rounded text-xs">{PROBE_OPTIONS.v.map(o => <option key={o} value={o}>{o}</option>)}</select></td>
              <td className="py-2 px-4"><select value={t.a_zone} onChange={e => handleChange(t.id, "a_zone", e.target.value)} className="w-full h-8 px-1 bg-background border border-border/50 rounded text-xs">{PROBE_OPTIONS.a.map(o => <option key={o} value={o}>{o}</option>)}</select></td>
              <td className="py-2 px-4"><input type="text" value={t.desc} onChange={e => handleChange(t.id, "desc", e.target.value)} className="w-full h-8 px-2 bg-transparent text-xs" placeholder="备注" /></td>
              <td className="py-2 px-4 text-center"><button onClick={() => handleRemove(t.id)} className="p-1.5 text-red-500"><Trash2 className="w-4 h-4" /></button></td>
            </tr>))}</tbody></table>
        </div>
      </div>
    </div>
  );
}