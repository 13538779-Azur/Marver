/**
 * pages/label_def/ResultPanel.tsx —— 果的定义面板：右侧抽屉（常开，side=right, w-72）。
 *
 * 只做：收集人输入（中文名 / key / 组）、显示分级与结构树、触发保存。
 * 不做：拼树、算分级、取数、画布。
 */
import { Target } from "lucide-react";
import { Button, TextInput } from "@/widgets";
import { SideDrawer } from "@/containers/SideDrawer";
import { CodeNote } from "../../../main/config/typography";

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
    <SideDrawer
      open
      onOpen={() => undefined}
      onClose={() => undefined}
      side="right"
      scrim={false}
      width="w-64"
      title={grade ? `果 · L${grade}` : "果"}
      icon={<Target className="icon" />}
    >
      <div className="flex flex-col gap-4">
        <label className="flex flex-col gap-1">
          <span className="type-meta text-foreground">中文名</span>
          <TextInput value={name} onChange={onName} placeholder="例：涨停且放量" />
        </label>

        <label className="flex flex-col gap-1">
          <span className="type-meta text-foreground">英文 Key</span>
          <TextInput value={labelKey} onChange={onKey} placeholder="留空自动生成" />
        </label>

        <label className="flex flex-col gap-1">
          <span className="type-meta text-foreground">分组</span>
          <TextInput value={group} onChange={onGroup} placeholder="默认组" />
        </label>

        <div className="pt-2 border-t border-border/50">
          <div className="type-meta text-muted-foreground mb-1">结构树</div>
          {treeLines.length ? (
            <pre className="type-meta whitespace-pre-wrap font-mono text-xs leading-5 max-h-48 overflow-auto">
              {treeLines.join("\n")}
            </pre>
          ) : (
            <CodeNote>至少两列各点一个档，结构树才会出现。</CodeNote>
          )}
        </div>

        <Button onClick={onSave} variant="primary" disabled={!canSave}>
          生成并保存
        </Button>
      </div>
    </SideDrawer>
  );
}
