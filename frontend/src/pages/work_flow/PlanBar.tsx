/**
 * PlanBar —— 顶栏操作条（纯显示）
 * 单行：左（选工单 + 紧邻的规模统计） / 右（新建 + 存储 + 静态校验）
 */
import { Save, Plus } from "lucide-react"; // 👈 引入 Plus 图标

import { Button, RunButton, Dropdown } from "@/widgets";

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
  onCreate, // 👈 新增：新建动作的回调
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
  onCreate: () => void; // 👈 新增类型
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
        <span className="sans-note whitespace-nowrap shrink-0">
          {nodeCount} 节点 · {edgeCount} 连线{dirty ? " · 有改动" : ""}
        </span>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {/* 👈 新增：标准新建按钮 */}
        <Button
          variant="secondary"
          icon={<Plus className="w-(--icon) h-(--icon) shrink-0" />}
          onClick={onCreate}
        >
          新建工单
        </Button>

        <Button
          variant="secondary"
          icon={<Save className="w-(--icon) h-(--icon) shrink-0" />}
          disabled={saving}
          onClick={onSave}
        >
          {saving ? "保存中…" : "存储工单"}
        </Button>

        <RunButton
          status="idle"
          label={checking ? "校验中…" : "静态校验"}
          onClick={onCheck}
        />
      </div>
    </div>
  );
}