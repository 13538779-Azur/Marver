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
  className = "",
  onItemContextMenu,
  onItemDoubleClick,
  renderLabel,
}: {
  items: TabItem[];
  value: string;
  onChange: (key: string) => void;
  className?: string;
  /** 右键某一项（坐标交给调用方弹菜单） */
  onItemContextMenu?: (key: string, e: React.MouseEvent) => void;
  /** 双击某一项（页面用它进改名态） */
  onItemDoubleClick?: (key: string) => void;
  /** 自定义标签内容（改名时就地渲染输入框） */
  renderLabel?: (item: TabItem) => React.ReactNode;
}) {
  return (
    <div
      role="tablist"
      className={"flex items-center border-b border-border/50 " + className}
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
              "flex items-center h-row px-2xl -mb-px whitespace-nowrap border-b-2 transition-colors -ml-px",
              on ? "border-primary" : "border-transparent",
            ].join(" ")}
          >
            <span className={`page-tab font-semibold ${on ? "text-primary" : "text-muted-foreground"}`}>
              {renderLabel ? renderLabel(t) : t.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
