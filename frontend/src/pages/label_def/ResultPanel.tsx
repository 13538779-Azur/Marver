/**
 * pages/label_def/ResultPanel.tsx —— 果的定义面板：右侧独立一栏（非浮层）。
 *
 * 布局：三个输入在上；选因子后逐行出只读文字（左侧引导线 + 标准标签文字），默认无内容。
 * 只做：收集人输入（Key / 中文名 / 组）、显示已选因子。
 * 不做：拼树、算分级、取数、画布、保存（保存按钮在右栏标题行）。
 */
import { TextInput } from "@/widgets";
import { CodeTag } from "@/widgets/display/CodeTag";


interface ResultPanelProps {
  labelKey: string;
  onKey: (v: string) => void;
  name: string;
  onName: (v: string) => void;
  group: string;
  onGroup: (v: string) => void;
  /** 每选一组因子出一行；空数组时整块不渲染 */
  pickLines: string[];
}

export function ResultPanel({
  labelKey,
  onKey,
  name,
  onName,
  group,
  onGroup,
  pickLines,
}: ResultPanelProps) {
  return (
    <aside className="flex flex-1 flex-col min-h-0 rounded-lg border border-border bg-card/40 overflow-hidden">
      <div className="flex-1 min-h-0 flex flex-col gap-4 p-4 overflow-auto">
        <label className="flex flex-col gap-1">
          <span className="item-title">英文 Key</span>
          <TextInput value={labelKey} onChange={onKey} placeholder="留空自动生成" />
        </label>

        <label className="flex flex-col gap-1">
          <span className="item-title">中文名</span>
          <TextInput value={name} onChange={onName} placeholder="例：涨停且放量" />
        </label>

        <label className="flex flex-col gap-1">
          <span className="item-title">分组</span>
          <TextInput value={group} onChange={onGroup} placeholder="默认组" />
        </label>

        {pickLines.length > 0 && (
          <div className="border-l border-border/60 pl-3 flex flex-col gap-2">
            {pickLines.map((line, i) => (
              <CodeTag key={i} className="self-start">
                {line}
              </CodeTag>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
