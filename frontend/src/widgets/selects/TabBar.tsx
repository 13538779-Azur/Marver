/**
 * widgets/selects/TabBar.tsx —— 标准页签。
 * 只做：一行页签的选择态与点击；不承载内容、不做路由、不做懒加载。
 *
 * 形态口径：无外框、无填充底；整条只有下方一根线（border-border），
 * 选中项用 primary 着色 + primary 下划线压在那一根线上；未选中为 muted 文字。
 */


export type TabItem = { key: string; label: string };

export function TabBar({
  items,
  value,
  onChange,
  variant = "underline",
  className = "",
  onItemContextMenu,
  onItemDoubleClick,
  renderLabel,
}: {
  items: TabItem[];
  value: string;
  onChange: (key: string) => void;
  variant?: "underline" | "pill" | "weak";
  className?: string;
  onItemContextMenu?: (key: string, e: React.MouseEvent) => void;
  onItemDoubleClick?: (key: string) => void;
  renderLabel?: (item: TabItem) => React.ReactNode;
}) {
  const isPill = variant === "pill";
  const isWeak = variant === "weak";

  return (
    <div
      role="tablist"
      className={[
        isPill ? "flex items-center bg-background border border-border rounded-md p-micro w-fit" : "",
        isWeak ? "flex gap-lg border-b border-border/50 w-fit" : "",
        variant === "underline" ? "flex items-center border-b border-border/50" : "",
        className,
      ].filter(Boolean).join(" ")}
    >
      {items.map(t => {
        const on = t.key === value;
        return (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(t.key)}
            onDoubleClick={() => onItemDoubleClick?.(t.key)}
            onContextMenu={e => onItemContextMenu?.(t.key, e)}
            className={[
              isPill ? "px-md py-micro text-sm font-medium rounded-md transition-colors" : "",
              isPill && on ? "bg-card text-foreground shadow-sm" : "",
              isPill && !on ? "text-muted-foreground hover:text-foreground" : "",

              isWeak ? "pb-text text-xs border-b-2 transition-colors cursor-pointer" : "",
              isWeak && on ? "border-border text-foreground" : "",
              isWeak && !on ? "border-transparent text-muted-foreground hover:text-foreground" : "",

              variant === "underline" ? "flex items-center h-row px-2xl -mb-px whitespace-nowrap border-b-2 transition-colors -ml-px" : "",
              variant === "underline" && on ? "border-primary" : "",
              variant === "underline" && !on ? "border-transparent" : "",
            ].filter(Boolean).join(" ")}
          >
            {variant === "underline" ? (
              <span className={`text-base font-bold ${on ? "text-primary" : "text-muted-foreground"}`}>
                {renderLabel ? renderLabel(t) : t.label}
              </span>
            ) : (
              renderLabel ? renderLabel(t) : t.label
            )}
          </button>
        );
      })}
    </div>
  );
}
