/**
 * TradeHistory.tsx —— 复盘记录（沿用 useGitHistory 的三行结构）
 *
 * 第 1 行：计划标题 + 写入时间 + 继承状态灯
 * 第 2 行：正文首行缩略，箭头默认收起
 * 第 3 行：完整正文，点击展开
 */
import { MultiLineText } from "@/containers/MultiLineText";
import { MultiLineTextArea } from "@/containers/MultiLineTextArea";
import { Button, LightSlot } from "@/widgets";
import { isTouched, titleLight, type PlanRecord } from "./hooks/useTradeLog";

export function TradeHistory({ plans, onPick }: {
  plans: PlanRecord[];
  onPick: (date: string) => void;
}) {
  if (!plans.length) {
    return <div className="sans-note text-fg-3">暂无记录</div>;
  }

  return (
    <MultiLineTextArea guide={false}>
      {plans.map((p, i) => {
        const lines = p.text.split("\n");
        const title = lines[0] || "—";
        const body = lines.slice(1).join("\n").trim();
        const preview = body.split("\n")[0] || "（无正文）";
        const done = isTouched(p.statuses, p.notes);

        return (
          <MultiLineText
            key={`${p.date}-${p.ts}-${i}`}
            guide={false}
            primary={
              <>
                <Button variant="ghost" className="btn-bare item-title" onClick={() => onPick(p.date)}>
                  {title}
                </Button>
                <code className="mono-faint">{p.date} {p.ts}</code>
                <span className="ml-auto flex items-center shrink-0">
                  <LightSlot config={titleLight(done)} />
                </span>
              </>
            }
            summary={<span className="sans-body truncate">{preview}</span>}
            detail={
              <div className="sans-body text-fg-2 whitespace-pre-wrap pl-text pr-2xl">
                {body || "（无正文）"}
              </div>
            }
          />
        );
      })}
    </MultiLineTextArea>
  );
}
