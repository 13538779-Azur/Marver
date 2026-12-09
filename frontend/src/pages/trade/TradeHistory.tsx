/**
 * TradeHistory.tsx —— 交易历史（三行结构沿用 useGitHistory）
 *
 * role: 列出有记录的交易日，点击切到该日
 * not_do: 不做分页、不做统计图、不读 git
 * surface: days · onPick
 */
import { MultiLineText } from "@/containers/MultiLineText";
import { MultiLineTextArea } from "@/containers/MultiLineTextArea";
import { Button } from "@/widgets";

export function TradeHistory({ days, onPick }: {
  days: { date: string; count: number; last_ts?: string }[];
  onPick: (date: string) => void;
}) {
  if (!days.length) {
    return <div className="sans-note text-fg-3">暂无记录</div>;
  }

  return (
    <MultiLineTextArea guide={false}>
      {days.map((d) => (
        <MultiLineText
          guide={false}
          key={d.date}
          primary={
            <>
              <Button variant="ghost" className="btn-bare item-title" onClick={() => onPick(d.date)}>
                {d.date}
              </Button>
              <code className="mono-faint">{d.count} 条</code>
            </>
          }
          summary={<span className="sans-main">最后写入 {d.last_ts ?? "—"}</span>}
        />
      ))}
    </MultiLineTextArea>
  );
}
