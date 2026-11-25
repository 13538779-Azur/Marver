/**
 * pages/label_def/LabelEdit/ResultPanel.tsx —— 常显的定义条（画布下方一层，不弹出）。
 *
 * 只做：收集人输入的中文名 / 英文 key / 组名，显示分级与结构树，触发保存。
 * 不做：不拼规则树、不算分级、不碰画布。
 */
import { Button, TextInput } from "@/widgets";
import { CodeNote } from "../../../../main/config/typography";

interface ResultPanelProps {
  grade: number;
  name: string;
  onName: (v: string) => void;
  labelKey: string;
  onKey: (v: string) => void;
  group: string;
  onGroup: (v: string) => void;
  treeLines: string[];
  canSave: boolean;
  onSave: () => void;
}

export function ResultPanel({
  grade,
  name,
  onName,
  labelKey,
  onKey,
  group,
  onGroup,
  treeLines,
  canSave,
  onSave,
}: ResultPanelProps) {
  return (
    <div className="border-t border-border/50 bg-card px-4 py-3">
      <div className="flex items-start gap-4">
        <div className="w-20 shrink-0 pt-2 text-xs font-bold text-green-500">果 (L{grade || "-"})</div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="w-44">
            <TextInput placeholder="中文名..." value={name} onChange={onName} />
          </div>
          <div className="w-44">
            <TextInput placeholder="英文 Key (可选)..." value={labelKey} onChange={onKey} />
          </div>
          <div className="w-36">
            <TextInput placeholder="分组..." value={group} onChange={onGroup} />
          </div>
        </div>

        <Button onClick={onSave} variant="primary" disabled={!canSave}>
          生成并保存
        </Button>

        <div className="flex-1 min-w-0">
          {treeLines.length ? (
            <pre className="type-meta whitespace-pre-wrap font-mono text-[#94a3b8] text-xs leading-5 max-h-24 overflow-auto">
              {treeLines.join("\n")}
            </pre>
          ) : (
            <CodeNote>至少两列各点一个档，结构树才会出现。</CodeNote>
          )}
        </div>
      </div>
    </div>
  );
}
