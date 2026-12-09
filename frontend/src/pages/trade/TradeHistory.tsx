/**
 * TradeHistory.tsx —— 复盘记录（沿用 useGitHistory 的三行结构）
 *
 * 第 1 行：计划标题 + 新建时间 + 继承状态灯（点标题载入该条继续复盘）
 * 第 2 行：正文首行缩略，箭头默认收起
 * 第 3 行：完整正文，点击展开
 * 排序：后端按新建时间（date + ts）倒序，与最后编辑时间无关
 */
import { MultiLineText } from "@/containers/MultiLineText";
import { MultiLineTextArea } from "@/containers/MultiLineTextArea";
import { Button, LightSlot } from "@/widgets";
import { planTouched, titleLight, type PlanRecord } from "./hooks/useTradeLog";

export function TradeHistory({ plans, onPick }: {
  plans: PlanRecord[];
  onPick: (date: string, ts: string) => void;
}) {
  if (!plans.length) {
    return <div className="sans-note text-fg-3">暂无记录</div>;
  }

  return (
    <MultiLineTextArea guide={false}>
      {plans.map((p) => {
        const title = p.title || "—";
        const body = (p.lines ?? []).map((l) => l.raw).join("\n").trim();
        const preview = body.split("\n")[0] || "（无正文）";
        const done = planTouched(p.lines ?? []);

        return (
          <MultiLineText
            key={`${p.date}-${p.ts}`}
            guide={false}
            primary={
              <>
                <Button variant="ghost" className="btn-bare item-title" onClick={() => onPick(p.date, p.ts)}>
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
