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
  // let color = "text-[#94a3b8]";
  // let label = "等待";
  // if (status === "passed") { Icon = CheckCircle2; color = "text-green-500"; label = "通过"; }
  // else if (status === "failed") { Icon = AlertCircle; color = "text-red-500"; label = "失败"; }
  // else if (status === "skipped") { Icon = Circle; color = "text-[#94a3b8] opacity-50"; label = "跳过"; }

  return (
    <div className="flex flex-col gap-1 w-full">
      <div className="flex items-center justify-between gap-2 w-full">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`w-4 h-4 shrink-0 ${color}`}>{icon}</span>
          {reason && <span className="text-xs font-medium truncate text-white">{reason}</span>}
        </div>
        <span className={`text-xs whitespace-nowrap shrink-0 ${color}`}>{label}</span>
      </div>
    </div>
  );
}
