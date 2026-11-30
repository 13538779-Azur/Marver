// 纯渲染徽章：图标 / 颜色 / 文案全部由调用处传入，组件内不算规则。
// 历史规则先注释保留，不删除。
export function StatusBadge({
  icon,
  color,
  label,
  reason,
}: {
  icon: React.ReactNode;
  color: string;
  label: string;
  reason?: string;
}) {
  // ===== 历史规则（已废弃，仅注释保留）=====
  // let Icon = Circle;
  // let color = "text-fg-2";
  // let label = "等待";
  // if (status === "passed") { Icon = CheckCircle2; color = "text-success"; label = "通过"; }
  // else if (status === "failed") { Icon = AlertCircle; color = "text-danger"; label = "失败"; }
  // else if (status === "skipped") { Icon = Circle; color = "text-fg-2 opacity-50"; label = "跳过"; }

  return (
    <div className="flex flex-col gap-1 w-full">
      <div className="flex items-center justify-between gap-2 w-full">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`w-(--icon) h-(--icon) shrink-0 ${color}`}>{icon}</span>
          {reason && <span className="sans-note font-medium truncate">{reason}</span>}
        </div>
        <span className={`sans-note whitespace-nowrap shrink-0 ${color}`}>{label}</span>
      </div>
    </div>
  );
}
