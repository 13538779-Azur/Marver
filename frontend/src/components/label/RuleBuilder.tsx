import { useState } from "react";
import { Code2, Trash2 } from "lucide-react";
import { buildRuleJson } from "./buildRuleJson";

interface RuleBuilderProps {
  groups: any[];
  existingLabels: any[];
  onSave: (ruleJson: any, labelName: string, labelKey: string, groupName: string) => void;
}

export function RuleBuilder({ groups, existingLabels, onSave }: RuleBuilderProps) {
  const [cause1Group, setCause1Group] = useState("");
  const [cause1Keys, setCause1Keys] = useState<string[]>([]);
  const [cause2Group, setCause2Group] = useState("");
  const [cause2Keys, setCause2Keys] = useState<string[]>([]);
  
  const [resultName, setResultName] = useState("");
  const [resultKey, setResultKey] = useState("");
  const [resultGroup, setResultGroup] = useState("默认组"); // 编组管理

  // 构造下拉框选项：L01基础组 + 已有的L02标签
  const allSourceOptions = [
    ...groups.filter(g => !g.name.endsWith("_ratio") && g.name !== "kline_classify").map(g => ({ 
      id: g.name, name: g.name, label: g.name, type: 'L01', rows: g.rows 
    })),
    ...existingLabels.map(l => ({ 
      id: l.key, name: l.display_name, label: l.key, type: 'L02+', rows: null 
    }))
  ];

  const handleGenerate = () => {
    if (!cause1Group || !cause2Group || !resultName) {
      alert("请完整选择两个条件，并输入结果标签名！");
      return;
    }

    let node1 = null;
    if (cause1Group.startsWith("label_")) {
      const el = existingLabels.find(l => l.key === cause1Group);
      node1 = el ? el.rule : null;
    } else {
      node1 = buildNode(cause1Group, cause1Keys);
    }

    let node2 = null;
    if (cause2Group.startsWith("label_")) {
      const el = existingLabels.find(l => l.key === cause2Group);
      node2 = el ? el.rule : null;
    } else {
      node2 = buildNode(cause2Group, cause2Keys);
    }

    if (!node1 || !node2) return;

    let finalRule = { all: [node1, node2] };
    if (node1.all) finalRule.all = [...node1.all, node2];
    if (node2.all) finalRule.all = [...node1.all || [node1], ...node2.all];

    onSave(finalRule, resultName, resultKey || `label_${Date.now()}`, resultGroup);
    
    // 清空表单
    setCause1Group(""); setCause1Keys([]);
    setCause2Group(""); setCause2Keys([]);
    setResultName(""); setResultKey("");
  };

  const buildNode = (groupName: string, keys: string[]) => {
    if (keys.length === 0) return null;
    if (keys.length === 1) return { left: groupName, eq: keys[0] };
    return { any: keys.map(k => ({ left: groupName, eq: k })) };
  };

  return (
    <div className="space-y-6">
      <div className="bg-card border border-border/50 rounded-lg p-6">
        <div className="grid grid-cols-[1fr_auto_1fr_auto_1fr] gap-6 items-start">
          
          {/* 因 1 */}
          <div className="space-y-3">
            <div className="font-bold text-sm text-primary">因 1</div>
            <select className="w-full bg-background border border-border/50 rounded px-3 py-2 text-sm"
              value={cause1Group} onChange={(e) => { setCause1Group(e.target.value); setCause1Keys([]); }}>
              <option value="">-- 选择维度或标签 --</option>
              {allSourceOptions.map(o => <option key={o.id} value={o.id}>{o.type} | {o.label} | {o.name}</option>)}
            </select>
            {cause1Group && !cause1Group.startsWith("label_") && (
              <div className="flex flex-col space-y-2 mt-2 max-h-[300px] overflow-y-auto p-2 bg-muted/5 rounded border border-border/30">
                {groups.find(g => g.name === cause1Group)?.rows.map((r: any) => (
                  <label key={r.key} className="flex items-center gap-3 text-sm cursor-pointer hover:bg-muted/20 p-1.5 rounded">
                    <input type="checkbox" checked={cause1Keys.includes(r.key)} 
                      onChange={(e) => setCause1Keys(prev => e.target.checked ? [...prev, r.key] : prev.filter(k => k !== r.key))} 
                      className="w-4 h-4" />
                    <span className="font-mono text-xs text-muted-foreground">{r.key}</span>
                    <span>{r.display_name}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          <div className="text-2xl text-muted-foreground pt-8">+</div>

          {/* 因 2 */}
          <div className="space-y-3">
            <div className="font-bold text-sm text-primary">因 2</div>
            <select className="w-full bg-background border border-border/50 rounded px-3 py-2 text-sm"
              value={cause2Group} onChange={(e) => { setCause2Group(e.target.value); setCause2Keys([]); }}>
              <option value="">-- 选择维度或标签 --</option>
              {allSourceOptions.map(o => <option key={o.id} value={o.id}>{o.type} | {o.label} | {o.name}</option>)}
            </select>
            {cause2Group && !cause2Group.startsWith("label_") && (
              <div className="flex flex-col space-y-2 mt-2 max-h-[300px] overflow-y-auto p-2 bg-muted/5 rounded border border-border/30">
                {groups.find(g => g.name === cause2Group)?.rows.map((r: any) => (
                  <label key={r.key} className="flex items-center gap-3 text-sm cursor-pointer hover:bg-muted/20 p-1.5 rounded">
                    <input type="checkbox" checked={cause2Keys.includes(r.key)} 
                      onChange={(e) => setCause2Keys(prev => e.target.checked ? [...prev, r.key] : prev.filter(k => k !== r.key))} 
                      className="w-4 h-4" />
                    <span className="font-mono text-xs text-muted-foreground">{r.key}</span>
                    <span>{r.display_name}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          <div className="text-2xl text-muted-foreground pt-8">➔</div>

          {/* 果 */}
          <div className="space-y-3">
            <div className="font-bold text-sm text-green-500">果 (L0n)</div>
            <input type="text" placeholder="输入中文名..." className="w-full bg-background border border-border/50 rounded px-3 py-2 text-sm"
              value={resultName} onChange={(e) => setResultName(e.target.value)} />
            <input type="text" placeholder="输入英文 Key (可选)..." className="w-full bg-background border border-border/50 rounded px-3 py-2 text-sm"
              value={resultKey} onChange={(e) => setResultKey(e.target.value)} />
            <input type="text" placeholder="所属分组 (可选)..." className="w-full bg-background border border-border/50 rounded px-3 py-2 text-sm"
              value={resultGroup} onChange={(e) => setResultGroup(e.target.value)} />
            <button onClick={handleGenerate} className="w-full bg-primary text-primary-foreground py-2 rounded font-bold text-sm mt-2 hover:bg-primary/90">
              生成并保存
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
