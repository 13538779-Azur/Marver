/**
 * widgets/selects/TabBar.tsx —— 标准页签。
 * 只做：一行页签的选择态与点击；不承载内容、不做路由、不做懒加载。
 *
 * 形态口径：无外框、无填充底；整条只有下方一根线（border-border），
 * 选中项用 primary 着色 + primary 下划线压在那一根线上；未选中为 muted 文字。
 */
import { TabText } from "../../../main/config/typography";

export type TabItem = { key: string; label: string };

export function TabBar({
  items,
  value,
  onChange,
  className = "",
}: {
  items: TabItem[];
  value: string;
  onChange: (key: string) => void;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={"flex items-center gap-1 border-b border-border/50 " + className}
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
            className={[
              "px-8 py-2 -mb-px whitespace-nowrap border-b-2 transition-colors -ml-px",
              on ? "border-primary" : "border-transparent hover:border-border",
            ].join(" ")}
          >
            <TabText className={on ? "text-primary" : "text-muted-foreground"}>
              {t.label}
            </TabText>
          </button>
        );
      })}
    </div>
  );
}
