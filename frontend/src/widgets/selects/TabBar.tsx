/**
 * widgets/selects/TabBar.tsx —— 标准页签。
 * 只做：一行页签的选择态与点击；不承载内容、不做路由、不做懒加载。
 * 文字走 TabText（type-tab），选中态只用令牌（bg-card / border-border / 前景色），不写死色值。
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
    <div role="tablist" className={"flex flex-wrap items-center gap-1 " + className}>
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
              "px-3 py-1.5 rounded-md border transition-colors",
              on
                ? "bg-card border-border"
                : "bg-transparent border-transparent hover:bg-muted/20",
            ].join(" ")}
          >
            <TabText className={on ? "text-foreground" : "text-muted-foreground"}>
              {t.label}
            </TabText>
          </button>
        );
      })}
    </div>
  );
}
