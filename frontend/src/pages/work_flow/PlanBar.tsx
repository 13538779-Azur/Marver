/**
 * PlanBar —— 顶栏操作条（纯显示）
 * 单行：左（选工单 + 紧邻的规模统计） / 右（存储工单 + 静态校验，带进行中反馈）
 */
import { Save, ShieldCheck } from "lucide-react";

import { Button } from "@/widgets";
import { Dropdown } from "@/widgets/selects/Dropdown";

export function PlanBar({
  plans,
  planName,
  dirty,
  saving,
  checking,
  nodeCount,
  edgeCount,
  onLoad,
  onSave,
  onCheck,
}: {
  plans: string[];
  planName: string;
  dirty: boolean;
  saving: boolean;
  checking: boolean;
  nodeCount: number;
  edgeCount: number;
  onLoad: (name: string) => void;
  onSave: () => void;
  onCheck: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <Dropdown
          value={planName}
          options={plans.map(p => ({ value: p, label: p }))}
          onChange={(v: string) => onLoad(v)}
          placeholder="选择工单"
          className="w-80 shrink-0"
        />
        <span className="type-meta text-muted-foreground whitespace-nowrap shrink-0">
          {nodeCount} 节点 · {edgeCount} 连线{dirty ? " · 有改动" : ""}
        </span>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <Button variant="secondary" onClick={onSave} icon={<Save className="icon" />}>
          {saving ? "保存中…" : "存储工单"}
        </Button>
        <Button variant="primary" onClick={onCheck} icon={<ShieldCheck className="icon" />}>
          {checking ? "校验中…" : "静态校验"}
        </Button>
      </div>
    </div>
  );
}
