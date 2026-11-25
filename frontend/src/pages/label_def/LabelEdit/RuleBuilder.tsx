/**
 * pages/label_def/LabelEdit/RuleBuilder.tsx —— 因 1 × 因 2 → 果。
 *
 * 布局沿用现有（左因1 / + / 因2 / ➔ / 果），下方一块“加工结果”。
 * 结果实时算，不点按钮也能看到：结构树 / 分级 / 规则 JSON。
 * 拼树一律走 buildRuleJson.hubToNode + combine，本文件不再自己拼。
 *
 * 叶子形状：{rail,tier}；引用已有标签：{label}（保引用，不内联）。
 * 单向出口 onChange(rule, resultName)：只上报当前成形规则与结果名，供画布读取；
 * 不发回、不改本地状态，避免父子互相触发。
 */
import { useState, useEffect, useRef } from "react";
import { Button, Dropdown, TextInput, useToast } from "@/widgets";
import { CodeNote } from "../../../../main/config/typography";
import { hubToNode, combine, gradeOf, treeText, type RuleNode } from "./buildRuleJson";

interface RuleBuilderProps {
  groups: any[];
  existingLabels: any[];
  onSave: (ruleJson: any, labelName: string, labelKey: string, groupName: string) => void;
  onChange?: (rule: RuleNode | null, resultName: string) => void;
}

type Cause = { group: string; keys: string[] };

export function RuleBuilder({ groups, existingLabels, onSave, onChange }: RuleBuilderProps) {
  const { showToast } = useToast();
  const [cause1, setCause1] = useState<Cause>({ group: "", keys: [] });
  const [cause2, setCause2] = useState<Cause>({ group: "", keys: [] });

  const [resultName, setResultName] = useState("");
  const [resultKey, setResultKey] = useState("");
  const [resultGroup, setResultGroup] = useState("默认组");

  const isRef = (v: string) => existingLabels.some(l => l.key === v);

  // 下拉：rail 组 + 已有标签
  const allSourceOptions = [
    ...groups
      .filter(g => !g.name.endsWith("_ratio") && g.name !== "kline_classify")
      .map(g => ({ id: g.name, label: `${g.name}`, type: "rail" })),
    ...existingLabels.map(l => ({ id: l.key, label: l.key, type: "label" })),
  ];

  const nodeOf = (c: Cause): RuleNode | null =>
    hubToNode({ group: c.group, keys: c.keys, isRef: isRef(c.group) });

  const preview = combine([nodeOf(cause1), nodeOf(cause2)]);
  const level = gradeOf(preview, existingLabels);
  const lines = treeText(preview, existingLabels);

  // ── 单向上报：按规则内容与结果名比较，避免每帧触发父组件 ──
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const previewKey = preview ? JSON.stringify(preview) : "";
  useEffect(() => {
    onChangeRef.current?.(preview, resultName);
  }, [previewKey, resultName]);

  const handleGenerate = () => {
    if (!preview) {
      showToast({ type: "error", title: "条件不完整", message: "因 1 / 因 2 至少选出完整的条件" });
      return;
    }
    if (level < 2) {
      showToast({ type: "error", title: "分级不足", message: `当前 L${level}，至少要 L2 才有意义` });
      return;
    }
    if (!resultName.trim()) {
      showToast({ type: "error", title: "缺少名称", message: "请填写结果标签的中文名" });
      return;
    }
    onSave(preview, resultName.trim(), resultKey.trim() || `label_${Date.now()}`, resultGroup.trim() || "默认组");
    setCause1({ group: "", keys: [] });
    setCause2({ group: "", keys: [] });
    setResultName("");
    setResultKey("");
  };

  const renderCause = (title: string, c: Cause, set: (c: Cause) => void) => (
    <div className="space-y-3">
      <div className="font-bold text-xs text-primary">{title}</div>
      <Dropdown
        className="w-full"
        value={c.group}
        onChange={v => set({ group: v, keys: [] })}
        placeholder="-- 选择 rail 或已有标签 --"
        options={allSourceOptions.map(o => ({ value: o.id, label: `${o.type} | ${o.label}` }))}
      />
      {c.group && !isRef(c.group) && (
        <div className="flex flex-col space-y-2 mt-2 max-h-[300px] overflow-y-auto p-2 bg-muted/5 rounded border border-border/30">
          {groups.find(g => g.name === c.group)?.rows.map((r: any) => (
            <label key={r.key} className="flex items-center gap-3 text-xs cursor-pointer hover:bg-muted/20 p-1.5 rounded">
              <input
                type="checkbox"
                checked={c.keys.includes(r.key)}
                onChange={e =>
                  set({ ...c, keys: e.target.checked ? [...c.keys, r.key] : c.keys.filter(k => k !== r.key) })
                }
                className="icon"
              />
              <span className="font-mono text-xs text-[#94a3b8]">{r.key}</span>
              <span>{r.display_name}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="bg-card border border-border/50 rounded-lg p-6">
        <div className="grid grid-cols-[1fr_auto_1fr_auto_1fr] gap-6 items-start">
          {renderCause("因 1", cause1, setCause1)}

          <div className="text-2xl text-[#94a3b8] pt-8">+</div>

          {renderCause("因 2", cause2, setCause2)}

          <div className="text-2xl text-[#94a3b8] pt-8">➔</div>

          <div className="space-y-3">
            <div className="font-bold text-xs text-green-500">果 (L{level || "-"})</div>
            <TextInput placeholder="输入中文名..." value={resultName} onChange={setResultName} />
            <TextInput placeholder="输入英文 Key (可选)..." value={resultKey} onChange={setResultKey} />
            <TextInput placeholder="所属分组 (可选)..." value={resultGroup} onChange={setResultGroup} />
            <Button onClick={handleGenerate} variant="primary" className="w-full mt-2">
              生成并保存
            </Button>
          </div>
        </div>
      </div>

      {/* ── 加工结果 ── */}
      <div className="bg-card border border-border/50 rounded-lg p-6 space-y-3">
        <div className="flex items-center gap-3">
          <span className="font-bold text-xs text-green-500">加工结果</span>
          <CodeNote>{preview ? `L${level} · ${level === 1 ? "原子" : level === 2 ? "两片" : `${level} 片`}` : "尚未成形"}</CodeNote>
        </div>

        {preview ? (
          <>
            <pre className="type-meta whitespace-pre-wrap font-mono text-[#94a3b8] bg-muted/5 rounded border border-border/30 p-3">
              {lines.join("\n")}
            </pre>
            <pre className="type-meta whitespace-pre-wrap font-mono text-[#64748b] text-xs">
              {JSON.stringify(preview, null, 2)}
            </pre>
          </>
        ) : (
          <CodeNote>选出至少一个完整条件后，这里给出结构树与规则 JSON。</CodeNote>
        )}
      </div>
    </div>
  );
}
