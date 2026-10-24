import { useState } from "react";
import { Tags, Plus, Trash2, Save, Layers, ShieldAlert } from "lucide-react";

export function BehaviorTags() {
  // 行为标签状态
  const [tags, setTags] = useState<any[]>([
    { id: 1, key: "X_false_breakout", name: "假突破尝试", polarity: -1, desc: "D1~D0x 之间未能站稳的向上突破" },
    { id: 2, key: "X_deep_wash", name: "极深洗盘", polarity: 1, desc: "缩量极其夸张，洗盘极其彻底" }
  ]);

  const [saving, setSaving] = useState(false);

  const handleAdd = () => {
    setTags([...tags, { id: Date.now(), key: "", name: "", polarity: 0, desc: "" }]);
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
    alert("✅ 标签配置已保存！");
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-8">
      {/* 顶部标题 */}
      <div className="flex items-center justify-between border-b border-border/50 pb-6">
        <div>
          <h1 className="text-[18px]  font-bold flex items-center gap-2">
            <Tags className="w-6 h-6 text-primary" /> 标签管理
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            管理大类标签、细类标签以及微观行为标签的字典。
          </p>
        </div>
        <button onClick={handleSave} disabled={saving} className="flex items-center gap-2 px-6 py-2 text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 rounded-md transition-colors">
          <Save className="w-4 h-4" /> {saving ? "保存中..." : "保存配置"}
        </button>
      </div>

      {/* 表 1：大类标签 */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-lg font-bold">
          <Layers className="w-5 h-5 text-blue-500" /> 1. 大类标签 (宏观样本)
        </div>
        <div className="border border-border/50 rounded-xl bg-card overflow-hidden">
          <table className="w-full text-sm text-left">
            <thead className="bg-muted/20 border-b border-border/50 text-muted-foreground">
              <tr>
                <th className="py-3 px-4 font-medium w-[25%]">大类名称 (Key)</th>
                <th className="py-3 px-4 font-medium w-[25%]">显示名称</th>
                <th className="py-3 px-4 font-medium text-center">正例 (1)</th>
                <th className="py-3 px-4 font-medium text-center">反例 (-1)</th>
                <th className="py-3 px-4 font-medium text-center">边缘/不确定 (0)</th>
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
        <div className="flex items-center gap-2 text-lg font-bold">
          <Layers className="w-5 h-5 text-purple-500" /> 2. 细类标签 (子分类)
        </div>
        <div className="border border-border/50 border-dashed rounded-xl bg-muted/5 p-8 flex flex-col items-center justify-center text-muted-foreground">
          <ShieldAlert className="w-8 h-8 mb-2 opacity-50" />
          <p>细类标签体系待开发...</p>
        </div>
      </div>

      {/* 表 3：行为标签 */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-lg font-bold">
            <Tags className="w-5 h-5 text-orange-500" /> 3. 行为标签 (微观事件)
          </div>
          <button onClick={handleAdd} className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium bg-orange-500/10 text-orange-500 hover:bg-orange-500/20 rounded-md transition-colors border border-orange-500/20">
            <Plus className="w-4 h-4" /> 新增行为标签
          </button>
        </div>
        <div className="border border-border/50 rounded-xl bg-card overflow-hidden">
          <table className="w-full text-sm text-left">
            <thead className="bg-muted/20 border-b border-border/50 text-muted-foreground">
              <tr>
                <th className="py-3 px-4 font-medium w-[20%]">标签 Key (英文)</th>
                <th className="py-3 px-4 font-medium w-[20%]">显示名称</th>
                <th className="py-3 px-4 font-medium w-[15%]">默认极性</th>
                <th className="py-3 px-4 font-medium">说明</th>
                <th className="py-3 px-4 font-medium w-[60px] text-center">操作</th>
              </tr>
            </thead>
            <tbody>
              {tags.map(t => (
                <tr key={t.id} className="border-b border-border/20 hover:bg-muted/5">
                  <td className="py-2 px-4">
                    <input type="text" value={t.key} onChange={e => handleChange(t.id, "key", e.target.value)} className="w-full h-9 px-2 bg-transparent border border-transparent hover:border-border/50 focus:border-orange-500 rounded-md text-sm font-mono focus:bg-background outline-none transition-colors" placeholder="如: X_false_breakout" />
                  </td>
                  <td className="py-2 px-4">
                    <input type="text" value={t.name} onChange={e => handleChange(t.id, "name", e.target.value)} className="w-full h-9 px-2 bg-transparent border border-transparent hover:border-border/50 focus:border-orange-500 rounded-md text-sm focus:bg-background outline-none transition-colors" placeholder="如: 假突破" />
                  </td>
                  <td className="py-2 px-4">
                    <select value={t.polarity} onChange={e => handleChange(t.id, "polarity", parseInt(e.target.value))} className="w-full h-9 px-2 bg-transparent border border-transparent hover:border-border/50 focus:border-orange-500 rounded-md text-sm focus:bg-background outline-none transition-colors">
                      <option value={1}>1 (正例)</option>
                      <option value={-1}>-1 (反例)</option>
                      <option value={0}>0 (边缘/待定)</option>
                    </select>
                  </td>
                  <td className="py-2 px-4">
                    <input type="text" value={t.desc} onChange={e => handleChange(t.id, "desc", e.target.value)} className="w-full h-9 px-2 bg-transparent border border-transparent hover:border-border/50 focus:border-orange-500 rounded-md text-sm focus:bg-background outline-none transition-colors" placeholder="描述该行为的具体表现..." />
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
                  <td colSpan={5} className="py-8 text-center text-muted-foreground">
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
